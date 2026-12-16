// Settings groups edited right on the card: schedule types, office hours, pay defaults, late, overtime, leave, advance, period, notify.
import { AlarmClock, Banknote, CalendarDays, Plane, Timer, Trash2, TriangleAlert } from 'lucide-react';
import { DOW, DOW_LONG, addDays, dow, hhmm, toMin, vnDate } from 'backend/contract';
import { fmtNum, money, numText } from 'backend/contract';
import { periodLabel, periodOf, periodTimes } from 'backend/contract';
import type { ScheduleType } from 'backend/contract';
import { NOTICE_KINDS } from 'backend/contract';
import {
  SETTINGS_MESSAGES, advanceSettingsSchema, fixedSchema, lateSchema, leaveSettingsSchema, notifySchema, overtimeSchema, periodSettingsSchema, typeDefaultSchema, typesSchema,
} from 'backend/contract';
import { removeItem } from './settings-api';
import { DateBox, HintBox } from '../../core/components/Kit';
import { SelectField, SwitchRow, TextField, UnitField } from '../../core/components/Field';
import { confirmBox } from '../../core/components/ConfirmBox';
import { notify } from '../../core/components/ToastHost';
import Timeline from '../../core/components/Timeline';
import { moneyValue, numberValue } from '../../core/helpers/numbers';
import { NOTICE_KIND } from '../timesheet-notifications';
import { SCHEDULE_LABEL } from '../staff-accounts';
import { SetCard, SetForm, useSettingsForm } from './SettingsParts';
import type { GroupProps } from './SettingsParts';

const typeTint = (type: ScheduleType) => (type === 'fixed' ? 'violet' : 'sky');

export function TypesGroup(props: GroupProps) {
  const { view } = props;
  const { form, save } = useSettingsForm({ fixed: view.settings.types.fixed, shift: view.settings.types.shift }, props);
  async function submit() {
    const types = (['fixed', 'shift'] as const).filter(type => form.values[type]);
    const affected = types.length ? (['fixed', 'shift'] as const).filter(type => !form.values[type] && view.settings.types[type]).reduce((sum, type) => sum + view.counts[type], 0) : 0;
    if (affected && (await confirmBox({ title: 'Tắt loại lịch?', body: affected + ' nhân viên sẽ ngừng hoạt động.', confirm: 'Tắt loại lịch' })) === null) return;
    await save('/types', typesSchema, { types }, 'Đã lưu loại lịch.', { [SETTINGS_MESSAGES.typesOpenEntry]: 'types' });
  }
  return <SetForm name="scheduleTypes" busy={form.busy} onSubmit={submit} label="Lưu loại lịch">
    <div className="set-grid">
      {(['fixed', 'shift'] as const).map(type => <label aria-label={SCHEDULE_LABEL[type]} key={type} className={'type-toggle t-' + typeTint(type)}>
        <span className="grow"><strong>{SCHEDULE_LABEL[type]}</strong>
          <small>{type === 'fixed' ? 'Giờ cố định mỗi ngày, nghỉ lễ chung.' : 'Xếp theo ca mẫu, mẫu tuần từng người, sửa từng ngày.'}</small>
          <small>{view.counts[type]} hồ sơ đang làm</small></span>
        <input type="checkbox" className="switch" name="types" value={type} data-test="settings-types" data-id={type} checked={Boolean(form.values[type])}
          onChange={event => form.set(type, event.target.checked)}/>
      </label>)}
    </div>
    <HintBox icon={TriangleAlert}>Tắt một loại: nhân viên thuộc loại đó chuyển sang ngừng hoạt động, không đăng nhập và chấm công được. Bật lại thì mở từng hồ sơ trong mục Nhân viên.</HintBox>
    <p className="err" data-test="settings-types-error">{form.errors.types ?? ''}</p>
  </SetForm>;
}

export function TypeDefaultCard({ type, ...props }: GroupProps & { type: ScheduleType }) {
  const value = props.view.settings.typeDefaults[type];
  const { form, save } = useSettingsForm({ kind: value.kind as string, amount: fmtNum(value.amount) }, props);
  return <SetCard title="Lương mặc định" desc={'Điền sẵn khi thêm nhân viên ' + SCHEDULE_LABEL[type].toLowerCase() + '; sửa được từng người trong Nhân viên.'}>
    <SetForm name={'typeDefault-' + type} busy={form.busy}
      onSubmit={() => save('/type-default/' + type, typeDefaultSchema, { kind: form.values.kind, amount: moneyValue(form.values.amount) }, 'Đã lưu lương mặc định.')}>
      <div className="grid2">
        <SelectField form={form} name="kind" label="Kiểu lương" options={[['hourly', 'Theo giờ'], ['monthly', 'Cố định theo tháng']]}/>
        <UnitField form={form} name="amount" label="Mức lương" unit="đ" money/>
      </div>
    </SetForm>
  </SetCard>;
}

export function FixedGroup(props: GroupProps) {
  const { view, onSaved } = props;
  const fixed = view.fixed ?? { days: [0, 1, 2, 3, 4], start: '08:00', end: '17:00', breakStart: '', breakEnd: '' };
  const { form, save } = useSettingsForm({
    start: fixed.start, end: fixed.end, breakStart: fixed.breakStart, breakEnd: fixed.breakEnd,
    ...Object.fromEntries(DOW.map((_, i) => ['day' + i, fixed.days.includes(i)])),
  } as Record<string, string | boolean>, props);
  const values = form.values as Record<string, string>;
  const submit = () => save('/fixed', fixedSchema, {
    days: DOW.map((_, i) => i).filter(i => form.values['day' + i]), start: values.start, end: values.end, breakStart: values.breakStart, breakEnd: values.breakEnd,
  }, 'Đã lưu giờ làm, áp dụng từ hôm nay.');
  async function removeDay(date: string) {
    try { onSaved(await removeItem('/day-hours/' + date), 'Đã bỏ giờ riêng.'); } catch (error) { notify((error as Error).message, 'error'); }
  }
  return <div className="set-grid">
    <SetCard title="Giờ làm mặc định" desc="Áp dụng cho mọi nhân viên hành chính từ hôm nay. Làm ngoài giờ này được tính tăng ca.">
      <SetForm name="setFixed" busy={form.busy} onSubmit={submit} note="Giờ nghỉ trưa không tính công.">
        <fieldset><legend>Ngày làm trong tuần</legend>
          <div className="day-pills">{DOW.map((day, i) => <label key={day} className="day-pill">
            <input type="checkbox" name="days" value={i} data-test="settings-days" data-id={i} checked={Boolean(form.values['day' + i])}
              onChange={event => { form.set('day' + i, event.target.checked); form.setErrors(current => ({ ...current, days: undefined })); }}/><span>{day}</span>
          </label>)}</div>
          <span className="err" data-test="settings-days-error">{form.errors.days ?? ''}</span>
        </fieldset>
        <div className="grid2">
          <TextField form={form} name="start" label="Giờ vào" type="time"/>
          <TextField form={form} name="end" label="Giờ ra" type="time"/>
          <TextField form={form} name="breakStart" label="Nghỉ trưa từ" type="time"/>
          <TextField form={form} name="breakEnd" label="Nghỉ trưa đến" type="time"/>
        </div>
      </SetForm>
    </SetCard>
    <div className="set-col">
      <TypeDefaultCard type="fixed" {...props}/>
      <SetCard title="Giờ riêng từng ngày" desc="Đặt ngay trên Lịch làm việc: chọn ngày rồi bấm Sửa."
        right={<a className="btn btn-sm" href="#/schedule?type=fixed" data-test="settings-link-schedule"><CalendarDays className="ico"/>Mở lịch</a>}>
        {view.dayHours.length ? <div className="rows">{view.dayHours.map(row => <div key={row.date} className="set-row" data-test="settings-row" data-id={row.date}>
          <DateBox date={row.date}/><span className="grow">{DOW_LONG[dow(row.date)]}<small className="muted num">{row.start} – {row.end}</small></span>
          <button type="button" className="btn btn-ghost btn-sm btn-icon" data-test="settings-day-hours-remove" data-id={row.date} aria-label={'Bỏ giờ riêng ' + vnDate(row.date)}
            onClick={() => removeDay(row.date)}><Trash2 className="ico"/></button>
        </div>)}</div> : <p className="muted sm">Chưa có ngày nào đặt giờ riêng.</p>}
      </SetCard>
    </div>
  </div>;
}

export function LateGroup(props: GroupProps) {
  const set = props.view.settings.late;
  const start = props.view.fixed?.start ?? '08:00';
  const { form, save } = useSettingsForm({ grace: String(set.grace), penalty: set.penalty, amount: fmtNum(set.amount) }, props);
  const values = form.values as { grace: string; amount: string; penalty: boolean };
  return <div className="set-grid">
    <SetCard title="Đi muộn" desc="Vào sau giờ bắt đầu ca quá số phút cho phép thì tính một lần trễ. Admin nhận thông báo nếu bật ở mục Thông báo.">
      <SetForm name="setLate" busy={form.busy}
        onSubmit={() => save('/late', lateSchema, { grace: numberValue(values.grace), penalty: values.penalty, amount: moneyValue(values.amount) })}>
        <UnitField form={form} name="grace" label="Số phút cho phép" unit="phút"/>
        <SwitchRow form={form} name="penalty" label="Phạt tiền khi đi muộn" sub="Trừ vào bảng lương mỗi lần trễ"/>
        <UnitField form={form} name="amount" label="Số tiền mỗi lần trễ" unit="đ" money/>
        <HintBox icon={AlarmClock}>Ví dụ: giờ vào {start}, cho phép {set.grace} phút → vào sau {hhmm(toMin(start) + set.grace)} là trễ.</HintBox>
      </SetForm>
    </SetCard>
  </div>;
}

export function OvertimeGroup(props: GroupProps) {
  const ot = props.view.settings.overtime;
  const { form, save } = useSettingsForm({ enabled: ot.enabled, minMinutes: String(ot.minMinutes), mode: ot.mode as string, weekday: numText(ot.weekday),
    holiday: numText(ot.holiday), amount: fmtNum(ot.amount) }, props);
  const values = form.values;
  // Example from the monthly default pay: 22 working days × 8 hours.
  const monthly = props.view.settings.typeDefaults.fixed;
  const hourly = Math.round(monthly.amount / 22 / 8);
  const submit = () => save('/overtime', overtimeSchema, { enabled: values.enabled, minMinutes: numberValue(values.minMinutes), mode: values.mode,
    weekday: numberValue(values.weekday), holiday: numberValue(values.holiday), amount: moneyValue(values.amount) });
  const pick = (value: string, title: string, sub: string) => <label aria-label={title} className="pick t-violet">
    <input type="radio" name="mode" value={value} data-test="settings-mode" data-id={value} checked={values.mode === value} onChange={() => form.set('mode', value)}/>
    <span><b>{title}</b><small>{sub}</small></span>
  </label>;
  return <div className="set-grid">
    <SetCard title="Tăng ca" desc="Không cần tạo tăng ca bằng tay: giờ làm ngoài lịch (trước giờ vào, sau giờ ra, hoặc ngày không có lịch) được tính tăng ca.">
      <SetForm name="setOvertime" busy={form.busy} onSubmit={submit}>
        <SwitchRow form={form} name="enabled" label="Tính tăng ca" sub="Tắt: nhân viên lương giờ vẫn được trả giờ làm thêm theo đơn giá thường"/>
        <UnitField form={form} name="minMinutes" label="Tối thiểu mỗi lần" unit="phút" hint="Làm thêm ít hơn mức này thì không tính tăng ca."/>
        <fieldset className="picks"><legend>Cách trả tiền tăng ca</legend>
          {pick('multiplier', 'Nhân lương giờ', 'Lương giờ × hệ số')}{pick('amount', 'Số tiền mỗi giờ', 'Một mức cho mọi người')}
        </fieldset>
        <div className="grid2">
          <UnitField form={form} name="weekday" label="Hệ số ngày thường" unit="× lương giờ"/>
          <UnitField form={form} name="holiday" label="Hệ số ngày lễ" unit="× lương giờ"/>
          <UnitField form={form} name="amount" label="Số tiền mỗi giờ" unit="đ" money/>
        </div>
        <HintBox icon={Timer}>Lương giờ của người lương tháng = lương tháng ÷ ngày công chuẩn của kỳ ÷ số giờ một ngày. Ví dụ lương tháng {money(monthly.amount)}, 22 ngày × 8 giờ → khoảng {money(hourly)}/giờ; làm thêm 2 giờ ngày thường → {money(Math.round(2 * hourly * ot.weekday))}.</HintBox>
      </SetForm>
    </SetCard>
  </div>;
}

export function LeaveGroup(props: GroupProps) {
  const { form, save } = useSettingsForm({ paidDays: String(props.view.settings.leave.paidDays) }, props);
  return <div className="set-grid">
    <SetCard title="Nghỉ phép" desc="Mọi nhân viên gửi đơn xin nghỉ. Khi duyệt, admin chọn nghỉ có lương (trừ quỹ phép năm) hoặc không lương.">
      <SetForm name="setLeave" busy={form.busy} onSubmit={() => save('/leave', leaveSettingsSchema, { paidDays: numberValue(form.values.paidDays) })}>
        <UnitField form={form} name="paidDays" label="Số ngày phép có lương mỗi năm" unit="ngày"/>
        <HintBox icon={Plane}>Ngày nghỉ được tính theo số ngày có lịch làm trong khoảng xin nghỉ. Nghỉ không lương: lương tháng trừ theo tỉ lệ ngày, lương giờ không trả giờ đó.</HintBox>
      </SetForm>
    </SetCard>
    <SetCard title="Đơn đang chờ" right={<a className="btn btn-sm" href="#/leave" data-test="settings-link-leave">Mở đơn xin nghỉ</a>}>
      <p className="big-value"><b data-test="settings-pending-leaves">{props.view.pendingLeaves}</b><span>đơn</span></p>
    </SetCard>
  </div>;
}

export function AdvanceGroup(props: GroupProps) {
  const set = props.view.settings.advance;
  const { form, save } = useSettingsForm({ enabled: set.enabled, percent: String(set.percent), perPeriod: String(set.perPeriod) }, props);
  const values = form.values as { enabled: boolean; percent: string; perPeriod: string };
  return <div className="set-grid">
    <SetCard title="Ứng lương" desc="Nhân viên xin ứng trong hạn mức; admin duyệt; khoản đã duyệt tự trừ vào bảng lương của kỳ.">
      <SetForm name="setAdvance" busy={form.busy}
        onSubmit={() => save('/advance', advanceSettingsSchema, { enabled: values.enabled, percent: numberValue(values.percent), perPeriod: numberValue(values.perPeriod) })}>
        <SwitchRow form={form} name="enabled" label="Cho phép xin ứng lương"/>
        <div className="grid2">
          <UnitField form={form} name="percent" label="Tối đa" unit="% lương tạm tính"/>
          <UnitField form={form} name="perPeriod" label="Số lần mỗi kỳ" unit="lần"/>
        </div>
        <HintBox icon={Banknote}>Lương tạm tính = lương đã làm được từ đầu kỳ đến hôm qua.</HintBox>
      </SetForm>
    </SetCard>
  </div>;
}

export function PeriodGroup(props: GroupProps) {
  const set = props.view.settings.period;
  const { form, save } = useSettingsForm({ startDay: String(set.startDay), attendanceAfter: String(set.attendanceAfter), payrollAfter: String(set.payrollAfter) }, props);
  const values = form.values;
  const key = periodOf(props.today, set);
  const t = periodTimes(key, set);
  const submit = () => save('/period', periodSettingsSchema, { startDay: numberValue(values.startDay), attendanceAfter: numberValue(values.attendanceAfter),
    payrollAfter: numberValue(values.payrollAfter) }, 'Đã lưu kỳ công. Mốc mới áp dụng cho các kỳ chưa chốt.');
  return <div className="set-grid">
    <SetCard title="Kỳ công và lương" desc="Không cần tạo bảng bằng tay. Mỗi đêm 00:05 hệ thống tính công của ngày hôm trước, đến ngày chốt thì tự chốt." className="span2">
      <SetForm name="setPeriod" busy={form.busy} onSubmit={submit}>
        <UnitField form={form} name="startDay" label="Ngày bắt đầu kỳ công" unit="hằng tháng" hint="1 = kỳ theo tháng dương lịch. Ví dụ 26 = từ 26 tháng trước đến 25 tháng này."/>
        <div className="grid2">
          <UnitField form={form} name="attendanceAfter" label="Chốt công và tính lương" unit="ngày sau cuối kỳ"/>
          <UnitField form={form} name="payrollAfter" label="Chốt lương" unit="ngày sau chốt công"/>
        </div>
      </SetForm>
      <div className="preview-box" data-test="settings-period-preview">
        <small className="muted">Kỳ hiện tại theo cài đặt đang lưu</small>
        <b>{periodLabel(key, set)} · {vnDate(t.start)} – {vnDate(t.end)}</b>
        <Timeline times={t} today={props.today}/>
        <ul className="muted sm rule-list">
          <li>Từ đầu kỳ đến hết {vnDate(addDays(t.attClose, -1))}: admin sửa giờ công, nhân viên báo sai bảng công.</li>
          <li>Ngày {vnDate(t.attClose)}: chốt công, tự tính bảng lương.</li>
          <li>Đến hết {vnDate(addDays(t.payClose, -1))}: admin sửa khoản trong phiếu, nhân viên xem và báo sai bảng lương.</li>
          <li>Ngày {vnDate(t.payClose)}: chốt lương, không sửa được nữa.</li>
        </ul>
      </div>
    </SetCard>
  </div>;
}

const NOTICE_HINT = { clock: 'Khi nhân viên vào hoặc ra ca', late: 'Khi vào ca quá số phút cho phép', leave: 'Khi có đơn xin nghỉ mới', advance: 'Khi có đơn ứng lương mới',
  report: 'Khi nhân viên báo sai bảng công, bảng lương', period: 'Khi hệ thống chốt công, tính lương, chốt lương' };
export function NotifyGroup(props: GroupProps) {
  const { form, save } = useSettingsForm({ ...props.view.settings.notify }, props);
  return <div className="set-grid">
    <SetCard title="Thông báo cho admin" desc="Chọn việc cần báo vào chuông. Nhân viên luôn nhận thông báo về đơn, báo sai và kỳ lương của mình.">
      <SetForm name="setNotify" busy={form.busy} onSubmit={() => save('/notify', notifySchema, form.values)}>
        {NOTICE_KINDS.map(kind => {
          const [Icon, tint, label] = NOTICE_KIND[kind];
          return <label key={kind} className="set-row switch-row">
            <span className={'notice-ico t-' + tint}><Icon className="ico"/></span>
            <span className="grow">{label}<small className="muted">{NOTICE_HINT[kind]}</small></span>
            <input className="switch" {...form.check(kind)}/>
          </label>;
        })}
      </SetForm>
    </SetCard>
  </div>;
}
