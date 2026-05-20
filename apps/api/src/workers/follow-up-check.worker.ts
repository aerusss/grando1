import { prisma } from '@autocrm/database';
import { dispatchAutomationEvent } from '../modules/automations/automation-dispatcher.js';

export async function runFollowUpCheck(): Promise<void> {
  const now = new Date();
  const stale = new Date(now.getTime() - 48 * 60 * 60 * 1000);

  const leads = await prisma.lead.findMany({
    where: {
      isArchived: false,
      status: { in: ['NEW', 'CONTACTED', 'QUALIFIED', 'NEGOTIATING'] },
      OR: [{ nextFollowUp: { lte: now } }, { updatedAt: { lte: stale } }],
    },
    select: { id: true, tenantId: true, name: true, status: true },
    take: 200,
  });

  for (const lead of leads) {
    await dispatchAutomationEvent(lead.tenantId, 'FOLLOW_UP_DUE', {
      entityId: lead.id,
      entityType: 'Lead',
      leadName: lead.name,
      status: lead.status,
    });
  }
}
