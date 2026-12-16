export function calcStageBarWidth(value: number, maxValue: number): number {
  if (maxValue <= 0 || value <= 0) return 0;
  return Math.min(100, Math.round((value / maxValue) * 100));
}

export function isOverviewEmpty(data: {
  totalContacts: number;
  openCount: number;
  wonCountThisMonth: number;
}): boolean {
  return data.totalContacts === 0 && data.openCount === 0 && data.wonCountThisMonth === 0;
}
