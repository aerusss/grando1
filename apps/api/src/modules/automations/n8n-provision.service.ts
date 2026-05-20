import fs from 'node:fs';
import path from 'node:path';
import { prisma } from '@autocrm/database';
import { env } from '@autocrm/config';
import { n8nClient, isN8nConfigured, provisionTenantN8n } from '../../config/n8n.js';
import { logger } from '../../shared/utils/logger.js';
import { loadAutomationTemplate } from './automation-templates.js';

const TRIGGER_BY_TEMPLATE: Record<string, string> = {
  'welcome-lead': 'NEW_LEAD',
  'meta-ads-lead-capture': 'NEW_LEAD',
  'follow-up-sequence': 'FOLLOW_UP_DUE',
  'deal-won-notification': 'DEAL_STAGE_CHANGED',
  'vehicle-stopped-alert': 'VEHICLE_DAYS_IN_STOCK',
};

function applyPlaceholders(raw: string, tenantId: string): string {
  return raw
    .replaceAll('{TENANT_ID}', tenantId)
    .replaceAll('{API_BASE_URL}', env.API_BASE_URL ?? env.API_PUBLIC_URL)
    .replaceAll('{WEBHOOK_SECRET}', env.N8N_WEBHOOK_SECRET ?? 'dev-secret');
}

/**
 * Provisions n8n tag + imports workflow templates for a tenant.
 * Never throws — logs failures.
 */
export async function provisionTenantWorkflows(
  tenantId: string,
  tenantName: string,
): Promise<{ imported: number; skipped: boolean }> {
  const tagResult = await provisionTenantN8n(tenantId, tenantName);
  if (tagResult.skipped || !isN8nConfigured()) {
    return { imported: 0, skipped: true };
  }

  if (tagResult.workspaceTagId) {
    await prisma.tenant
      .update({
        where: { id: tenantId },
        data: { n8nWorkspaceId: tagResult.workspaceTagId },
      })
      .catch(() => undefined);
  }

  const workflowDir = path.resolve(process.cwd(), 'n8n/workflows');
  if (!fs.existsSync(workflowDir)) return { imported: 0, skipped: false };

  let imported = 0;
  const files = fs.readdirSync(workflowDir).filter((f) => f.endsWith('.json'));

  for (const file of files) {
    const templateId = file.replace(/\.json$/, '');
    const template = loadAutomationTemplate(templateId);
    if (!template) continue;

    try {
      const json = applyPlaceholders(JSON.stringify(template), tenantId);
      const workflow = JSON.parse(json) as {
        name: string;
        nodes: unknown[];
        connections: Record<string, unknown>;
        settings?: Record<string, unknown>;
      };

      const created = await n8nClient.createWorkflow({
        name: `${tenantName} — ${workflow.name}`,
        nodes: workflow.nodes,
        connections: workflow.connections,
        settings: workflow.settings,
        tags: tagResult.workspaceTagId ? [{ id: tagResult.workspaceTagId }] : undefined,
      });

      await n8nClient.activateWorkflow(created.id).catch(() => undefined);

      const trigger = (TRIGGER_BY_TEMPLATE[templateId] ?? 'CUSTOM_EVENT') as
        | 'NEW_LEAD'
        | 'FOLLOW_UP_DUE'
        | 'DEAL_STAGE_CHANGED'
        | 'VEHICLE_DAYS_IN_STOCK'
        | 'CUSTOM_EVENT';

      await prisma.automation.upsert({
        where: { id: `auto-${tenantId}-${templateId}` },
        update: { n8nWorkflowId: created.id },
        create: {
          id: `auto-${tenantId}-${templateId}`,
          tenantId,
          name: workflow.name,
          trigger,
          n8nWorkflowId: created.id,
          isActive: true,
        },
      });

      imported++;
    } catch (err) {
      logger.warn('n8n template import failed', {
        tenantId,
        templateId,
        error: (err as Error).message,
      });
    }
  }

  logger.info('n8n tenant workflows provisioned', { tenantId, imported });
  return { imported, skipped: false };
}
