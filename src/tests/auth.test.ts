import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from "vitest";
import { app } from "../app";

vi.mock("../lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
  },
}));

vi.mock("bcryptjs", () => ({
  default: {
    hash: vi.fn().mockResolvedValue("hashed_password"),
    compare: vi.fn(),
  },
}));

import { prisma } from "../lib/prisma";
import bcrypt from "bcryptjs";

beforeAll(async () => {
  await app.ready();
});

afterAll(async () => {
  await app.close();
});

describe("POST /users — register", () => {
  beforeEach(() => vi.clearAllMocks());

  it("cria usuário com dados válidos → 201", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(null);
    vi.mocked(prisma.user.create).mockResolvedValue({
      id: "user-id-1",
      name: "João",
      email: "joao@email.com",
      role: "USER",
      createdAt: new Date(),
    } as any);

    const response = await app.inject({
      method: "POST",
      url: "/users",
      body: { name: "João", email: "joao@email.com", password: "Senha123" },
    });

    expect(response.statusCode).toBe(201);
    expect(response.json().ok).toBe(true);
    expect(response.json().data.email).toBe("joao@email.com");
  });

  it("retorna 400 com e-mail inválido", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/users",
      body: { name: "João", email: "email-invalido", password: "Senha123" },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().code).toBe("FASTIFY_ERROR");
  });

  it("retorna 400 com senha fraca (sem maiúscula e número)", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/users",
      body: { name: "João", email: "joao@email.com", password: "senhafraca" },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().code).toBe("VALIDATION_ERROR");
  });

  it("retorna 409 quando e-mail já cadastrado", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ id: "existing-id" } as any);

    const response = await app.inject({
      method: "POST",
      url: "/users",
      body: { name: "João", email: "joao@email.com", password: "Senha123" },
    });

    expect(response.statusCode).toBe(409);
    expect(response.json().code).toBe("EMAIL_ALREADY_EXISTS");
  });
});

describe("POST /sessions — login", () => {
  beforeEach(() => vi.clearAllMocks());

  it("retorna token com credenciais válidas → 200", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      id: "user-id-1",
      email: "joao@email.com",
      password: "hashed_password",
      role: "USER",
    } as any);
    vi.mocked(bcrypt.compare).mockResolvedValue(true as never);

    const response = await app.inject({
      method: "POST",
      url: "/sessions",
      body: { email: "joao@email.com", password: "Senha123" },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json().data.token).toBeDefined();
  });

  it("retorna 401 quando usuário não existe", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(null);

    const response = await app.inject({
      method: "POST",
      url: "/sessions",
      body: { email: "naoexiste@email.com", password: "Senha123" },
    });

    expect(response.statusCode).toBe(401);
    expect(response.json().code).toBe("INVALID_CREDENTIALS");
  });

  it("retorna 401 com senha incorreta", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      id: "user-id-1",
      email: "joao@email.com",
      password: "hashed_password",
      role: "USER",
    } as any);
    vi.mocked(bcrypt.compare).mockResolvedValue(false as never);

    const response = await app.inject({
      method: "POST",
      url: "/sessions",
      body: { email: "joao@email.com", password: "SenhaErrada1" },
    });

    expect(response.statusCode).toBe(401);
    expect(response.json().code).toBe("INVALID_CREDENTIALS");
  });

  it("retorna 400 com e-mail em formato inválido", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/sessions",
      body: { email: "email-invalido", password: "Senha123" },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().code).toBe("FASTIFY_ERROR");
  });
});
