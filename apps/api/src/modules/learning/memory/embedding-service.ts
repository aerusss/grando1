const EMBEDDING_DIM = 1536;

export class EmbeddingService {
  async generateEmbedding(text: string): Promise<number[]> {
    const voyageKey = process.env.VOYAGE_API_KEY;

    if (voyageKey) {
      try {
        const response = await fetch('https://api.voyageai.com/v1/embeddings', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${voyageKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'voyage-2',
            input: text.slice(0, 8000),
          }),
        });

        if (response.ok) {
          const data = (await response.json()) as {
            data?: Array<{ embedding: number[] }>;
          };
          const vec = data.data?.[0]?.embedding;
          if (vec?.length) return this.normalize(vec);
        }
      } catch {
        // fallback below
      }
    }

    return this.simpleEmbedding(text);
  }

  /** Fallback when Voyage/pgvector unavailable — keyword-based vector */
  private simpleEmbedding(text: string): number[] {
    const embedding = new Array<number>(EMBEDDING_DIM).fill(0);
    const normalized = text.toLowerCase();

    const features = [
      ['lead', 'cliente', 'contato', 'nome', 'telefone'],
      ['veículo', 'carro', 'moto', 'honda', 'toyota', 'flex', 'diesel'],
      ['financeiro', 'dinheiro', 'preço', 'custo', 'receita', 'despesa'],
      ['navegar', 'ir', 'abrir', 'mostrar', 'ver'],
      ['buscar', 'procurar', 'encontrar', 'qual', 'quais'],
      ['criar', 'cadastrar', 'adicionar', 'novo', 'nova'],
    ];

    features.forEach((group, groupIdx) => {
      group.forEach((word, wordIdx) => {
        if (normalized.includes(word)) {
          const idx = (groupIdx * 256 + wordIdx * 42) % EMBEDDING_DIM;
          embedding[idx] = 1.0;
        }
      });
    });

    return this.normalize(embedding);
  }

  private normalize(vec: number[]): number[] {
    const magnitude = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
    const out = vec.map((v) => v / magnitude);
    while (out.length < EMBEDDING_DIM) out.push(0);
    return out.slice(0, EMBEDDING_DIM);
  }

  formatForPgVector(embedding: number[]): string {
    return `[${embedding.join(',')}]`;
  }
}
