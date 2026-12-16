import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { signInSchema, signUpSchema, USERNAME_EMPTY, USERNAME_FORMAT, USERNAME_TOO_LONG, USERNAME_TOO_SHORT } from 'backend/contract';
import { profileSchema, profileSchemaFor } from 'backend/contract';
import { addCommentSchema, editCommentSchema } from 'backend/contract';
import { inviteLookupSchema } from 'backend/contract';
import { createLabelSchema, updateLabelSchema } from 'backend/contract';
import { createNoteSchema } from 'backend/contract';
import { addSubtaskSchemaForCount, TOO_MANY_SUBTASKS } from 'backend/contract';
import { INVALID_STATUS } from 'backend/contract';
import { createTaskSchema, INVALID_TASK_ASSIGNEE, INVALID_TASK_LABEL } from 'backend/contract';
import { CONFIRMATION_MISMATCH, createWorkspaceSchema, deleteWorkspaceSchemaFor, updateWorkspaceSchema } from 'backend/contract';
import { INVALID_DATA } from 'backend/contract';
import { fieldErrors, focusField, serverErrorField } from '../helpers/form-errors';
import { passwordFormSchema } from '../../modules/account/account-forms';
import signUpSource from '../../modules/auth/screens/SignUpScreen.tsx?raw';
import accountSource from '../../modules/account/screens/AccountScreen.tsx?raw';
import createTeamSource from '../layouts/CreateTeamSheet.tsx?raw';
import settingsSource from '../../modules/team-workspace/components/SettingsTab.tsx?raw';
import inviteSource from '../../modules/team-workspace/components/InviteSheet.tsx?raw';
import labelSource from '../../submodules/task-checklist--team-workspace/LabelSheet.tsx?raw';
import taskSheetSource from '../../modules/task-checklist/components/TaskSheet.tsx?raw';
import commentSource from '../../modules/task-checklist/components/CommentSection.tsx?raw';
import noteSource from '../../modules/personal-notes/NoteSheet.tsx?raw';
const readBackend = (rel: string) => readFileSync(path.resolve(process.cwd(), '../backend', rel), 'utf8');
const accountServiceSource = readBackend('modules/account/account.service.ts');
const authServiceSource = readBackend('modules/auth/auth.service.ts');
const invitationServiceSource = readBackend('modules/team-workspace/invitations.service.ts');
const labelServiceSource = readBackend('modules/task-checklist/labels.service.ts');

const VALID_PASSWORD = 'Moi123';

describe('fieldErrors', () => {
  it('returns the parsed data when every field is valid', () => {
    const result = fieldErrors(signUpSchema, { displayName: ' Lan ', username: ' LanNguyen ', password: 'abc123' });
    expect(result).toEqual({ success: true, data: { displayName: 'Lan', username: 'lannguyen', password: 'abc123' } });
  });

  it('keeps only the first error of a field that breaks two rules', () => {
    // A space comes before the length rule: "␠ab" is reported as whitespace, not as too short.
    const result = fieldErrors(signUpSchema, { displayName: 'Lan', username: 'lan', password: ' ab' });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.errors).toEqual({ password: 'Mật khẩu không đúng định dạng (không được có khoảng trắng).' });
    expect(result.firstField).toBe('password');
  });

  it('gives each wrong field its own error and focuses the first one in schema order', () => {
    const result = fieldErrors(signUpSchema, { displayName: '   ', username: 'AB', password: '' });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.errors).toEqual({
      username: 'Tên đăng nhập cần ít nhất 3 ký tự.',
      displayName: 'Vui lòng nhập tên hiển thị.',
      password: 'Vui lòng nhập mật khẩu.',
    });
    // signUpSchema checks username → display name → password.
    expect(Object.keys(result.errors)).toEqual(['username', 'displayName', 'password']);
    expect(result.firstField).toBe('username');
  });

  it('follows the schema order, not the order of the values', () => {
    const result = fieldErrors(signInSchema, { password: '', username: '' });
    expect(result.success ? undefined : result.firstField).toBe('username');
  });

  it('joins nested paths with dots, such as one subtask row', () => {
    const result = fieldErrors(createTaskSchema, {
      title: 'Viết báo cáo',
      subtasks: [{ title: 'Bước 1' }, { title: '   ' }, { title: 'x'.repeat(201) }],
    });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.errors).toEqual({
      'subtasks.1.title': 'Tên việc con không được để trống.',
      'subtasks.2.title': 'Tên việc con tối đa 200 ký tự.',
    });
    expect(result.firstField).toBe('subtasks.1.title');
  });

  it('puts an error without a path under "form" and does not focus it', () => {
    const result = fieldErrors(profileSchema, {});
    expect(result).toEqual({ success: false, errors: { form: 'Không có thông tin nào để cập nhật.' }, firstField: undefined });
  });

  it('puts a body that is not an object under "form"', () => {
    const result = fieldErrors(signInSchema, ['lan', 'secret']);
    expect(result).toEqual({ success: false, errors: { form: INVALID_DATA }, firstField: undefined });
  });

  it('focuses the first field even when a root error comes first', () => {
    const schema = z.object({ a: z.string() }).superRefine((_, context) => {
      context.addIssue({ code: 'custom', message: 'root' });
      context.addIssue({ code: 'custom', path: ['a'], message: 'a sai' });
    });
    const result = fieldErrors(schema, { a: '' });
    expect(result.success ? undefined : result).toEqual({ success: false, errors: { form: 'root', a: 'a sai' }, firstField: 'a' });
  });
});

describe('serverErrorField', () => {
  const map = { 'Tên đăng nhập đã có người dùng': 'username' };

  it('returns the field of a known sentence', () => {
    expect(serverErrorField('Tên đăng nhập đã có người dùng', map)).toBe('username');
  });

  it('sends an unknown sentence to "form"', () => {
    expect(serverErrorField('Có lỗi, hãy thử lại.', map)).toBe('form');
    expect(serverErrorField('', map)).toBe('form');
  });

  it('does not match a sentence that differs by case or punctuation', () => {
    expect(serverErrorField('tên đăng nhập đã có người dùng', map)).toBe('form');
    expect(serverErrorField('Tên đăng nhập đã có người dùng.', map)).toBe('form');
  });

  it('ignores names inherited from Object.prototype', () => {
    expect(serverErrorField('toString', map)).toBe('form');
    expect(serverErrorField('constructor', map)).toBe('form');
  });
});

// Minimal DOM stand-ins: focusField only needs querySelectorAll, getClientRects, tabIndex, querySelector and focus.
type FakeElement = HTMLElement & { focus: ReturnType<typeof vi.fn> };

function element({ visible = true, tabIndex = 0, children = {} as Record<string, FakeElement | null> } = {}): FakeElement {
  return {
    tabIndex,
    focus: vi.fn(),
    getClientRects: () => ({ length: visible ? 1 : 0 }),
    querySelector: (selector: string) => children[selector] ?? null,
  } as unknown as FakeElement;
}

function root(byTestId: Record<string, FakeElement[]>) {
  const querySelectorAll = vi.fn((selector: string) => {
    const match = /^\[data-test="(.+)"\]$/.exec(selector);
    return (match ? byTestId[match[1]] ?? [] : []) as unknown as NodeListOf<HTMLElement>;
  });
  return { querySelectorAll } as unknown as ParentNode & { querySelectorAll: typeof querySelectorAll };
}

describe('focusField', () => {
  afterEach(() => vi.unstubAllGlobals());
  const stubCss = () => vi.stubGlobal('CSS', { escape: (value: string) => value });

  it('does nothing without a field or for a field with no control', () => {
    stubCss();
    const dom = root({});
    focusField(undefined, { title: 'task-form-title' }, dom);
    focusField('form', { title: 'task-form-title' }, dom);
    expect(dom.querySelectorAll).not.toHaveBeenCalled();
  });

  it('focuses the control of the field', () => {
    stubCss();
    const input = element();
    const dom = root({ 'task-form-title': [input] });
    focusField('title', { title: 'task-form-title' }, dom);
    expect(dom.querySelectorAll).toHaveBeenCalledWith('[data-test="task-form-title"]');
    expect(input.focus).toHaveBeenCalledOnce();
  });

  it('escapes the data-test value in the selector', () => {
    const escape = vi.fn((value: string) => `esc(${value})`);
    vi.stubGlobal('CSS', { escape });
    const dom = root({});
    focusField('title', { title: 'a"b' }, dom);
    expect(escape).toHaveBeenCalledWith('a"b');
    expect(dom.querySelectorAll).toHaveBeenCalledWith('[data-test="esc(a"b)"]');
  });

  it('uses the first path segment for a nested field such as subtasks.1.title', () => {
    stubCss();
    const input = element();
    const dom = root({ 'subtasks-input': [input] });
    focusField('subtasks.1.title', { subtasks: 'subtasks-input' }, dom);
    expect(input.focus).toHaveBeenCalledOnce();
  });

  it('prefers an exact entry for the full path over its first segment', () => {
    stubCss();
    const row = element();
    const list = element();
    const dom = root({ 'row-1': [row], list: [list] });
    focusField('subtasks.1', { 'subtasks.1': 'row-1', subtasks: 'list' }, dom);
    expect(row.focus).toHaveBeenCalledOnce();
    expect(list.focus).not.toHaveBeenCalled();
  });

  it('skips hidden copies and focuses the visible one (desktop and phone layouts)', () => {
    stubCss();
    const hidden = element({ visible: false });
    const shown = element();
    const dom = root({ 'comments-input': [hidden, shown] });
    focusField('body', { body: 'comments-input' }, dom);
    expect(hidden.focus).not.toHaveBeenCalled();
    expect(shown.focus).toHaveBeenCalledOnce();
  });

  it('does nothing when every copy is hidden', () => {
    stubCss();
    const hidden = element({ visible: false });
    focusField('body', { body: 'comments-input' }, root({ 'comments-input': [hidden] }));
    expect(hidden.focus).not.toHaveBeenCalled();
  });

  it('focuses the pressed button of a button group', () => {
    stubCss();
    const pressed = element();
    const first = element();
    const group = element({ tabIndex: -1, children: { 'button[aria-pressed="true"]': pressed, 'button, input, [tabindex]': first } });
    focusField('color', { color: 'label-color-option' }, root({ 'label-color-option': [group] }));
    expect(group.focus).not.toHaveBeenCalled();
    expect(pressed.focus).toHaveBeenCalledOnce();
    expect(first.focus).not.toHaveBeenCalled();
  });

  it('falls back to the first control of a group when no button is pressed', () => {
    stubCss();
    const first = element();
    const group = element({ tabIndex: -1, children: { 'button, input, [tabindex]': first } });
    focusField('fileIds', { fileIds: 'comment-image-add' }, root({ 'comment-image-add': [group] }));
    expect(first.focus).toHaveBeenCalledOnce();
  });
});

// Each form keeps its "server sentence → field" table as a module constant. Read it from the source so the
// test checks the table the form really uses, without exporting it from the screen.
const CONSTANTS: Record<string, string> = { TOO_MANY_SUBTASKS, INVALID_DATA, CONFIRMATION_MISMATCH, INVALID_STATUS, INVALID_TASK_ASSIGNEE, INVALID_TASK_LABEL, USERNAME_EMPTY, USERNAME_FORMAT, USERNAME_TOO_LONG, USERNAME_TOO_SHORT };

function table(source: string, name: string): Record<string, string> {
  const start = source.indexOf(`const ${name} = {`);
  if (start < 0) throw new Error(`const ${name} not found`);
  const body = source.slice(start, source.indexOf('}', start));
  const entries: Record<string, string> = {};
  for (const match of body.matchAll(/(?:'([^']*)'|\[(\w+)\]|(\w+))\s*:\s*'([^']*)'/g)) {
    const key = match[1] ?? (match[2] ? CONSTANTS[match[2]] : match[3]);
    if (key === undefined) throw new Error(`unknown constant ${match[2]} in ${name}`);
    entries[key] = match[4];
  }
  return entries;
}

// Sentences the services send themselves (not from a schema).
const SERVICE_SOURCES = [accountServiceSource, authServiceSource, invitationServiceSource, labelServiceSource].join('\n');

type FormCase = {
  form: string;
  serverMap: Record<string, string>;
  fieldIds: Record<string, string>;
  // Wrong values typed into the form; the server would answer each with the same sentence.
  schema: z.ZodType;
  wrong: Record<string, unknown>[];
  // Sentences only the service sends, and the field each must land on.
  serviceOnly?: Record<string, string>;
};

const FORMS: FormCase[] = [
  {
    form: 'Đăng ký',
    serverMap: table(signUpSource, 'serverFields'),
    fieldIds: table(signUpSource, 'fields'),
    schema: signUpSchema,
    wrong: [],
    serviceOnly: { 'Tên đăng nhập đã có người dùng': 'username' },
  },
  {
    form: 'Hồ sơ',
    serverMap: table(accountSource, 'profileServerFields'),
    fieldIds: table(accountSource, 'profileFields'),
    schema: profileSchemaFor('lan'),
    wrong: [],
    serviceOnly: { 'Tên đăng nhập đã có người dùng': 'username' },
  },
  {
    form: 'Đổi mật khẩu',
    serverMap: table(accountSource, 'passwordServerFields'),
    fieldIds: table(accountSource, 'passwordFields'),
    schema: passwordFormSchema,
    wrong: [],
    serviceOnly: { 'Mật khẩu hiện tại không đúng.': 'currentPassword' },
  },
  {
    form: 'Tạo nhóm',
    serverMap: table(createTeamSource, 'SERVER_FIELDS'),
    fieldIds: table(createTeamSource, 'FIELD_IDS'),
    schema: createWorkspaceSchema,
    wrong: [{ name: '', color: 'blue' }, { name: '   ', color: 'blue' }, { name: 'x'.repeat(61), color: 'blue' }, { name: 'Nhóm A', color: 'Blue' }],
  },
  {
    form: 'Cài đặt nhóm',
    serverMap: table(settingsSource, 'INFO_SERVER_FIELDS'),
    fieldIds: table(settingsSource, 'INFO_FIELDS'),
    schema: updateWorkspaceSchema,
    wrong: [{ name: '' }, { name: 'x'.repeat(61) }, { color: 'pink' }],
  },
  {
    form: 'Xoá nhóm',
    serverMap: table(settingsSource, 'DELETE_SERVER_FIELDS'),
    fieldIds: table(settingsSource, 'DELETE_FIELDS'),
    schema: deleteWorkspaceSchemaFor('Nhóm A'),
    wrong: [{ confirmName: '' }, { confirmName: 'nhóm a' }, { confirmName: ' Nhóm A' }, { confirmName: 'Nhóm A ' }],
  },
  {
    form: 'Mời thành viên',
    serverMap: table(inviteSource, 'LOOKUP_SERVER_FIELDS'),
    fieldIds: table(inviteSource, 'FIELD_IDS'),
    schema: inviteLookupSchema,
    wrong: [{ username: '' }, { username: '   ' }, { username: '@' }],
  },
  {
    form: 'Nhãn',
    serverMap: table(labelSource, 'SERVER_FIELDS'),
    fieldIds: table(labelSource, 'FIELD_IDS'),
    schema: createLabelSchema,
    wrong: [{ name: '', color: 'blue' }, { name: ' ', color: 'blue' }, { name: 'x'.repeat(31), color: 'blue' }, { name: 'Gấp', color: 'navy' }],
    serviceOnly: { 'Đã có nhãn tên này.': 'name' },
  },
  {
    form: 'Tạo / sửa việc',
    serverMap: table(taskSheetSource, 'SERVER_FIELDS'),
    fieldIds: table(taskSheetSource, 'FIELD_IDS'),
    schema: createTaskSchema,
    wrong: [
      { title: '' },
      { title: '   ' },
      { title: 'x'.repeat(201) },
      { title: 'Việc', description: 'x'.repeat(5001) },
      { title: 'Việc', dueDate: '2026-02-30' },
      { title: 'Việc', assigneeId: 1.5 },
      { title: 'Việc', labelIds: [1, 1] },
      { title: 'Việc', labelIds: Array.from({ length: 11 }, (_, index) => index + 1) },
      { title: 'Việc', subtasks: [{ title: '' }] },
      { title: 'Việc', subtasks: [{ title: 'x'.repeat(201) }] },
      { title: 'Việc', subtasks: Array.from({ length: 51 }, () => ({ title: 'a' })) },
    ],
  },
  {
    form: 'Bình luận',
    serverMap: table(commentSource, 'DRAFT_SERVER_ERRORS'),
    fieldIds: table(commentSource, 'DRAFT_FIELDS'),
    schema: addCommentSchema,
    wrong: [{ body: '' }, { body: '   ' }, { body: 'x'.repeat(2001) }, { body: 'x'.repeat(2001), fileIds: [1] }, { body: 'a', fileIds: [1, 2, 3, 4, 5] }, { body: 'a', fileIds: [0] }],
  },
  {
    form: 'Ghi chú',
    serverMap: table(noteSource, 'SERVER_ERRORS'),
    fieldIds: table(noteSource, 'NOTE_FIELDS'),
    schema: createNoteSchema,
    wrong: [{ title: '' }, { title: '  ' }, { title: 'x'.repeat(121) }, { title: 'Ghi chú', body: 'x'.repeat(5001) }],
  },
];

describe.each(FORMS)('server sentences of the form "$form"', ({ serverMap, fieldIds, schema, wrong, serviceOnly = {} }) => {
  it('has a non-empty table whose fields all have a control to focus', () => {
    expect(Object.keys(serverMap).length).toBeGreaterThan(0);
    for (const field of Object.values(serverMap)) expect(Object.keys(fieldIds)).toContain(field);
  });

  it('lands each wrong value on the same field whether the form or the server reports it', () => {
    for (const values of wrong) {
      const local = fieldErrors(schema, values);
      expect(local.success, JSON.stringify(values).slice(0, 80)).toBe(false);
      if (local.success || !local.firstField) throw new Error('expected a field error');
      const message = local.errors[local.firstField]!;
      expect(serverErrorField(message, serverMap), message).toBe(local.firstField.split('.')[0]);
    }
  });

  it('sends each sentence only the service knows to its field', () => {
    for (const [message, field] of Object.entries(serviceOnly)) {
      expect(SERVICE_SOURCES).toContain(`'${message}'`);
      expect(serverErrorField(message, serverMap)).toBe(field);
    }
  });

  it('sends any other sentence to the form', () => {
    expect(serverErrorField('Bạn không còn ở trong nhóm này.', serverMap)).toBe('form');
    expect(serverErrorField('Có lỗi, hãy thử lại.', serverMap)).toBe('form');
  });
});

describe('field order of shared schemas (first error to focus)', () => {
  it('team: name before colour', () => {
    const result = fieldErrors(createWorkspaceSchema, { name: '', color: 'pink' });
    expect(result.success ? undefined : result).toEqual({
      success: false,
      errors: { name: 'Tên nhóm không được để trống.', color: 'Màu nhóm không hợp lệ.' },
      firstField: 'name',
    });
  });

  it('label: name before colour, also in the edit form', () => {
    for (const schema of [createLabelSchema, updateLabelSchema.required()]) {
      const result = fieldErrors(schema, { name: 'x'.repeat(31), color: 'navy' });
      expect(result.success ? undefined : result).toEqual({
        success: false,
        errors: { name: 'Tên nhãn tối đa 30 ký tự.', color: 'Màu nhãn không hợp lệ.' },
        firstField: 'name',
      });
    }
  });

  it('delete team: the typed name must match exactly', () => {
    const schema = deleteWorkspaceSchemaFor('Nhóm A');
    expect(fieldErrors(schema, { confirmName: 'Nhóm A' }).success).toBe(true);
    for (const confirmName of ['nhóm a', 'Nhóm A ', ' Nhóm A', 'Nhóm  A', '']) {
      const result = fieldErrors(schema, { confirmName });
      expect(result.success ? undefined : result.errors).toEqual({ confirmName: CONFIRMATION_MISMATCH });
    }
  });

  it('task: title → description → due date → assignee → labels → subtasks, one error per control', () => {
    const result = fieldErrors(createTaskSchema, {
      title: '',
      description: 'x'.repeat(5001),
      dueDate: '31/12/2026',
      assigneeId: 'lan',
      labelIds: [1, 1],
      subtasks: [{ title: '' }],
    });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.errors).toEqual({
      title: 'Tiêu đề không được để trống.',
      description: 'Mô tả tối đa 5000 ký tự.',
      dueDate: 'Hạn chót không hợp lệ.',
      assigneeId: 'Người được giao không còn ở trong nhóm.',
      labelIds: 'Nhãn không hợp lệ.',
      'subtasks.0.title': 'Tên việc con không được để trống.',
    });
    expect(result.firstField).toBe('title');
  });

  it('task: 11 labels report the cap, 51 subtasks report the subtask cap', () => {
    const result = fieldErrors(createTaskSchema, {
      title: 'Việc',
      labelIds: Array.from({ length: 11 }, (_, index) => index + 1),
      subtasks: Array.from({ length: 51 }, () => ({ title: 'a' })),
    });
    expect(result.success ? undefined : result.errors).toEqual({ labelIds: 'Mỗi việc gắn tối đa 10 nhãn.', subtasks: TOO_MANY_SUBTASKS });
  });

  it('subtask checklist: the cap is reported on the title input', () => {
    expect(fieldErrors(addSubtaskSchemaForCount(49), { title: 'a' }).success).toBe(true);
    const full = fieldErrors(addSubtaskSchemaForCount(50), { title: 'a' });
    expect(full.success ? undefined : full).toEqual({ success: false, errors: { title: TOO_MANY_SUBTASKS }, firstField: 'title' });
  });

  it('comment: text-or-image failure goes to the text box; an image error goes to the picker', () => {
    const empty = fieldErrors(addCommentSchema, { body: '   ', fileIds: [] });
    expect(empty.success ? undefined : empty).toEqual({ success: false, errors: { body: 'Nhập bình luận hoặc gắn ảnh.' }, firstField: 'body' });
    expect(fieldErrors(addCommentSchema, { body: '', fileIds: [7] }).success).toBe(true);

    const both = fieldErrors(addCommentSchema, { body: 'x'.repeat(2001), fileIds: [1, 2, 3, 4, 5] });
    expect(both.success ? undefined : both).toEqual({
      success: false,
      errors: { fileIds: 'Mỗi bình luận tối đa 4 ảnh.', body: 'Bình luận tối đa 2000 ký tự.' },
      firstField: 'fileIds',
    });
  });

  it('comment edit: empty and too long', () => {
    const empty = fieldErrors(editCommentSchema, { body: '  ' });
    expect(empty.success ? undefined : empty).toEqual({ success: false, errors: { body: 'Bình luận không được để trống.' }, firstField: 'body' });
    const long = fieldErrors(editCommentSchema, { body: '😀'.repeat(2001) });
    expect(long.success ? undefined : long.errors).toEqual({ body: 'Bình luận tối đa 2000 ký tự.' });
    expect(fieldErrors(editCommentSchema, { body: '😀'.repeat(2000) }).success).toBe(true);
  });

  it('profile: display name before username; the unchanged username is accepted as is', () => {
    const result = fieldErrors(profileSchemaFor('lan'), { displayName: '', username: 'LA' });
    expect(result.success ? undefined : result).toEqual({
      success: false,
      errors: { displayName: 'Vui lòng nhập tên hiển thị.', username: 'Tên đăng nhập cần ít nhất 3 ký tự.' },
      firstField: 'displayName',
    });
    expect(fieldErrors(profileSchemaFor('old-name'), { displayName: 'Lan', username: 'old-name' }).success).toBe(true);
  });

  it('password change: a valid form passes', () => {
    expect(fieldErrors(passwordFormSchema, { currentPassword: 'x', newPassword: VALID_PASSWORD, repeatPassword: VALID_PASSWORD }).success).toBe(true);
  });
});
