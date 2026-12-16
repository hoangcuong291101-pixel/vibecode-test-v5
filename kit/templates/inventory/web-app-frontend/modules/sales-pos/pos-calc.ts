export type DiscountMode = 'vnd' | 'pct';
export type PaymentMethod = 'cash' | 'transfer';

export function computeDiscountVnd(subtotal: number, mode: DiscountMode, raw: number | null): number {
  if (raw === null || raw <= 0 || subtotal <= 0) return 0;
  if (mode === 'pct') {
    return Math.floor((subtotal * Math.min(100, raw)) / 100);
  }
  return Math.min(subtotal, raw);
}

export function computeOrderTotal(subtotal: number, discountVnd: number): number {
  return Math.max(0, subtotal - discountVnd);
}

export function computeCashChange(paymentMethod: PaymentMethod, cashGiven: number | null, total: number): number {
  if (paymentMethod !== 'cash' || cashGiven === null || cashGiven < total) return 0;
  return cashGiven - total;
}
