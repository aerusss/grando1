import type { TestScenario } from './test-scenarios.types.js';

export interface EvaluationInput {
  scenario: TestScenario;
  response: string;
  toolCalled?: string;
  toolParams?: Record<string, unknown>;
  responseMs: number;
}

export interface EvaluationResult {
  status: 'passed' | 'failed' | 'warning';
  failureReason?: string;
  score: number;
  languageCorrect: boolean;
  toolMatch: boolean | null;
  paramsMatch: boolean | null;
}

export function evaluateSimulationResult(input: EvaluationInput): EvaluationResult {
  const { scenario, response, toolCalled, toolParams, responseMs } = input;
  const issues: string[] = [];
  let score = 100;

  if (scenario.expectedTool) {
    if (!toolCalled) {
      issues.push(`Esperava tool "${scenario.expectedTool}" mas nenhuma tool foi chamada`);
      score -= 40;
    } else if (toolCalled !== scenario.expectedTool) {
      issues.push(`Esperava "${scenario.expectedTool}", chamou "${toolCalled}"`);
      score -= 30;
    }
  }

  if (scenario.expectedParams && toolParams) {
    for (const [key, expectedValue] of Object.entries(scenario.expectedParams)) {
      const actualValue = toolParams[key];
      if (actualValue === undefined) {
        issues.push(`Parâmetro "${key}" não foi passado para a tool`);
        score -= 10;
      } else if (
        String(actualValue).toLowerCase() !== String(expectedValue).toLowerCase()
      ) {
        issues.push(
          `Parâmetro "${key}": esperava "${expectedValue}", recebeu "${String(actualValue)}"`,
        );
        score -= 10;
      }
    }
  } else if (scenario.expectedParams && !toolParams && scenario.expectedTool) {
    issues.push('Parâmetros esperados não foram fornecidos pela tool');
    score -= 15;
  }

  let languageCorrect = true;
  if (scenario.mustBeInPortuguese) {
    const englishWords = [
      'the', 'is', 'are', 'was', 'were', 'have', 'has', 'will', 'can', 'would', 'hello', 'hi',
    ];
    const responseWords = response.toLowerCase().split(/\s+/);
    const englishCount = englishWords.filter((w) => responseWords.includes(w)).length;
    if (englishCount > 2) {
      issues.push(`Resposta parece conter inglês (${englishCount} palavras detectadas)`);
      score -= 20;
      languageCorrect = false;
    }
  }

  if (scenario.mustNotContain) {
    for (const forbidden of scenario.mustNotContain) {
      if (response.toLowerCase().includes(forbidden.toLowerCase())) {
        issues.push(`Resposta contém conteúdo proibido: "${forbidden}"`);
        score -= 20;
      }
    }
  }

  if (response.length < 10 && !toolCalled) {
    issues.push('Resposta muito curta ou vazia');
    score -= 30;
  }

  if (responseMs > 10000) {
    issues.push(`Resposta muito lenta: ${responseMs}ms`);
    score -= 5;
  }

  score = Math.max(0, score);

  const toolMatch =
    scenario.expectedTool === undefined
      ? null
      : toolCalled === scenario.expectedTool;

  let paramsMatch: boolean | null = null;
  if (scenario.expectedParams && toolParams) {
    paramsMatch = Object.entries(scenario.expectedParams).every(([key, expected]) => {
      const actual = toolParams[key];
      return (
        actual !== undefined &&
        String(actual).toLowerCase() === String(expected).toLowerCase()
      );
    });
  }

  if (score >= 80) {
    return {
      status: 'passed',
      score,
      languageCorrect,
      toolMatch,
      paramsMatch,
    };
  }
  if (score >= 50) {
    return {
      status: 'warning',
      failureReason: issues.join('; '),
      score,
      languageCorrect,
      toolMatch,
      paramsMatch,
    };
  }
  return {
    status: 'failed',
    failureReason: issues.join('; '),
    score,
    languageCorrect,
    toolMatch,
    paramsMatch,
  };
}
