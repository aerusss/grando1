import { prisma } from '@autocrm/database';

export interface LearningReport {
  runId: string;
  name: string;
  passRate: number | null;
  passed: number;
  failed: number;
  warnings: number;
  topFailures: Array<{
    scenarioId: string;
    category: string;
    failureReason: string | null;
    score: number | null;
  }>;
  improvements: unknown;
}

export class ReportGenerator {
  async generateForRun(runId: string): Promise<LearningReport | null> {
    const run = await prisma.simulationRun.findUnique({
      where: { id: runId },
      include: {
        evaluations: {
          where: { status: { in: ['failed', 'warning'] } },
          orderBy: { responseQuality: 'asc' },
          take: 10,
        },
      },
    });

    if (!run) return null;

    return {
      runId: run.id,
      name: run.name,
      passRate: run.passRate,
      passed: run.passed,
      failed: run.failed,
      warnings: run.warnings,
      topFailures: run.evaluations.map((e) => ({
        scenarioId: e.scenarioId,
        category: e.category,
        failureReason: e.failureReason,
        score: e.responseQuality,
      })),
      improvements: run.improvements,
    };
  }
}
