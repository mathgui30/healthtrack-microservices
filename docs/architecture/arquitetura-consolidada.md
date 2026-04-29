# Documento de Arquitetura Consolidado — HealthTrack

## 1. Contexto e problema
O sistema **HealthTrack** foi definido para apoiar o gerenciamento de agendamentos em uma clínica de pequeno porte, integrando a recepção com um painel de chamadas (telão). O problema central é evitar o forte acoplamento arquitetural: lentidões ou falhas no sistema de exibição do telão não podem impactar a capacidade da recepção de registrar novos pacientes.

A proposta arquitetural é uma solução de microsserviços orientada a eventos (Event-Driven), utilizando um API Gateway para balanceamento de carga, **bancos de dados NoSQL de baixa latência (Redis) com persistência em disco** e mensageria assíncrona para garantir resiliência.

## 2. Objetivos arquiteturais
- Separar claramente as responsabilidades de cadastro clínico e exibição em painel.
- Garantir alta disponibilidade da API principal por meio de balanceamento de carga e múltiplas réplicas.
- Eliminar o acoplamento temporal usando comunicação assíncrona entre serviços.
- Facilitar a observabilidade com ferramentas de métricas contínuas e health checks rígidos.
- Prover um backend escalável e otimizado, pronto para integração direta com aplicações cliente construídas em HTML e React.

## 3. Mapa de Bounded Contexts
### 3.1 Core Domain: Clinic Management (`clinic-service`)
Responsável pela validação de regras de negócio, registro de pacientes e agendamentos. Atua como a fonte da verdade (Source of Truth) e notifica o ecossistema sobre novos eventos.

### 3.2 Supporting Domain: Hospital Display (`notification-service`)
Responsável por gerenciar a fila de espera em tempo real. Mantém o estado da tela, histórico das últimas chamadas e coordena o avanço da fila.

## 4. Protocolos de comunicação
- **Externo:** HTTP/REST em JSON para comunicação com clientes e API Gateway.
- **Interno (Banco de Dados):** TCP/RESP para leitura e escrita em submilissegundos no Redis.
- **Interno (Mensageria):** AMQP 0-9-1 para emissão e consumo de eventos de domínio de forma desacoplada.

## 5. SLOs definidos
### SLI principal
- **Definição:** A proporção de solicitações HTTP (`POST /appointments`) bem-sucedidas (status 201) em relação ao total de solicitações válidas recebidas.
- **Fonte de dados:** Logs do Nginx (API Gateway) e métricas do (`prom-client`) via Prometheus.



### SLOs
- **Disponibilidade:** 99,9% de uptime em horário de operação.
- **Latência de Propagação:** 99% dos agendamentos devem ser refletidos na fila em memória do painel em **< 50 ms**, idealmente na faixa de 1 ms a 10 ms.
- **Taxa de Erro:** Menos de 0,5% de códigos HTTP 5xx nas requisições principais.

### SLA
- **Latência Escrita:** Acordo formal de que 99% das requisições de agendamento serão salvas no banco e publicadas na fila em até 300 ms, garantindo que a recepção não sofra atrasos sistêmicos 

## 6. Estratégias de observabilidade
- Coleta de métricas de infraestrutura via Prometheus e visualização em dashboards no Grafana.
- Roteamento de dependências no Docker Compose através de `healthcheck` rígidos, impedindo a inicialização de serviços com o banco ou broker indisponíveis.
- Logs estruturados no console de todos os contêineres para rastreamento de falhas de parse de JSON e quedas de conexão.
- Acesso de depuração (debug) habilitado no RedisInsight (Porta 8001) e painel do RabbitMQ (Porta 15672).

## 7. Estratégias de segurança
- Isolamento total da rede de backend. Bancos de dados e broker de mensagens não expõem portas diretamente para o host, mitigando ataques de força bruta.
- Centralização do tráfego externo por um API Gateway (Nginx), protegendo a identidade topológica das réplicas internas.
- Volume imutável (Read-Only) para a configuração de regras do Nginx.

## 8. Decisões arquiteturais resumidas
- Balanceamento de tráfego entre 3 instâncias do serviço de clínica utilizando Nginx.
- Persistência híbrida ativando o modo AOF (Append Only File) do Redis e atrelando-o a um volume nomeado do Docker para imortalidade dos dados.
- Implementação de RabbitMQ (Pub/Sub) para quebra de comunicação síncrona.

## 9. Riscos e trade-offs
- A complexidade da infraestrutura aumentou significativamente; requer gestão ativa de contêineres adicionais (Redis, Nginx, RabbitMQ).
- A arquitetura orientada a eventos trabalha com consistência eventual; cenários de queda do broker requerem tratamento de perda de mensagens.
- Arquivos AOF no Redis podem crescer linearmente e demandar manutenção de disco no longo prazo.

## 10 Conclusão
A arquitetura proposta consolida uma infraestrutura de nível de produção aplicando práticas sólidas de DevOps. Ao isolar os componentes na rede virtual, proteger a persistência e implementar resiliência com o RabbitMQ, o HealthTrack evolui de um protótipo conceitual para um ecossistema pronto para escalar com estabilidade no mundo real.

## 11. Diagrama de serviços e protocolos de comunicação
```text
[Cliente Insomnia / Frontend HTML+React]
        |
        | HTTP/JSON (Porta 8080)
        v
+------------------------+
|  Nginx (API Gateway)   |
+------------------------+
        |
        | HTTP/JSON (Rede Interna)
        v
+------------------------+      TCP/RESP      +------------------------+
| clinic-service         | -----------------> | Redis (Principal)      |
| (Réplicas Escaláveis)  |                    | Volume: redis_data     |
+------------------------+                    +------------------------+
        |
        | AMQP 0-9-1 (Fanout)
        v
+------------------------+      AMQP 0-9-1    +------------------------+
| RabbitMQ               | -----------------> | hospital-display       |
| Message Broker         |                    | (notification-service) |
+------------------------+                    +------------------------+
                                                      |
                                                      | TCP/RESP
                                                      v
                                              +------------------------+
                                              | Redis (Exclusivo)      |
                                              | Volume: redis_display  |
                                              +------------------------+
