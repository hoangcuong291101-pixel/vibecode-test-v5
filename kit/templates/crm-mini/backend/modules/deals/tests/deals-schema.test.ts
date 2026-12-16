import { describe, expect, it } from 'vitest';
import {
  CreateCommentSchema,
  CreateDealSchema,
  CreateStageSchema,
  MoveDealSchema,
  StageKindSchema,
  UpdateDealSchema,
} from '../deals.schema';

describe('deals schemas', () => {
  it('R1: CreateDealSchema validates title, non-negative integer value and YYYY-MM-DD date', () => {
    expect(CreateDealSchema.safeParse({ contactId: 1, title: 'Gói Enterprise', value: 15000000, expectedCloseDate: '2026-12-31' }).success).toBe(true);
    expect(CreateDealSchema.safeParse({ contactId: 1, title: '   ', value: 0 }).success).toBe(false);
    expect(CreateDealSchema.safeParse({ contactId: 1, title: 'Deal', value: -100 }).success).toBe(false);
    expect(CreateDealSchema.safeParse({ contactId: 1, title: 'Deal', value: 1.5 }).success).toBe(false);
    expect(CreateDealSchema.safeParse({ contactId: 1, title: 'Deal', expectedCloseDate: '31/12/2026' }).success).toBe(false);
    expect(UpdateDealSchema.safeParse({}).success).toBe(false);
  });

  it('R3 & R4 & R6: validates stage kind, move payload and comment content', () => {
    expect(StageKindSchema.safeParse('open').success).toBe(true);
    expect(StageKindSchema.safeParse('won').success).toBe(true);
    expect(StageKindSchema.safeParse('lost').success).toBe(true);
    expect(StageKindSchema.safeParse('invalid').success).toBe(false);
    expect(CreateStageSchema.safeParse({ name: 'Đàm phán' }).success).toBe(true);
    expect(MoveDealSchema.safeParse({ stageId: 2, position: 0 }).success).toBe(true);
    expect(MoveDealSchema.safeParse({ stageId: 2, position: -1 }).success).toBe(false);
    expect(CreateCommentSchema.safeParse({ content: 'Khách hẹn thứ 6' }).success).toBe(true);
    expect(CreateCommentSchema.safeParse({ content: '  ' }).success).toBe(false);
  });
});
