// Number, money and name formatting shared by be (notification texts, CSV) and fe (screens).
export const MAX_MONEY = 999_999_999_999;
export const fmtNum = (n: number): string => String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
// −1.250.000 đ (true minus sign).
export const money = (n: number): string => (n < 0 ? '−' : '') + fmtNum(n) + ' đ';
export const moneySigned = (n: number): string => (n >= 0 ? '+' : '−') + fmtNum(n) + ' đ';
// Minutes → hours with one decimal and a comma: 444 → "7,4".
export const fmtH = (minutes: number): string => (minutes / 60).toFixed(1).replace('.', ',');
export const durText = (m: number): string => {
  const total = Math.max(0, Math.round(m));
  const h = Math.floor(total / 60);
  const r = total % 60;
  return h ? h + ' giờ ' + r + ' phút' : r + ' phút';
};
export const numText = (n: number): string => String(n).replace('.', ',');

// Reads what a person typed in a money box: "1.250.000", "1,250,000 đ", "50k", "2tr". Null when it is not a money amount.
export function parseMoney(raw: string): number | null {
  const text = raw.trim().replace(/\s*đ$/i, '');
  const shortcut = /^(-?\d+)(k|tr)$/i.exec(text);
  if (shortcut) return Number(shortcut[1]) * (shortcut[2].toLowerCase() === 'k' ? 1000 : 1000000);
  if (!/^-?(?:\d+|\d{1,3}([., ])\d{3}(?:\1\d{3})*)$/.test(text)) return null;
  return Number(text.replace(/[., ]/g, ''));
}
// Reads "1,5" or "1.5" as 1.5; null when it is not a number.
export function parseDecimal(raw: string): number | null {
  const text = raw.trim().replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(text)) return null;
  return Number(text);
}

export const firstName = (name: string): string => name.trim().split(/\s+/).pop() ?? '';
export const initials = (name: string): string => {
  const parts = name.trim().split(/\s+/);
  return (parts.length > 1 ? parts[parts.length - 2][0] + parts[parts.length - 1][0] : parts[0][0] ?? '?').toUpperCase();
};
export const TINTS = ['violet', 'sky', 'amber', 'rose', 'teal', 'slate'] as const;
export type Tint = (typeof TINTS)[number];
export const tintOf = (id: number): Tint => TINTS[Math.abs(id) % 6];
