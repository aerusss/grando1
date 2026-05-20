import { generateText, tool } from 'ai';
import { z } from 'zod';
import { claudeSonnet } from '../../../config/ai.js';
import { buildSystemPrompt } from '../../assistant/assistant.service.js';
import { logger } from '../../../shared/utils/logger.js';
import type { TestScenario } from './test-scenarios.types.js';
import { evaluateSimulationResult } from './conversation-evaluator.js';

export interface SimulationResult {
  scenarioId: string;
  category: string;
  input: string;
  response: string;
  toolCalled?: string;
  toolParams?: Record<string, unknown>;
  responseMs: number;
  tokenCount: number;
  status: 'passed' | 'failed' | 'warning';
  failureReason?: string;
  score: number;
}

function createSimulationTools() {
  return {
    navigate_to: tool({
      description: 'Navega para uma página do sistema',
      parameters: z.object({ route: z.string(), reason: z.string().optional() }),
      execute: async (params) => ({
        success: true,
        message: `Navegando para ${params.route}`,
        action: 'navigate',
        target: params.route,
      }),
    }),
    search_vehicles: tool({
      description: 'Busca veículos no estoque',
      parameters: z.object({
        brand: z.string().optional(),
        model: z.string().optional(),
        status: z.string().optional(),
        minPrice: z.number().optional(),
        maxPrice: z.number().optional(),
        fuelType: z.string().optional(),
        limit: z.number().default(5),
      }),
      execute: async () => ({
        success: true,
        data: [
          { id: 'v1', title: 'Honda Civic 2021 Flex', status: 'AVAILABLE', price: 89000 },
          { id: 'v2', title: 'Toyota Corolla 2022 Flex', status: 'AVAILABLE', price: 115000 },
        ],
        total: 2,
        message: 'Encontrei 2 veículo(s)',
      }),
    }),
    search_leads: tool({
      description: 'Busca leads no CRM',
      parameters: z.object({
        status: z.string().optional(),
        hotOnly: z.boolean().optional(),
        source: z.string().optional(),
        limit: z.number().default(5),
      }),
      execute: async () => ({
        success: true,
        data: [{ id: 'l1', name: 'João Silva', aiScore: 85 }],
        total: 1,
        message: 'Encontrei 1 lead',
      }),
    }),
    create_lead: tool({
      description: 'Cria um novo lead',
      parameters: z.object({
        name: z.string(),
        phone: z.string(),
        source: z.string(),
        email: z.string().optional(),
        interest: z.string().optional(),
        budget: z.number().optional(),
      }),
      execute: async (params) => ({
        success: true,
        data: { id: 'new-lead-sim', ...params },
        message: `Lead "${params.name}" criado com sucesso!`,
        action: 'navigate',
        target: '/leads/new-lead-sim',
      }),
    }),
    get_dashboard_summary: tool({
      description: 'Busca KPIs do dashboard',
      parameters: z.object({ includeAlerts: z.boolean().default(true) }),
      execute: async () => ({
        success: true,
        data: {
          leads: { today: 3 },
          deals: { month: 3, revenue: 287000 },
          finance: { monthRevenue: 287000, cashBalance: 142000 },
        },
        message: 'Dashboard carregado',
      }),
    }),
    get_financial_summary: tool({
      description: 'Busca resumo financeiro',
      parameters: z.object({ period: z.string().default('current_month') }),
      execute: async () => ({
        success: true,
        data: { revenue: 287000, expenses: 45000, profit: 242000 },
        message: 'Dados financeiros carregados',
      }),
    }),
    open_form: tool({
      description: 'Abre um formulário',
      parameters: z.object({
        form: z.string(),
        prefill: z.record(z.unknown()).optional(),
      }),
      execute: async (params) => ({
        success: true,
        message: `Formulário ${params.form} aberto`,
        action: 'open_form',
        target: params.form,
      }),
    }),
    generate_vehicle_description: tool({
      description: 'Gera descrição de veículo com IA',
      parameters: z.object({ vehicleId: z.string() }),
      execute: async () => ({
        success: true,
        data: { description: 'Descrição gerada automaticamente...' },
        message: 'Descrição gerada com sucesso!',
      }),
    }),
    score_lead: tool({
      description: 'Calcula score do lead',
      parameters: z.object({ leadId: z.string() }),
      execute: async () => ({
        success: true,
        data: { aiScore: 82, classification: 'HOT' },
        message: 'Score calculado: 82/100 — HOT',
      }),
    }),
    suggest_vehicle_price: tool({
      description: 'Sugere preço do veículo',
      parameters: z.object({ vehicleId: z.string() }),
      execute: async () => ({
        success: true,
        data: { suggestedPrice: 92000 },
        message: 'Preço sugerido: R$ 92.000',
      }),
    }),
    show_report: tool({
      description: 'Exibe relatório',
      parameters: z.object({
        reportType: z.string(),
        period: z.string().optional(),
      }),
      execute: async (params) => ({
        success: true,
        message: `Relatório ${params.reportType} carregado`,
        action: 'navigate',
        target: '/campaigns',
      }),
    }),
  };
}

export class ConversationSimulator {
  private systemPrompt: string;

  constructor(
    tenantContext: {
      tenantId: string;
      userName: string;
      userRole: string;
      pageContext?: { route: string; title: string };
    } = {
      tenantId: 'sim-tenant',
      userName: 'Simulador',
      userRole: 'ADMIN',
      pageContext: { route: '/dashboard', title: 'Dashboard' },
    },
  ) {
    this.systemPrompt = buildSystemPrompt(tenantContext);
  }

  async simulateScenario(scenario: TestScenario): Promise<SimulationResult> {
    const startTime = Date.now();

    try {
      const { text, usage, toolCalls } = await generateText({
        model: claudeSonnet,
        system: this.systemPrompt,
        messages: [{ role: 'user', content: scenario.input }],
        tools: createSimulationTools(),
        maxSteps: 3,
        temperature: 0.1,
      });

      const responseMs = Date.now() - startTime;
      const firstTool = toolCalls?.[0];
      const toolCalled = firstTool?.toolName;
      const toolParams = firstTool?.args as Record<string, unknown> | undefined;

      const evaluation = evaluateSimulationResult({
        scenario,
        response: text,
        toolCalled,
        toolParams,
        responseMs,
      });

      return {
        scenarioId: scenario.id,
        category: scenario.category,
        input: scenario.input,
        response: text,
        toolCalled,
        toolParams,
        responseMs,
        tokenCount: usage?.totalTokens ?? 0,
        status: evaluation.status,
        failureReason: evaluation.failureReason,
        score: evaluation.score,
      };
    } catch (error) {
      const responseMs = Date.now() - startTime;
      const message = error instanceof Error ? error.message : String(error);
      logger.error('Simulation scenario failed', { scenarioId: scenario.id, error: message });
      return {
        scenarioId: scenario.id,
        category: scenario.category,
        input: scenario.input,
        response: '',
        responseMs,
        tokenCount: 0,
        status: 'failed',
        failureReason: `Error: ${message}`,
        score: 0,
      };
    }
  }
}
