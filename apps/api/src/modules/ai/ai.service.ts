import { generateObject, streamText } from 'ai';
import { z } from 'zod';
import { env } from '@autocrm/config';
import { prisma } from '@autocrm/database';
import { claudeSonnet, assertAIConfigured } from '../../config/ai.js';
import { NotFoundError, BadRequestError } from '../../shared/errors/index.js';
import {
  leadScoreSchema,
  leadSummarySchema,
  nextBestActionSchema,
  vehiclePriceSuggestionSchema,
  type LeadScoreResult,
  type LeadSummaryResult,
  type NextBestActionResult,
  type VehiclePriceSuggestion,
} from './ai.schema.js';
import { leadService } from '../leads/lead.service.js';

export class AiService {
  async scoreLead(tenantId: string, leadId: string): Promise<LeadScoreResult> {
    assertAIConfigured();
    const lead = await prisma.lead.findFirst({
      where: { id: leadId, tenantId, isArchived: false },
      include: {
        vehicle: { select: { brand: true, model: true, year: true, salePrice: true } },
        customer: { select: { name: true, phone: true } },
      },
    });
    if (!lead) throw new NotFoundError('Lead');

    const timeline = await leadService.timeline(tenantId, leadId);
    const timelineText = timeline
      .slice(0, 20)
      .map((e) => `[${e.kind}/${e.type}] ${e.subject ?? ''}: ${e.content ?? ''}`)
      .join('\n');

    const { object } = await generateObject({
      model: claudeSonnet,
      schema: leadScoreSchema,
      prompt: `You are a sales analyst for a Brazilian car dealership CRM.
Score this lead 0-100 and classify HOT/WARM/COLD.

Lead: ${lead.name}, phone ${lead.phone}, source ${lead.source}, status ${lead.status}
Interest: ${lead.interest ?? 'n/a'}, budget: ${lead.budget?.toString() ?? 'n/a'}
Vehicle: ${lead.vehicle ? `${lead.vehicle.brand} ${lead.vehicle.model} ${lead.vehicle.year}` : 'none'}

Recent timeline:
${timelineText || 'No interactions yet'}

Respond in Portuguese for reasoning and suggestedAction.`,
    });

    await prisma.lead.update({
      where: { id: leadId },
      data: { aiScore: object.score },
    });

    return object;
  }

  async summarizeLead(tenantId: string, leadId: string): Promise<LeadSummaryResult> {
    assertAIConfigured();
    const lead = await prisma.lead.findFirst({ where: { id: leadId, tenantId } });
    if (!lead) throw new NotFoundError('Lead');

    const timeline = await leadService.timeline(tenantId, leadId);
    const timelineText = timeline
      .map((e) => `[${e.createdAt.toISOString()}] ${e.kind}: ${e.subject ?? e.type}`)
      .join('\n');

    const { object } = await generateObject({
      model: claudeSonnet,
      schema: leadSummarySchema,
      prompt: `Summarize this sales lead for a Brazilian car dealership salesperson.
Lead: ${lead.name}, ${lead.phone}, status ${lead.status}, source ${lead.source}

Timeline:
${timelineText || 'Empty'}

Write summary and keyPoints in Portuguese.`,
    });

    return object;
  }

  async nextBestAction(tenantId: string, leadId: string): Promise<NextBestActionResult> {
    assertAIConfigured();
    const lead = await prisma.lead.findFirst({ where: { id: leadId, tenantId } });
    if (!lead) throw new NotFoundError('Lead');

    const timeline = await leadService.timeline(tenantId, leadId);

    const { object } = await generateObject({
      model: claudeSonnet,
      schema: nextBestActionSchema,
      prompt: `What is the single best next action for this car sales lead?
Lead: ${lead.name}, status ${lead.status}, source ${lead.source}, score ${lead.aiScore ?? 'unknown'}
Last events: ${JSON.stringify(timeline.slice(0, 5))}
Respond in Portuguese for rationale and suggestedMessage.`,
    });

    return object;
  }

  async suggestVehiclePrice(
    tenantId: string,
    vehicleId: string,
  ): Promise<VehiclePriceSuggestion> {
    assertAIConfigured();
    const vehicle = await prisma.vehicle.findFirst({
      where: { id: vehicleId, tenantId },
      include: { expenses: true },
    });
    if (!vehicle) throw new NotFoundError('Vehicle');
    if (vehicle.status === 'SOLD') {
      throw new BadRequestError('Cannot price a sold vehicle', 'VEHICLE_SOLD');
    }

    const totalExpenses = vehicle.expenses.reduce((s, e) => s + Number(e.amount), 0);
    const purchase = Number(vehicle.purchasePrice);
    const listed = Number(vehicle.salePrice);
    const fipe = vehicle.fipePrice ? Number(vehicle.fipePrice) : null;

    const { object } = await generateObject({
      model: claudeSonnet,
      schema: vehiclePriceSuggestionSchema,
      prompt: `Suggest a competitive sale price for this used vehicle in Brazil.
Brand: ${vehicle.brand}, Model: ${vehicle.model}, Year: ${vehicle.year}
Purchase: R$ ${purchase}, Listed: R$ ${listed}, Expenses: R$ ${totalExpenses}
FIPE reference: ${fipe ?? 'unknown'}
Mileage: ${vehicle.mileage ?? 'n/a'} km
Reasoning in Portuguese.`,
    });

    await prisma.vehicle.update({
      where: { id: vehicleId },
      data: { aiSuggestedPrice: object.suggestedPrice },
    });

    return object;
  }

  streamVehicleDescription(tenantId: string, vehicleId: string) {
    assertAIConfigured();
    return prisma.vehicle.findFirst({ where: { id: vehicleId, tenantId } }).then((vehicle) => {
      if (!vehicle) throw new NotFoundError('Vehicle');

      return streamText({
        model: claudeSonnet,
        prompt: `Write a compelling sales description in Brazilian Portuguese for:
${vehicle.year} ${vehicle.brand} ${vehicle.model} ${vehicle.version ?? ''}
Fuel: ${vehicle.fuelType}, Transmission: ${vehicle.transmission}
Mileage: ${vehicle.mileage ?? 'n/a'} km, Color: ${vehicle.color ?? 'n/a'}
Price: R$ ${vehicle.salePrice}
Features: ${vehicle.features?.join(', ') || 'none'}
Description: ${vehicle.description ?? 'none'}
Max 3 short paragraphs, professional tone for classified ads.`,
        onFinish: async ({ text }) => {
          await prisma.vehicle.update({
            where: { id: vehicleId },
            data: { aiDescription: text },
          });
        },
      });
    });
  }

  async businessInsights(tenantId: string) {
    const { dashboardService } = await import('../dashboard/dashboard.service.js');
    const overview = await dashboardService.overview(tenantId);

    if (!env.ANTHROPIC_API_KEY) {
      return {
        insights: [
          {
            type: 'WARNING' as const,
            title: 'IA não configurada',
            description: 'Defina ANTHROPIC_API_KEY para insights automáticos.',
            action: 'Configurar variável de ambiente',
            priority: 'LOW' as const,
          },
        ],
      };
    }

    assertAIConfigured();
    const { object } = await generateObject({
      model: claudeSonnet,
      schema: z.object({
        insights: z.array(
          z.object({
            type: z.enum(['OPPORTUNITY', 'WARNING', 'ACHIEVEMENT']),
            title: z.string(),
            description: z.string(),
            action: z.string(),
            priority: z.enum(['HIGH', 'MEDIUM', 'LOW']),
          }),
        ),
      }),
      prompt: `Analyze this Brazilian car dealership dashboard KPIs and return 3-5 insights in Portuguese:
${JSON.stringify(overview)}`,
    });
    return object;
  }
}

export const aiService = new AiService();
