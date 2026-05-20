#!/usr/bin/env npx tsx
/**
 * AutoCRM — Simulação autônoma do assistente IA
 *
 * Uso:
 *   npx tsx scripts/run-simulation.ts
 *   npx tsx scripts/run-simulation.ts --category=navigation --max=50
 *   npx tsx scripts/run-simulation.ts --loop=3 --optimize
 */

import '../packages/config/src/index.js';
import { prisma } from '../packages/database/src/index.js';
import { SimulationRunner } from '../apps/api/src/modules/learning/simulation/simulation-runner.js';
import { PromptOptimizer } from '../apps/api/src/modules/learning/analytics/prompt-optimizer.js';
import type { ScenarioCategory } from '../apps/api/src/modules/learning/simulation/test-scenarios.types.js';
import { TEST_SCENARIOS } from '../apps/api/src/modules/learning/simulation/test-scenarios.js';

const args = process.argv.slice(2);
const category = args.find((a) => a.startsWith('--category='))?.split('=')[1] as
  | ScenarioCategory
  | undefined;
const max = parseInt(args.find((a) => a.startsWith('--max='))?.split('=')[1] ?? '0', 10);
const loop = parseInt(args.find((a) => a.startsWith('--loop='))?.split('=')[1] ?? '1', 10);
const shouldOptimize = args.includes('--optimize');
const shouldFull = args.includes('--full');

async function preflight(): Promise<void> {
  const key = process.env.ANTHROPIC_API_KEY?.trim() ?? '';
  if (!key || key.includes('...') || key.length < 20) {
    console.error('\n❌ ANTHROPIC_API_KEY inválida ou ausente no .env da raiz do projeto.');
    console.error('   Obtenha em https://console.anthropic.com e defina: ANTHROPIC_API_KEY=sk-ant-api03-...\n');
    process.exit(1);
  }

  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    console.error('\n❌ PostgreSQL não está acessível em localhost:5432.');
    console.error('   Sem Docker, use:  pnpm services:start');
    console.error('   Depois:           pnpm db:migrate\n');
    process.exit(1);
  }
}

async function main() {
  await preflight();
  const runner = new SimulationRunner();
  const optimizer = new PromptOptimizer();

  console.log('╔══════════════════════════════════════════════╗');
  console.log('║   AutoCRM — Aprendizagem Contínua (Simulação) ║');
  console.log('╚══════════════════════════════════════════════╝');
  console.log(`Cenários disponíveis: ${TEST_SCENARIOS.length}\n`);

  for (let iteration = 1; iteration <= loop; iteration++) {
    if (loop > 1) {
      console.log(`\n📍 ITERAÇÃO ${iteration} de ${loop}`);
      console.log('─'.repeat(50));
    }

    await runner.runFull({
      categories: category ? [category] : undefined,
      maxScenarios: shouldFull ? undefined : max || undefined,
      runName: `Iteração ${iteration} — ${new Date().toLocaleString('pt-BR')}`,
    });

    if (shouldOptimize) {
      console.log('\n🔧 Otimizando system prompt...');
      const priorityFix = await optimizer.optimizePromptAutomatically();
      console.log(`\n🎯 PRIORIDADE: ${priorityFix}`);
    }

    if (iteration < loop) {
      console.log('\n⏳ Aguardando 30s...');
      await new Promise((r) => setTimeout(r, 30000));
    }
  }

  if (loop > 1) {
    const allRuns = await prisma.simulationRun.findMany({
      orderBy: { createdAt: 'desc' },
      take: loop,
    });

    console.log('\n═══ PROGRESSO ═══');
    allRuns.reverse().forEach((run, i) => {
      console.log(`  Iteração ${i + 1}: ${(run.passRate ?? 0).toFixed(1)}% pass rate`);
    });
  }

  console.log('\n✅ Simulação concluída!');
  await prisma.$disconnect();
}

main().catch(async (error) => {
  console.error('Erro:', error);
  await prisma.$disconnect();
  process.exit(1);
});
