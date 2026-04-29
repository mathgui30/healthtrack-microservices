const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const crypto = require('crypto');
const promClient = require('prom-client');
const Redis = require('ioredis');
const amqp = require('amqplib');
const pino = require('pino');

const app = express();
const PORT = process.env.PORT || 3001;
const SERVICE_NAME = process.env.SERVICE_NAME || 'clinic-service';

const redis = new Redis(process.env.REDIS_URL || 'redis://redis:6379');

const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  formatters: {
    level: (label) => { return { level: label.toUpperCase() }; }
  },
  timestamp: pino.stdTimeFunctions.isoTime
});

redis.on('connect', () => console.log('Conectado ao Redis com sucesso!'));
redis.on('error', (err) => console.error('❌ Erro no Redis:', err));

let rabbitChannel = null;
async function connectRabbitMQ() {
  try {
    const conn = await amqp.connect(process.env.RABBITMQ_URL || 'amqp://guest:guest@rabbitmq:5672');
    rabbitChannel = await conn.createChannel();
    const ex = 'clinic_events';
    await rabbitChannel.assertExchange(ex, 'fanout', { durable: true });
    console.log('Conectado ao RabbitMQ com sucesso');
  } catch (err) {
    console.error("❌ Erro ao conectar no RabbitMQ:", err);
    setTimeout(connectRabbitMQ, 5000);
  }
}

promClient.collectDefaultMetrics();

const httpRequestDurationMicroseconds = new promClient.Histogram({
  name: 'http_request_duration_ms',
  help: 'Duração das requisições HTTP em ms',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [1, 5, 7, 10, 13, 15, 20, 25, 50, 100, 250, 500, 1000]
});

app.use(helmet());
app.use(cors());
app.use(express.json());

app.use((req, res, next) => {

  if (req.path === '/metrics') return next();

  const end = httpRequestDurationMicroseconds.startTimer();

  const correlationId = req.header('X-Correlation-Id') || crypto.randomUUID();
  req.correlationId = correlationId;
  res.setHeader('X-Correlation-Id', correlationId);
  const startedAt = Date.now();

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

app.get('/metrics', async (req, res) => {
  res.set('Content-Type', promClient.register.contentType);
  res.end(await promClient.register.metrics());
});

app.get('/health', async (req, res) => {
  const redisStatus = redis.status === 'ready' ? 'up' : 'down';
  const rabbitStatus = rabbitChannel ? 'up' : 'down';
  res.json({
    status: 'ok',
    service: SERVICE_NAME,
    database: redisStatus,
    broker: rabbitStatus,
    correlationId: req.correlationId
  });
});

app.post('/patients', async (req, res) => {
  const { name, email } = req.body;
  if (!name || !email) return res.status(400).json({ error: 'Name and email required' });

  const id = await redis.incr('seq:patients');
  const patient = { id, name, email };

  await redis.set(`patient:${id}`, JSON.stringify(patient));

  res.status(201).json({ data: patient, correlationId: req.correlationId });
});

app.get('/patients/:id', async (req, res) => {
  const patientData = await redis.get(`patient:${req.params.id}`);
  if (!patientData) return res.status(404).json({ error: 'Patient not found' });

  res.json({ data: JSON.parse(patientData), correlationId: req.correlationId });
});

app.post('/appointments', async (req, res) => {
  const { patientId, date, type } = req.body;
  if (!patientId || !date || !type) return res.status(400).json({ error: 'Missing fields' });

  const patientData = await redis.get(`patient:${patientId}`);
  if (!patientData) {
    return res.status(404).json({ error: 'Patient ID does not exist in database' });
  }

  const patient = JSON.parse(patientData);
  const id = await redis.incr('seq:appointments');
  const appointment = { id, patientId, patientName: patient.name, date, type };

  await redis.set(`appointment:${id}`, JSON.stringify(appointment));

  const appointmentEvent = {
    type: 'APPOINTMENT_CREATED',
    data: appointment,
    timestamp: new Date().toISOString(),
    correlationId: req.correlationId
  };

  const ex = 'clinic_events';
  rabbitChannel.publish(ex, '', Buffer.from(JSON.stringify(appointmentEvent)));
  logger.info({ 
    correlationId: req.correlationId,
    patientName: patient.name,
    message: 'Evento de agendamento publicado no RabbitMQ'
  });


  res.status(201).json({ data: appointment, correlationId: req.correlationId });
});

app.listen(PORT, async () => {
  await connectRabbitMQ(); 
  console.log(` ${SERVICE_NAME} rodando na porta ${PORT}`);
});