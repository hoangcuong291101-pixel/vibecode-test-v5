import { describe, expect, it } from 'vitest';
import { canAssignFollowUp, getSidebarBadgeCount, isFollowUpOverdue } from '../follow-ups-ui';

describe('follow-ups frontend helpers', () => {
  it('U1: detects overdue follow-ups in VN timezone', () => {
    expect(isFollowUpOverdue('2026-12-10', '', null, '2026-12-16')).toBe(true);
    expect(isFollowUpOverdue('2026-12-16', '', null, '2026-12-16')).toBe(false);
    expect(isFollowUpOverdue('2026-12-10', '', '2026-12-11T00:00:00Z', '2026-12-16')).toBe(false);
  });

  it('U2: computes sidebar badge count (overdue + today) and assignment permissions', () => {
    expect(getSidebarBadgeCount({ overdue: 2, today: 3, upcoming: 4, done: 5 })).toBe(5);
    expect(canAssignFollowUp('member')).toBe(false);
    expect(canAssignFollowUp('manager')).toBe(true);
    expect(canAssignFollowUp('owner')).toBe(true);
  });
});
