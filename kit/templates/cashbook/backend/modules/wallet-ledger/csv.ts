const FORMULA_PREFIX = /^[=+\-@\t\r]/;

export function sanitizeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return String(value);
  let text = value;
  if (FORMULA_PREFIX.test(text)) {
    text = `'${text}`;
  }
  if (/[",\r\n;]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function toCsv(
  headers: string[],
  rows: (string | number | null | undefined)[][],
  delimiter = ',',
): string {
  const lines = [
    headers.map((h) => sanitizeCsvCell(h)).join(delimiter),
    ...rows.map((row) => row.map((cell) => sanitizeCsvCell(cell)).join(delimiter)),
  ];
  return '\uFEFF' + lines.join('\r\n');
}
