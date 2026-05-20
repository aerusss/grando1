export function calculateCommission(salePrice: number, rate: number): number {
  return salePrice * rate;
}

export function calculateROI(revenue: number, spent: number): number {
  if (spent <= 0) return 0;
  return ((revenue - spent) / spent) * 100;
}

export function calculateCPL(spent: number, leads: number): number {
  if (leads <= 0) return 0;
  return spent / leads;
}

export function isOverdue(dueDate: string): boolean {
  return new Date(dueDate) < new Date() && new Date(dueDate).toDateString() !== new Date().toDateString();
}

export function getDaysUntilDue(dueDate: string): number {
  const diff = new Date(dueDate).getTime() - Date.now();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}
