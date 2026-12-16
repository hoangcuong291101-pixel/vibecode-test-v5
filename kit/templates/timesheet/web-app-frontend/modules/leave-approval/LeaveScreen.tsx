// #/leave: the admin filters requests and reviews pending ones; an employee sees their allowance, their requests, asks and cancels (SPEC O6).
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Plane, Plus } from 'lucide-react';
import { vnShort } from 'backend/contract';
import { cancelLeave } from './leave-api';
import type { LeaveRow, LeaveView } from './leave-api';
import { Avatar, Chip, CountChip, DateBox, Empty, Kpi, Loaded, PageHead, Panel, Seg } from '../../core/components/Kit';
import { confirmBox } from '../../core/components/ConfirmBox';
import { notify } from '../../core/components/ToastHost';
import { emitChanged } from '../../core/helpers/app-events';
import { LEAVE_STATUS } from '../shift-schedule';
import { useApi } from '../../core/hooks/use-api';
import { todayDate } from '../../core/hooks/use-clock';
import { useAuth } from '../staff-auth';
import { SCHEDULE_LABEL } from '../staff-accounts';
import LeaveRequestSheet from './LeaveRequestSheet';
import LeaveReviewSheet from './LeaveReviewSheet';

type Filter = 'pending' | 'done' | 'rejected' | 'all';
const GROUPS: Record<Filter, string[]> = { pending: ['pending'], done: ['paid', 'unpaid'], rejected: ['rejected', 'cancelled'], all: Object.keys(LEAVE_STATUS) };
export const leaveRange = (row: Pick<LeaveRow, 'start' | 'end'>) => vnShort(row.start) + (row.end !== row.start ? ' – ' + vnShort(row.end) : '');

function Row({ row, admin, action }: { row: LeaveRow; admin: boolean; action: ReactNode }) {
  return <div className="leave-row" data-test="leave-row" data-id={row.id}>
    <DateBox date={row.start}/>
    {admin && <Avatar person={{ id: row.employeeId, fullName: row.fullName }}/>}
    <div className="grow"><strong>{admin ? row.fullName + ' · ' : ''}{leaveRange(row)} <span className="muted">({row.days} ngày làm)</span></strong>
      <small>{row.reason}{row.note ? ' · Phản hồi: ' + row.note : ''}{admin ? ' · ' + SCHEDULE_LABEL[row.scheduleType] : ''}</small></div>
    <Chip label={LEAVE_STATUS[row.status]} testId="leave-status"/>
    {action}
  </div>;
}

export default function LeaveScreen() {
  const { user } = useAuth();
  const state = useApi<LeaveView>('/leave');
  return <Loaded scope="leave" state={state}>{view => user.role === 'admin' ? <AdminLeave view={view} reload={state.reload}/> : <MyLeave view={view} reload={state.reload}/>}</Loaded>;
}

function AdminLeave({ view, reload }: { view: LeaveView; reload: () => void }) {
  const [filter, setFilter] = useState<Filter>('pending');
  const [reviewing, setReviewing] = useState<LeaveRow | null>(null);
  const count = (key: Filter) => view.items.filter(row => GROUPS[key].includes(row.status)).length;
  const rows = view.items.filter(row => GROUPS[filter].includes(row.status));
  return <>
    <PageHead sub={<Seg scope="leave" act="leave-filter" label="Lọc đơn" value={filter} onChange={setFilter}
      items={[['pending', 'Chờ duyệt · ' + count('pending')], ['done', 'Đã duyệt · ' + count('done')], ['rejected', 'Từ chối, huỷ · ' + count('rejected')], ['all', 'Tất cả']]}/>}
      right={<span className="muted sm">Phép có lương mỗi năm: <b>{view.paidDays} ngày</b> · <a href="#/settings?group=leave" data-test="leave-settings" className="underline">Đổi</a></span>}/>
    <section className="card panel">{rows.length
      ? <div className="leave-list">{rows.map(row => <Row key={row.id} row={row} admin action={row.status === 'pending'
        ? <button type="button" className="btn btn-sm btn-primary" data-test="leave-review" data-id={row.id} onClick={() => setReviewing(row)}>Xét đơn</button> : null}/>)}</div>
      : <Empty scope="leave" icon={Plane}>{filter === 'pending' ? 'Không có đơn nào chờ duyệt.' : 'Chưa có đơn.'}</Empty>}</section>
    {reviewing && <LeaveReviewSheet row={reviewing} left={view.leftByEmployee[reviewing.employeeId] ?? 0} onClose={() => setReviewing(null)}
      onSaved={() => { setReviewing(null); reload(); }}/>}
  </>;
}

function MyLeave({ view, reload }: { view: LeaveView; reload: () => void }) {
  const [asking, setAsking] = useState(false);
  const today = todayDate();
  const cancel = async (row: LeaveRow) => {
    if ((await confirmBox({ title: 'Huỷ đơn xin nghỉ ' + leaveRange(row) + '?', confirm: 'Huỷ đơn', danger: true })) === null) return;
    try { await cancelLeave(row.id); notify('Đã huỷ đơn.'); emitChanged(); reload(); } catch (error) { notify((error as Error).message, 'error'); reload(); }
  };
  return <>
    <div className="kpis">
      <Kpi scope="leave" label="Phép có lương còn lại" value={view.left + '/' + view.paidDays + ' ngày'} tint="sky" metric="leave-left"/>
      <Kpi scope="leave" label="Đơn đang chờ" value={view.pending} tint={view.pending ? 'amber' : 'teal'} metric="pending"/>
      <Kpi scope="leave" label={'Đã nghỉ năm ' + today.slice(0, 4)} value={view.used + ' ngày'} tint="violet" metric="used"/>
    </div>
    <Panel title={<>Đơn của tôi <CountChip n={view.items.length}/></>}
      right={<button type="button" className="btn btn-sm btn-primary" data-test="leave-add" onClick={() => setAsking(true)}><Plus className="ico"/>Xin nghỉ</button>}>
      {view.items.length ? <div className="leave-list">{view.items.map(row => <Row key={row.id} row={row} admin={false} action={row.status === 'pending'
        ? <button type="button" className="btn btn-sm btn-ghost" data-test="leave-cancel" data-id={row.id} onClick={() => cancel(row)}>Huỷ đơn</button> : null}/>)}</div>
        : <p className="muted sm" data-test="leave-empty">Bạn chưa gửi đơn nào.</p>}
    </Panel>
    {asking && <LeaveRequestSheet date={today} today={today} onClose={() => setAsking(false)} onSaved={() => { setAsking(false); reload(); }}/>}
  </>;
}
