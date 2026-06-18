import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import { app } from "../app";

vi.mock("../lib/prisma", () => ({
  prisma: { user: { findUnique: vi.fn(), create: vi.fn() } },
}));

let token: string;

beforeAll(async () => {
  await app.ready();
  token = app.jwt.sign({ sub: "user-id-1", role: "USER" }, { expiresIn: "1h" });
});

afterAll(async () => {
  await app.close();
});

describe("GET /me", () => {
  it("retorna dados do usuário autenticado → 200", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/me",
      headers: { authorization: `Bearer ${token}` },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json().userId).toBe("user-id-1");
    expect(response.json().role).toBe("USER");
  });

  it("retorna 401 sem token", async () => {
    const response = await app.inject({ method: "GET", url: "/me" });
    expect(response.statusCode).toBe(401);
  });

  it("retorna 401 com token inválido", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/me",
      headers: { authorization: "Bearer token-invalido-qualquer" },
    });

    expect(response.statusCode).toBe(401);
  });
});
