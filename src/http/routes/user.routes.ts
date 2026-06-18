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
