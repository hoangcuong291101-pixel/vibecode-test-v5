export function allocateDiscount(lineTotals: number[], discount: number): number[] {
  if (lineTotals.length === 0) return [];
  const subtotal = lineTotals.reduce((sum, v) => sum + v, 0);
  if (discount <= 0 || subtotal <= 0) return lineTotals.map(() => 0);
  const capped = Math.min(discount, subtotal);
  const shares = lineTotals.map((t) => Math.floor((capped * t) / subtotal));
  let remainder = capped - shares.reduce((sum, v) => sum + v, 0);
  if (remainder > 0) {
    let maxIdx = 0;
    for (let i = 1; i < lineTotals.length; i++) {
      if (lineTotals[i] > lineTotals[maxIdx]) maxIdx = i;
    }
    const add = Math.min(remainder, lineTotals[maxIdx] - shares[maxIdx]);
    shares[maxIdx] += add;
    remainder -= add;
    for (let i = 0; i < lineTotals.length && remainder > 0; i++) {
      const cap = lineTotals[i] - shares[i];
      if (cap > 0) {
        const extra = Math.min(remainder, cap);
        shares[i] += extra;
        remainder -= extra;
      }
    }
  }
  return shares;
}
