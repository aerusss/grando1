import { prisma } from '@autocrm/database';

export interface QualityMetrics {
  totalRuns: number;
  latestPassRate: number | null;
  avgPassRate: number | null;
  totalEvaluations: number;
  failedByCategory: Record<string, number>;
}

export class QualityTracker {
  async getMetrics(): Promise<QualityMetrics> {
    const runs = await prisma.simulationRun.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: { passRate: true },
    });

    const latest = runs[0]?.passRate ?? null;
    const rates = runs.map((r) => r.passRate).filter((r): r is number => r != null);
    const avgPassRate =
      rates.length > 0 ? rates.reduce((a, b) => a + b, 0) / rates.length : null;

    const failed = await prisma.simulationEvaluation.groupBy({
      by: ['category'],
      where: { status: { in: ['failed', 'warning'] } },
      _count: true,
    });

    const failedByCategory = failed.reduce<Record<string, number>>((acc, row) => {
      acc[row.category] = row._count;
      return acc;
    }, {});

    const totalEvaluations = await prisma.simulationEvaluation.count();

    return {
      totalRuns: runs.length,
      latestPassRate: latest,
      avgPassRate,
      totalEvaluations,
      failedByCategory,
    };
  }
}
