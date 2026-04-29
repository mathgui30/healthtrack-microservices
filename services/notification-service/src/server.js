const express = require('express');
const amqp = require('amqplib');
const cors = require('cors');
const promClient = require('prom-client');
const Redis = require('ioredis');
const crypto = require('crypto');
const pino = require('pino');

const app = express();
const PORT = process.env.PORT || 3005;
const SERVICE_NAME = 'notification-service';

const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  formatters: {
    level: (label) => { return { level: label.toUpperCase() }; }
  },
  timestamp: pino.stdTimeFunctions.isoTime
});

app.use(cors());
app.use(express.json());

promClient.collectDefaultMetrics();

const httpRequestDurationMicroseconds = new promClient.Histogram({
  name: 'http_request_duration_ms',
  help: 'Duração das requisições HTTP em ms',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [1, 5, 7, 10, 13, 15, 20, 25, 50, 100, 250, 500, 1000]
});

const rabbitmqProcessingDuration = new promClient.Histogram({
  name: 'rabbitmq_message_propagation_ms',
  help: 'Tempo total desde a clínica até o telão em ms',
  buckets: [1, 5, 7, 10, 13, 15, 20, 25, 50, 100, 250, 500, 1000]
});

app.use((req, res, next) => {
  if (req.path === '/metrics') return next();

  const correlationId = req.header('X-Correlation-Id') || crypto.randomUUID();
  req.correlationId = correlationId;
  res.setHeader('X-Correlation-Id', correlationId);
  
  const startedAt = Date.now();
  const end = httpRequestDurationMicroseconds.startTimer();

  res.on('finish', () => {
    end({
      method: req.method,
      route: req.route ? req.route.path : req.path,
      status_code: res.statusCode
    });

    logger.info({
      correlationId,
      service: SERVICE_NAME,
      method: req.method,
      path: req.originalUrl,
      statusCode: res.statusCode,
      durationMs: Date.now() - startedAt,
      message: 'HTTP Request Processed'
    });
  });
  next();
});

const redisUrl = process.env.REDIS_URL || 'redis://redis-display:6379';
const redis = new Redis(redisUrl, {
  maxRetriesPerRequest: null,
  reconnectOnError: (err) => {
    const targetError = "READONLY";
    if (err.message.includes(targetError)) return true;
  }
});

redis.on('connect', () => logger.info({ message: 'Conectado ao banco Redis exclusivo' }));
redis.on('error', (err) => logger.error({ message: 'Erro no Redis', error: err.message }));

let waitingList = [];
let currentlyCalling = null;
let lastCalled = [];

async function saveStateToRedis() {
  const state = { waitingList, currentlyCalling, lastCalled };
  await redis.set('display:state', JSON.stringify(state));
}

async function loadStateFromRedis() {
  const savedState = await redis.get('display:state');
  if (savedState) {
    const parsed = JSON.parse(savedState);
    waitingList = parsed.waitingList || [];
    currentlyCalling = parsed.currentlyCalling || null;
    lastCalled = parsed.lastCalled || [];
    logger.info({ message: `Fila atual: ${waitingList.length} paciente(s).` });
  }
}

async function startRabbitConsumer() {
  try {
    const conn = await amqp.connect(process.env.RABBITMQ_URL || 'amqp://guest:guest@rabbitmq:5672');
    const ch = await conn.createChannel();
    const ex = 'clinic_events';
    const q = 'q_hospital_display';

    await ch.assertExchange(ex, 'fanout', { durable: true });
    await ch.assertQueue(q, { durable: true });
    await ch.bindQueue(q, ex, '');

    logger.info({ message: 'Conectado ao RabbitMQ com sucesso' });

    ch.consume(q, async (msg) => {
      if (msg !== null) {
        try {
          const event = JSON.parse(msg.content.toString());

          const correlationId = event.correlationId || crypto.randomUUID();

          if (event.timestamp) {
            const eventCreationTime = new Date(event.timestamp).getTime();
            const latency = Date.now() - eventCreationTime;
            rabbitmqProcessingDuration.observe(latency); 
          }

          if (event.type === 'APPOINTMENT_CREATED') {
            const newPatient = {
              id: event.data.id || event.data.patientId,
              name: event.data.patientName || "Nome Desconhecido",
              type: event.data.type || "Geral",
              arrivedAt: new Date().toLocaleTimeString()
            };

            waitingList.push(newPatient);
            await saveStateToRedis();

            logger.info({
              correlationId,
              service: SERVICE_NAME,
              patient: newPatient.name,
              message: 'Adicionado na espera'
            });
          }
        } catch (e) {
          logger.error({ message: '❌ Erro ao processar evento', error: e.message });
        }
        ch.ack(msg);
      }
    });
  } catch (err) {
    logger.error({ message: 'Erro ao conectar no RabbitMQ do Painel', error: err.message });
    setTimeout(startRabbitConsumer, 5000);
  }
}

app.get('/metrics', async (req, res) => {
  res.set('Content-Type', promClient.register.contentType);
  res.end(await promClient.register.metrics());
});

app.get('/display', (req, res) => {
  res.json({
    currentlyCalling: currentlyCalling,
    waitingCount: waitingList.length,
    waitingList: waitingList,
    history: lastCalled.slice(-5),
    correlationId: req.correlationId
  });
});

app.post('/display/next', async (req, res) => {
  if (waitingList.length === 0) {
    logger.info({ correlationId: req.correlationId, message: 'Tentativa de chamada: Fila vazia' });
    return res.status(404).json({ message: "Não há pacientes na fila de espera." });
  }

  if (currentlyCalling) {
    lastCalled.push(currentlyCalling);
  }
  currentlyCalling = waitingList.shift();
  currentlyCalling.calledAt = new Date().toLocaleTimeString();

  await saveStateToRedis();

  logger.info({
    correlationId: req.correlationId,
    patientName: currentlyCalling.name,
    message: 'Próximo paciente chamado na tela'
  });

  res.json({
    message: "Paciente chamado",
    patient: currentlyCalling,
    correlationId: req.correlationId
  });
});

app.listen(PORT, async () => {
  await loadStateFromRedis();
  startRabbitConsumer();
  logger.info({ message: `${SERVICE_NAME} rodando na porta ${PORT}` });
});