import { BASE_TEST_SCENARIOS } from './test-scenarios.base.js';
import {
  expandTestScenarios,
  getRandomScenarios as pickRandom,
  getScenariosByCategory as filterCategory,
  getScenariosByDifficulty as filterDifficulty,
} from './test-scenarios.expand.js';
import type { ScenarioCategory, TestScenario } from './test-scenarios.types.js';

export type { ScenarioCategory, TestScenario };

const expanded = expandTestScenarios();
const seen = new Set<string>();

/** 500+ cenários: base manual + expansão programática */
export const TEST_SCENARIOS = [...BASE_TEST_SCENARIOS, ...expanded].filter((s) => {
  if (seen.has(s.id)) return false;
  seen.add(s.id);
  return true;
});

export function getScenariosByCategory(category: ScenarioCategory): TestScenario[] {
  return filterCategory(category, TEST_SCENARIOS);
}

export function getScenariosByDifficulty(
  difficulty: TestScenario['difficulty'],
): TestScenario[] {
  return filterDifficulty(difficulty, TEST_SCENARIOS);
}

export function getRandomScenarios(count: number): TestScenario[] {
  return pickRandom(count, TEST_SCENARIOS);
}
