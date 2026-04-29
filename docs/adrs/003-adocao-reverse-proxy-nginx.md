# ADR 003: Adoção de Proxy Reverso com Nginx

## Status
Aceito

## Data
25 de Abril de 2026

## Contexto
O ecossistema **HealthTrack** é composto por múltiplos microsserviços e instâncias que operam em uma rede interna isolada do Docker. Precisamos de um ponto único de entrada que gerencie o roteamento para esses serviços, oculte a complexidade da rede e permita a distribuição de carga entre réplicas. 

Havia a necessidade de decidir entre a exposição direta dos serviços, o uso de um Proxy comum (Forward) ou a implementação de um **Proxy Reverso**.

## Decisão
Implementamos o **Nginx** configurado especificamente como **Proxy Reverso**.

### Justificativa Técnica: Por que Proxy Reverso?
Diferente de um *Forward Proxy* (que atua em nome de um cliente para acessar a internet), o **Reverse Proxy** atua em nome dos nossos servidores de backend. Esta escolha baseia-se em:

1. **Abstração de Topologia (Ocultamento):** O cliente externo (Frontend/Insomnia) interage exclusivamente com o Proxy na porta `8080`. Isso nos permite realizar o **Load Balancing** entre as réplicas do `clinic-service` de forma transparente. O cliente nunca sabe qual IP ou contêiner específico está processando sua requisição.
2. **Segurança e Isolamento:** O Proxy Reverso atua como um escudo perimetral. Somente ele está exposto à rede externa, mantendo os microsserviços e bancos de dados em uma rede privada, mitigando ataques de varredura e exploração direta de portas de aplicação.
3. **Roteamento por Contexto:** O Nginx centraliza a lógica de roteamento. Ele analisa o caminho da URL (ex: `/appointments` ou `/display`) e despacha a requisição para o serviço correspondente, simplificando a gestão de endpoints para o frontend.

## Alternativas Consideradas
* **Forward Proxy:** Rejeitado. Focado em privacidade e controle de saída de usuários internos para a internet, não servindo para a exposição e proteção de serviços de backend.
* **Exposição Direta de Portas:** Rejeitado. Expor cada microsserviço no Host (portas 3001, 3005, etc.) criaria uma superfície de ataque vasta e exigiria que o cliente conhecesse a localização de cada réplica individualmente.
* **Traefik ou Kong:** Considerados por serem soluções modernas de Gateway. Rejeitados nesta fase devido à robustez, baixo consumo de recursos e facilidade de configuração declarativa do Nginx para o volume atual de tráfego.

## Consequências
### Positivas
* **Ponto Único de Entrada (Single Point of Entry):** Facilita a auditoria de tráfego, logs de acesso centralizados e futura implementação de SSL/TLS (HTTPS) em um único local.
* **Elasticidade Transparente:** Capacidade de escalar o `clinic-service` horizontalmente (adicionar mais réplicas) sem impacto ou necessidade de alteração na URL de consumo do cliente.
* **Redução de Latência:** O Nginx é altamente otimizado para gerenciar múltiplas conexões simultâneas com baixa pegada de memória.

### Negativas
* **Gestão de Configuração:** Requer a manutenção do arquivo `nginx.conf` em sincronia com os nomes de serviços definidos no Docker Compose.