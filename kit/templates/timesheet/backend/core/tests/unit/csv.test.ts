import { describe, expect, it } from 'vitest';
import { csvFilename, toCsv } from '../../lib/csv';

const columns = [{ header: 'Tên', value: (row: { name: string; n: number | null }) => row.name }, { header: 'Số', value: (row: { name: string; n: number | null }) => row.n }];
const body = (rows: { name: string; n: number | null }[]) => toCsv(columns, rows).slice(1).split('\r\n').slice(1, -1);

describe('toCsv (features/csv-export.md §5)', () => {
  it('starts with a BOM and ends lines with CRLF', () => {
    expect(toCsv(columns, [])).toBe('﻿Tên,Số\r\n');
  });
  it('keeps numbers plain, empty for null, negative numbers numeric', () => {
    expect(body([{ name: 'Lan', n: 1250000 }, { name: 'Huy', n: null }, { name: 'Mai', n: -200000 }])).toEqual(['Lan,1250000', 'Huy,', 'Mai,-200000']);
  });
  it('quotes delimiters, quotes and new lines', () => {
    expect(body([{ name: 'A, B', n: 1 }, { name: 'Nói "chào"', n: 1 }, { name: 'a\nb', n: 1 }])).toEqual(['"A, B",1', '"Nói ""chào""",1', '"a\nb",1']);
  });
  it('guards formula prefixes and leading control characters', () => {
    expect(body([{ name: '=1+1', n: 1 }, { name: '  @SUM(A1)', n: 1 }, { name: '-5', n: 1 }, { name: '＝x', n: 1 }])).toEqual(['"\t=1+1",1', '"\t  @SUM(A1)",1', '"\t-5",1', '"\t＝x",1']);
    expect(body([{ name: '\tabc', n: 1 }])).toEqual(['"\'\tabc",1']);
  });
  it('makes an ASCII file name', () => {
    expect(csvFilename('Bảng lương', '2026-12')).toBe('bang-luong-2026-12.csv');
    expect(csvFilename('Bảng lương đang soát', '2026-11')).toBe('bang-luong-dang-soat-2026-11.csv');
  });
});
