// Pure API contract shared between backend and frontends (web/mobile).
// Must NOT import hono, cloudflare:*, *.route.ts, *.service.ts, or *.repo.ts.

export * from './core/pure/common';
export * from './core/pure/utils/colors';
export * from './core/pure/utils/dates';
export * from './core/pure/utils/errors';
export * from './core/pure/utils/image-types';
export * from './core/pure/utils/text';

// Timesheet domain model shared by every module (dates, money, field pieces, world types, schedule engine).
export * from './core/pure/timesheet/dates';
export {
  idField,
  optionalText,
  optionalDate,
  optionalTime,
  timeField,
  dateField,
  moneyField,
  intIn,
  numberIn,
  scheduleTypeField,
  payKindField,
  object,
} from './core/pure/timesheet/fields';
export * from './core/pure/timesheet/format';
export * from './core/pure/timesheet/types';
export * from './core/pure/timesheet/account-fields';
export * from './core/pure/timesheet/schedule';
export * from './core/pure/timesheet/attendance-calc';

export * from './modules/staff-auth/auth.schema';
export * from './modules/timesheet-notifications/notifications.schema';
export * from './modules/staff-accounts/people.schema';
export * from './modules/staff-accounts/settings.schema';
export * from './modules/shift-schedule/schedule.schema';
export {
  LEAVE_MESSAGES,
  leaveRequestSchema,
  leaveReviewSchema,
} from './modules/leave-approval/leave.schema';
export * from './modules/leave-approval/leave-domain';
export * from './modules/attendance/attendance.schema';
export * from './modules/payroll/advances.schema';
export * from './modules/payroll/advances-domain';
export * from './modules/payroll/records.schema';
export * from './modules/payroll/pay-domain';
