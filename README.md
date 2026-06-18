![CI](https://github.com/mhateus07/rest-api-pro/actions/workflows/ci.yml/badge.svg)

# REST API Pro

API REST profissional construída com **Node.js + TypeScript**, focada em boas práticas de backend, autenticação segura e arquitetura escalável.

O projeto simula um cenário real de produção, com **controle de acesso por roles (RBAC)**, **JWT**, **Prisma ORM**, **PostgreSQL**, **Docker** e **documentação via Swagger**.

---

## Stack

- **Runtime:** Node.js 20
- **Linguagem:** TypeScript
- **Framework:** Fastify 5
- **ORM:** Prisma
- **Banco de dados:** PostgreSQL 16
- **Autenticação:** JWT (`@fastify/jwt`)
- **Validação:** Zod
- **Documentação:** Swagger / OpenAPI (`@fastify/swagger`)
- **Testes:** Vitest
- **Infra local:** Docker + Docker Compose
- **CI:** GitHub Actions

---

## Arquitetura

```
src/
  app.ts              # registro de plugins e rotas
  server.ts           # inicialização do servidor
  env.ts              # variáveis de ambiente validadas com Zod
  lib/
    prisma.ts         # instância do Prisma Client
  http/
    controllers/      # lógica de cada endpoint
    middlewares/      # auth (JWT) e roleGuard (RBAC)
    routes/           # registro das rotas por domínio
    schemas/          # schemas de validação Zod
    errors/           # error handler global
    utils/            # helpers de resposta HTTP
prisma/
  schema.prisma       # modelo de dados
  migrations/         # histórico de migrations
  seed/               # seed de usuário ADMIN
.github/
  workflows/
    ci.yml            # pipeline CI com PostgreSQL real
```

---

## Endpoints

### Auth

| Método | Rota       | Descrição              | Auth |
|--------|------------|------------------------|------|
| POST   | /users     | Criar usuário          | Não  |
| POST   | /sessions  | Login — retorna JWT    | Não  |

### User

| Método | Rota | Descrição                        | Auth          |
|--------|------|----------------------------------|---------------|
| GET    | /me  | Dados do usuário autenticado     | USER ou ADMIN |

### Admin

| Método | Rota   | Descrição                        | Auth  |
|--------|--------|----------------------------------|-------|
| GET    | /admin | Rota exclusiva para ADMIN        | ADMIN |

### Sistema

| Método | Rota    | Descrição         |
|--------|---------|-------------------|
| GET    | /health | Health check      |
| GET    | /docs   | Swagger UI        |

---

## Como rodar localmente

**Pré-requisitos:** Node.js 20+, Docker

```bash
# 1. Instalar dependências
npm install

# 2. Subir o banco de dados
docker compose up -d

# 3. Configurar variáveis de ambiente
cp .env.example .env

# 4. Rodar as migrations
npx prisma migrate dev

# 5. Iniciar em modo desenvolvimento
npm run dev
```

A API estará disponível em:

- **API:** `http://localhost:3333`
- **Swagger:** `http://localhost:3333/docs`

---

## Variáveis de ambiente

Veja o arquivo `.env.example`:

```env
# Server
PORT=3333
NODE_ENV=development

# Database
DATABASE_URL=postgresql://USER:PASSWORD@localhost:5432/rest_api_pro

# Auth
JWT_SECRET=your_jwt_secret_here
JWT_EXPIRES_IN=7d

# CORS (somente produção)
CORS_ORIGIN=https://seudominio.com
```

> Em produção, `CORS_ORIGIN` restringe as origens permitidas. Em desenvolvimento, todas as origens são liberadas automaticamente.

---

## Seed — usuário ADMIN

```bash
npx tsx prisma/seed/admin.ts
```

Cria o seguinte usuário para testes:

| Campo | Valor          |
|-------|----------------|
| Email | admin@admin.com |
| Senha | Admin@123      |
| Role  | ADMIN          |

---

## Testes

```bash
npm test
```

Suite com **14 testes** cobrindo:

- Registro de usuário (validações, duplicidade)
- Login (credenciais válidas e inválidas)
- Acesso a rotas protegidas sem token
- Controle de acesso por role (USER vs ADMIN)
- Health check

---

## CI/CD

O pipeline no GitHub Actions executa a cada push/PR na branch `main`:

1. Sobe um PostgreSQL 16 real (sem mock)
2. Instala dependências
3. Gera o Prisma Client
4. Roda as migrations
5. Compila o TypeScript

---

## Autenticação — fluxo

1. Criar conta via `POST /users`
2. Fazer login via `POST /sessions` — recebe o JWT
3. Enviar o token no header das requisições protegidas:

```
Authorization: Bearer <token>
```

4. Acesso liberado conforme a role do usuário

---

## Objetivo

Projeto desenvolvido como **portfólio backend**, simulando padrões utilizados em ambientes profissionais. Serve como base para:

- APIs corporativas e SaaS
- Sistemas com autenticação centralizada
- Microsserviços com controle de acesso granular
