import { prisma, type Prisma } from '@autocrm/database';
import { logger } from '../../../shared/utils/logger.js';
import { PromptOptimizer } from '../analytics/prompt-optimizer.js';
import { ConversationSimulator } from './conversation-simulator.js';
import {
  TEST_SCENARIOS,
  getScenariosByCategory,
  type ScenarioCategory,
} from './test-scenarios.js';
import type { SimulationResult } from './conversation-simulator.js';

export interface RunOptions {
  categories?: ScenarioCategory[];
  maxScenarios?: number;
  parallel?: number;
  runName?: string;
}

interface ReportData {
  runName: string;
  passed: number;
  failed: number;
  warnings: number;
  passRate: number;
  avgResponseMs: number;
  avgTokens: number;
  avgScore: number;
  failuresByCategory: Record<string, number>;
  improvements: Awaited<ReturnType<PromptOptimizer['generateImprovements']>> | null;
  worstScenarios: SimulationResult[];
}

export class SimulationRunner {
  private simulator: ConversationSimulator;
  private optimizer: PromptOptimizer;

  constructor() {
    this.simulator = new ConversationSimulator();
    this.optimizer = new PromptOptimizer();
  }

  async runFull(options: RunOptions = {}): Promise<string> {
    const {
      categories,
      maxScenarios,
      parallel = 3,
      runName = `Run ${new Date().toISOString()}`,
    } = options;

    let scenarios = categories
      ? categories.flatMap((c) => getScenariosByCategory(c))
      : TEST_SCENARIOS;

    if (maxScenarios) {
      scenarios = scenarios.slice(0, maxScenarios);
    }

    logger.info(`Starting simulation: ${scenarios.length} scenarios`, { runName });
    console.log(`\n🚀 Iniciando simulação: ${scenarios.length} cenários`);
    console.log('─'.repeat(60));

    const results: SimulationResult[] = [];
    const batches: (typeof scenarios)[] = [];

    for (let i = 0; i < scenarios.length; i += parallel) {
      batches.push(scenarios.slice(i, i + parallel));
    }

    let completed = 0;
    for (const batch of batches) {
      const batchResults = await Promise.all(
        batch.map((scenario) => this.simulator.simulateScenario(scenario)),
      );
      results.push(...batchResults);
      completed += batch.length;

      if (completed % 10 === 0 || completed === scenarios.length) {
        const passedCount = results.filter((r) => r.status === 'passed').length;
        const pct = Math.round((completed / scenarios.length) * 100);
        console.log(`  [${pct}%] ${completed}/${scenarios.length} — ✅ ${passedCount} passaram`);
      }

      await new Promise((r) => setTimeout(r, 500));
    }

    const passed = results.filter((r) => r.status === 'passed').length;
    const failed = results.filter((r) => r.status === 'failed').length;
    const warnings = results.filter((r) => r.status === 'warning').length;
    const passRate = results.length > 0 ? (passed / results.length) * 100 : 0;
    const avgResponseMs = Math.round(
      results.reduce((s, r) => s + r.responseMs, 0) / Math.max(results.length, 1),
    );
    const avgTokens = Math.round(
      results.reduce((s, r) => s + r.tokenCount, 0) / Math.max(results.length, 1),
    );
    const avgScore = Math.round(
      results.reduce((s, r) => s + r.score, 0) / Math.max(results.length, 1),
    );

    const failuresByCategory = results
      .filter((r) => r.status !== 'passed')
      .reduce<Record<string, number>>((acc, r) => {
        acc[r.category] = (acc[r.category] ?? 0) + 1;
        return acc;
      }, {});

    console.log('\n🤖 Gerando sugestões de melhoria com Claude...');
    let improvements: ReportData['improvements'] = null;
    try {
      improvements = await this.optimizer.generateImprovements(results);
    } catch (err) {
      logger.warn('Failed to generate improvements', { err });
    }

    const run = await prisma.simulationRun.create({
      data: {
        name: runName,
        totalScenarios: scenarios.length,
        passed,
        failed,
        warnings,
        passRate,
        avgResponseMs,
        avgTokens,
        results: results as object,
        improvements: improvements as object | undefined,
        systemPromptVersion: '1.0',
      },
    });

    const scenarioMap = new Map(scenarios.map((s) => [s.id, s]));

    await prisma.simulationEvaluation.createMany({
      data: results.map((r) => {
        const scenario = scenarioMap.get(r.scenarioId);
        return {
          runId: run.id,
          scenarioId: r.scenarioId,
          category: r.category,
          input: r.input,
          expectedTool: scenario?.expectedTool ?? null,
          actualTool: r.toolCalled ?? null,
          toolMatch: scenario?.expectedTool
            ? r.toolCalled === scenario.expectedTool
            : null,
          expectedParams: scenario?.expectedParams ?? undefined,
          actualParams: (r.toolParams ?? undefined) as Prisma.InputJsonValue | undefined,
          responseQuality: r.score,
          responseMs: r.responseMs,
          tokenCount: r.tokenCount,
          status: r.status,
          failureReason: r.failureReason ?? null,
        };
      }),
    });

    this.printReport({
      runName,
      passed,
      failed,
      warnings,
      passRate,
      avgResponseMs,
      avgTokens,
      avgScore,
      failuresByCategory,
      improvements,
      worstScenarios: results
        .filter((r) => r.status === 'failed')
        .sort((a, b) => a.score - b.score)
        .slice(0, 5),
    });

    return run.id;
  }

  private printReport(data: ReportData): void {
    const {
      passed,
      failed,
      warnings,
      passRate,
      avgScore,
      failuresByCategory,
      improvements,
      worstScenarios,
    } = data;

    console.log('\n' + '═'.repeat(60));
    console.log('  RELATÓRIO DE SIMULAÇÃO — AutoCRM Assistant');
    console.log('═'.repeat(60));
    console.log('\n📊 RESULTADOS GERAIS:');
    console.log(`  ✅ Passou:    ${passed}`);
    console.log(`  ❌ Falhou:    ${failed}`);
    console.log(`  ⚠️  Warning:  ${warnings}`);
    console.log(`  📈 Pass rate: ${passRate.toFixed(1)}%`);
    console.log(`  ⭐ Score médio: ${avgScore}/100`);
    console.log(`  ⚡ Tempo médio: ${data.avgResponseMs}ms`);
    console.log(`  🔤 Tokens médios: ${data.avgTokens}`);

    if (Object.keys(failuresByCategory).length > 0) {
      console.log('\n❌ FALHAS POR CATEGORIA:');
      Object.entries(failuresByCategory)
        .sort(([, a], [, b]) => b - a)
        .forEach(([cat, count]) => {
          console.log(`  ${cat}: ${count} falha(s)`);
        });
    }

    if (worstScenarios.length > 0) {
      console.log('\n🔴 PIORES CENÁRIOS:');
      worstScenarios.forEach((s) => {
        console.log(`  [${s.scenarioId}] Score ${s.score}: "${s.input.substring(0, 50)}..."`);
        if (s.failureReason) console.log(`         → ${s.failureReason}`);
      });
    }

    if (improvements?.suggestions?.length) {
      console.log('\n💡 SUGESTÕES DE MELHORIA:');
      improvements.suggestions.forEach((s, i) => {
        console.log(`  ${i + 1}. ${s}`);
      });
    }

    console.log('\n' + '═'.repeat(60));
    const status =
      passRate >= 90 ? '🟢 EXCELENTE' : passRate >= 75 ? '🟡 BOM' : '🔴 PRECISA MELHORAR';
    console.log(`  STATUS GERAL: ${status}`);
    console.log('═'.repeat(60) + '\n');
  }
}
