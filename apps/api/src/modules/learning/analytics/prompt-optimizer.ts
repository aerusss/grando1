import { generateObject } from 'ai';
import { z } from 'zod';
import { prisma } from '@autocrm/database';
import { claudeSonnet } from '../../../config/ai.js';
import { buildSystemPrompt } from '../../assistant/assistant.service.js';
import { logger } from '../../../shared/utils/logger.js';
import type { SimulationResult } from '../simulation/conversation-simulator.js';

const ImprovementSchema = z.object({
  overallAssessment: z.string(),
  criticalIssues: z.array(z.string()),
  suggestions: z.array(z.string()),
  newPromptSections: z.array(
    z.object({
      section: z.string(),
      content: z.string(),
    }),
  ),
  priorityFix: z.string(),
});

const OptimizedPromptSchema = z.object({
  optimizedPrompt: z.string(),
});

export type ImprovementReport = z.infer<typeof ImprovementSchema>;

export class PromptOptimizer {
  async generateImprovements(results: SimulationResult[]): Promise<ImprovementReport> {
    const failedScenarios = results.filter((r) => r.status !== 'passed').slice(0, 20);

    const { object } = await generateObject({
      model: claudeSonnet,
      schema: ImprovementSchema,
      messages: [
        {
          role: 'user',
          content: `
Você é especialista em prompt engineering para assistentes de IA.
Analise os resultados de simulação do AutoAssistente (AutoCRM — lojas de veículos).

CENÁRIOS QUE FALHARAM (${failedScenarios.length} de ${results.length}):
${failedScenarios
  .map(
    (r) => `
- Input: "${r.input}"
  Status: ${r.status}
  Tool chamada: ${r.toolCalled ?? 'nenhuma'}
  Motivo: ${r.failureReason ?? 'sem detalhes'}
  Score: ${r.score}/100`,
  )
  .join('')}

SYSTEM PROMPT ATUAL:
${buildSystemPrompt({
  tenantId: 'sim',
  userName: 'Usuário',
  userRole: 'ADMIN',
})}

Sugira melhorias específicas em português para o system prompt.
`,
        },
      ],
    });

    return object;
  }

  async optimizePromptAutomatically(): Promise<string> {
    const lastRun = await prisma.simulationRun.findFirst({
      orderBy: { createdAt: 'desc' },
    });

    if (!lastRun?.results) {
      throw new Error('Nenhuma simulação anterior encontrada. Rode a simulação primeiro.');
    }

    const results = lastRun.results as unknown as SimulationResult[];
    const improvements = await this.generateImprovements(results);

    const { object: promptResult } = await generateObject({
      model: claudeSonnet,
      schema: OptimizedPromptSchema,
      messages: [
        {
          role: 'user',
          content: `
Reescreva o system prompt do AutoAssistente incorporando as melhorias.

PROMPT ATUAL:
${buildSystemPrompt({ tenantId: 'sim', userName: 'Usuário', userRole: 'ADMIN' })}

CRÍTICOS:
${improvements.criticalIssues.map((i) => `- ${i}`).join('\n')}

MELHORIAS:
${improvements.suggestions.map((s) => `- ${s}`).join('\n')}

NOVAS SEÇÕES:
${improvements.newPromptSections.map((s) => `## ${s.section}\n${s.content}`).join('\n\n')}

Mantenha português brasileiro e estrutura clara.
`,
        },
      ],
    });

    const lastVersion = await prisma.promptVersion.findFirst({
      orderBy: { createdAt: 'desc' },
    });

    const versionNumber = lastVersion ? parseFloat(lastVersion.version) + 0.1 : 1.0;

    await prisma.promptVersion.create({
      data: {
        version: versionNumber.toFixed(1),
        systemPrompt: promptResult.optimizedPrompt,
        passRate: lastRun.passRate,
        notes: improvements.overallAssessment,
        isActive: false,
      },
    });

    logger.info(`New prompt version created: v${versionNumber.toFixed(1)}`);

    return improvements.priorityFix;
  }
}
