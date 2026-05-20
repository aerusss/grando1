import { env } from '@autocrm/config';
import { logger } from './logger.js';

interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
}

/** Best-effort email via Resend. Never throws. */
export async function sendEmail(input: SendEmailInput): Promise<boolean> {
  if (!env.RESEND_API_KEY) {
    logger.warn('email skipped: RESEND_API_KEY not configured', { to: input.to, subject: input.subject });
    return false;
  }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.FROM_EMAIL,
        to: input.to,
        subject: input.subject,
        html: input.html,
      }),
    });
    if (!res.ok) {
      logger.warn('resend API error', { status: res.status, body: await res.text() });
      return false;
    }
    return true;
  } catch (err) {
    logger.warn('email send failed', { error: (err as Error).message });
    return false;
  }
}

export async function sendWelcomeEmail(to: string, name: string, tenantName: string): Promise<void> {
  const html = `
    <h1>Bem-vindo ao AutoCRM</h1>
    <p>Olá ${name}, sua conta em <strong>${tenantName}</strong> foi criada com sucesso.</p>
    <p>Acesse o painel e comece a gerenciar estoque, leads e vendas.</p>
  `;
  await sendEmail({ to, subject: `Bem-vindo ao ${tenantName}`, html });
}
