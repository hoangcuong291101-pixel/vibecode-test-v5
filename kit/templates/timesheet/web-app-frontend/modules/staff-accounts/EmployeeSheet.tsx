// Employee sheet: Thông tin · Lịch làm · Lương · Tài khoản đăng nhập, saved together (SPEC O1, O2, O4).
import { useRef } from 'react';
import { DOW } from 'backend/contract';
import { fmtNum } from 'backend/contract';
import { moneyValue } from '../../core/helpers/numbers';
import { USERNAME_TAKEN } from 'backend/contract';
import { PEOPLE_MESSAGES, employeeSchema } from 'backend/contract';
import type { ScheduleType } from 'backend/contract';
import { savePerson } from './people-api';
import type { PeopleData, PersonRow } from './people-api';
import { FormError, MoneyField, PasswordField, SelectField, TextField } from '../../core/components/Field';
import SheetPanel, { CloseButton, SubmitButton } from '../../core/components/SheetPanel';
import { notify } from '../../core/components/ToastHost';
import { useForm } from '../../core/hooks/use-form';
import { AuthFieldTooltip, PASSWORD_RULES, USERNAME_RULES } from '../staff-auth';
import { SCHEDULE_LABEL } from './PeopleScreen';

const SERVER_FIELDS = {
  [PEOPLE_MESSAGES.typeOff]: 'status', [PEOPLE_MESSAGES.openEntry]: 'status', [PEOPLE_MESSAGES.rateDate]: 'rateDate',
  [PEOPLE_MESSAGES.rateLocked]: 'rateDate', [PEOPLE_MESSAGES.patternDate]: 'patternDate', [PEOPLE_MESSAGES.patternTemplate]: 'patternDate',
  [USERNAME_TAKEN]: 'username',
};
const DAYS = [0, 1, 2, 3, 4, 5, 6] as const;

type Props = { person: PersonRow | null; options: PeopleData['options']; preferType: ScheduleType; today: string; onClose: () => void; onSaved: () => void };
export default function EmployeeSheet({ person, options, preferType, today, onClose, onSaved }: Props) {
  const initialType: ScheduleType = person?.scheduleType ?? (options.types.shift && !options.types.fixed ? 'shift' : preferType);
  const rate = person?.rate ?? options.typeDefaults[initialType];
  const pattern = person?.pattern ?? DAYS.map(() => null);
  const form = useForm('employee', {
    fullName: person?.fullName ?? '', position: person?.position ?? '', birthDate: person?.birthDate ?? '', phone: person?.phone ?? '',
    startDate: person?.startDate ?? today, status: person?.status ?? (options.types[initialType] ? 'active' : 'inactive'), scheduleType: initialType as string,
    canEditOwnShifts: person?.canEditOwnShifts ?? false, payKind: rate.kind as string, payRate: fmtNum(rate.amount), rateDate: today, patternDate: today,
    username: person?.username ?? '', password: '',
    ...Object.fromEntries(DAYS.map(i => ['pattern' + i, pattern[i] ? String(pattern[i]) : ''])),
  } as Record<string, string | boolean>);
  const touched = useRef({ pay: false, rateDate: false, patternDate: false });
  const values = form.values as Record<string, string> & { canEditOwnShifts: boolean };
  const type = values.scheduleType as ScheduleType;
  const typeOn = options.types[type];

  // Mirrors the sketch: a type that is off forces "inactive"; a new profile takes the type's pay defaults until pay is typed.
  function changeType(next: ScheduleType) {
    form.set('scheduleType', next);
    if (!options.types[next]) form.set('status', 'inactive');
    if (!person && !touched.current.pay) {
      form.set('payKind', options.typeDefaults[next].kind);
      form.set('payRate', fmtNum(options.typeDefaults[next].amount));
    }
  }
  // A new profile's rate and pattern start with the person unless those dates were changed by hand.
  function changeStart(date: string) {
    form.set('startDate', date);
    if (person) return;
    if (!touched.current.rateDate) form.set('rateDate', date);
    if (!touched.current.patternDate) form.set('patternDate', date > today ? date : today);
  }
  const watch = (name: 'pay' | 'rateDate' | 'patternDate', field: string) => ({
    ...form.text(field),
    onChange: (event: { target: { value: string } }) => { touched.current[name] = true; form.set(field, event.target.value); },
  });

  const submit = () => form.submit(employeeSchema({ today, hasAccount: Boolean(person?.username) }), {
    ...values, canEditOwnShifts: values.canEditOwnShifts, payRate: moneyValue(values.payRate),
    pattern: DAYS.map(i => (values['pattern' + i] ? Number(values['pattern' + i]) : null)),
  }, async data => {
    await savePerson(person?.id ?? null, data);
    notify('Đã lưu nhân viên.');
    onSaved();
  }, SERVER_FIELDS);

  const templateOptions: [string, string][] = [['', 'Nghỉ'], ...options.templates.map(item => [String(item.id), item.name] as [string, string])];
  const fixed = options.fixed;
  return <SheetPanel scope="employee" title={person ? 'Sửa hồ sơ' : 'Thêm nhân viên'} onClose={onClose} onSubmit={submit}
    desc={person ? person.position : 'Tạo hồ sơ, đặt lịch, lương và cấp tài khoản trong một lần lưu.'}
    footer={<><CloseButton scope="employee" onClose={onClose}/><SubmitButton scope="employee" label="Lưu nhân viên" busy={form.busy}/></>}>
    <h3 className="form-sec">Thông tin</h3>
    <div className="grid2">
      <TextField form={form} name="fullName" label="Họ tên"/>
      <TextField form={form} name="position" label="Chức vụ"/>
      <TextField form={form} name="birthDate" label="Ngày sinh" type="date"/>
      <TextField form={form} name="phone" label="Số điện thoại" inputMode="tel"/>
      <div className="field">
        <label htmlFor="f-employee-startDate">Ngày vào làm</label>
        <input className="input" type="date" {...form.text('startDate')} onChange={event => changeStart(event.target.value)}/>
        <span className="err" data-test="employee-start-date-error">{form.errors.startDate ?? ''}</span>
      </div>
      <SelectField form={form} name="status" label="Trạng thái" options={[['active', 'Đang làm', !typeOn], ['inactive', 'Ngừng hoạt động']]}/>
    </div>
    <h3 className="form-sec">Lịch làm</h3>
    <div className="grid2">
      <div className="field">
        <label htmlFor="f-employee-scheduleType">Loại lịch</label>
        <select className="select" {...form.text('scheduleType')} onChange={event => changeType(event.target.value as ScheduleType)}>
          {(['fixed', 'shift'] as const).map(key => <option key={key} value={key}>{SCHEDULE_LABEL[key]}</option>)}
        </select>
        <span className="err" data-test="employee-schedule-type-error">{form.errors.scheduleType ?? ''}</span>
      </div>
      {!typeOn && <p className="muted sm" data-test="employee-type-off">Loại lịch này đang tắt. Hồ sơ chỉ lưu ở trạng thái ngừng hoạt động.</p>}
      {type === 'shift' && <label className="row"><input {...form.check('canEditOwnShifts')} disabled={!typeOn}/> Cho nhân viên tự sửa ca của mình</label>}
      {type === 'fixed' && fixed && <p className="muted sm" data-test="employee-fixed-summary">
        {'Lịch kế thừa · ' + fixed.days.map(day => DOW[day]).join(', ') + ' · ' + fixed.start + '–' + fixed.end}</p>}
      {type === 'shift' && <details data-test="employee-week">
        <summary>Mẫu tuần theo ca</summary>
        <div className="field">
          <label htmlFor="f-employee-patternDate">Áp dụng mẫu từ</label>
          <input className="input" type="date" {...watch('patternDate', 'patternDate')}/>
          <span className="err" data-test="employee-pattern-date-error">{form.errors.patternDate ?? ''}</span>
        </div>
        {DAYS.map(i => <SelectField key={i} form={form} name={'pattern' + i} label={DOW[i]} options={templateOptions}/>)}
      </details>}
      {!person && <p className="muted sm span2">Lương điền sẵn theo mặc định của loại lịch (Cài đặt), sửa được.</p>}
    </div>
    <h3 className="form-sec">Lương</h3>
    <div className="grid2">
      <div className="field">
        <label htmlFor="f-employee-payKind">Kiểu lương</label>
        <select className="select" {...watch('pay', 'payKind')}>
          <option value="hourly">Theo giờ</option><option value="monthly">Cố định theo tháng</option>
        </select>
        <span className="err" data-test="employee-pay-kind-error">{form.errors.payKind ?? ''}</span>
      </div>
      <MoneyField form={{ ...form, set: (name, value) => { touched.current.pay = true; form.set(name, value); } }} name="payRate" label="Mức lương (đồng)"/>
      <div className="field">
        <label htmlFor="f-employee-rateDate">Mức lương áp dụng từ</label>
        <input className="input" type="date" {...watch('rateDate', 'rateDate')}/>
        <span className="err" data-test="employee-rate-date-error">{form.errors.rateDate ?? ''}</span>
      </div>
    </div>
    <h3 className="form-sec">Tài khoản đăng nhập</h3>
    <div className="grid2">
      <TextField form={form} name="username" label="Tên đăng nhập"
        labelHelp={<AuthFieldTooltip label="tên đăng nhập" rules={USERNAME_RULES} testId="employee-username-help" />}
        placeholder="Ví dụ: lan_01" autoComplete="off" autoCapitalize="none"/>
      <PasswordField form={form} name="password" label={person?.username ? 'Mật khẩu mới' : 'Mật khẩu'}
        labelHelp={<AuthFieldTooltip label="mật khẩu" rules={PASSWORD_RULES} testId="employee-password-help" />}
        placeholder="Nhập mật khẩu" autoComplete="new-password"
        hint={person?.username ? 'Để trống nếu giữ mật khẩu hiện tại.' : 'Để trống cả hai ô nếu chưa cấp tài khoản.'}/>
    </div>
    <FormError form={form}/>
  </SheetPanel>;
}
