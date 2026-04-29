# Checklist de Peer Review — Projeto Avaliado

**Grupo avaliado:** HealthTrack Microservices  
**Grupo revisor:** Grupo Exemplo  
**Data:** 23/04/2026

| Item | Status | Observação |
|---|---|---|
| Contexto e problema estão claros | OK | Problema e motivação bem definidos |
| Bounded Contexts estão coerentes | OK | Pacientes e agendamentos ficaram bem separados |
| Diagrama de serviços está compreensível | OK | Fluxo HTTP demonstrado com clareza |
| Protocolos de comunicação foram informados | OK | HTTP/JSON explícito |
| SLOs estão definidos | OK | Há metas de p95, p99 e throughput |
| Health check implementado | OK | `/health` presente nos dois serviços |
| Logging estruturado implementado | OK | Logs JSON visíveis em stdout |
| Correlation ID está presente | OK | Header aceito e propagado |
| ADRs usam o template correto | OK | Contexto, alternativas, decisão e consequências |
| Há ao menos 3 ADRs | OK | Três ADRs entregues |
| Um ADR foi revisado após feedback | OK | ADR 0003 atualizado |
| docker compose up --build funciona | OK | Ambiente sobe com dois serviços |
| Serviços se comunicam | OK | Agendamento consulta paciente antes de criar |
| Medição de performance foi apresentada | OK | p50, p95, p99 e throughput documentados |
| Há antipatterns não reconhecidos | NÃO | Trade-offs foram reconhecidos no documento |

## Feedback principal do Peer Review
Sugestão incorporada: deixar explícita a propagação do Correlation ID entre serviços no ADR de observabilidade.

## Conclusão do revisor
O projeto está coerente para um MVP acadêmico, atende os requisitos mínimos pedidos e reconhece corretamente suas limitações.
