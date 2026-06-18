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
