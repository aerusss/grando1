import { prisma } from '@autocrm/database';
import { dispatchAutomationEvent } from '../modules/automations/automation-dispatcher.js';

export async function runFinancialReminderSweep(): Promise<void> {
  const dueBefore = new Date();
  dueBefore.setDate(dueBefore.getDate() + 3);

  const pending = await prisma.financialTransaction.findMany({
    where: { status: 'PENDING', dueDate: { lte: dueBefore } },
    select: { id: true, tenantId: true, amount: true, description: true, dueDate: true },
  });

  for (const tx of pending) {
    await dispatchAutomationEvent(tx.tenantId, 'FINANCIAL_DUE_DATE', {
      entityId: tx.id,
      entityType: 'FinancialTransaction',
      amount: Number(tx.amount),
      description: tx.description,
      dueDate: tx.dueDate.toISOString(),
    });
  }
}
