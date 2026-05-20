import { tool } from 'ai';
import { z } from 'zod';
import { prisma } from '@autocrm/database';
import { dashboardService } from '../dashboard/dashboard.service.js';
import { leadService } from '../leads/lead.service.js';
import { vehicleService } from '../vehicles/vehicle.service.js';
import { aiService } from '../ai/ai.service.js';
import { financeService } from '../finance/finance.service.js';
import { isLeadDuplicate } from '../../shared/business/lead.business.js';
import { leadSourceEnum } from '../leads/lead.schema.js';
import type { ToolResultPayload } from './assistant.types.js';

interface ToolContext {
  tenantId: string;
  userId: string;
  ip?: string;
  ua?: string;
}

function ok(
  message: string,
  extra?: Partial<ToolResultPayload>,
): ToolResultPayload {
  return { success: true, message, ...extra };
}

function fail(message: string): ToolResultPayload {
  return { success: false, message };
}

export function createAssistantTools(ctx: ToolContext) {
  const actor = { userId: ctx.userId, tenantId: ctx.tenantId, ip: ctx.ip, ua: ctx.ua };

  return {
    navigate_to: tool({
      description:
        'Indica navegação para uma página do AutoCRM. O frontend executa a navegação automaticamente.',
      parameters: z.object({
        route: z.enum([
          '/',
          '/dashboard',
          '/vehicles',
          '/leads',
          '/customers',
          '/deals',
          '/finance',
          '/campaigns',
          '/automations',
          '/settings',
          '/pipeline',
        ]),
        reason: z.string().describe('Motivo em pt-BR'),
      }),
      execute: async ({ route, reason }) =>
        ok(`Navegando para ${route}. ${reason}`, {
          action: 'navigate',
          target: route === '/dashboard' ? '/' : route,
        }),
    }),

    search_vehicles: tool({
      description: 'Busca veículos no estoque por marca, modelo, status, preço, combustível.',
      parameters: z.object({
        brand: z.string().optional(),
        model: z.string().optional(),
        status: z
          .enum(['AVAILABLE', 'RESERVED', 'SOLD', 'PREPARATION', 'CONSIGNMENT'])
          .optional(),
        minPrice: z.number().optional(),
        maxPrice: z.number().optional(),
        fuelType: z
          .enum(['FLEX', 'GASOLINE', 'DIESEL', 'ELECTRIC', 'HYBRID', 'ETHANOL', 'GNV'])
          .optional(),
        limit: z.number().int().min(1).max(20).default(5),
      }),
      execute: async (params) => {
        try {
          const { items, total } = await vehicleService.list(ctx.tenantId, {
            page: 1,
            pageSize: params.limit,
            brand: params.brand,
            model: params.model,
            status: params.status,
            minPrice: params.minPrice,
            maxPrice: params.maxPrice,
            fuelType: params.fuelType,
            sortBy: 'createdAt',
            sortOrder: 'desc',
          });
          const data = items.map((v) => ({
            id: v.id,
            title: `${v.brand} ${v.model} ${v.year}`,
            status: v.status,
            price: Number(v.salePrice),
            mileage: v.mileage,
            daysInStock: v.daysInStock,
            margin: v.margin != null ? Number(v.margin) : null,
          }));
          return ok(`Encontrei ${total} veículo(s).`, { action: 'show_data', data, target: String(total) });
        } catch {
          return fail('Não consegui buscar os veículos.');
        }
      },
    }),

    search_leads: tool({
      description: 'Busca leads por status, classificação IA, origem ou texto.',
      parameters: z.object({
        status: z
          .enum([
            'NEW',
            'CONTACTED',
            'QUALIFIED',
            'NEGOTIATING',
            'PROPOSAL_SENT',
            'WON',
            'LOST',
          ])
          .optional(),
        hotOnly: z.boolean().optional().describe('Se true, apenas leads HOT'),
        source: z.string().optional(),
        search: z.string().optional(),
        limit: z.number().int().min(1).max(20).default(5),
      }),
      execute: async (params) => {
        try {
          const { items } = await leadService.list(
            ctx.tenantId,
            {
              page: 1,
              pageSize: params.limit,
              status: params.status,
              source: params.source as never,
              search: params.search,
              sortBy: 'updatedAt',
              sortOrder: 'desc',
            },
            ctx.userId,
          );
          let filtered = items;
          if (params.hotOnly) {
            filtered = items.filter((l) => (l.aiScore ?? 0) >= 70);
          }
          const data = filtered.map((l) => ({
            id: l.id,
            name: l.name,
            phone: l.phone,
            status: l.status,
            source: l.source,
            score: l.aiScore,
            classification:
              (l.aiScore ?? 0) >= 70 ? 'HOT' : (l.aiScore ?? 0) >= 40 ? 'WARM' : 'COLD',
          }));
          return ok(`Encontrei ${data.length} lead(s) relevante(s).`, { action: 'show_data', data });
        } catch {
          return fail('Não consegui buscar os leads.');
        }
      },
    }),

    get_dashboard_summary: tool({
      description: 'Resumo do negócio: estoque, leads, vendas, financeiro e alertas.',
      parameters: z.object({
        includeAlerts: z.boolean().default(true),
      }),
      execute: async () => {
        try {
          const data = await dashboardService.overview(ctx.tenantId);
          return ok('Dashboard carregado.', { action: 'show_data', data });
        } catch {
          return fail('Não consegui carregar o dashboard.');
        }
      },
    }),

    get_vehicle_detail: tool({
      description: 'Detalhes completos de um veículo incluindo lucro.',
      parameters: z.object({
        vehicleId: z.string(),
      }),
      execute: async ({ vehicleId }) => {
        try {
          const [vehicle, profit] = await Promise.all([
            vehicleService.getById(ctx.tenantId, vehicleId),
            vehicleService.profit(ctx.tenantId, vehicleId),
          ]);
          return ok(`Detalhes do ${vehicle.brand} ${vehicle.model}.`, {
            action: 'show_data',
            data: { vehicle, profit },
          });
        } catch {
          return fail('Veículo não encontrado.');
        }
      },
    }),

    get_lead_detail: tool({
      description: 'Detalhes de um lead específico.',
      parameters: z.object({
        leadId: z.string(),
      }),
      execute: async ({ leadId }) => {
        try {
          const lead = await leadService.getById(ctx.tenantId, leadId);
          return ok(`Lead ${lead.name} carregado.`, { action: 'show_data', data: lead });
        } catch {
          return fail('Lead não encontrado.');
        }
      },
    }),

    create_lead: tool({
      description:
        'Cria um lead. Confirme nome e telefone com o usuário antes. Verifique duplicata se possível.',
      parameters: z.object({
        name: z.string(),
        phone: z.string(),
        email: z.string().optional(),
        source: leadSourceEnum,
        interest: z.string().optional(),
        budget: z.number().optional(),
        notes: z.string().optional(),
      }),
      execute: async (params) => {
        try {
          const dup = await prisma.lead.findFirst({
            where: {
              tenantId: ctx.tenantId,
              phone: { contains: params.phone.replace(/\D/g, '').slice(-8) },
              createdAt: { gte: new Date(Date.now() - 30 * 86400000) },
            },
            select: { id: true, name: true, status: true },
          });
          if (dup) {
            return ok(`Lead similar já existe: ${dup.name} (${dup.status}). ID: ${dup.id}`, {
              action: 'navigate',
              target: `/leads/${dup.id}`,
              data: dup,
            });
          }

          const created = await leadService.create(actor, {
            name: params.name,
            phone: params.phone,
            email: params.email,
            source: params.source,
            interest: params.interest,
            budget: params.budget !== undefined ? String(params.budget) : undefined,
            notes: params.notes,
            autoAssign: true,
          });

          return ok(`Lead "${params.name}" criado com sucesso!`, {
            action: 'navigate',
            target: `/leads/${created.id}`,
            data: { id: created.id, name: created.name },
          });
        } catch (e) {
          return fail(e instanceof Error ? e.message : 'Erro ao criar lead.');
        }
      },
    }),

    open_form: tool({
      description: 'Abre um formulário no app (novo veículo, lead, cliente, etc.).',
      parameters: z.object({
        form: z.enum([
          'new-vehicle',
          'new-lead',
          'new-customer',
          'new-transaction',
          'new-interaction',
        ]),
        prefill: z.record(z.unknown()).optional(),
      }),
      execute: async ({ form, prefill }) =>
        ok(`Formulário "${form}" será aberto.`, {
          action: 'open_form',
          target: form,
          data: prefill,
        }),
    }),

    get_financial_summary: tool({
      description: 'Resumo financeiro: receitas, despesas e fluxo.',
      parameters: z.object({
        period: z
          .enum(['current_month', 'last_month', 'current_year'])
          .default('current_month'),
      }),
      execute: async () => {
        try {
          const now = new Date();
          const from = new Date(now.getFullYear(), now.getMonth(), 1);
          const to = now;
          const [overview, cashflow, dre] = await Promise.all([
            dashboardService.overview(ctx.tenantId),
            financeService.cashflow(ctx.tenantId, { from, to }),
            financeService.dre(ctx.tenantId, { year: now.getFullYear() }),
          ]);
          return ok('Dados financeiros carregados.', {
            action: 'show_data',
            data: { overview: overview.finance, cashflow, dre },
          });
        } catch {
          return fail('Não consegui carregar dados financeiros.');
        }
      },
    }),

    score_lead: tool({
      description: 'Calcula score IA (HOT/WARM/COLD) de um lead.',
      parameters: z.object({ leadId: z.string() }),
      execute: async ({ leadId }) => {
        try {
          const data = await aiService.scoreLead(ctx.tenantId, leadId);
          return ok(
            `Score: ${data.score}/100 — ${data.classification}. ${data.reasoning}`,
            { action: 'show_data', data },
          );
        } catch {
          return fail('IA indisponível ou lead não encontrado. Configure ANTHROPIC_API_KEY.');
        }
      },
    }),

    suggest_vehicle_price: tool({
      description: 'Sugere preço de venda com base em FIPE e mercado.',
      parameters: z.object({ vehicleId: z.string() }),
      execute: async ({ vehicleId }) => {
        try {
          const data = await aiService.suggestVehiclePrice(ctx.tenantId, vehicleId);
          return ok(
            `Preço sugerido: R$ ${Number(data.suggestedPrice).toLocaleString('pt-BR')}. ${data.reasoning}`,
            { action: 'show_data', data },
          );
        } catch {
          return fail('Não consegui sugerir o preço.');
        }
      },
    }),

    generate_vehicle_description: tool({
      description: 'Gera descrição de anúncio com IA para um veículo.',
      parameters: z.object({ vehicleId: z.string() }),
      execute: async ({ vehicleId }) => {
        try {
          const vehicle = await vehicleService.getById(ctx.tenantId, vehicleId);
          const streamResult = await aiService.streamVehicleDescription(ctx.tenantId, vehicleId);
          const text = await streamResult.text;
          await prisma.vehicle.update({
            where: { id: vehicleId },
            data: { aiDescription: text },
          });
          return ok(`Descrição gerada para ${vehicle.brand} ${vehicle.model}.`, {
            action: 'navigate',
            target: `/vehicles/${vehicleId}`,
            data: { description: text },
          });
        } catch {
          return fail('Não consegui gerar a descrição.');
        }
      },
    }),

    show_report: tool({
      description: 'Navega para relatórios de campanhas, comissões ou conversão.',
      parameters: z.object({
        reportType: z.enum([
          'campaign_roi',
          'salesperson_performance',
          'vehicle_profitability',
          'lead_conversion',
        ]),
      }),
      execute: async ({ reportType }) => {
        const routes: Record<string, string> = {
          campaign_roi: '/campaigns',
          salesperson_performance: '/finance',
          vehicle_profitability: '/finance',
          lead_conversion: '/leads',
        };
        const target = routes[reportType] ?? '/';
        return ok('Redirecionando para o relatório.', { action: 'navigate', target });
      },
    }),

    get_business_insights: tool({
      description: 'Insights acionáveis sobre leads, estoque e financeiro.',
      parameters: z.object({
        focus: z
          .enum(['overview', 'leads', 'stock', 'finance', 'campaigns'])
          .default('overview'),
      }),
      execute: async () => {
        try {
          const data = await aiService.businessInsights(ctx.tenantId);
          return ok('Insights gerados.', { action: 'show_data', data });
        } catch {
          const overview = await dashboardService.overview(ctx.tenantId);
          return ok('Resumo operacional (IA offline).', {
            action: 'show_data',
            data: overview,
          });
        }
      },
    }),

    check_lead_duplicate: tool({
      description: 'Verifica lead duplicado pelo telefone nos últimos 30 dias.',
      parameters: z.object({ phone: z.string() }),
      execute: async ({ phone }) => {
        const existing = await prisma.lead.findMany({
          where: { tenantId: ctx.tenantId },
          select: { phone: true, createdAt: true },
          take: 200,
          orderBy: { createdAt: 'desc' },
        });
        const isDup = isLeadDuplicate(
          existing.map((l) => ({ phone: l.phone, createdAt: l.createdAt.toISOString() })),
          phone,
          30,
        );
        if (!isDup) return ok('Nenhum lead duplicado encontrado.');
        const match = await prisma.lead.findFirst({
          where: {
            tenantId: ctx.tenantId,
            phone: { contains: phone.replace(/\D/g, '').slice(-8) },
          },
          select: { id: true, name: true, status: true },
        });
        return ok(
          match
            ? `Lead existente: ${match.name} (${match.status})`
            : 'Possível duplicata encontrada.',
          { action: 'show_data', data: match },
        );
      },
    }),

    get_stopped_vehicles: tool({
      description: 'Veículos disponíveis parados há muitos dias no estoque.',
      parameters: z.object({
        minDays: z.number().int().default(30),
        limit: z.number().int().min(1).max(10).default(5),
      }),
      execute: async ({ minDays, limit }) => {
        const vehicles = await prisma.vehicle.findMany({
          where: {
            tenantId: ctx.tenantId,
            deletedAt: null,
            status: 'AVAILABLE',
            daysInStock: { gte: minDays },
          },
          orderBy: { daysInStock: 'desc' },
          take: limit,
          select: {
            id: true,
            brand: true,
            model: true,
            year: true,
            daysInStock: true,
            salePrice: true,
          },
        });
        return ok(`${vehicles.length} veículo(s) parado(s) há ${minDays}+ dias.`, {
          action: 'show_data',
          data: vehicles.map((v) => ({
            ...v,
            salePrice: Number(v.salePrice),
          })),
        });
      },
    }),
  };
}
