import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '@autocrm/database';
import { requireTenantContext } from '../../shared/middlewares/tenant.middleware.js';
import { requireRole } from '../../shared/middlewares/rbac.middleware.js';
import { SimulationRunner } from './simulation/simulation-runner.js';
import { PromptOptimizer } from './analytics/prompt-optimizer.js';
import { QualityTracker } from './analytics/quality-tracker.js';
import { ReportGenerator } from './analytics/report-generator.js';
import { MemoryStore } from './memory/memory-store.js';
import type { ScenarioCategory } from './simulation/test-scenarios.types.js';

const CAN_MANAGE_LEARNING = requireRole('SUPER_ADMIN', 'ADMIN', 'MANAGER');
const CAN_ADMIN_LEARNING = requireRole('SUPER_ADMIN', 'ADMIN');

const simulateBodySchema = z.object({
  categories: z.array(z.string()).optional(),
  maxScenarios: z.number().int().positive().optional(),
  runName: z.string().optional(),
});

const knowledgeBodySchema = z.object({
  question: z.string().min(1),
  answer: z.string().min(1),
  category: z.string().optional(),
});

const rateBodySchema = z.object({
  rating: z.number().int().min(1).max(5),
  feedback: z.string().optional(),
});

const conversationBodySchema = z.object({
  sessionId: z.string(),
  messages: z.array(
    z.object({
      role: z.string(),
      content: z.string(),
    }),
  ),
  pageContext: z.record(z.unknown()).optional(),
  metadata: z.record(z.unknown()).optional(),
});

export async function learningRoutes(app: FastifyInstance) {
  app.addHook('preHandler', app.authenticate);
  app.addHook('preHandler', requireTenantContext);

  app.post('/simulate', { preHandler: CAN_MANAGE_LEARNING }, async (request, reply) => {
    const body = simulateBodySchema.parse(request.body ?? {});
    const runner = new SimulationRunner();
    const runId = await runner.runFull({
      categories: body.categories as ScenarioCategory[] | undefined,
      maxScenarios: body.maxScenarios,
      runName: body.runName,
    });
    return reply.send({ runId, status: 'completed' });
  });

  app.get('/simulations', { preHandler: CAN_MANAGE_LEARNING }, async (_request, reply) => {
    const runs = await prisma.simulationRun.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: {
        id: true,
        name: true,
        totalScenarios: true,
        passed: true,
        failed: true,
        warnings: true,
        passRate: true,
        avgResponseMs: true,
        createdAt: true,
      },
    });
    return reply.send({ data: runs });
  });

  app.get('/simulations/:id', { preHandler: CAN_MANAGE_LEARNING }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const generator = new ReportGenerator();
    const report = await generator.generateForRun(id);
    if (!report) {
      return reply.code(404).send({ error: 'Run não encontrado', code: 'NOT_FOUND' });
    }
    return reply.send({ data: report });
  });

  app.get('/metrics', { preHandler: CAN_MANAGE_LEARNING }, async (_request, reply) => {
    const tracker = new QualityTracker();
    const metrics = await tracker.getMetrics();
    return reply.send({ data: metrics });
  });

  app.post('/optimize-prompt', { preHandler: CAN_ADMIN_LEARNING }, async (_request, reply) => {
    const optimizer = new PromptOptimizer();
    const priorityFix = await optimizer.optimizePromptAutomatically();
    return reply.send({ success: true, priorityFix });
  });

  app.get('/prompt-versions', { preHandler: CAN_ADMIN_LEARNING }, async (_request, reply) => {
    const versions = await prisma.promptVersion.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
    return reply.send({ data: versions });
  });

  app.post('/prompt-versions/:id/activate', { preHandler: CAN_ADMIN_LEARNING }, async (request, reply) => {
    const { id } = request.params as { id: string };
    await prisma.promptVersion.updateMany({ data: { isActive: false } });
    await prisma.promptVersion.update({ where: { id }, data: { isActive: true } });
    return reply.send({ success: true });
  });

  app.post('/conversations', async (request, reply) => {
    const body = conversationBodySchema.parse(request.body);
    const store = new MemoryStore();
    const conversationId = await store.saveConversation({
      tenantId: request.tenantId,
      userId: request.user.sub,
      sessionId: body.sessionId,
      messages: body.messages,
      pageContext: body.pageContext,
      metadata: body.metadata,
    });
    return reply.send({ conversationId });
  });

  app.post('/conversations/:id/rate', async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = rateBodySchema.parse(request.body);
    const store = new MemoryStore();
    await store.rateConversation(id, body.rating, body.feedback);
    return reply.send({ success: true });
  });

  app.get('/knowledge', { preHandler: CAN_MANAGE_LEARNING }, async (request, reply) => {
    const knowledge = await prisma.assistantKnowledge.findMany({
      where: { tenantId: request.tenantId },
      orderBy: { useCount: 'desc' },
    });
    return reply.send({ data: knowledge });
  });

  app.post('/knowledge', { preHandler: CAN_ADMIN_LEARNING }, async (request, reply) => {
    const body = knowledgeBodySchema.parse(request.body);
    const knowledge = await prisma.assistantKnowledge.create({
      data: {
        tenantId: request.tenantId,
        question: body.question,
        answer: body.answer,
        category: body.category ?? 'faq',
        source: 'manual',
      },
    });
    return reply.send({ data: knowledge });
  });
}
