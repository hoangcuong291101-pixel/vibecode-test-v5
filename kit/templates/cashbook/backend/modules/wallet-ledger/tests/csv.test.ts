import { describe, expect, it } from 'vitest';
import { sanitizeCsvCell, toCsv } from '../csv';

describe('csv helper', () => {
  it('R5: handles null, undefined, and numbers', () => {
    expect(sanitizeCsvCell(null)).toBe('');
    expect(sanitizeCsvCell(undefined)).toBe('');
    expect(sanitizeCsvCell(0)).toBe('0');
    expect(sanitizeCsvCell(-12500)).toBe('-12500');
  });

  it('prevents formula injection for =, +, -, @, tab, and CR prefixes', () => {
    expect(sanitizeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(sanitizeCsvCell('+1+1')).toBe("'+1+1");
    expect(sanitizeCsvCell('-100')).toBe("'-100");
    expect(sanitizeCsvCell('@SUM(1,2)')).toBe(`"'@SUM(1,2)"`);
    expect(sanitizeCsvCell('@cmd')).toBe("'@cmd");
    expect(sanitizeCsvCell('\tcmd')).toBe("'\tcmd");
    expect(sanitizeCsvCell('\rcmd')).toBe(`"'\rcmd"`);
  });

  it('escapes quotes, commas, semicolons, and newlines', () => {
    expect(sanitizeCsvCell('a, b')).toBe('"a, b"');
    expect(sanitizeCsvCell('a; b')).toBe('"a; b"');
    expect(sanitizeCsvCell('say "hi"')).toBe('"say ""hi"""');
    expect(sanitizeCsvCell('line1\nline2')).toBe('"line1\nline2"');
  });

  it('toCsv prepends UTF-8 BOM and joins rows with CRLF', () => {
    const csv = toCsv(['Ngày', 'Ghi chú', 'Số tiền'], [
      ['2026-04-01', '=cmd|a', 50000],
      ['2026-04-02', 'Cơm, phở', null],
    ]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toBe('\uFEFFNgày,Ghi chú,Số tiền\r\n2026-04-01,\'=cmd|a,50000\r\n2026-04-02,"Cơm, phở",');
  });
});
