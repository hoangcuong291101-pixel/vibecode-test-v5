// Bảng công of one period: head with milestones, status sentence, KPI, reports, one row per person → "Công từng ngày" sheet (SPEC O5).
import { useState } from 'react';
import { ChevronRight, CircleCheck, Pencil, Plus, Timer } from 'lucide-react';
import { addDays, DOW, dow, vnDate, vnShort } from 'backend/contract';
import { fmtH } from 'backend/contract';
import { attendanceAddSchema } from 'backend/contract';
import { ATTENDANCE_MESSAGES } from 'backend/contract';
import type { AttendanceRow, AttendanceView, DayRow, DaysView, PeriodInfo } from './records-api';
import { Avatar, Chip, HintBox, Kpi, Loaded } from '../../core/components/Kit';
import { FormError, TextField } from '../../core/components/Field';
import ExportButton from '../../core/components/ExportButton';
import SheetPanel, { CloseButton, SubmitButton } from '../../core/components/SheetPanel';
import { shiftText, shiftTint, stampText } from '../shift-schedule';
import { useApi } from '../../core/hooks/use-api';
import { useForm } from '../../core/hooks/use-form';
import { SCHEDULE_LABEL } from '../staff-accounts';
import { TimeSheet } from '../attendance';
import { attState, DetailHead, ReportButton, ReportPanel, ReportSheet } from './RecordsParts';

type Props = { view: AttendanceView; admin: boolean; today: string; reload: () => void };
export default function AttendanceDetail({ view, admin, today, reload }: Props) {
  const { period, rows, reports } = view;
  const [person, setPerson] = useState<AttendanceRow | null>(null);
  const [reporting, setReporting] = useState(false);
  const total = rows.reduce((a, s) => ({ minutes: a.minutes + s.regular + s.ot, ot: a.ot + s.ot, lates: a.lates + s.lates, missing: a.missing + s.missing }), { minutes: 0, ot: 0, lates: 0, missing: 0 });
  const editable = period.attendanceEditable;
  const actions = <>{admin && <ExportButton scope="records" path={'/exports/attendance.csv?period=' + period.key}/>}
    {!admin && editable && <ReportButton kind="attendance" onClick={() => setReporting(true)}/>}</>;
  const lastEdit = addDays(period.attClose, -1);
  return <>
    <DetailHead title={'Bảng công ' + period.label.toLowerCase()} state={attState(period)} actions={actions} period={period} today={today}/>
    {period.state !== 'future' && <HintBox icon={editable ? Timer : CircleCheck} done={!editable}>{editable
      ? <>Tự cập nhật lúc 00:05 mỗi đêm{period.upto >= period.start && <>, đã tính đến hết <b>{vnDate(period.upto)}</b></>}. {admin
        ? <>Sửa giờ được đến hết <b>{vnDate(lastEdit)}</b>, sau đó hệ thống chốt công và tính lương.</>
        : <>Thấy sai thì bấm Báo sai trước <b>{vnDate(period.attClose)}</b>.</>}</>
      : <>Đã chốt ngày {vnDate(period.attClose)}. Không sửa được nữa.</>}</HintBox>}
    <div className="kpis">
      {admin ? <Kpi scope="records" label="Nhân viên" value={rows.length} tint="violet" metric="people"/> : <Kpi scope="records" label="Ngày công" value={rows[0]?.workDays ?? 0} tint="violet" metric="days"/>}
      <Kpi scope="records" label="Giờ công" value={fmtH(total.minutes) + ' giờ'} tint="sky" metric="hours"/>
      <Kpi scope="records" label="Tăng ca" value={fmtH(total.ot) + ' giờ'} tint="amber" metric="ot"/>
      <Kpi scope="records" label={admin ? 'Lượt trễ · thiếu giờ ra' : 'Lượt trễ'} value={total.lates + (admin ? ' · ' + total.missing : '')} tint={total.lates || total.missing ? 'rose' : 'teal'} metric="issues"/>
    </div>
    <ReportPanel kind="attendance" reports={reports} admin={admin} onChanged={reload}/>
    <section className="card"><div className="tbl-wrap"><table className="tbl">
      <thead><tr><th>Nhân viên</th><th className="r">Ngày công</th><th className="r">Giờ công</th><th className="r">Tăng ca</th><th className="r">Nghỉ có / không lương</th><th className="r">Trễ</th><th className="r">Vắng</th><th><span className="sr-only">Chi tiết</span></th></tr></thead>
      <tbody>{rows.map(s => <tr key={s.id} className="open-row" data-test="records-row" data-id={s.id} onClick={() => setPerson(s)}>
        <th scope="row"><span className="row"><Avatar person={s}/><span>{s.fullName}<small className="muted block">{SCHEDULE_LABEL[s.scheduleType]}</small></span></span></th>
        <td className="r num">{s.workDays}{s.missing > 0 && <> <Chip label={'Thiếu ra ' + s.missing} tint="rose" dot={false}/></>}</td>
        <td className="r num">{fmtH(s.regular)}</td><td className="r num">{s.ot ? fmtH(s.ot) : '—'}</td><td className="r num">{s.paidLeave} / {s.unpaidLeave}</td>
        <td className="r num">{s.lates || '—'}</td><td className="r num">{s.absent || '—'}</td>
        <td className="r"><button type="button" className="btn btn-ghost btn-sm" data-test="records-open-person" data-id={s.id} onClick={event => { event.stopPropagation(); setPerson(s); }}>Từng ngày<ChevronRight className="ico"/></button></td>
      </tr>)}</tbody>
    </table></div></section>
    {person && <DaysSheet period={period} id={person.id} admin={admin} today={today} onClose={() => setPerson(null)} onChanged={reload} onReport={() => { setPerson(null); setReporting(true); }}/>}
    {reporting && <ReportSheet kind="attendance" period={period} onClose={() => setReporting(false)} onSaved={() => { setReporting(false); reload(); }}/>}
  </>;
}

function notes(day: DayRow) {
  const list: [string, string][] = [];
  if (day.plan?.kind === 'leave') list.push([day.plan.name, shiftTint(day.plan)]);
  if (day.plan?.kind === 'holiday') list.push([day.plan.name, 'teal']);
  if (day.open) list.push(['Thiếu giờ ra', 'rose']);
  if (day.late) list.push(['Trễ ' + day.late + "'", 'amber']);
  if (day.ot) list.push(['Tăng ca ' + fmtH(day.ot) + 'g', 'violet']);
  if (day.holiday) list.push(['Làm lễ ' + fmtH(day.holiday) + 'g', 'teal']);
  if (day.entry?.source === 'manual') list.push(['Sửa tay', 'slate']);
  if (day.absent) list.push(['Vắng', 'rose']);
  return list.map(([label, tint]) => <Chip key={label} label={label} tint={tint as never} dot={false}/>);
}
const planText = (day: DayRow) => {
  const plan = day.plan?.kind === 'leave' ? day.plan.plan : day.plan;
  return plan && (plan.kind === 'shift' || plan.kind === 'fixed') ? plan.start + '–' + plan.end : plan ? '—' : 'Ngoài lịch';
};

type DaysProps = { period: PeriodInfo; id: number; admin: boolean; today: string; onClose: () => void; onChanged: () => void; onReport: () => void };
function DaysSheet({ period, id, admin, today, onClose, onChanged, onReport }: DaysProps) {
  const state = useApi<DaysView>(`/records/${period.key}/attendance/${id}`);
  const [editing, setEditing] = useState<{ date: string; entry: DayRow['entry'] } | null>(null);
  const [adding, setAdding] = useState(false);
  const editable = admin && period.attendanceEditable;
  const saved = () => { setEditing(null); setAdding(false); state.reload(); onChanged(); };
  if (editing && state.data) {
    return <TimeSheet person={state.data.person} date={editing.date} entry={editing.entry} onClose={() => setEditing(null)} onSaved={saved}/>;
  }
  if (adding && state.data) return <AddEntrySheet view={state.data} today={today} onClose={() => setAdding(false)} onPick={(date, entry) => { setAdding(false); setEditing({ date, entry }); }}/>;
  return <SheetPanel scope="days" title="Công từng ngày" desc={(state.data?.person.fullName ?? '') + ' · ' + period.label} onClose={onClose}
    footer={editable ? <><button type="button" className="btn" data-test="days-add" onClick={() => setAdding(true)}><Plus className="ico"/>Thêm lượt</button><CloseButton scope="days" onClose={onClose} label="Đóng" primary/></>
      : !admin && period.attendanceEditable ? <ReportButton kind="attendance" onClick={onReport}/> : <CloseButton scope="days" onClose={onClose} label="Đóng"/>}>
    <Loaded scope="days" state={state}>{({ summary, days }) => <>
      <div className="mini-kv"><span><small>Ngày công</small><b data-test="days-work-days">{summary.workDays}</b></span><span><small>Giờ công</small><b>{fmtH(summary.regular)}</b></span>
        <span><small>Tăng ca</small><b>{fmtH(summary.ot)}</b></span><span><small>Trễ</small><b>{summary.lates}</b></span></div>
      {days.length ? <div className="tbl-wrap"><table className="tbl tbl-sm">
        <thead><tr><th>Ngày</th><th>Lịch</th><th>Vào</th><th>Ra</th><th>Giờ</th><th>Ghi chú</th>{editable && <th><span className="sr-only">Sửa</span></th>}</tr></thead>
        <tbody>{days.map(day => <tr key={day.date} data-test="days-day" data-id={day.date}>
          <td><b>{vnShort(day.date)}</b> <small className="muted">{DOW[dow(day.date)]}</small></td>
          <td className="muted sm" title={shiftText(day.plan)}>{planText(day)}</td>
          <td className="num">{day.entry ? stampText(day.entry.inAt, day.date) : '—'}</td>
          <td className="num">{day.entry?.outAt ? stampText(day.entry.outAt, day.date) : '—'}</td>
          <td className="num">{day.worked === null ? '—' : fmtH(day.worked)}</td>
          <td><span className="row wrap">{notes(day)}</span></td>
          {editable && <td><button type="button" className="btn btn-ghost btn-sm btn-icon" data-test="days-edit-time" data-id={day.date} aria-label={'Sửa giờ ' + vnShort(day.date)}
            onClick={() => setEditing({ date: day.date, entry: day.entry })}><Pencil className="ico"/></button></td>}
        </tr>)}</tbody>
      </table></div> : <p className="muted">Chưa có ngày nào.</p>}
    </>}</Loaded>
  </SheetPanel>;
}

function AddEntrySheet({ view, today, onClose, onPick }: { view: DaysView; today: string; onClose: () => void; onPick: (date: string, entry: DayRow['entry']) => void }) {
  const { period, person, days } = view;
  const form = useForm('add-entry', { date: period.upto >= period.start ? period.upto : today });
  const submit = () => form.submit(attendanceAddSchema, form.values, async ({ date }) => {
    if (date < period.start || date > period.end || date > today || date < person.startDate) { form.fail({ date: ATTENDANCE_MESSAGES.addDate }); return; }
    onPick(date, days.find(day => day.date === date)?.entry ?? null);
  });
  return <SheetPanel scope="add-entry" title="Chọn ngày cần thêm lượt" onClose={onClose} onSubmit={submit}
    footer={<><CloseButton scope="add-entry" onClose={onClose}/><SubmitButton scope="add-entry" label="Tiếp tục" busy={form.busy}/></>}>
    <TextField form={form} name="date" label="Ngày làm" type="date"/>
    <FormError form={form}/>
  </SheetPanel>;
}
