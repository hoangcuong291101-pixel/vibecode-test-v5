// Right-hand day card of the schedule: office hours (edit on the card) or the shifts of the day (edit people on the card).
import { useState } from 'react';
import type { ReactNode } from 'react';
import { CalendarDays, Check, Clock, Gift, Pencil, Plane, Repeat, X } from 'lucide-react';
import { DOW_LONG, dow, vnDate, vnShort } from 'backend/contract';
import { firstName } from 'backend/contract';
import { SCHEDULE_MESSAGES, dayHoursSchema } from 'backend/contract';
import { changeRoster, resetDayHours, saveDayHours } from './schedule-api';
import type { ScheduleDay, ScheduleView } from './schedule-api';
import { Avatar, Chip, CountChip, HintBox } from '../../core/components/Kit';
import { notify } from '../../core/components/ToastHost';
import { LEAVE_STATUS, shiftText, shiftTint, timesText } from './shift';
import { useForm } from '../../core/hooks/use-form';

type Person = { id: number; fullName: string };
type Props = { view: ScheduleView; day: ScheduleDay; today: string; admin: boolean; me: Person | null; onChanged: () => void; onLeave: (date: string) => void };

const Section = ({ title, right, children }: { title: ReactNode; right?: ReactNode; children: ReactNode }) =>
  <div className="dp-sec"><div className="dp-sec-h"><h3>{title}</h3>{right}</div>{children}</div>;
const PersonRow = ({ person, children }: { person: Person; children?: ReactNode }) =>
  <div className="pl" data-test="schedule-person" data-id={person.id}><Avatar person={person}/><span className="grow">{person.fullName}</span>{children}</div>;

function AttRight({ day, id, today }: { day: ScheduleDay; id: number; today: string }) {
  const entry = day.att[id];
  if (entry) return <><span className="muted sm num">{timesText(entry, day.date)}</span>{entry.late > 0 && <Chip label={'Trễ ' + entry.late + "'"} tint="amber" dot={false}/>}</>;
  if (day.date < today) return <Chip label="Vắng" tint="rose" dot={false}/>;
  return <span className="muted sm">{day.date === today ? 'Chưa vào' : '—'}</span>;
}
function PanelHead({ day, today, extra, right }: { day: ScheduleDay; today: string; extra?: ReactNode; right?: ReactNode }) {
  return <div className="dp-head">
    <div><small className="muted">{DOW_LONG[dow(day.date)]}{day.date === today ? ' · Hôm nay' : ''}</small><h2 data-test="schedule-day-title">{vnDate(day.date)}</h2></div>
    <div className="row">{extra}{right}</div>
  </div>;
}
// What an employee sees of their own day.
function StaffDay({ day, me, today }: { day: ScheduleDay; me: Person; today: string }) {
  const works = day.mine?.kind === 'shift' || day.mine?.kind === 'fixed';
  return <>
    <Section title="Lịch của bạn"><div className="row wrap"><Chip label={shiftText(day.mine)} tint={shiftTint(day.mine)} dot={false} testId="schedule-mine"/></div></Section>
    {(day.att[me.id] || (works && day.date <= today)) && <Section title="Chấm công"><PersonRow person={me}><AttRight day={day} id={me.id} today={today}/></PersonRow></Section>}
    {day.myLeaves.map((row, i) => <Section key={i} title="Đơn xin nghỉ"><div className="row"><Chip label={LEAVE_STATUS[row.status]}/><span className="muted sm">{row.reason}</span></div></Section>)}
  </>;
}
const StaffFoot = ({ day, onLeave }: { day: ScheduleDay; onLeave: (date: string) => void }) => day.canLeave
  ? <div className="dp-foot"><button type="button" className="btn" data-test="schedule-leave-add" data-id={day.date} onClick={() => onLeave(day.date)}><Plane className="ico"/>Xin nghỉ ngày này</button></div> : null;

export function FixedPanel({ view, day, today, admin, me, onChanged, onLeave }: Props) {
  const [editing, setEditing] = useState(false);
  const person = (id: number) => view.people.find(row => row.id === id)!;
  const hours = day.hours;
  const initial = hours ?? day.baseHours ?? { start: '08:00', end: '17:00' };
  const form = useForm('schedule', { start: initial.start, end: initial.end });
  const submit = () => form.submit(dayHoursSchema, form.values, async data => {
    await saveDayHours(day.date, data);
    setEditing(false);
    notify('Đã lưu giờ làm ngày ' + vnShort(day.date) + '.');
    onChanged();
  });
  async function reset() {
    try { await resetDayHours(day.date); setEditing(false); notify('Đã dùng lại giờ mặc định.'); onChanged(); } catch (error) { notify((error as Error).message, 'error'); }
  }
  const hoursBlock = editing && day.editable
    ? <form className="inline-edit" noValidate onSubmit={event => { event.preventDefault(); submit(); }}>
      <div className="row">
        <input className="input" type="time" aria-label="Giờ bắt đầu" {...form.text('start')}/><span className="muted">–</span>
        <input className="input" type="time" aria-label="Giờ kết thúc" {...form.text('end')}/>
      </div>
      <span className="err" data-test="schedule-end-error">{form.errors.end ?? form.errors.form ?? ''}</span>
      <div className="row">
        <button className="btn btn-primary btn-sm" type="submit" data-test="schedule-submit" disabled={form.busy}><Check className="ico"/>Lưu giờ ngày này</button>
        <button type="button" className="btn btn-sm" data-test="schedule-hours-cancel" onClick={() => setEditing(false)}>Huỷ</button>
        {hours?.custom && <button type="button" className="btn btn-ghost btn-sm" data-test="schedule-hours-reset" onClick={reset}>Về giờ mặc định</button>}
      </div>
    </form>
    : <div className="dp-hours" data-test="schedule-hours">{day.holiday
      ? <><Gift className="ico"/><span><b>{day.holiday.name}</b><small>Nghỉ lễ {day.holiday.paid ? 'có lương' : 'không lương'}</small></span></>
      : hours ? <><Clock className="ico"/><span><b className="num">{hours.start} – {hours.end}</b>
        <small>{hours.custom ? 'Giờ riêng ngày này' : 'Giờ mặc định'}{hours.breakStart ? ' · nghỉ trưa ' + hours.breakStart + '–' + hours.breakEnd : ''}</small></span></>
        : <><CalendarDays className="ico"/><span><b>Không phải ngày làm</b><small>Làm ngày này tính tăng ca</small></span></>}</div>;
  const editButton = admin && day.editable && !editing
    ? <button type="button" className="btn btn-sm" data-test="schedule-hours-edit" onClick={() => { form.setValues({ start: initial.start, end: initial.end }); form.setErrors({}); setEditing(true); }}>
      <Pencil className="ico"/>Sửa</button> : null;
  return <aside className="card day-panel" data-test="schedule-day-panel">
    <PanelHead day={day} today={today} extra={hours?.custom ? <Chip label="Giờ riêng" tint="amber" dot={false}/> : null}/>
    <Section title="Giờ làm" right={editButton}>{hoursBlock}</Section>
    {admin ? <>
      <Section title={<>Đi làm <CountChip n={day.working.length}/></>}>
        {day.working.length ? day.working.map(id => <PersonRow key={id} person={person(id)}><AttRight day={day} id={id} today={today}/></PersonRow>) : <p className="muted sm">Không có ai.</p>}
      </Section>
      {day.extra.length > 0 && <Section title={<>Làm ngoài lịch <CountChip n={day.extra.length}/></>}>
        {day.extra.map(id => <PersonRow key={id} person={person(id)}><AttRight day={day} id={id} today={today}/><Chip label="Tăng ca" tint="amber" dot={false}/></PersonRow>)}
      </Section>}
      <Section title={<>Nghỉ <CountChip n={day.off.length}/></>}>
        {day.off.map(row => <PersonRow key={row.id} person={person(row.id)}><Chip label={row.leave === 'paid' ? 'Có lương' : 'Không lương'} tint={row.leave === 'paid' ? 'sky' : 'rose'} dot={false}/></PersonRow>)}
        {!day.off.length && !day.pending.length && <p className="muted sm">Không ai nghỉ.</p>}
        {day.pending.map(id => <PersonRow key={'p' + id} person={person(id)}><a className="chip t-amber" href="#/leave" data-test="schedule-pending-leave">Chờ duyệt</a></PersonRow>)}
      </Section>
    </> : me && <StaffDay day={day} me={me} today={today}/>}
    {!admin && <StaffFoot day={day} onLeave={onLeave}/>}
  </aside>;
}

export function ShiftPanel({ view, day, today, admin, me, onChanged, onLeave }: Props) {
  const [editing, setEditing] = useState(false);
  const [picked, setPicked] = useState<Record<number, string>>({});
  const person = (id: number) => view.people.find(row => row.id === id)!;
  const on = editing && day.editable;
  const taken = new Set(day.groups.flatMap(group => group.people));
  const off = new Set(day.off.map(row => row.id));
  const free = view.people.filter(row => !taken.has(row.id) && !off.has(row.id));
  async function run(action: 'add' | 'remove', templateId: number, employeeId: number | undefined, message: string) {
    if (action === 'add' && !employeeId) { notify(SCHEDULE_MESSAGES.pick, 'error'); return; }
    try { await changeRoster(day.date, action, templateId, employeeId); notify(message); setPicked({}); onChanged(); } catch (error) { notify((error as Error).message, 'error'); }
  }
  const blocks = day.groups.map(group => {
    const visible = group.people;
    const name = group.template.name;
    return <section key={group.template.id} className={'sp-shift t-' + group.template.tint} data-test="schedule-shift" data-id={group.template.id}>
      <div className="sp-h"><span className="tdot"/><b>{name}</b>
        <small className="num">{group.template.start}–{group.template.end}{group.template.end <= group.template.start ? ' (+1)' : ''}</small><CountChip n={group.count + ' người'}/></div>
      {on ? <>
        <div className="chips">{visible.map(id => <span key={id} className="pchip"><Avatar person={person(id)}/>{firstName(person(id).fullName)}
          <button type="button" className="btn btn-ghost btn-icon btn-sm" data-test="schedule-roster-remove" data-id={id + ':' + day.date + ':' + group.template.id}
            aria-label={'Bỏ ' + person(id).fullName + ' khỏi ' + name}
            onClick={() => run('remove', group.template.id, id, 'Đã bỏ ' + firstName(person(id).fullName) + ' khỏi ca ngày ' + vnShort(day.date) + '.')}><X className="ico"/></button></span>)}
          {!admin && group.count > visible.length && <span className="muted sm">+{group.count - visible.length} người khác</span>}
        </div>
        <div className="sp-add">
          <select className="select" aria-label={'Thêm nhân viên vào ' + name} data-test="schedule-roster-pick" data-id={group.template.id} disabled={!free.length}
            value={picked[group.template.id] ?? ''} onChange={event => setPicked({ ...picked, [group.template.id]: event.target.value })}>
            {free.length ? <><option value="">Chọn nhân viên…</option>{free.map(row => <option key={row.id} value={row.id}>{row.fullName}</option>)}</> : <option>Không còn ai trống</option>}
          </select>
          <button type="button" className="btn btn-primary btn-icon" data-test="schedule-roster-add" data-id={day.date + ':' + group.template.id} aria-label={'Thêm vào ' + name} disabled={!free.length}
            onClick={() => { const id = Number(picked[group.template.id]) || undefined;
              run('add', group.template.id, id, id ? 'Đã thêm ' + firstName(person(id).fullName) + ' vào ca.' : ''); }}><Check className="ico"/></button>
        </div>
      </> : visible.length ? visible.map(id => <PersonRow key={id} person={person(id)}><AttRight day={day} id={id} today={today}/></PersonRow>)
        : admin ? <p className="muted sm">Chưa xếp ai.</p> : null}
    </section>;
  });
  const editButton = day.editable ? <button type="button" className={'btn btn-sm' + (on ? ' btn-primary' : '')} data-test="schedule-roster-edit"
    onClick={() => { setEditing(!on); setPicked({}); }}>{on ? <><Check className="ico"/>Xong</> : <><Pencil className="ico"/>Sửa</>}</button> : null;
  return <aside className="card day-panel" data-test="schedule-day-panel">
    <PanelHead day={day} today={today} right={editButton}/>
    {admin || on ? blocks : me && <StaffDay day={day} me={me} today={today}/>}
    {admin && (day.off.length > 0 || day.pending.length > 0) && <Section title={<>Nghỉ <CountChip n={day.off.length}/></>}>
      {day.off.map(row => <PersonRow key={row.id} person={person(row.id)}><Chip label={row.leave === 'paid' ? 'Có lương' : 'Không lương'} tint={row.leave === 'paid' ? 'sky' : 'rose'} dot={false}/></PersonRow>)}
      {day.pending.map(id => <PersonRow key={'p' + id} person={person(id)}><a className="chip t-amber" href="#/leave" data-test="schedule-pending-leave">Chờ duyệt</a></PersonRow>)}
    </Section>}
    {on && <HintBox icon={Repeat}>Chỉ đổi ngày {vnShort(day.date)}. Lịch lặp lại hằng tuần đặt ở {admin ? <a href="#/settings?group=shift" data-test="schedule-shift-settings">Cài đặt › Theo ca</a> : 'Cài đặt của admin'}.</HintBox>}
    {!admin && !on && <StaffFoot day={day} onLeave={onLeave}/>}
  </aside>;
}
