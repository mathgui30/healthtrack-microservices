# ADR 001: Comunicação Assíncrona via Mensageria (Event-Driven)

## Status
Aceito

## Data
25 de Abril de 2026

## Contexto
O `clinic-service` precisa notificar o sistema de recepção e painel de atendimento (`hospital-display`) sempre que um novo agendamento é realizado. O fluxo deve ser resiliente a falhas pontuais e evitar que a indisponibilidade de um serviço secundário interrompa o processo principal de agendamento.

## Decisão
Implementamos uma arquitetura orientada a eventos utilizando o **RabbitMQ** como Message Broker. 
- O `clinic-service` atua como **Publisher**, emitindo o evento `APPOINTMENT_CREATED`.
- O `hospital-display` atua como **Consumer**, processando os dados de forma assíncrona.
A decisão visa garantir que o tempo de vida de um serviço não dependa da disponibilidade instantânea do outro. O agendamento é considerado concluído assim que a mensagem é entregue ao Broker, garantindo que a recepção nunca pare por falhas de rede no sistema de exibição.
O RabbitMQ atua como um amortecedor de tráfego. Em picos de agendamentos, as mensagens são enfileiradas e processadas pelo hospital-display conforme sua capacidade

## Alternativas Consideradas
* **Comunicação Síncrona HTTP (Axios/Fetch):** Rejeitada devido ao forte acoplamento. Se o telão estivesse em manutenção, a API da clínica falharia ao tentar notificar, gerando erros para o usuário final.
* **Polling de Base de Dados:** Rejeitada por gerar carga desnecessária de I/O no banco de dados e introduzir latência na atualização do painel.
* **Apache Kafka:** Rejeitado por ser excessivamente complexo para os requisitos atuais de roteamento simples de mensagens.

## Consequências
### Positivas
* **Desacoplamento:** Os serviços não precisam conhecer os endereços IP uns dos outros.
* **Resiliência:** Mensagens são retidas no broker caso o consumidor esteja temporariamente offline.
### Negativas
* **Consistência Eventual:** O painel pode demorar milissegundos para atualizar após o registo no banco.
* **Complexidade de Infra:** Necessidade de gerir e monitorizar o estado do contentor RabbitMQ.