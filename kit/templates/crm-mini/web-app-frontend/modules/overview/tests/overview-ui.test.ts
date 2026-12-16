import { describe, expect, it } from 'vitest';
import { calcStageBarWidth, isOverviewEmpty } from '../overview-ui';

describe('overview frontend helpers', () => {
  it('U1: computes stage bar width percentage safely', () => {
    expect(calcStageBarWidth(5000000, 10000000)).toBe(50);
    expect(calcStageBarWidth(0, 0)).toBe(0);
  });

  it('U2: detects empty workspace state when no contacts and no deals', () => {
    expect(isOverviewEmpty({ totalContacts: 0, openCount: 0, wonCountThisMonth: 0 })).toBe(true);
    expect(isOverviewEmpty({ totalContacts: 1, openCount: 0, wonCountThisMonth: 0 })).toBe(false);
  });
});
