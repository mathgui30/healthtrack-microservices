# 🏥 HealthTrack — Sistema de Gestão de Prontuários (Microsserviços)

---

## 📌 Descrição

O **HealthTrack** é um sistema de gerenciamento de prontuários médicos desenvolvido com arquitetura de **microsserviços**, com foco em:

- 📈 Escalabilidade  
- 🔗 Baixo acoplamento  
- 🧠 Facilidade de manutenção  

Este projeto foi construído utilizando práticas modernas como:

- 🏗️ Arquitetura distribuída  
- 🐳 Containerização com Docker  
- 🌐 API Gateway com Nginx  
- 📦 Separação de responsabilidades por serviço  

---

## ✅ Solução Proposta

O projeto resolve os problemas do modelo tradicional utilizando **microsserviços**, onde cada domínio da aplicação é isolado.

### 🔧 Serviços Implementados

#### 🧑‍⚕️ patients-service
Responsável pelo gerenciamento de pacientes  

#### 📅 appointments-service
Responsável pelo gerenciamento de consultas  

#### 🌐 API Gateway (Nginx)
Responsável por centralizar e rotear as requisições  

---

## 🚨 Problemática

Tradicionalmente, muitos sistemas eram desenvolvidos no modelo monolítico 🏗️  

Nesse modelo, toda a aplicação fica concentrada em um único sistema 📦  

Esse modelo traz vários problemas importantes 🚨  

### 📈 Dificuldade de Escalar
Se apenas o módulo de consultas cresce, ainda assim é necessário escalar o sistema inteiro ❌  

### 🔗 Alto Acoplamento
Um erro em uma parte, como consultas, pode impactar outras áreas, como pacientes ⚠️  

### 🧠 Manutenção Complexa
O código cresce muito e fica difícil de entender e modificar 🧩  

### 🚀 Deploy Arriscado
Qualquer alteração pode afetar todo o sistema 💥  

---