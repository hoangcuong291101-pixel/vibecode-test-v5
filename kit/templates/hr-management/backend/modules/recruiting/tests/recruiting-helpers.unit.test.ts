// Recruiting pure helpers: label schemas, Vietnam time and CSV export.
import { describe, expect, it } from 'vitest';
import { UPDATE_EMPTY } from '../../../core/pure/common';
import { firstError } from '../../../core/tests/support/first-error';
import { createLabelSchema, updateLabelSchema } from '../labels.schema';
import { addDaysVn, formatVnDate, formatVnDateTime, toVnDate } from '../vn-time';
import { buildCsv, escapeCsvCell } from '../csv';

describe('common/schemas/labels', () => {
  it('validates create and update label schemas', () => {
    expect(createLabelSchema.parse({ name: '  Gấp  ', color: 'red' })).toEqual({ name: 'Gấp', color: 'red' });
    expect(firstError(createLabelSchema, { name: '', color: 'red' })).toBe('Tên nhãn không được để trống.');
    expect(firstError(createLabelSchema, { name: 'a'.repeat(31), color: 'red' })).toBe('Tên nhãn tối đa 30 ký tự.');
    expect(firstError(createLabelSchema, { name: 'Gấp', color: 'pink' })).toBe('Màu nhãn không hợp lệ.');

    expect(firstError(updateLabelSchema, {})).toBe(UPDATE_EMPTY);
    expect(updateLabelSchema.parse({ color: 'blue' })).toEqual({ color: 'blue' });
  });
});

describe('be/utils/vn-time', () => {
  it('converts UTC timestamps to UTC+7 Vietnam dates and formats them', () => {
    // 2026-06-15T18:30:00Z -> 2026-06-16 01:30 VN
    expect(toVnDate('2026-06-15T18:30:00Z')).toBe('2026-06-16');
    expect(toVnDate(new Date('2026-06-15T16:59:59Z'))).toBe('2026-06-15');
    expect(formatVnDate('2026-06-15')).toBe('15/06/2026');
    expect(formatVnDate('invalid')).toBe('invalid');
    expect(formatVnDateTime('2026-06-15T18:05:00Z')).toBe('16/06/2026 01:05');
    expect(addDaysVn('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDaysVn('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('csv builder', () => {
  it('escapes quotes, commas, and prefixes formula cells', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell('+123')).toBe("'+123");
    expect(escapeCsvCell('Hà Nội, VN')).toBe('"Hà Nội, VN"');
    expect(escapeCsvCell('Nói "xin chào"')).toBe('"Nói ""xin chào"""');
  });

  it('prepends UTF-8 BOM', () => {
    const csv = buildCsv(['Tên', 'Lương'], [['Trần Thu Hà', 12000000]]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('Trần Thu Hà,12000000');
  });
});
