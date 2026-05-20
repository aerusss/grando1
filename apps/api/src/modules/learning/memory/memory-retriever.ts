import { MemoryStore } from './memory-store.js';

export class MemoryRetriever {
  private store = new MemoryStore();

  async findRelevantMemories(tenantId: string, currentMessage: string): Promise<string> {
    const similar = await this.store.findSimilarConversations({
      tenantId,
      query: currentMessage,
      limit: 3,
      minSimilarity: 0.75,
    });

    if (similar.length === 0) return '';

    return similar
      .map(
        (s, i) =>
          `[Conversa similar ${i + 1} — ${Math.round(s.similarity * 100)}%]:\n${s.content.substring(0, 300)}...`,
      )
      .join('\n\n');
  }
}
