import { randomUUID } from 'node:crypto';
import { prisma } from '@autocrm/database';
import { logger } from '../../../shared/utils/logger.js';
import { EmbeddingService } from './embedding-service.js';

interface ConversationMessage {
  role: string;
  content: string;
}

export class MemoryStore {
  private embeddingService = new EmbeddingService();

  async saveConversation(params: {
    tenantId: string;
    userId?: string;
    sessionId: string;
    messages: ConversationMessage[];
    pageContext?: object;
    metadata?: object;
  }): Promise<string> {
    const { tenantId, userId, sessionId, messages, pageContext, metadata } = params;

    const conversation = await prisma.assistantConversation.create({
      data: {
        tenantId,
        userId,
        sessionId,
        messages: messages as object,
        pageContext: pageContext as object | undefined,
        metadata: metadata as object | undefined,
      },
    });

    const textToEmbed = messages
      .map((m) => `${m.role}: ${m.content}`)
      .join('\n')
      .substring(0, 2000);

    try {
      const embedding = await this.embeddingService.generateEmbedding(textToEmbed);
      const vectorStr = this.embeddingService.formatForPgVector(embedding);

      await prisma.$executeRawUnsafe(
        `INSERT INTO conversation_embeddings (id, "conversationId", "tenantId", content, embedding, "embeddingModel", "createdAt")
         VALUES ($1, $2, $3, $4, $5::vector, $6, NOW())`,
        randomUUID(),
        conversation.id,
        tenantId,
        textToEmbed,
        vectorStr,
        'text-embedding-3-small',
      );
    } catch (error) {
      logger.warn('Failed to save conversation embedding (pgvector may be unavailable)', {
        conversationId: conversation.id,
        error: error instanceof Error ? error.message : error,
      });
    }

    return conversation.id;
  }

  async findSimilarConversations(params: {
    tenantId: string;
    query: string;
    limit?: number;
    minSimilarity?: number;
  }): Promise<Array<{ content: string; similarity: number }>> {
    const { tenantId, query, limit = 5, minSimilarity = 0.7 } = params;

    try {
      const embedding = await this.embeddingService.generateEmbedding(query);
      const vectorStr = this.embeddingService.formatForPgVector(embedding);

      const results = await prisma.$queryRawUnsafe<
        Array<{ content: string; similarity: number }>
      >(
        `SELECT
          ce.content,
          (1 - (ce.embedding <=> $1::vector))::float AS similarity
        FROM conversation_embeddings ce
        WHERE ce."tenantId" = $2
          AND ce.embedding IS NOT NULL
          AND (1 - (ce.embedding <=> $1::vector)) > $3
        ORDER BY ce.embedding <=> $1::vector
        LIMIT $4`,
        vectorStr,
        tenantId,
        minSimilarity,
        limit,
      );

      return results;
    } catch (error) {
      logger.warn('Vector search failed', {
        error: error instanceof Error ? error.message : error,
      });
      return [];
    }
  }

  async rateConversation(
    conversationId: string,
    rating: number,
    feedback?: string,
  ): Promise<void> {
    await prisma.assistantConversation.update({
      where: { id: conversationId },
      data: { rating, feedback },
    });

    if (rating <= 2 && feedback) {
      const conversation = await prisma.assistantConversation.findUnique({
        where: { id: conversationId },
        select: { tenantId: true, messages: true },
      });

      if (conversation) {
        const msgs = conversation.messages as unknown as ConversationMessage[];
        const firstUser = msgs.find((m) => m.role === 'user')?.content ?? '';

        await prisma.assistantKnowledge.create({
          data: {
            tenantId: conversation.tenantId,
            category: 'correction',
            question: firstUser,
            answer: feedback,
            source: 'user_feedback',
          },
        });
      }
    }
  }
}
