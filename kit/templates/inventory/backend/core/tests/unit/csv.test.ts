import { describe, expect, it } from 'vitest';
import { buildCsv } from '../../lib/csv';

describe('buildCsv & CSV injection protection', () => {
  it('prepends UTF-8 BOM and joins lines with CRLF', () => {
    const csv = buildCsv(['Mã', 'Tên', 'Số lượng'], [['SP01', 'Cà phê', 10]]);
    expect(csv).toBe('\uFEFFMã,Tên,Số lượng\r\nSP01,Cà phê,10');
  });

  it('handles null and undefined cells as empty strings', () => {
    const csv = buildCsv(['A', 'B'], [[null, undefined]]);
    expect(csv).toBe('\uFEFFA,B\r\n,');
  });

  it('neutralizes formula injection characters (=, +, -, @) with a leading single quote', () => {
    const csv = buildCsv(
      ['Col'],
      [['=CMD()'], ['+1+2'], ['-100'], ['@SUM(A1:A2)'], ['normal']],
    );
    expect(csv).toBe("\uFEFFCol\r\n'=CMD()\r\n'+1+2\r\n'-100\r\n'@SUM(A1:A2)\r\nnormal");
  });

  it('quotes cells containing commas, double quotes, CR, or LF and escapes inner quotes', () => {
    const csv = buildCsv(
      ['Note'],
      [['a, b'], ['say "hi"'], ['line1\nline2'], ['line1\r\nline2'], ['=HYPERLINK("a","b")']],
    );
    expect(csv).toBe(
      '\uFEFFNote\r\n"a, b"\r\n"say ""hi"""\r\n"line1\nline2"\r\n"line1\r\nline2"\r\n"\'=HYPERLINK(""a"",""b"")"',
    );
  });
});
