import { describe, expect, it } from 'vitest';
import {
  createInterviewSchema,
  createTaskSchema,
  submitScorecardSchema,
  updateInterviewSchema,
  updateTaskSchema,
} from "../interviews.schema";

function firstError(schema: { safeParse: (d: unknown) => { success: boolean; error?: { issues: Array<{ message: string }> } } }, data: unknown) {
  const res = schema.safeParse(data);
  return res.success ? null : res.error?.issues[0]?.message ?? null;
}

describe('schemas/interviews', () => {
  const validInterview = {
    applicationId: 1,
    title: 'Phỏng vấn chuyên môn',
    date: '2026-07-01',
    startTime: '09:30',
    durationMinutes: 60,
    format: 'video' as const,
    interviewerIds: [2],
  };

  it('validates interview create/update, scorecard, and tasks', () => {
    expect(createInterviewSchema.parse(validInterview)).toMatchObject({ durationMinutes: 60, format: 'video' });
    expect(firstError(createInterviewSchema, { ...validInterview, durationMinutes: 25 })).toBe('Thời lượng không hợp lệ.');
    expect(firstError(createInterviewSchema, { ...validInterview, interviewerIds: [] })).toBe('Vui lòng chọn ít nhất 1 người phỏng vấn.');
    expect(firstError(createInterviewSchema, { ...validInterview, interviewerIds: [1, 2, 3, 4] })).toBe('Chọn tối đa 3 người phỏng vấn.');
    expect(updateInterviewSchema.safeParse({ ...validInterview, title: 'Vòng 2' }).success).toBe(true);

    expect(
      submitScorecardSchema.parse({
        recommendation: 'pass',
        ratings: [{ criterionId: 1, score: 5 }],
      }).recommendation,
    ).toBe('pass');
    expect(firstError(submitScorecardSchema, { recommendation: 'pass', ratings: [{ criterionId: 1, score: 6 }] })).toBe('Điểm từ 1 đến 5.');
    expect(firstError(submitScorecardSchema, { recommendation: 'pass', ratings: [] })).toBe('Vui lòng chấm điểm các tiêu chí.');

    expect(createTaskSchema.parse({ title: 'Gửi offer', assigneeId: 1 })).toEqual({ title: 'Gửi offer', assigneeId: 1 });
    expect(firstError(createTaskSchema, { title: '', assigneeId: 1 })).toBe('Vui lòng nhập tên việc.');
    expect(updateTaskSchema.parse({ done: true })).toEqual({ done: true });
  });
});
