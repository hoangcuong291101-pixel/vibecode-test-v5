// #/schedule: type tabs (admin), calendar on the left (week · month), day card on the right; today by default (SPEC O2).
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Gift, Plane, Users } from 'lucide-react';
import { DOW, addDays, addMonths, datesBetween, datesFrom, dow, lastDay, monthLabel, monthOf, vnDate, vnLong, vnShort, weekStart } from 'backend/contract';
import type { ScheduleType } from 'backend/contract';
import { scheduleQuery } from './schedule-api';
import type { ScheduleDay, ScheduleView } from './schedule-api';
import { AvatarStack, Empty, Loaded, Seg } from '../../core/components/Kit';
import { shiftTint, shortName } from './shift';
import { useApi } from '../../core/hooks/use-api';
import { todayDate } from '../../core/hooks/use-clock';
import { useMedia } from '../../core/hooks/use-media';
import { useAuth } from '../staff-auth';
import type { ScreenProps } from '../../core/screens';
import { LeaveRequestSheet } from '../leave-approval';
import { SCHEDULE_LABEL } from '../staff-accounts';
import { FixedPanel, ShiftPanel } from './DayPanel';

type Mode = 'week' | 'month' | 'dots';
export default function ScheduleScreen({ query }: ScreenProps) {
  const { user } = useAuth();
  const admin = user.role === 'admin';
  const today = todayDate();
  const narrow = useMedia('(max-width: 760px)');
  const asked = query.get('type');
  const [kind, setKind] = useState<ScheduleType>(asked === 'shift' ? 'shift' : 'fixed');
  useEffect(() => { if (asked === 'fixed' || asked === 'shift') setKind(asked); }, [asked]);
  const [viewMode, setViewMode] = useState<'week' | 'month'>('month');
  const [month, setMonth] = useState(monthOf(today));
  const [week, setWeek] = useState(weekStart(today));
  const [picked, setPicked] = useState(today);
  const [leaveDate, setLeaveDate] = useState<string | null>(null);
  const dates = viewMode === 'month' ? datesBetween(month + '-01', lastDay(month)) : datesFrom(week, 7);
  const state = useApi<ScheduleView>(scheduleQuery(kind, dates[0], dates[dates.length - 1]));
  const selected = dates.includes(picked) ? picked : dates.includes(today) ? today : dates[0];
  // The admin's tab follows the enabled types.
  useEffect(() => {
    const types = state.data?.types;
    if (admin && types && !types[kind]) setKind(kind === 'fixed' ? 'shift' : 'fixed');
  }, [admin, kind, state.data]);

  const step = (direction: number) => {
    if (viewMode === 'month') setMonth(addMonths(month, direction));
    else setWeek(addDays(week, direction * 7));
  };
  const goToday = () => { setPicked(today); setWeek(weekStart(today)); setMonth(monthOf(today)); };
  const switchView = (next: 'week' | 'month') => {
    if (next === 'month') setMonth(monthOf(selected));
    else setWeek(weekStart(selected));
    setViewMode(next);
  };
  const select = (date: string) => {
    setPicked(date);
    if (narrow) setTimeout(() => document.querySelector('.day-panel')?.scrollIntoView({ block: 'nearest' }));
  };

  return <Loaded scope="schedule" state={state}>{view => {
    const type = view.type;
    const both = (['fixed', 'shift'] as const).filter(item => view.types[item]);
    const unit = viewMode === 'month' ? 'Tháng' : 'Tuần';
    const label = viewMode === 'month' ? monthLabel(month) : vnShort(dates[0]) + ' – ' + vnDate(dates[6]);
    const byDate = new Map(view.days.map(day => [day.date, day]));
    const me = admin ? null : view.people[0] ?? null;
    const cell = (date: string, mode: Mode) => {
      const day = byDate.get(date);
      if (!day) return null;
      return type === 'fixed' ? <FixedCell day={day} mode={mode} admin={admin} view={view}/> : <ShiftCell day={day} mode={mode} admin={admin} view={view}/>;
    };
    const day = byDate.get(selected);
    const panelProps = day && { view, day, today, admin, me, onChanged: state.reload, onLeave: setLeaveDate };
    return <>
      <div className="toolbar">
        {admin && both.length > 1 && <nav className="seg seg-links" aria-label="Loại lịch">{both.map(item =>
          <a key={item} className={'tab' + (item === type ? ' on' : '')} href={'#/schedule?type=' + item} data-test="schedule-type-tab" data-id={item}
            aria-current={item === type ? 'page' : undefined}>{SCHEDULE_LABEL[item]}</a>)}</nav>}
        <div className="range">
          <button type="button" className="btn btn-icon" data-test="schedule-schedule-step" data-id="-1" aria-label={unit + ' trước'} onClick={() => step(-1)}><ChevronLeft className="ico"/></button>
          <strong className="range-label" data-test="schedule-range">{label}</strong>
          <button type="button" className="btn btn-icon" data-test="schedule-schedule-step" data-id="1" aria-label={unit + ' sau'} onClick={() => step(1)}><ChevronRight className="ico"/></button>
          <button type="button" className="btn btn-sm" data-test="schedule-today" onClick={goToday}>Hôm nay</button>
        </div>
        <Seg scope="schedule" act="schedule-view" label="Kiểu xem" value={viewMode} onChange={switchView} items={[['week', 'Tuần'], ['month', 'Tháng']]}/>
      </div>
      {!view.people.length
        ? <Empty scope="schedule" icon={Users} action={<a className="btn" href="#/people" data-test="schedule-link-people">Thêm nhân viên</a>}>Chưa có nhân viên đang hoạt động thuộc loại lịch này.</Empty>
        : <div className="split">
          <Calendar dates={dates} mode={viewMode} narrow={narrow} today={today} selected={selected} onSelect={select} cell={cell}/>
          {panelProps && (type === 'fixed' ? <FixedPanel key={selected} {...panelProps}/> : <ShiftPanel key={selected} {...panelProps}/>)}
        </div>}
      {type === 'fixed'
        ? <div className="legend"><span><i className="t-violet"/>Số người đi làm</span><span><i className="t-rose"/>Số người nghỉ</span><span><i className="t-amber"/>Giờ riêng của ngày</span><span><i className="t-teal"/>Ngày lễ</span></div>
        : <div className="legend">{view.legend.map(row => <span key={row.id}><i className={'t-' + row.tint}/>{row.name} {row.start}–{row.end}</span>)}<span>Số trong ô = số người</span></div>}
      {leaveDate && <LeaveRequestSheet date={leaveDate} today={today} onClose={() => setLeaveDate(null)} onSaved={() => { setLeaveDate(null); state.reload(); }}/>}
    </>;
  }}</Loaded>;
}

function Calendar({ dates, mode, narrow, today, selected, onSelect, cell }: {
  dates: string[]; mode: 'week' | 'month'; narrow: boolean; today: string; selected: string; onSelect: (date: string) => void; cell: (date: string, mode: Mode) => ReactNode;
}) {
  const num = (date: string) => <button type="button" className="mc-num" data-test="schedule-select-day" data-id={date} aria-pressed={selected === date} aria-label={`${Number(date.slice(-2))} (${vnLong(date)})`}
    onClick={event => { event.stopPropagation(); onSelect(date); }}>{Number(date.slice(-2))}</button>;
  if (mode === 'week' && narrow) return <div className="card week-pick">{dates.map((date, i) =>
    <button key={date} type="button" className={'wp-day' + (date === today ? ' today' : '')} data-test="schedule-select-day" data-id={date} aria-pressed={selected === date}
      onClick={() => onSelect(date)}><span>{DOW[i]}</span><b>{Number(date.slice(-2))}</b>{cell(date, 'dots')}</button>)}</div>;
  if (mode === 'week') return <div className="card week-card"><div className="week-grid">{dates.map((date, i) =>
    <div key={date} className={'wc' + (date === today ? ' today' : '') + (selected === date ? ' selected' : '')} data-test="schedule-week-day" data-id={date}>
      <div className="wc-h"><span>{DOW[i]}</span>{num(date)}</div>{cell(date, 'week')}
    </div>)}</div></div>;
  const lead = dow(dates[0]);
  const tail = (7 - ((lead + dates.length) % 7)) % 7;
  return <div className="card month-card">
    <div className="month-head">{DOW.map(day => <span key={day}>{day}</span>)}</div>
    <div className="month-grid">
      {Array.from({ length: lead }, (_, i) => <div key={'l' + i} className="mc outside"/>)}
      {dates.map(date => <div key={date} className={'mc' + (date === today ? ' today' : '') + (selected === date ? ' selected' : '')}>
        {num(date)}{cell(date, narrow ? 'dots' : 'month')}
      </div>)}
      {Array.from({ length: tail }, (_, i) => <div key={'t' + i} className="mc outside"/>)}
    </div>
  </div>;
}

type CellProps = { day: ScheduleDay; mode: Mode; admin: boolean; view: ScheduleView };
function MineCell({ day, mode, shift }: { day: ScheduleDay; mode: Mode; shift: boolean }) {
  const mine = day.mine;
  if (mode === 'dots') return <span className="mc-dots">{mine && <i className={'t-' + shiftTint(mine)}/>}</span>;
  if (!mine) return <span className="mc-off">Nghỉ</span>;
  const timed = mine.kind === 'shift' || mine.kind === 'fixed';
  return <span className={'ev t-' + shiftTint(mine)} data-test="schedule-mine-cell" data-id={day.date}>
    {shift ? <>{mine.name}{timed && <> <small>{mine.start}</small></>}</> : timed ? mine.start + '–' + mine.end : mine.name}
  </span>;
}
function FixedCell({ day, mode, admin, view }: CellProps) {
  if (!admin) return <MineCell day={day} mode={mode} shift={false}/>;
  const working = day.working, off = day.off;
  if (mode === 'dots') return <span className="mc-dots">{day.holiday ? <i className="t-teal"/> : working.length ? <i className="t-violet"/> : null}{off.length > 0 && <i className="t-rose"/>}</span>;
  const top = day.holiday ? <span className="mc-tag t-teal"><Gift className="ico"/>{day.holiday.name}</span>
    : day.hours ? <span className={'mc-hours num' + (day.hours.custom ? ' custom' : '')}>{day.hours.start}–{day.hours.end}</span> : <span className="mc-off">Nghỉ</span>;
  const any = working.length > 0 || off.length > 0;
  if (mode === 'week') return <>{top}{any && <div className="wc-lines"><span>Đi làm <b>{working.length}</b></span><span>Nghỉ <b>{off.length}</b></span></div>}
    {working.length > 0 && <AvatarStack people={working.map(id => view.people.find(row => row.id === id)!)}/>}</>;
  return <>{top}{any && <span className="mc-counts"><span className="cnt t-violet" title="Đi làm"><Users className="ico"/>{working.length}</span>
    {off.length > 0 && <span className="cnt t-rose" title="Nghỉ"><Plane className="ico"/>{off.length}</span>}</span>}</>;
}
function ShiftCell({ day, mode, admin, view }: CellProps) {
  if (!admin) return <MineCell day={day} mode={mode} shift/>;
  const groups = day.groups;
  if (mode === 'dots') return <span className="mc-dots">{groups.filter(group => group.count).map(group => <i key={group.template.id} className={'t-' + group.template.tint}/>)}</span>;
  if (mode === 'week') return <>{groups.map(group => <div key={group.template.id} className={'wk-shift t-' + group.template.tint + (group.count ? '' : ' zero')}>
    <span className="row"><b>{shortName(group.template.name)}</b><span className="wk-n">{group.count}</span></span>
    <small className="num">{group.template.start}–{group.template.end}</small>
    {group.people.length > 0 && <AvatarStack people={group.people.map(id => view.people.find(row => row.id === id)!)}/>}
  </div>)}</>;
  return <div className="mc-evs">{groups.map(group => <span key={group.template.id} className={'ev t-' + group.template.tint + (group.count ? '' : ' zero')}>
    <span>{shortName(group.template.name)}</span><b>{group.count}</b></span>)}</div>;
}
