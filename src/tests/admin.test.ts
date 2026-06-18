import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import { app } from "../app";

vi.mock("../lib/prisma", () => ({
  prisma: { user: { findUnique: vi.fn(), create: vi.fn() } },
}));

let adminToken: string;
let userToken: string;

beforeAll(async () => {
  await app.ready();
  adminToken = await app.jwt.sign({ role: "ADMIN" }, { subject: "admin-id-1", expiresIn: "1h" });
  userToken = await app.jwt.sign({ role: "USER" }, { subject: "user-id-1", expiresIn: "1h" });
});

afterAll(async () => {
  await app.close();
});

describe("GET /admin", () => {
  it("retorna 200 para ADMIN autenticado", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/admin",
      headers: { authorization: `Bearer ${adminToken}` },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json().role).toBe("ADMIN");
  });

  it("retorna 403 para USER sem permissão de admin", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/admin",
      headers: { authorization: `Bearer ${userToken}` },
    });

    expect(response.statusCode).toBe(403);
  });

  it("retorna 401 sem token", async () => {
    const response = await app.inject({ method: "GET", url: "/admin" });
    expect(response.statusCode).toBe(401);
  });
});
