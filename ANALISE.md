# Análise e Plano de Melhorias — REST API Pro

## Visão Geral

API REST bem estruturada com **Fastify + Prisma + TypeScript**, autenticação JWT e controle de acesso por roles (USER/ADMIN).

**Stack:** Fastify 5, Prisma 5, PostgreSQL, JWT, bcryptjs, Zod, Swagger, Docker, GitHub Actions CI.

---

## Pontos Positivos

- Separação clara de responsabilidades (controllers / routes / middlewares / schemas / utils)
- `select` no Prisma para nunca retornar o `password` nas respostas
- Validação de variáveis de ambiente com Zod em `src/env.ts`
- Resposta HTTP padronizada com `ok()` / `fail()` em `http-response.ts`
- Middleware de autenticação e `roleGuard` bem encapsulados
- Swagger configurado com Bearer Auth global
- Docker Compose + CI no GitHub Actions

---

## Problemas Encontrados

### 1. Schemas Zod definidos mas nunca usados
Existem **dois** arquivos de schema (`auth.schema.ts` e `auth.schemas.ts`) que não são importados em lugar nenhum. O controller simplesmente faz type cast do body:

```ts
// auth.controller.ts:9 — sem validação Zod
const data = req.body as { name: string; email: string; password: string; };
```

O `auth.schema.ts` tem validação mais forte (regex de senha forte, mensagens de erro em PT-BR) que está completamente ignorada.

### 2. `AppError` definida mas nunca usada
`src/errors/app-error.ts` existe mas não é importada em nenhum arquivo. É código morto.

### 3. Senha hardcoded no seed + log em texto claro
`prisma/seed/admin.ts:28` imprime a senha no console:
```ts
console.log("✅ Admin criado com sucesso:", email, password); // expõe a senha
```

### 4. CORS aberto para todas as origens
```ts
app.register(cors, { origin: true }); // permite qualquer origem
```
Inadequado para produção.

### 5. Inconsistência de versão do Postgres
- `docker-compose.yml` usa `postgres:16`
- CI (`.github/workflows/ci.yml`) usa `postgres:15`

### 6. Sem testes
O CI faz apenas o build — não há nenhum arquivo de teste no projeto.

### 7. Rota `/me` sem schema Swagger e sem dados do usuário
A rota retorna apenas `userId` e `role` do token (sem consultar o banco). Também não tem schema Swagger definido.

---

## Resumo de Prioridade

| Severidade | Problema |
|---|---|
| Alta | Schemas Zod não aplicados no controller |
| Alta | Log de senha em texto claro no seed |
| Média | `AppError` e schemas duplicados são código morto |
| Média | CORS `origin: true` em produção |
| Baixa | Versão inconsistente do Postgres (CI vs Docker) |
| Baixa | Sem testes |

---

## Passo a Passo de Correções

### Passo 1 — Aplicar validação Zod no controller

**1.1** Apague o arquivo duplicado `src/http/schemas/auth.schemas.ts`.

**1.2** Substitua o conteúdo de `src/http/controllers/auth.controller.ts`:

```ts
import type { FastifyReply, FastifyRequest } from "fastify";
import bcrypt from "bcryptjs";

import { prisma } from "../../lib/prisma";
import { ok, fail } from "../utils/http-response";
import { registerSchema, authenticateSchema } from "../schemas/auth.schema";

export async function register(req: FastifyRequest, reply: FastifyReply) {
  const parsed = registerSchema.safeParse(req.body);

  if (!parsed.success) {
    return fail(reply, "Dados inválidos", {
      statusCode: 400,
      code: "VALIDATION_ERROR",
      errors: parsed.error.flatten().fieldErrors,
    });
  }

  const { name, email, password } = parsed.data;

  const userExists = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (userExists) {
    return fail(reply, "E-mail já cadastrado.", {
      statusCode: 409,
      code: "EMAIL_ALREADY_EXISTS",
    });
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const user = await prisma.user.create({
    data: { name, email, password: passwordHash },
    select: { id: true, name: true, email: true, role: true, createdAt: true },
  });

  return ok(reply, user, { statusCode: 201 });
}

export async function login(req: FastifyRequest, reply: FastifyReply) {
  const parsed = authenticateSchema.safeParse(req.body);

  if (!parsed.success) {
    return fail(reply, "Dados inválidos", {
      statusCode: 400,
      code: "VALIDATION_ERROR",
      errors: parsed.error.flatten().fieldErrors,
    });
  }

  const { email, password } = parsed.data;

  const user = await prisma.user.findUnique({ where: { email } });

  if (!user) {
    return fail(reply, "Credenciais inválidas.", {
      statusCode: 401,
      code: "INVALID_CREDENTIALS",
    });
  }

  const passwordOk = await bcrypt.compare(password, user.password);

  if (!passwordOk) {
    return fail(reply, "Credenciais inválidas.", {
      statusCode: 401,
      code: "INVALID_CREDENTIALS",
    });
  }

  const token = await reply.jwtSign(
    { role: user.role },
    { subject: user.id, expiresIn: "7d" }
  );

  return ok(reply, { token });
}
```

---

### Passo 2 — Remover código morto

- Apague `src/errors/app-error.ts`
- Apague `src/http/schemas/auth.schemas.ts` (se ainda não fez no passo 1.1)

---

### Passo 3 — Corrigir o seed (senha exposta no log)

Em `prisma/seed/admin.ts`, linha 28, troque:

```ts
// Remova:
console.log("✅ Admin criado com sucesso:", email, password);

// Coloque:
console.log("✅ Admin criado com sucesso:", email);
```

---

### Passo 4 — Corrigir o CORS para produção

**4.1** Em `src/app.ts`, troque:

```ts
// Remova:
app.register(cors, { origin: true });

// Coloque:
app.register(cors, {
  origin: env.NODE_ENV === "production" ? env.CORS_ORIGIN : true,
});
```

**4.2** Em `src/env.ts`, substitua por:

```ts
import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().default(3333),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  JWT_SECRET: z.string().min(20),
  DATABASE_URL: z.string().min(1),
  CORS_ORIGIN: z.string().url().optional(),
});

export const env = envSchema.parse(process.env);
```

**4.3** Em `.env.example`, adicione:

```
NODE_ENV=development
CORS_ORIGIN=https://seudominio.com
```

---

### Passo 5 — Corrigir versão do Postgres no CI

Em `.github/workflows/ci.yml`, troque `postgres:15` por `postgres:16`.

---

### Passo 6 — Adicionar schema Swagger nas rotas protegidas

Substitua `src/http/routes/user.routes.ts`:

```ts
import { FastifyInstance } from "fastify";
import { auth } from "../middlewares/auth";
import { roleGuard } from "../middlewares/role";

export async function userRoutes(app: FastifyInstance) {
  app.get(
    "/me",
    {
      schema: {
        tags: ["User"],
        summary: "Dados do usuário autenticado",
        security: [{ bearerAuth: [] }],
        response: {
          200: { description: "Dados do usuário logado" },
          401: { description: "Token inválido ou ausente" },
        },
      },
      preHandler: [auth, roleGuard(["USER", "ADMIN"])],
    },
    async (req) => {
      return { userId: req.user.sub, role: req.user.role };
    }
  );
}
```

Substitua `src/http/routes/admin.routes.ts`:

```ts
import { FastifyInstance } from "fastify";
import { auth } from "../middlewares/auth";
import { roleGuard } from "../middlewares/role";

export async function adminRoutes(app: FastifyInstance) {
  app.get(
    "/admin",
    {
      schema: {
        tags: ["Admin"],
        summary: "Rota exclusiva para administradores",
        security: [{ bearerAuth: [] }],
        response: {
          200: { description: "Acesso autorizado" },
          401: { description: "Token inválido ou ausente" },
          403: { description: "Permissão insuficiente" },
        },
      },
      preHandler: [auth, roleGuard(["ADMIN"])],
    },
    async () => {
      return { ok: true, message: "Bem-vindo, ADMIN!", role: "ADMIN" };
    }
  );
}
```

---

### Passo 7 — Adicionar testes (Vitest)

A detalhar conforme necessidade.

---

## Ordem Recomendada

| # | Passo | Tempo estimado |
|---|---|---|
| 1 | Validação Zod no controller | 5 min |
| 2 | Remover código morto | 1 min |
| 3 | Seed sem log de senha | 1 min |
| 4 | CORS por ambiente | 5 min |
| 5 | Versão Postgres no CI | 1 min |
| 6 | Swagger nas rotas protegidas | 5 min |
| 7 | Testes | 30–60 min |
