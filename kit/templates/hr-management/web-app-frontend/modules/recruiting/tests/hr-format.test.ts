import { describe, expect, it } from 'vitest';
import {
  buildMailtoUrl,
  formatSalaryRange,
  formatVnd,
  formatVnDate,
  renderEmailVariables,
} from '../hr-format';

describe('hr-format utils', () => {
  it('formats VND and salary ranges', () => {
    expect(formatVnd(12000000)).toBe('12.000.000 đ');
    expect(formatSalaryRange(10000000, 15000000, true)).toBe('10–15 triệu');
    expect(formatSalaryRange(10000000, 15000000, false)).toBe('Thoả thuận');
  });

  it('formats Vietnam dates', () => {
    expect(formatVnDate('2026-12-13')).toBe('13/12/2026');
    expect(formatVnDate('2026-12-13T09:00:00.000Z')).toBe('13/12/2026');
  });

  it('replaces email variables and tracks missing ones', () => {
    const res = renderEmailVariables('Chào {ten_ung_vien}, phỏng vấn lúc {thoi_gian_phong_van} {la}', {
      ten_ung_vien: 'Trần Thu Hà',
    });
    expect(res.text).toBe('Chào Trần Thu Hà, phỏng vấn lúc  {la}');
    expect(res.missing).toEqual(['{thoi_gian_phong_van}']);
  });

  it('builds encoded mailto url', () => {
    const url = buildMailtoUrl('ha@example.com', 'Mời phỏng vấn', 'Xin chào');
    expect(url).toBe('mailto:ha%40example.com?subject=M%E1%BB%9Di%20ph%E1%BB%8Fng%20v%E1%BA%A5n&body=Xin%20ch%C3%A0o');
  });
});
