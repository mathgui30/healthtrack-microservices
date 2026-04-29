# Relatório de Peer Review — HealthTrack

**Projeto Avaliado:** HealthTrack  
**Data da Revisão:** 28 de Abril de 2026  

---

##  Avaliação de Critérios Técnicos

| Categoria | Critério Avaliado | Status | Observação Técnica do Revisor |
| :--- | :--- | :---: | :--- |
| **Arquitetura** | Contexto e problema claros | ✅ OK | Motivação bem definida. Escopo de atuação dos serviços perfeitamente delimitado no domínio da clínica. |
| **Arquitetura** | Bounded Contexts coerentes | ✅ OK | Separação clara entre o núcleo de Gestão (Clínica) e o núcleo de Visualização/Notificação (Telão). Isolamento de estado respeitado (Bancos Redis separados). |
| **Arquitetura** | Protocolos de Comunicação | ✅ OK | Excelente adoção de modelo híbrido: Comunicação síncrona (HTTP/REST) para clientes externos via Nginx, e assíncrona (AMQP/RabbitMQ) via eventos (`APPOINTMENT_CREATED`) entre os microsserviços. |
| **Operação** | Infraestrutura (Docker Compose) | ✅ OK | Comando `docker compose up -d --build` sobe a arquitetura inteira (APIs, Bancos, Message Broker e Stack de Observabilidade) de forma fluida e sem conflito de portas. |
| **Operação** | Health Checks e Resiliência | ✅ OK | Endpoints `/health` bem implementados, validando ativamente o status das conexões com o banco de dados (Redis) e o broker de mensageria (RabbitMQ). |
| **Observabilidade** | Logging Estruturado | ✅ OK | Implementação robusta utilizando `pino`. Logs formatados em JSON puro, facilitando o parseamento automático pelo Promtail/Loki. |
| **Observabilidade** | Distributed Tracing | ✅ OK | Excepcional. `X-Correlation-Id` gerado nas requisições HTTP e propagado nativamente para dentro das mensagens do RabbitMQ, permitindo rastreio ponta a ponta. |
| **Observabilidade** | SLOs e Métricas Customizadas | ✅ OK | Instrumentação avançada com `prom-client`. Histogramas configurados para medir latência (p95) das requisições HTTP e tempo de propagação do RabbitMQ. |
| **Documentação** | Estrutura dos ADRs | ✅ OK | Template rigoroso mantido (Status, Contexto, Decisão, Alternativas Consideradas e Consequências). |
| **Documentação** | Qualidade dos ADRs (Mín. 3) | ✅ OK | Entregues ADR sobre Comunicação Assíncrona, Persistência com Redis e Nginx proxy reverso |
| **Documentação** | Reconhecimento de Antipatterns | ✅ OK | Trade-offs técnicos (como o SPOF do API Gateway e custos de memória do Redis) foram documentados e assumidos de forma madura. |

---

## Feedback Principal do Peer Review

**Pontos Fortes Destacados:**
A arquitetura transcendeu um simples CRUD. A adoção do **Nginx como API Gateway** e a implementação de uma esteira completa de observabilidade local (**Prometheus, Grafana, Loki e Promtail**) demonstram uma preocupação real com resiliência e operação em ambiente produtivo.

**Sugestões Incorporadas durante a revisão:**
* Ajuste na categorização do Nginx (clarificando seu papel como Proxy Reverso no ADR 003).
* Ajuste nos "buckets" do Histograma do Prometheus para capturar latências ultrabaixas (sub-milissegundo) fornecidas pela performance do Redis.
* Refatoração explícita garantindo a injeção do `Correlation ID` no payload das mensagens enviadas ao RabbitMQ.
