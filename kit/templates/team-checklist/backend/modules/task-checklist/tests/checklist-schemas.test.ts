import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { addCommentSchema, editCommentSchema } from '../comments.schema';
import { createLabelSchema } from '../labels.schema';
import { newSubtasksSchema, updateSubtaskSchema } from '../subtasks.schema';
import { createTaskSchema, updateTaskSchema } from '../tasks.schema';

type InvalidCase = [description: string, schema: z.ZodType, input: unknown, message: string];
const invalidData = 'Dữ liệu gửi lên không hợp lệ.';
const insufficientUpdate = 'Không có thông tin nào để cập nhật.';

const invalidCases: InvalidCase[] = [
  ['empty task title', createTaskSchema, { title: '\n' }, 'Tiêu đề không được để trống.'],
  ['task title over 200 code points', createTaskSchema, { title: '😊'.repeat(201) }, 'Tiêu đề tối đa 200 ký tự.'],
  ['non-string task description', createTaskSchema, { title: 'Việc', description: false }, invalidData],
  ['task description over 5000 code points', createTaskSchema, { title: 'Việc', description: '😊'.repeat(5001) }, 'Mô tả tối đa 5000 ký tự.'],
  ['due date that is outside the calendar', createTaskSchema, { title: 'Việc', dueDate: '2025-02-29' }, 'Hạn chót không hợp lệ.'],
  ['unrecognised status on update', updateTaskSchema, { statusId: 'closed' }, 'Trạng thái không hợp lệ.'],
  ['assigneeId sent as a string', createTaskSchema, { title: 'Việc', assigneeId: '2' }, 'Người được giao không còn ở trong nhóm.'],
  ['duplicate label IDs', createTaskSchema, { title: 'Việc', labelIds: [1, 1] }, 'Nhãn không hợp lệ.'],
  ['eleven label IDs', createTaskSchema, { title: 'Việc', labelIds: Array.from({ length: 11 }, (_, index) => index + 1) }, 'Mỗi việc gắn tối đa 10 nhãn.'],
  ['empty task update', updateTaskSchema, {}, insufficientUpdate],
  ['invalid subtask item', newSubtasksSchema, [null], invalidData],
  ['whitespace-only subtask title', newSubtasksSchema, [{ title: ' ' }], 'Tên việc con không được để trống.'],
  ['subtask title over 200 code points', newSubtasksSchema, [{ title: '😊'.repeat(201) }], 'Tên việc con tối đa 200 ký tự.'],
  ['fifty-one subtasks', newSubtasksSchema, Array.from({ length: 51 }, () => ({ title: 'Việc con' })), 'Mỗi việc có tối đa 50 việc con.'],
  ['non-boolean subtask completion', updateSubtaskSchema, { done: 0 }, invalidData],
  ['empty subtask update', updateSubtaskSchema, {}, insufficientUpdate],
  ['empty label name', createLabelSchema, { name: '', color: 'gray' }, 'Tên nhãn không được để trống.'],
  ['label name over 30 code points', createLabelSchema, { name: '😊'.repeat(31), color: 'gray' }, 'Tên nhãn tối đa 30 ký tự.'],
  ['unknown label color', createLabelSchema, { name: 'Nhãn', color: 'pink' }, 'Màu nhãn không hợp lệ.'],
  ['comment without text or pictures', addCommentSchema, { body: ' ', fileIds: [] }, 'Nhập bình luận hoặc gắn ảnh.'],
  ['comment over 2000 code points', addCommentSchema, { body: '😊'.repeat(2001) }, 'Bình luận tối đa 2000 ký tự.'],
  ['comment with five distinct pictures', addCommentSchema, { fileIds: [1, 2, 3, 4, 5] }, 'Mỗi bình luận tối đa 4 ảnh.'],
  ['comment with nonpositive picture ID', addCommentSchema, { fileIds: [0] }, invalidData],
  ['empty comment edit', editCommentSchema, { body: ' ' }, 'Bình luận không được để trống.'],
];

describe('checklist Zod schemas', () => {
  it.each(invalidCases)('rejects %s', (_, schema, input, message) => {
    const parsed = schema.safeParse(input);
    expect(parsed.success).toBe(false);
    if (!parsed.success) expect(parsed.error.issues[0]?.message).toBe(message);
  });

  it('trims tasks, counts Unicode code points and preserves valid leap days', () => {
    const title = '😊'.repeat(200);
    expect(createTaskSchema.parse({
      title: ` ${title} `, dueDate: '2024-02-29', description: ' việc ', status: 'done',
      subtasks: [{ title: ' việc con ' }],
    })).toEqual({
      title, dueDate: '2024-02-29', description: 'việc', subtasks: [{ title: 'việc con', done: false }],
    });
    expect(updateTaskSchema.parse({ dueDate: null, assigneeId: null })).toEqual({ dueDate: null, assigneeId: null });
  });

  it('deduplicates comment picture IDs before counting', () => {
    expect(addCommentSchema.parse({ fileIds: [1, 1, 2, 3, 4] })).toEqual({
      body: '', fileIds: [1, 2, 3, 4],
    });
  });
});
