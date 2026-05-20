import type { FastifyInstance } from 'fastify';
import { AuthService } from './auth.service.js';
import {
  forgotPasswordSchema,
  loginSchema,
  refreshSchema,
  registerSchema,
  resetPasswordSchema,
} from './auth.schema.js';
import { ok } from '../../shared/utils/response.js';

export async function authRoutes(app: FastifyInstance) {
  const service = new AuthService(app);

  app.post('/register', async (request, reply) => {
    const body = registerSchema.parse(request.body);
    const result = await service.register(body, request.ip, request.headers['user-agent']);
    return reply.code(201).send(ok(result, { message: 'Tenant created' }));
  });

  app.post('/login', async (request, reply) => {
    const body = loginSchema.parse(request.body);
    const result = await service.login(body, request.ip, request.headers['user-agent']);
    return reply.send(ok(result));
  });

  app.post('/refresh', async (request, reply) => {
    const body = refreshSchema.parse(request.body);
    const result = await service.refresh(body, request.ip, request.headers['user-agent']);
    return reply.send(ok(result));
  });

  app.post('/logout', async (request, reply) => {
    const body = (request.body as { refreshToken?: string } | undefined) ?? {};
    await service.logout(body.refreshToken);
    return reply.code(204).send();
  });

  app.post('/forgot-password', async (request, reply) => {
    const body = forgotPasswordSchema.parse(request.body);
    const result = await service.forgotPassword(body);
    // Always return 200 to avoid email enumeration. Token only returned in dev.
    return reply.send(
      ok(
        {
          sent: true,
          ...(process.env.NODE_ENV === 'development' && result.token
            ? { devToken: result.token }
            : {}),
        },
        { message: 'If the email exists, instructions were sent.' },
      ),
    );
  });

  app.post('/reset-password', async (request, reply) => {
    const body = resetPasswordSchema.parse(request.body);
    await service.resetPassword(body);
    return reply.send(ok({ reset: true }, { message: 'Password reset successfully' }));
  });

  app.get(
    '/me',
    { preHandler: [app.authenticate] },
    async (request) => {
      return ok({
        id: request.user.sub,
        email: request.user.email,
        role: request.user.role,
        tenantId: request.user.tenantId,
        storeId: request.user.storeId,
      });
    },
  );
}
