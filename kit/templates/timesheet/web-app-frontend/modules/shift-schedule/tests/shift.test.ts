import { describe, expect, it } from 'vitest';
import type { Scheduled } from 'backend/contract';
import { moneyValue, numberValue } from '../../../core/helpers/numbers';
import { LEAVE_STATUS, shiftText, shiftTint, shortName, stampText, timesText } from '../shift';

describe('numbers helpers', () => {
  it('parses moneyValue for empty, valid and invalid strings', () => {
    expect(moneyValue('')).toBeUndefined();
    expect(moneyValue('   ')).toBeUndefined();
    expect(moneyValue('1.250.000')).toBe(1250000);
    expect(moneyValue('50k')).toBe(50000);
    expect(Number.isNaN(moneyValue('abc')!)).toBe(true);
  });

  it('parses numberValue for empty, valid and invalid strings', () => {
    expect(numberValue('')).toBeUndefined();
    expect(numberValue('  ')).toBeUndefined();
    expect(numberValue('1,5')).toBe(1.5);
    expect(numberValue('2.5')).toBe(2.5);
    expect(Number.isNaN(numberValue('xyz')!)).toBe(true);
  });
});

describe('shift helpers', () => {
  const shiftPlan: Scheduled = { kind: 'shift', tid: 1, name: 'Ca sáng', start: '07:00', end: '12:00', tint: 'amber' };
  const fixedPlan: Scheduled = { kind: 'fixed', name: 'Hành chính', start: '08:00', end: '17:00', breakStart: '12:00', breakEnd: '13:00', custom: false };
  const holidayPlan: Scheduled = { kind: 'holiday', name: 'Tết Dương lịch', paid: true };
  const paidLeave: Scheduled = { kind: 'leave', name: 'Nghỉ có lương', leave: 'paid', plan: fixedPlan };
  const unpaidLeave: Scheduled = { kind: 'leave', name: 'Nghỉ không lương', leave: 'unpaid', plan: fixedPlan };

  it('maps plan kinds to tint and display text', () => {
    expect(shiftTint(null)).toBe('slate');
    expect(shiftTint(shiftPlan)).toBe('amber');
    expect(shiftTint(fixedPlan)).toBe('violet');
    expect(shiftTint(holidayPlan)).toBe('teal');
    expect(shiftTint(paidLeave)).toBe('sky');
    expect(shiftTint(unpaidLeave)).toBe('rose');

    expect(shiftText(null)).toBe('Nghỉ');
    expect(shiftText(shiftPlan)).toBe('Ca sáng 07:00–12:00');
    expect(shiftText(fixedPlan)).toBe('Hành chính 08:00–17:00');
    expect(shiftText(holidayPlan)).toBe('Tết Dương lịch');
    expect(shortName('Ca sáng')).toBe('sáng');
    expect(shortName('Hành chính')).toBe('Hành chính');
  });

  it('formats stamps and entry time ranges across days', () => {
    expect(stampText('2026-12-09T07:58', '2026-12-09')).toBe('07:58');
    expect(stampText('2026-12-10T06:00', '2026-12-09')).toBe('06:00 (10/12)');
    expect(timesText({ inAt: '2026-12-09T22:00', outAt: '2026-12-10T06:00' }, '2026-12-09')).toBe('22:00 – 06:00 (10/12)');
    expect(timesText({ inAt: '2026-12-09T08:00', outAt: null }, '2026-12-09')).toBe('Đang làm từ 08:00');
    expect(LEAVE_STATUS.paid).toBe('Nghỉ có lương');
  });
});
