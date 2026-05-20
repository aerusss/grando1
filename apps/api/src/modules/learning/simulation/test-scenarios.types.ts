export type ScenarioCategory =
  | 'navigation'
  | 'vehicle_search'
  | 'lead_creation'
  | 'lead_search'
  | 'financial'
  | 'dashboard'
  | 'ai_features'
  | 'edge_cases'
  | 'ambiguous'
  | 'multi_step'
  | 'portuguese_variations'
  | 'error_handling';

export interface TestScenario {
  id: string;
  category: ScenarioCategory;
  difficulty: 'easy' | 'medium' | 'hard' | 'edge';
  input: string;
  expectedTool?: string;
  expectedParams?: Record<string, string | number | boolean>;
  expectedBehavior: string;
  mustNotContain?: string[];
  mustBeInPortuguese: boolean;
  pageContext?: string;
}
