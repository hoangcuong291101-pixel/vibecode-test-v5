// CSV text for spreadsheet apps (features/csv-export.md §5): BOM, CRLF, quoted text, formula guard, plain numbers.
export type CsvColumn<T> = { header: string; value: (row: T) => string | number | null };

const FORMULA = /^[=+\-@＝＋－＠]/;
function cell(value: string | number | null, delimiter: string): string {
  if (value === null) return '';
  if (typeof value === 'number') return String(value);
  const trimmed = value.replace(/^[\s\u0000-\u001f]+/, '');
  let text = value;
  let quote = false;
  if (FORMULA.test(trimmed)) { text = '\t' + value; quote = true; }
  else if (/^[\t\r\n]/.test(value)) { text = "'" + value; quote = true; }
  if (quote || text.includes(delimiter) || /["\r\n]/.test(text)) return '"' + text.replace(/"/g, '""') + '"';
  return text;
}
export function toCsv<T>(columns: CsvColumn<T>[], rows: T[], { delimiter = ',' } = {}): string {
  const lines = [columns.map(column => cell(column.header, delimiter)).join(delimiter),
    ...rows.map(row => columns.map(column => cell(column.value(row), delimiter)).join(delimiter))];
  return '﻿' + lines.join('\r\n') + '\r\n';
}
// 'Bảng lương' + '2026-12' → 'bang-luong-2026-12.csv'
export function csvFilename(base: string, period: string): string {
  const plain = base.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
  return plain.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + period + '.csv';
}
export function csvResponse(text: string, filename: string, rows: number): Response {
  return new Response(text, { headers: {
    'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="${filename}"`,
    'cache-control': 'no-store', 'x-export-row-count': String(rows),
  } });
}
