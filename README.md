# HealthTrack Microservices

Projeto exemplo pronto para apresentação da disciplina, contendo:
- documento de arquitetura consolidado;
- 3 ADRs;
- 2 microsserviços com regra mínima de negócio;
- `docker-compose.yml` funcional;
- health check e logging estruturado com Correlation ID;
- resultado de medição com p50/p95/p99 e throughput;
- checklist de Peer Review preenchido.

## Serviços
- **patients-service**: cadastro e consulta simples de pacientes.
- **appointments-service**: criação e consulta de agendamentos, validando paciente no `patients-service`.

## Como executar
```bash
docker compose up --build
```

## Endpoints principais
### patients-service
- `GET /health`
- `GET /patients`
- `GET /patients/:id`
- `POST /patients`

### appointments-service
- `GET /health`
- `GET /appointments`
- `POST /appointments`

## Exemplo de uso
```bash
curl -X POST http://localhost:3001/patients \
  -H "Content-Type: application/json" \
  -H "X-Correlation-Id: demo-123" \
  -d '{"name":"Mário","email":"mario@healthtrack.local"}'

curl -X POST http://localhost:3002/appointments \
  -H "Content-Type: application/json" \
  -H "X-Correlation-Id: demo-123" \
  -d '{"patientId":1,"date":"2026-04-30","type":"retorno"}'
```

## Observações
- O projeto usa armazenamento em memória para simplificar a apresentação ao vivo.
- O ADR 0003 foi revisado com base em feedback de Peer Review.
- Os resultados de performance estão em `performance/performance-report.md`.
