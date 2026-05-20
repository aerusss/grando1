export {
  getLeadStatusTransitions,
  calculateBaseScore,
  LEAD_STATUS_TRANSITIONS,
} from '@autocrm/shared';

export function isLeadDuplicate(
  existingLeads: Array<{ phone: string; createdAt: string }>,
  newPhone: string,
  windowDays = 30,
): boolean {
  const digits = newPhone.replace(/\D/g, '');
  const cutoff = Date.now() - windowDays * 86400000;
  return existingLeads.some((l) => {
    if (l.phone.replace(/\D/g, '') !== digits) return false;
    return new Date(l.createdAt).getTime() >= cutoff;
  });
}
