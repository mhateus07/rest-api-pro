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
