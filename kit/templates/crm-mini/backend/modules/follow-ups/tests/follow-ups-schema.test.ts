import { describe, expect, it } from 'vitest';
import { CreateFollowUpSchema, FollowUpTabSchema, UpdateFollowUpSchema } from '../follow-ups.schema';

describe('follow-ups schemas', () => {
  it('R1: CreateFollowUpSchema validates title, YYYY-MM-DD dueDate and optional HH:MM dueTime', () => {
    expect(CreateFollowUpSchema.safeParse({ contactId: 1, title: 'Gọi chốt hợp đồng', dueDate: '2026-12-20', dueTime: '09:30' }).success).toBe(true);
    expect(CreateFollowUpSchema.safeParse({ contactId: 1, title: '   ', dueDate: '2026-12-20' }).success).toBe(false);
    expect(CreateFollowUpSchema.safeParse({ contactId: 1, title: 'Gọi lại', dueDate: '20-12-2026' }).success).toBe(false);
    expect(CreateFollowUpSchema.safeParse({ contactId: 1, title: 'Gọi lại', dueDate: '2026-12-20', dueTime: '25:00' }).success).toBe(false);
    expect(UpdateFollowUpSchema.safeParse({}).success).toBe(false);
  });

  it('R3: FollowUpTabSchema accepts today/overdue/upcoming/done', () => {
    for (const tab of ['today', 'overdue', 'upcoming', 'done']) {
      expect(FollowUpTabSchema.safeParse(tab).success).toBe(true);
    }
    expect(FollowUpTabSchema.safeParse('all').success).toBe(false);
  });
});
