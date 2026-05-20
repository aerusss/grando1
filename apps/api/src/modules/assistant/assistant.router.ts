import type { FastifyInstance, FastifyReply } from 'fastify';
import type { CoreMessage } from 'ai';
import { z } from 'zod';
import { streamText } from 'ai';
import { env } from '@autocrm/config';
import { claudeSonnet, assertAIConfigured } from '../../config/ai.js';
import { requireTenantContext } from '../../shared/middlewares/tenant.middleware.js';
import { requireRole } from '../../shared/middlewares/rbac.middleware.js';
import { resolveUserName } from './assistant.service.js';
import { createAssistantTools } from './assistant.tools.js';
import { PromptEnricher } from '../learning/rag/prompt-enricher.js';

const CAN_USE_ASSISTANT = requireRole(
  'SUPER_ADMIN',
  'ADMIN',
  'MANAGER',
  'SALESPERSON',
  'FINANCIAL',
  'VIEWER',
);

const pageContextSchema = z
  .object({
    route: z.string(),
    title: z.string(),
    entityId: z.string().optional(),
    entityType: z.string().optional(),
  })
  .optional();

function normalizeMessages(raw: unknown): CoreMessage[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((m): CoreMessage | null => {
      if (!m || typeof m !== 'object') return null;
      const msg = m as Record<string, unknown>;
      const role = msg.role === 'user' ? 'user' : msg.role === 'assistant' ? 'assistant' : null;
      if (!role) return null;
      let content = '';
      if (typeof msg.content === 'string') {
        content = msg.content;
      } else if (Array.isArray(msg.parts)) {
        content = msg.parts
          .filter((p): p is { type: string; text?: string } => !!p && typeof p === 'object')
          .filter((p) => p.type === 'text' && typeof p.text === 'string')
          .map((p) => p.text!)
          .join('\n');
      }
      if (!content.trim()) return null;
      return { role, content };
    })
    .filter((m): m is CoreMessage => m !== null);
}

async function pipeDataStreamToReply(
  reply: FastifyReply,
  response: Response,
): Promise<FastifyReply> {
  reply.status(response.status);
  response.headers.forEach((value, key) => {
    reply.header(key, value);
  });
  if (!response.body) {
    return reply.send();
  }
  return reply.send(response.body);
}

export async function assistantRoutes(app: FastifyInstance) {
  app.addHook('preHandler', app.authenticate);
  app.addHook('preHandler', requireTenantContext);

  app.post('/chat', { preHandler: CAN_USE_ASSISTANT }, async (request, reply) => {
    const body = request.body as {
      messages?: unknown;
      pageContext?: z.infer<typeof pageContextSchema>;
    };
    const messages = normalizeMessages(body.messages);
    if (messages.length === 0) {
      return reply.code(400).send({ error: 'messages required', code: 'VALIDATION_ERROR' });
    }
    const pageContext = pageContextSchema.parse(body.pageContext ?? undefined);

    const userName = await resolveUserName(
      request.user.sub,
      request.tenantId,
      request.user.email,
    );

    const lastUserContent = [...messages].reverse().find((m) => m.role === 'user')?.content;
    const lastUserMessage =
      typeof lastUserContent === 'string'
        ? lastUserContent
        : Array.isArray(lastUserContent)
          ? lastUserContent
              .filter((p): p is { type: 'text'; text: string } => p.type === 'text')
              .map((p) => p.text)
              .join('\n')
          : '';

    const enricher = new PromptEnricher();
    const systemPrompt = await enricher.buildEnrichedPrompt({
      tenantId: request.tenantId,
      userName,
      userRole: request.user.role,
      pageContext,
      currentMessage: lastUserMessage,
    });

    const tools = createAssistantTools({
      tenantId: request.tenantId,
      userId: request.user.sub,
      ip: request.ip,
      ua: request.headers['user-agent'] as string | undefined,
    });

    if (!env.ANTHROPIC_API_KEY) {
      return reply.send({
        error: 'Assistente IA requer ANTHROPIC_API_KEY no servidor.',
        code: 'AI_NOT_CONFIGURED',
      });
    }

    assertAIConfigured();

    const result = streamText({
      model: claudeSonnet,
      system: systemPrompt,
      messages,
      tools,
      maxSteps: 5,
      temperature: 0.3,
    });

    const response = result.toDataStreamResponse();
    return pipeDataStreamToReply(reply, response);
  });
}
