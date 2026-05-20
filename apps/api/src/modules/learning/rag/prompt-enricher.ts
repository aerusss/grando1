import { prisma } from '@autocrm/database';
import { buildSystemPrompt } from '../../assistant/assistant.service.js';
import type { AssistantPageContext } from '../../assistant/assistant.types.js';
import { ContextBuilder } from './context-builder.js';
import { MemoryRetriever } from '../memory/memory-retriever.js';

export class PromptEnricher {
  private contextBuilder = new ContextBuilder();
  private memoryRetriever = new MemoryRetriever();

  async buildEnrichedPrompt(params: {
    tenantId: string;
    userName: string;
    userRole: string;
    pageContext?: AssistantPageContext;
    currentMessage: string;
  }): Promise<string> {
    const { tenantId, userName, userRole, pageContext, currentMessage } = params;

    const activeVersion = await prisma.promptVersion.findFirst({
      where: { isActive: true },
      orderBy: { createdAt: 'desc' },
    });

    const basePrompt = activeVersion
      ? activeVersion.systemPrompt
      : buildSystemPrompt({ tenantId, userName, userRole, pageContext });

    const [ragContext, relevantMemories] = await Promise.all([
      this.contextBuilder.buildContextForTenant(tenantId),
      this.memoryRetriever.findRelevantMemories(tenantId, currentMessage),
    ]);

    return `${basePrompt}

---
## DADOS ATUAIS DO NEGÓCIO (atualizado agora)

${ragContext.stockSummary}

${ragContext.leadsSummary}

${ragContext.financeSummary}

${ragContext.recentAlerts}

${ragContext.tenantKnowledge ? `${ragContext.tenantKnowledge}\n` : ''}${relevantMemories ? `## CONTEXTO DE CONVERSAS ANTERIORES:\n${relevantMemories}\n` : ''}---

Use os dados acima para respostas precisas. Não invente números fora deste contexto.
`;
  }
}
