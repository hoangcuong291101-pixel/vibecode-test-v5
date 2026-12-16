// Money text for the cashbook: the only place the frontend formats numbers with Intl (lint keeps Intl inside core/).
const viFormatter = new Intl.NumberFormat('vi-VN');

// 1234567 -> "1.234.567"
export function formatNumberVi(value: number): string {
  return viFormatter.format(value);
}

export function formatMoney(value: number): string {
  return `${viFormatter.format(value)} đ`;
}

export function formatMoneyShort(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  const fmt = (n: number) => {
    const rounded = Math.round(n * 10) / 10;
    return Number.isInteger(rounded) ? String(rounded) : String(rounded).replace('.', ',');
  };
  if (abs >= 1_000_000_000) return `${sign}${fmt(abs / 1_000_000_000)} Tỷ`;
  if (abs >= 1_000_000) return `${sign}${fmt(abs / 1_000_000)} Tr`;
  if (abs >= 1_000) return `${sign}${fmt(abs / 1_000)} N`;
  return `${value} đ`;
}

export function parseMoney(raw: string): number | null {
  let s = raw.trim().toLowerCase();
  if (!s) return null;
  s = s.replace(/\s*đ\s*$/i, '').trim();
  if (!s) return null;

  let multiplier = 1;
  if (s.endsWith('tr')) {
    multiplier = 1_000_000;
    s = s.slice(0, -2).trim();
  } else if (s.endsWith('k')) {
    multiplier = 1_000;
    s = s.slice(0, -1).trim();
  }

  let sign = 1;
  if (s.startsWith('-')) {
    sign = -1;
    s = s.slice(1).trim();
  }

  if (!s) return null;

  // Accept plain digits or consistent thousands grouping (. , or space)
  let digits = '';
  if (/^\d+$/.test(s)) {
    digits = s;
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    digits = s.replace(/\./g, '');
  } else if (/^\d{1,3}(,\d{3})+$/.test(s)) {
    digits = s.replace(/,/g, '');
  } else if (/^\d{1,3}( \d{3})+$/.test(s)) {
    digits = s.replace(/ /g, '');
  } else {
    return null;
  }

  const n = Number(digits) * multiplier * sign;
  if (!Number.isSafeInteger(n)) return null;
  return n;
}
