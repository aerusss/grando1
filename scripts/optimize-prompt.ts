#!/usr/bin/env npx tsx
/**
 * Otimiza o system prompt com base na última simulação
 * Uso: npx tsx scripts/optimize-prompt.ts
 */

import '../packages/config/src/index.js';
import { prisma } from '../packages/database/src/index.js';
import { PromptOptimizer } from '../apps/api/src/modules/learning/analytics/prompt-optimizer.js';

async function main() {
  const optimizer = new PromptOptimizer();
  const priority = await optimizer.optimizePromptAutomatically();
  console.log('✅ Nova versão de prompt criada (inativa até ativação manual).');
  console.log(`Prioridade: ${priority}`);
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
