import { describe, expect, it } from 'vitest';
import {
  addApplicationSchema,
  candidateLabelsSchema,
  createActivitySchema,
  createCandidateSchema,
  moveApplicationSchema,
  rejectApplicationSchema,
  renameStageSchema,
  updateCandidateSchema,
} from "../candidates.schema";
import { UPDATE_EMPTY } from '../../../core/pure/common';
import { defaultCriteriaSchema, departmentSchema, emailTemplateSchema, updateSettingsSchema } from "../hr-org.schema";
import { jobBodySchema, jobMembersSchema, jobStatusSchema, publicApplySchema } from "../jobs.schema";

function firstError(schema: { safeParse: (d: unknown) => { success: boolean; error?: { issues: Array<{ message: string }> } } }, data: unknown) {
  const res = schema.safeParse(data);
  return res.success ? null : res.error?.issues[0]?.message ?? null;
}

describe('schemas/recruiting', () => {
  it('validates updateSettingsSchema', () => {
    expect(firstError(updateSettingsSchema, {})).toBe(UPDATE_EMPTY);
    expect(updateSettingsSchema.parse({ careersSlug: '  HOA-SEN-2026  ', careersEnabled: true })).toEqual({
      careersSlug: 'hoa-sen-2026',
      careersEnabled: true,
    });
    expect(firstError(updateSettingsSchema, { contactEmail: 'bad-email' })).toBe('Email liên hệ không hợp lệ.');
    expect(firstError(updateSettingsSchema, { careersSlug: 'ab' })).toBe(
      'Mã trang tuyển dụng gồm 3–40 ký tự chữ thường, số hoặc dấu gạch ngang.',
    );
  });

  it('validates departmentSchema, emailTemplateSchema, and defaultCriteriaSchema', () => {
    expect(departmentSchema.parse({ name: '  Kỹ thuật  ' })).toEqual({ name: 'Kỹ thuật', color: 'blue' });
    expect(firstError(departmentSchema, { name: '' })).toBe('Tên phòng ban không được để trống.');
    expect(firstError(departmentSchema, { name: 'a'.repeat(41) })).toBe('Tên phòng ban tối đa 40 ký tự.');

    expect(emailTemplateSchema.parse({ name: 'Mời PV', subject: 'Thư mời', body: 'Nội dung' })).toEqual({
      name: 'Mời PV',
      subject: 'Thư mời',
      body: 'Nội dung',
    });
    expect(firstError(emailTemplateSchema, { name: '', subject: 'a', body: 'b' })).toBe('Tên mẫu email không được để trống.');

    expect(defaultCriteriaSchema.parse({ items: ['A', 'B', 'C'] })).toEqual({ items: ['A', 'B', 'C'] });
    expect(firstError(defaultCriteriaSchema, { items: ['A', 'B'] })).toBe('Cần từ 3 đến 5 tiêu chí đánh giá.');
    expect(firstError(defaultCriteriaSchema, { items: ['1', '2', '3', '4', '5', '6'] })).toBe('Cần từ 3 đến 5 tiêu chí đánh giá.');
  });

  it('validates jobBodySchema including salary range and criteria bounds', () => {
    const validJob = {
      title: 'Backend Engineer',
      departmentId: 1,
      location: 'TP.HCM',
      employmentType: 'full_time' as const,
      headcount: 2,
      ownerId: 1,
      description: 'Phát triển hệ thống.',
    };
    const parsed = jobBodySchema.parse(validJob);
    expect(parsed.salaryVisible).toBe(true);
    expect(parsed.memberIds).toEqual([]);

    expect(firstError(jobBodySchema, { ...validJob, headcount: 0 })).toBe('Số lượng cần tuyển tối thiểu 1.');
    expect(firstError(jobBodySchema, { ...validJob, headcount: 100 })).toBe('Số lượng cần tuyển tối đa 99.');
    expect(firstError(jobBodySchema, { ...validJob, salaryMin: 20_000_000, salaryMax: 15_000_000 })).toBe(
      'Lương đến phải lớn hơn hoặc bằng lương từ.',
    );
    expect(firstError(jobBodySchema, { ...validJob, deadline: '20/12/2026' })).toBe('Hạn nộp không hợp lệ.');
    expect(firstError(jobBodySchema, { ...validJob, criteria: ['A', 'B'] })).toBe('Cần từ 3 đến 5 tiêu chí đánh giá.');
  });

  it('validates jobStatusSchema, jobMembersSchema, and publicApplySchema', () => {
    expect(jobStatusSchema.parse({ status: 'paused' })).toEqual({ status: 'paused' });
    expect(firstError(jobStatusSchema, { status: 'archived' })).toBe('Trạng thái tin không hợp lệ.');
    expect(jobMembersSchema.parse({ userIds: [1, 2] })).toEqual({ userIds: [1, 2] });

    expect(
      publicApplySchema.parse({
        fullName: 'Trần Văn A',
        email: 'a@example.com',
        phone: '0901234567',
        consent: true,
      }),
    ).toMatchObject({ source: 'careers_page', coverLetter: '' });
    expect(firstError(publicApplySchema, { fullName: 'A', email: 'a@b.com', phone: '090', consent: false })).toBe(
      'Bạn cần đồng ý để chúng tôi xử lý hồ sơ.',
    );
  });

  it('validates candidate CRUD, labels, applications, kanban move, reject, renameStage, and activities', () => {
    expect(createCandidateSchema.parse({ fullName: 'Lê Minh', jobId: 1 })).toMatchObject({
      fullName: 'Lê Minh',
      jobId: 1,
      source: 'other',
      labelIds: [],
    });
    expect(firstError(createCandidateSchema, { fullName: '', jobId: 1 })).toBe('Vui lòng nhập họ và tên.');
    expect(firstError(createCandidateSchema, { fullName: 'Lê Minh', email: 'invalid', jobId: 1 })).toBe('Email không hợp lệ.');

    expect(updateCandidateSchema.parse({ fullName: 'Lê Minh' }).source).toBe('other');
    expect(candidateLabelsSchema.parse({ labelIds: [1, 2] })).toEqual({ labelIds: [1, 2] });
    expect(addApplicationSchema.parse({ jobId: 3 })).toEqual({ jobId: 3, stageKey: 'applied' });

    expect(moveApplicationSchema.parse({ stage: 'interview', index: 0 })).toEqual({ stage: 'interview', index: 0 });
    expect(firstError(moveApplicationSchema, { stage: '', index: 0 })).toBe('Vòng tuyển không hợp lệ.');
    expect(moveApplicationSchema.safeParse({ stage: 'interview', index: -1 }).success).toBe(false);

    expect(firstError(rejectApplicationSchema, { reason: '' })).toBe('Vui lòng chọn lý do loại.');
    expect(firstError(renameStageSchema, { label: '' })).toBe('Tên vòng không được để trống.');

    expect(createActivitySchema.parse({ content: 'Đã gọi điện' })).toEqual({ kind: 'note', content: 'Đã gọi điện' });
    expect(firstError(createActivitySchema, { kind: 'sms', content: 'hi' })).toBe('Loại hoạt động không hợp lệ.');
  });
});
