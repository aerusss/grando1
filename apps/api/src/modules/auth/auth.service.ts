import { prisma } from '@autocrm/database';
import { nanoid } from 'nanoid';
import type { FastifyInstance } from 'fastify';
import type { JwtPayload, LoginResponse } from '@autocrm/shared';
import { ACCESS_TOKEN_TTL_SECONDS, REFRESH_TOKEN_TTL_SECONDS } from '@autocrm/shared';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  UnauthorizedError,
} from '../../shared/errors/index.js';
import { comparePassword, hashPassword } from '../../shared/utils/password.js';
import { audit } from '../../shared/utils/audit.js';
import { provisionTenantWorkflows } from '../automations/n8n-provision.service.js';
import { logger } from '../../shared/utils/logger.js';
import { env } from '@autocrm/config';
import { sendEmail, sendWelcomeEmail } from '../../shared/utils/email.js';
import type {
  ForgotPasswordInput,
  LoginInput,
  RefreshInput,
  RegisterInput,
  ResetPasswordInput,
} from './auth.types.js';

export class AuthService {
  constructor(private readonly app: FastifyInstance) {}

  // ---------- Register ----------
  async register(input: RegisterInput, ip?: string, ua?: string): Promise<LoginResponse> {
    const existingSlug = await prisma.tenant.findUnique({ where: { slug: input.tenantSlug } });
    if (existingSlug) throw new ConflictError('Tenant slug already taken', 'SLUG_TAKEN');

    const tenant = await prisma.tenant.create({
      data: {
        name: input.tenantName,
        slug: input.tenantSlug,
        plan: 'STARTER',
        settings: {
          currency: 'BRL',
          timezone: 'America/Sao_Paulo',
          alerts: { stoppedVehicleDays: 30, followUpReminderDays: 3 },
        },
      },
    });

    const passwordHash = await hashPassword(input.password);

    const user = await prisma.user.create({
      data: {
        tenantId: tenant.id,
        name: input.name,
        email: input.email,
        passwordHash,
        role: 'ADMIN',
        isActive: true,
      },
    });

    audit({
      tenantId: tenant.id,
      userId: user.id,
      action: 'TENANT_CREATED',
      entity: 'Tenant',
      entityId: tenant.id,
      ipAddress: ip,
      userAgent: ua,
    });

    // Provision the tenant's n8n namespace in the background. This is
    // best-effort: failures (n8n down, no API key, network) must not block
    // registration. The returned tag id is persisted on the tenant so future
    // workflow CRUD knows which namespace the tenant owns.
    void provisionTenantWorkflows(tenant.id, tenant.name).catch((err: Error) => {
      logger.warn('n8n workflow provisioning failed', { tenantId: tenant.id, error: err.message });
    });

    void sendWelcomeEmail(user.email, user.name, tenant.name);

    return this.issueTokens(tenant, user, ip, ua);
  }

  // ---------- Login ----------
  async login(input: LoginInput, ip?: string, ua?: string): Promise<LoginResponse> {
    const user = await prisma.user.findFirst({
      where: {
        email: input.email,
        ...(input.tenantSlug
          ? { tenant: { slug: input.tenantSlug } }
          : {}),
        isActive: true,
      },
      include: { tenant: true },
    });

    if (!user || !user.tenant.isActive) throw new UnauthorizedError('Invalid credentials');

    const valid = await comparePassword(input.password, user.passwordHash);
    if (!valid) throw new UnauthorizedError('Invalid credentials');

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    await prisma.refreshToken.deleteMany({
      where: { userId: user.id, expiresAt: { lt: new Date() } },
    });

    audit({
      tenantId: user.tenantId,
      userId: user.id,
      action: 'USER_LOGIN',
      entity: 'User',
      entityId: user.id,
      ipAddress: ip,
      userAgent: ua,
    });

    return this.issueTokens(user.tenant, user, ip, ua);
  }

  // ---------- Refresh ----------
  async refresh(input: RefreshInput, ip?: string, ua?: string): Promise<LoginResponse> {
    const existing = await prisma.refreshToken.findUnique({
      where: { token: input.refreshToken },
      include: { user: { include: { tenant: true } } },
    });
    if (!existing) throw new UnauthorizedError('Invalid refresh token');
    if (existing.revokedAt) throw new UnauthorizedError('Refresh token revoked');
    if (existing.expiresAt < new Date()) throw new UnauthorizedError('Refresh token expired');
    if (!existing.user.isActive || !existing.user.tenant.isActive) {
      throw new UnauthorizedError('User or tenant inactive');
    }

    // Rotate: revoke old token and issue new one
    await prisma.refreshToken.update({
      where: { id: existing.id },
      data: { revokedAt: new Date() },
    });

    return this.issueTokens(existing.user.tenant, existing.user, ip, ua);
  }

  // ---------- Logout ----------
  async logout(refreshToken?: string): Promise<void> {
    if (!refreshToken) return;
    await prisma.refreshToken
      .update({
        where: { token: refreshToken },
        data: { revokedAt: new Date() },
      })
      .catch(() => undefined);
  }

  // ---------- Forgot password ----------
  async forgotPassword(input: ForgotPasswordInput): Promise<{ token?: string }> {
    const user = await prisma.user.findFirst({
      where: { email: input.email, tenant: { slug: input.tenantSlug }, isActive: true },
    });
    if (!user) {
      // do not reveal existence — return success anyway
      return {};
    }

    const token = nanoid(48);
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60); // 1h

    await prisma.passwordResetToken.create({
      data: {
        email: user.email,
        tenantId: user.tenantId,
        token,
        expiresAt,
      },
    });

    const resetUrl = `${env.WEB_PUBLIC_URL}/reset-password?token=${encodeURIComponent(token)}`;
    void sendEmail({
      to: user.email,
      subject: 'Redefinição de senha — AutoCRM',
      html: `
        <p>Recebemos uma solicitação para redefinir sua senha.</p>
        <p><a href="${resetUrl}">Clique aqui para criar uma nova senha</a> (válido por 1 hora).</p>
        <p>Se você não solicitou, ignore este e-mail.</p>
      `,
    }).catch(() => undefined);

    return env.NODE_ENV === 'development' ? { token } : {};
  }

  // ---------- Reset password ----------
  async resetPassword(input: ResetPasswordInput): Promise<void> {
    const reset = await prisma.passwordResetToken.findUnique({ where: { token: input.token } });
    if (!reset) throw new NotFoundError('Reset token', 'INVALID_TOKEN');
    if (reset.usedAt) throw new BadRequestError('Token already used', 'TOKEN_USED');
    if (reset.expiresAt < new Date()) throw new BadRequestError('Token expired', 'TOKEN_EXPIRED');

    const passwordHash = await hashPassword(input.password);

    await prisma.$transaction([
      prisma.user.updateMany({
        where: { email: reset.email, tenantId: reset.tenantId },
        data: { passwordHash },
      }),
      prisma.passwordResetToken.update({
        where: { id: reset.id },
        data: { usedAt: new Date() },
      }),
      prisma.refreshToken.updateMany({
        where: { user: { email: reset.email, tenantId: reset.tenantId } },
        data: { revokedAt: new Date() },
      }),
    ]);
  }

  // ---------- Token issuance helper ----------
  private async issueTokens(
    tenant: { id: string; slug: string; name: string; plan: string },
    user: {
      id: string;
      tenantId: string;
      storeId: string | null;
      email: string;
      name: string;
      role: import('@autocrm/database').UserRole;
      avatar: string | null;
    },
    ip?: string,
    ua?: string,
  ): Promise<LoginResponse> {
    const payload: Omit<JwtPayload, 'iat' | 'exp'> = {
      sub: user.id,
      tenantId: user.tenantId,
      role: user.role,
      email: user.email,
      storeId: user.storeId,
    };

    const accessToken = this.app.jwt.sign(payload);

    const refreshToken = nanoid(64);
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000);

    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        token: refreshToken,
        expiresAt,
        ipAddress: ip,
        userAgent: ua,
      },
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
      user: {
        id: user.id,
        tenantId: user.tenantId,
        storeId: user.storeId,
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
      },
      tenant: { id: tenant.id, slug: tenant.slug, name: tenant.name, plan: tenant.plan },
    };
  }
}
