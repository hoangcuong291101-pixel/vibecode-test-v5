// #/: today's board for the admin (4 columns, tap a name to record times); the clock card for an employee (SPEC O3).
import { useState } from 'react';
import { CircleCheck, Play, Square } from 'lucide-react';
import { DOW, dtTime, vnLong, vnShort } from 'backend/contract';
import { durText, fmtH } from 'backend/contract';
import { clockIn, clockOut, SOURCE_LABEL } from './attendance-api';
import type { ClockBoard, ClockMine, PersonToday } from './attendance-api';
import { Avatar, Chip, Loaded, PageHead, Panel, Seg } from '../../core/components/Kit';
import SheetPanel, { CloseButton } from '../../core/components/SheetPanel';
import { notify } from '../../core/components/ToastHost';
import { emitChanged } from '../../core/helpers/app-events';
import { shiftText, shiftTint, stampText } from '../shift-schedule';
import { useApi } from '../../core/hooks/use-api';
import { useClock } from '../../core/hooks/use-clock';
import { useAuth } from '../staff-auth';
import { SCHEDULE_LABEL } from '../staff-accounts';
import TimeSheet from './TimeSheet';

const COLUMNS: [PersonToday['group'], string, string][] = [['waiting', 'Chưa vào ca', 'amber'], ['working', 'Trong ca', 'violet'], ['done', 'Đã ra ca', 'teal'], ['off', 'Nghỉ / vắng', 'rose']];

async function doClock(kind: 'in' | 'out', employeeId: number | undefined, done: () => void) {
  try {
    if (kind === 'in') { const { late } = await clockIn(employeeId); notify(late ? 'Đã ghi giờ vào, trễ ' + late + ' phút.' : 'Đã ghi giờ vào.'); }
    else { const { ot } = await clockOut(employeeId); notify('Đã ghi giờ ra.' + (ot ? ' Tăng ca ' + durText(ot) + '.' : '')); }
    emitChanged();
    done();
  } catch (error) { notify((error as Error).message, 'error'); }
}

export default function HomeScreen() {
  const { user } = useAuth();
  return user.role === 'admin' ? <AdminBoard/> : <StaffHome/>;
}

function AdminBoard() {
  const state = useApi<ClockBoard>('/clock');
  const [type, setType] = useState<'all' | 'fixed' | 'shift'>('all');
  const [open, setOpen] = useState<{ person: PersonToday; time?: boolean } | null>(null);
  return <Loaded scope="clock" state={state}>{board => {
    const people = board.people.filter(person => type === 'all' || person.scheduleType === type);
    const fresh = open && board.people.find(person => person.id === open.person.id);
    return <>
      <PageHead sub={<><b>{board.scheduledToday}</b> người có lịch hôm nay · bấm vào tên để ghi giờ</>}
        right={board.types.fixed && board.types.shift ? <Seg scope="clock" act="home-type" label="Lọc loại nhân viên" value={type} onChange={setType}
          items={[['all', 'Tất cả'], ['fixed', 'Hành chính'], ['shift', 'Theo ca']]}/> : null}/>
      <div className="board">{COLUMNS.map(([key, label, tint]) => {
        const list = people.filter(person => person.group === key);
        return <section key={key} className="card col-card" data-test="clock-column" data-id={key}>
          <div className="panel-h"><h2><span className={'tdot t-' + tint}/>{label}</h2><span className="count-chip" data-test="clock-metric" data-id={key}>{list.length}</span></div>
          <div className="col-list">{list.length ? list.map(person => <PersonItem key={person.id} person={person} onOpen={() => setOpen({ person })}/>)
            : <p className="col-empty">Không có ai</p>}</div>
        </section>;
      })}</div>
      {open && fresh && !open.time && <ClockPersonSheet person={fresh} onClose={() => setOpen(null)} onEdit={() => setOpen({ person: fresh, time: true })}
        onDone={() => { setOpen(null); state.reload(); }}/>}
      {open?.time && fresh && <TimeSheet person={fresh} date={fresh.date} entry={fresh.entry}
        onClose={() => setOpen(null)} onSaved={() => { setOpen(null); state.reload(); }}/>}
    </>;
  }}</Loaded>;
}

function PersonItem({ person, onOpen }: { person: PersonToday; onOpen: () => void }) {
  const { entry, plan } = person;
  const date = person.date;
  let right = null;
  if (entry && person.late) right = <Chip label={'Trễ ' + person.late + ' phút'} tint="amber" dot={false}/>;
  else if (entry) right = <span className="muted sm num">{stampText(entry.inAt, date)}{entry.outAt ? '–' + stampText(entry.outAt, date) : ''}</span>;
  else if (plan?.kind === 'leave') right = <Chip label={plan.leave === 'paid' ? 'Có lương' : 'Không lương'} tint={shiftTint(plan)} dot={false}/>;
  else if (person.absent) right = <Chip label="Vắng" tint="rose" dot={false}/>;
  else if (person.overdue) right = <Chip label="Quá giờ vào" tint="amber" dot={false}/>;
  const timed = plan?.kind === 'shift' || plan?.kind === 'fixed';
  return <button type="button" className="person-item" data-test="clock-clock-person" data-id={person.id} onClick={onOpen}>
    <Avatar person={person}/>
    <span className="grow"><strong>{person.fullName}</strong>
      <small>{timed ? plan.name + ' · ' + plan.start + '–' + plan.end : SCHEDULE_LABEL[person.scheduleType] + ' · ' + (plan?.name ?? 'Ngày nghỉ')}</small></span>
    {right}
  </button>;
}

function ClockPersonSheet({ person, onClose, onEdit, onDone }: { person: PersonToday; onClose: () => void; onEdit: () => void; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const entry = person.entry;
  const open = entry && !entry.outAt;
  const date = person.date;
  const run = async (kind: 'in' | 'out') => { setBusy(true); await doClock(kind, person.id, onDone); setBusy(false); };
  const shown = (stamp: string | null | undefined) => (stamp ? stampText(stamp, date) : '—');
  return <SheetPanel scope="clock-person" title={person.fullName} desc={SCHEDULE_LABEL[person.scheduleType] + ' · ' + vnLong(date)}
    onClose={onClose} footer={person.locked || !person.active ? <CloseButton scope="clock-person" onClose={onClose} label="Đóng"/> : <>
      <button type="button" className="btn" data-test="clock-person-edit-time" onClick={onEdit}>{entry ? 'Sửa giờ' : 'Nhập giờ thủ công'}</button>
      {!entry?.outAt && <button type="button" className="btn btn-primary" data-test={open ? 'clock-person-clock-out' : 'clock-person-clock-in'} disabled={busy}
        onClick={() => run(open ? 'out' : 'in')}>{open ? 'Ra ca ngay' : 'Vào ca ngay'}</button>}
    </>}>
    <div className="kv"><span>Lịch</span><Chip label={shiftText(person.plan)} tint={shiftTint(person.plan)} dot={false}/></div>
    <div className="kv"><span>Trạng thái</span><b data-test="clock-person-status">{person.status}</b></div>
    <div className="kv"><span>Giờ vào</span><b className="num">{shown(entry?.inAt)}</b></div>
    <div className="kv"><span>Giờ ra</span><b className="num">{open ? 'Chưa ra' : shown(entry?.outAt)}</b></div>
    {entry && <div className="kv"><span>Nguồn</span><b>{SOURCE_LABEL[entry.source]}</b></div>}
    {person.locked && <p className="muted">Kỳ công này đã chốt.</p>}
  </SheetPanel>;
}

function StaffHome() {
  const state = useApi<ClockMine>('/clock');
  const now = useClock();
  const [busy, setBusy] = useState(false);
  return <Loaded scope="clock" state={state}>{({ me, week, period, leaveLeft }) => {
    const entry = me.entry;
    const open = entry && !entry.outAt;
    const run = async (kind: 'in' | 'out') => { setBusy(true); await doClock(kind, undefined, state.reload); setBusy(false); };
    return <div className="staff-home">
      <section className="clock-card">
        <div className="clock-top"><Avatar person={me}/><div className="grow"><strong>{me.fullName}</strong><small>{me.position}</small></div>
          <Chip label={shiftText(me.plan)} tint={shiftTint(me.plan)} dot={false}/></div>
        <div className="clock-time num" data-test="clock-time">{dtTime(now)}</div>
        <p className="clock-status" data-test="clock-status">{me.status}</p>
        {entry?.outAt ? <p className="clock-done" data-test="clock-done"><CircleCheck className="ico"/> Đã ra ca lúc {stampText(entry.outAt, entry.date)}</p>
          : <button type="button" className={'btn clock-btn' + (open ? ' out' : ' btn-primary')} data-test={open ? 'clock-clock-out' : 'clock-clock-in'} disabled={busy}
            onClick={() => run(open ? 'out' : 'in')}>{open ? <><Square className="ico"/>Ra ca</> : <><Play className="ico"/>Vào ca</>}</button>}
        {open && <p className="clock-sub">Đã vào lúc {stampText(entry.inAt, entry.date)}</p>}
      </section>
      <Panel title="Tuần này" right={<a className="btn btn-sm" href="#/schedule" data-test="clock-link-schedule">Xem lịch</a>}>
        <div className="week-strip">{week.map(({ date, plan }, i) => <div key={date} className={'ws-day' + (date === now.slice(0, 10) ? ' today' : '')} data-test="clock-week-day" data-id={date}>
          <span className="ws-dow">{DOW[i]}</span><b>{Number(date.slice(-2))}</b>
          <span className={'ws-dot t-' + (plan ? shiftTint(plan) : 'none')} title={plan ? plan.name : 'Nghỉ'}/>
          <small>{plan?.kind === 'shift' || plan?.kind === 'fixed' ? plan.start : plan ? (plan.kind === 'leave' ? 'Nghỉ' : plan.name) : 'Nghỉ'}</small>
        </div>)}</div>
      </Panel>
      <div className="mini-stats">
        <a className="card mini-stat" href={'#/records?tab=attendance&period=' + period.key} data-test="clock-metric" data-id="hours">
          <small>Giờ công {period.label.toLowerCase()}</small><b className="num">{fmtH(period.worked)} giờ</b>
          <small>{period.ot ? 'Tăng ca ' + fmtH(period.ot) + ' giờ' : 'Tính đến hết ' + vnShort(period.upto)}</small></a>
        <a className="card mini-stat" href="#/leave" data-test="clock-metric" data-id="leave">
          <small>Phép có lương còn lại</small><b className="num">{leaveLeft} ngày</b><small>Năm {now.slice(0, 4)}</small></a>
      </div>
    </div>;
  }}</Loaded>;
}
