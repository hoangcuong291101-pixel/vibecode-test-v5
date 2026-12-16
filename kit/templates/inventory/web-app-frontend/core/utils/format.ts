const VND_FORMAT = new Intl.NumberFormat('vi-VN');

export function formatVnd(amount: number): string {
  return `${VND_FORMAT.format(Math.trunc(amount))} ₫`;
}

export function formatNumber(n: number): string {
  return VND_FORMAT.format(n);
}

export function formatQty(qty: number, unit: string): string {
  return `${VND_FORMAT.format(qty)} ${unit}`;
}

export function formatPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
  if (digits.length === 11) return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
  return digits;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

export function formatDateTimeVn(iso: string): string {
  const d = new Date(new Date(iso).getTime() + 7 * 60 * 60 * 1000);
  if (Number.isNaN(d.getTime())) return '';
  return `${pad2(d.getUTCDate())}/${pad2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
}

export function formatDateVn(isoOrYmd: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrYmd)) {
    const [y, m, d] = isoOrYmd.split('-');
    return `${d}/${m}/${y}`;
  }
  const d = new Date(new Date(isoOrYmd).getTime() + 7 * 60 * 60 * 1000);
  if (Number.isNaN(d.getTime())) return '';
  return `${pad2(d.getUTCDate())}/${pad2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
}

export function formatDateRange(fromYmd: string, toYmd: string): string {
  return `${formatDateVn(fromYmd)} đến ${formatDateVn(toYmd)}`;
}

export function formatPercent(value: number): string {
  return `${value.toFixed(1).replace('.', ',')}%`;
}

export function todayVnYmd(now = new Date()): string {
  const d = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

export function shiftYmd(ymd: string, deltaDays: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}
