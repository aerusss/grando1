#!/usr/bin/env npx tsx
/**
 * Avalia uma sessão de simulação específica
 * Uso: npx tsx scripts/run-evaluation.ts --run=<id>
 */

import '../packages/config/src/index.js';
import { prisma } from '../packages/database/src/index.js';
import { ReportGenerator } from '../apps/api/src/modules/learning/analytics/report-generator.js';

const runId = process.argv.find((a) => a.startsWith('--run='))?.split('=')[1];

async function main() {
  if (!runId) {
    console.error('Informe --run=<simulationRunId>');
    process.exit(1);
  }

  const generator = new ReportGenerator();
  const report = await generator.generateForRun(runId);

  if (!report) {
    console.error('Run não encontrado');
    process.exit(1);
  }

  console.log(JSON.stringify(report, null, 2));
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
