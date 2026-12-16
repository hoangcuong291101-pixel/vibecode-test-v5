// HR template core: pure helpers, text, search and the HR role table.
import { describe, expect, it } from 'vitest';
import { hasUpdate, parseOptionalId, parsePage, positiveIdSchema, requiredText, searchQuerySchema, searchTermSchema } from '../../pure/common';
import { COLORS } from '../../pure/utils/colors';
import { isValidDay } from '../../pure/utils/dates';
import { INVALID_DATA } from '../../pure/utils/errors';
import { detectImageType, IMAGE_SIGNATURE_BYTES } from '../../pure/utils/image-types';
import { lengthOf } from '../../pure/utils/text';
import { normalise } from '../../utils/text';
import { HR_DEFAULT_ROLE as DEFAULT_ROLE, HR_ROLE_IDS as ROLE_IDS, HR_ROLE_LABELS as ROLE_LABELS, hrCan as can, isAdminRole } from '../../helpers/hr-roles';
import { firstError } from '../support/first-error';

describe('common/schemas/common', () => {
  it('validates requiredText with trimming and Unicode length', () => {
    const schema = requiredText(5, 'Trống', 'Quá dài');
    expect(schema.parse('  abc  ')).toBe('abc');
    expect(schema.parse('🧪'.repeat(5))).toBe('🧪'.repeat(5));
    expect(firstError(schema, '')).toBe('Trống');
    expect(firstError(schema, '   ')).toBe('Trống');
    expect(firstError(schema, '123456')).toBe('Quá dài');
    expect(firstError(schema, '🧪'.repeat(6))).toBe('Quá dài');
  });

  it('validates positiveIdSchema and parseOptionalId', () => {
    const idSchema = positiveIdSchema('ID lỗi');
    expect(idSchema.parse(1)).toBe(1);
    expect(firstError(idSchema, 0)).toBe('ID lỗi');
    expect(firstError(idSchema, -5)).toBe('ID lỗi');
    expect(firstError(idSchema, 1.5)).toBe('ID lỗi');
    expect(firstError(idSchema, '1')).toBe('ID lỗi');

    expect(parseOptionalId('42')).toBe(42);
    expect(parseOptionalId(undefined)).toBeUndefined();
    expect(parseOptionalId(null)).toBeUndefined();
    expect(parseOptionalId('0')).toBeUndefined();
    expect(parseOptionalId('-1')).toBeUndefined();
    expect(parseOptionalId('12abc')).toBeUndefined();
  });

  it('checks hasUpdate', () => {
    expect(hasUpdate({})).toBe(false);
    expect(hasUpdate({ a: undefined, b: undefined })).toBe(false);
    expect(hasUpdate({ a: undefined, b: 'x' })).toBe(true);
    expect(hasUpdate({ a: null })).toBe(true);
  });
});

describe('common/schemas/search', () => {
  it('validates search terms and parsePage', () => {
    expect(searchTermSchema.parse(undefined)).toBe('');
    expect(searchTermSchema.parse('  dev  ')).toBe('dev');
    expect(firstError(searchTermSchema, 'a'.repeat(101))).toBe('Từ khoá tìm kiếm tối đa 100 ký tự.');
    expect(searchQuerySchema.parse({ q: '  hr  ' })).toEqual({ q: 'hr' });

    expect(parsePage('3')).toBe(3);
    expect(parsePage('0')).toBe(1);
    expect(parsePage('-2')).toBe(1);
    expect(parsePage('abc')).toBe(1);
    expect(parsePage(null)).toBe(1);
  });
});

describe('common/utils/colors', () => {
  it('exposes the 8 standard palette colors', () => {
    expect(COLORS).toEqual(['gray', 'red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple']);
  });
});

describe('common/utils/errors', () => {
  it('exports the standard invalid-data message', () => {
    expect(INVALID_DATA).toBe('Dữ liệu gửi lên không hợp lệ.');
  });
});

describe('common/utils/text', () => {
  it('counts Unicode code points rather than UTF-16 code units', () => {
    expect(lengthOf('')).toBe(0);
    expect(lengthOf('abc')).toBe(3);
    expect(lengthOf('Nguyễn Ánh')).toBe(10);
    expect(lengthOf('🧪')).toBe(1);
    expect(lengthOf('🧪'.repeat(50))).toBe(50);
  });
});

describe('common/utils/dates', () => {
  it('accepts valid days between 2000 and 2100 including leap years', () => {
    expect(isValidDay('2000-02-29')).toBe(true);
    expect(isValidDay('2024-02-29')).toBe(true);
    expect(isValidDay('2100-12-31')).toBe(true);
    expect(isValidDay('2026-06-15')).toBe(true);
  });

  it('rejects malformed strings, out-of-range years, and nonexistent calendar dates', () => {
    expect(isValidDay('')).toBe(false);
    expect(isValidDay('2026/06/15')).toBe(false);
    expect(isValidDay('2026-6-5')).toBe(false);
    expect(isValidDay('1999-12-31')).toBe(false);
    expect(isValidDay('2101-01-01')).toBe(false);
    expect(isValidDay('2025-02-29')).toBe(false);
    expect(isValidDay('2026-02-30')).toBe(false);
    expect(isValidDay('2026-04-31')).toBe(false);
    expect(isValidDay('2026-13-01')).toBe(false);
    expect(isValidDay('2026-00-10')).toBe(false);
  });
});

describe('common/utils/image-types', () => {
  it('detects JPEG, PNG, GIF87a, GIF89a, and WEBP magic bytes', () => {
    expect(IMAGE_SIGNATURE_BYTES).toBe(12);
    expect(detectImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
    expect(detectImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe('image/png');
    expect(detectImageType(new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x37, 0x61]))).toBe('image/gif');
    expect(detectImageType(new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]))).toBe('image/gif');
    expect(detectImageType(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]))).toBe('image/webp');
  });

  it('returns null for empty, truncated, SVG, PDF, or mismatched RIFF payloads', () => {
    expect(detectImageType(new Uint8Array([]))).toBeNull();
    expect(detectImageType(new Uint8Array([0x89, 0x50, 0x4e]))).toBeNull();
    expect(detectImageType(new TextEncoder().encode('<svg></svg>'))).toBeNull();
    expect(detectImageType(new TextEncoder().encode('%PDF-1.4'))).toBeNull();
    expect(detectImageType(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x41, 0x56, 0x49, 0x20]))).toBeNull();
  });
});

describe('be/utils/text', () => {
  it('normalises Vietnamese diacritics, đ/Đ, and lowercases', () => {
    expect(normalise('Nguyễn Minh Ánh')).toBe('nguyen minh anh');
    expect(normalise('Đỗ Đức Đạt')).toBe('do duc dat');
    expect(normalise('Kỹ Thuật Phần Mềm')).toBe('ky thuat phan mem');
    expect(normalise('')).toBe('');
  });
});

describe('be/helpers/workspace-roles', () => {
  it('defines role metadata and enforces RBAC hierarchy', () => {
    expect(ROLE_IDS).toEqual(['owner', 'admin', 'recruiter', 'interviewer']);
    expect(DEFAULT_ROLE).toBe('interviewer');
    expect(ROLE_LABELS.owner).toBe('Quản trị (chủ)');

    expect(isAdminRole('owner')).toBe(true);
    expect(isAdminRole('admin')).toBe(true);
    expect(isAdminRole('recruiter')).toBe(false);
    expect(isAdminRole('interviewer')).toBe(false);

    // Interviewer: only activity.create
    expect(can('interviewer', 'activity.create')).toBe(true);
    expect(can('interviewer', 'job.view_all')).toBe(false);
    expect(can('interviewer', 'candidate.view_all')).toBe(false);

    // Recruiter: recruitment & basic employee view, no sensitive/settings/delete
    expect(can('recruiter', 'job.manage')).toBe(true);
    expect(can('recruiter', 'employee.view_basic')).toBe(true);
    expect(can('recruiter', 'employee.view_sensitive')).toBe(false);
    expect(can('recruiter', 'settings.manage')).toBe(false);

    // Admin: all except workspace.delete
    expect(can('admin', 'employee.view_sensitive')).toBe(true);
    expect(can('admin', 'member.manage')).toBe(true);
    expect(can('admin', 'workspace.delete')).toBe(false);

    // Owner: workspace.delete
    expect(can('owner', 'workspace.delete')).toBe(true);
  });
});

describe('hr-management workspace roles', () => {
  it('enforces HR role permissions for owner, admin, recruiter, and interviewer', () => {
    expect(can('owner', 'workspace.delete')).toBe(true);
    expect(can('admin', 'workspace.delete')).toBe(false);
    expect(can('admin', 'employee.manage')).toBe(true);
    expect(can('recruiter', 'employee.manage')).toBe(false);
    expect(can('recruiter', 'candidate.manage')).toBe(true);
    expect(can('interviewer', 'candidate.manage')).toBe(false);
    expect(can('interviewer', 'activity.create')).toBe(true);

    expect(isAdminRole('owner')).toBe(true);
    expect(isAdminRole('admin')).toBe(true);
    expect(isAdminRole('recruiter')).toBe(false);
    expect(isAdminRole('interviewer')).toBe(false);
  });
});
