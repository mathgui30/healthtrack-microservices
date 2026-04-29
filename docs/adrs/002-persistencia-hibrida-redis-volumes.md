# ADR 002: Adoção do Redis como Banco de Dados Primário

## Status
Aceito

## Data
25 de Abril de 2026

## Contexto
O sistema HealthTrack exige operações de leitura e escrita com latência ultrabaixa para garantir que a recepção da clínica e o telão de atendimento operem de forma fluida durante os picos de tráfego. O modelo de dados do sistema baseia-se fortemente em acesso rápido a registros individuais (pacientes) e gerenciamento de ordem de atendimento (filas). Precisávamos de uma solução de armazenamento que aliasse altíssimo desempenho a estruturas de dados nativas adequadas para esses cenários.

## Decisão
Adotamos o **Redis** como nosso Banco de Dados Primário (Primary Store) para os microsserviços, distanciando-nos do uso tradicional do Redis apenas como um "cache temporário".

### Justificativa Técnica:
1. **Estruturas de Dados Nativas:** O Redis oferece suporte nativo e operações atômicas para estruturas avançadas, como Listas (ideais para a fila do telão) e Hashes (ideais para os dados dos pacientes). Isso simplifica drasticamente o código da aplicação, evitando a necessidade de construir lógicas complexas de ordenação e busca na camada do Node.js.
2. **Latência de Sub-milissegundo:** Como o motor do Redis opera em memória RAM, ele processa comandos de leitura e escrita em frações de milissegundo. Isso nos permite cumprir com facilidade nossos SLAs de latência rigorosos (ex: tempo de resposta da API < 150ms).
3. **Simplicidade de Integração:** O uso do protocolo RESP (através da biblioteca `ioredis`) reduz a sobrecarga computacional de mapeamento objeto-relacional (ORM), entregando um tráfego de dados leve e direto entre as APIs e o banco.

## Alternativas Consideradas
* **Bancos de Dados Relacionais (PostgreSQL/MySQL):** Rejeitados neste estágio. Embora ofereçam consistência forte e transações complexas, eles introduzem latência de I/O de disco no fluxo de trabalho e excesso de complexidade de modelagem (tabelas e chaves estrangeiras) para um cenário focado puramente em acesso rápido por chave-valor e manipulação de filas.
* **Bancos de Documentos (MongoDB):** Considerado para o armazenamento dos dados JSON. Rejeitado porque, para o escopo do telão, o overhead de gerenciar coleções inteiras de documentos não compensa a agilidade matemática das Listas e operações atômicas que o Redis oferece nativamente.

## Consequências
### Positivas
* **Desempenho Extremo:** A aplicação desfruta de throughput massivo (capacidade de lidar com milhares de requisições simultâneas) e tempos de resposta instantâneos.
* **Redução de Complexidade no Código:** Menos lógica condicional nas APIs para gerenciar o estado das filas, já que o Redis fornece comandos prontos para inserção e remoção no início ou fim de uma lista.
* **Isolamento Facilitado (Database-per-Service):** A leveza do Redis permite que subamos múltiplas instâncias isoladas (uma para a clínica, outra para o telão) sem esgotar rapidamente os recursos da CPU.

### Negativas
* **Custo de Escalabilidade de Memória:** Como o Redis é um banco in-memory, todo o conjunto de dados (dataset) de longo prazo precisará caber na memória RAM disponível do servidor, o que torna a escalabilidade vertical mais cara comparada a bancos que dependem primordialmente de armazenamento em disco rígido (SSD/HDD).
* **Limitação de Consultas Complexas:** Ao contrário do SQL, o Redis não permite buscas complexas (ex: buscar todos os pacientes que chegaram entre as 14h e 15h com um determinado sintoma) sem a utilização de módulos adicionais (como RediSearch) ou modelagem de dados redundante.