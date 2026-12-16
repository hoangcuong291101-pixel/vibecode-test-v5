// #/advances: employee requests within the period limit; admin approves or rejects (SPEC O8).
import { useState } from 'react';
import type { ReactNode } from 'react';
import { AlertCircle, Banknote, Check, Plus } from 'lucide-react';
import { vnShort } from 'backend/contract';
import { money } from 'backend/contract';
import { approveAdvance, cancelAdvance, rejectAdvance } from './advances-api';
import type { AdvanceRow, AdvanceView } from './advances-api';
import { confirmBox } from '../../core/components/ConfirmBox';
import { Avatar, Chip, CountChip, DateBox, Empty, Kpi, Loaded, PageHead, Panel, Seg } from '../../core/components/Kit';
import { notify } from '../../core/components/ToastHost';
import { emitChanged } from '../../core/helpers/app-events';
import { useApi } from '../../core/hooks/use-api';
import { useAuth } from '../staff-auth';
import AdvanceRequestSheet from './AdvanceRequestSheet';

type Filter = 'pending' | 'approved' | 'other' | 'all';
const STATUS_LABEL: Record<string, string> = { pending: 'Chờ duyệt', approved: 'Đã duyệt', rejected: 'Từ chối', cancelled: 'Đã huỷ' };
const GROUPS: Record<Filter, string[]> = {
  pending: ['pending'],
  approved: ['approved'],
  other: ['rejected', 'cancelled'],
  all: Object.keys(STATUS_LABEL),
};

function Row({ row, admin, action }: { row: AdvanceRow; admin: boolean; action: ReactNode }) {
  return <div className="leave-row" data-test="advances-row" data-id={row.id}>
    <DateBox date={row.date}/>
    {admin && <Avatar person={{ id: row.employeeId, fullName: row.fullName }}/>}
    <div className="grow">
      <strong>{admin ? row.fullName + ' · ' : ''}<span className="num">{money(row.amount)}</span></strong>
      <small>{row.reason}{row.note ? ' · Phản hồi: ' + row.note : ''}{row.status === 'approved' ? ' · trừ vào ' + row.periodLabel.toLowerCase() : ''}</small>
    </div>
    <Chip label={STATUS_LABEL[row.status]} testId="advances-status"/>
    {action}
  </div>;
}

export default function AdvancesScreen() {
  const { user } = useAuth();
  const state = useApi<AdvanceView>('/advances');
  return <Loaded scope="advances" state={state}>{view => user.role === 'admin'
    ? <AdminAdvances view={view} reload={state.reload}/>
    : <MyAdvances view={view} reload={state.reload}/>}</Loaded>;
}

function AdminAdvances({ view, reload }: { view: AdvanceView; reload: () => void }) {
  const [filter, setFilter] = useState<Filter>('pending');
  const count = (key: Filter) => view.items.filter(row => GROUPS[key].includes(row.status)).length;
  const pending = view.items.filter(row => row.status === 'pending');
  const approved = view.items.filter(row => row.status === 'approved' && row.period === view.period.key);
  const rows = view.items.filter(row => GROUPS[filter].includes(row.status));
  const sum = (list: AdvanceRow[]) => list.reduce((total, row) => total + row.amount, 0);

  const approve = async (row: AdvanceRow) => {
    const ok = await confirmBox({
      title: 'Duyệt ứng ' + money(row.amount) + ' cho ' + row.fullName + '?',
      body: 'Khoản này sẽ trừ vào bảng lương ' + row.periodLabel.toLowerCase() + '.',
      confirm: 'Duyệt',
    });
    if (ok === null) return;
    try { await approveAdvance(row.id); notify('Đã duyệt ứng lương.'); emitChanged(); reload(); }
    catch (error) { notify((error as Error).message, 'error'); reload(); }
  };

  const reject = async (row: AdvanceRow) => {
    const note = await confirmBox({
      title: 'Từ chối ứng ' + money(row.amount) + '?',
      input: { label: 'Lý do từ chối', required: true, error: 'Vui lòng nhập lý do từ chối.', max: 200, maxError: 'Tối đa 200 ký tự.' },
      confirm: 'Từ chối',
      danger: true,
    });
    if (note === null) return;
    try { await rejectAdvance(row.id, { note }); notify('Đã từ chối.'); emitChanged(); reload(); }
    catch (error) { notify((error as Error).message, 'error'); reload(); }
  };

  return <>
    <div className="kpis">
      <Kpi scope="advances" label="Chờ duyệt" value={pending.length + ' đơn'} tint={pending.length ? 'amber' : 'teal'} metric="pending" sub={money(sum(pending))}/>
      <Kpi scope="advances" label={'Đã duyệt ' + view.period.label.toLowerCase()} value={money(sum(approved))} tint="violet" metric="approved"
        sub={approved.length + ' lượt, trừ vào lương kỳ này'}/>
      <Kpi scope="advances" label="Hạn mức" value={view.settings.enabled ? view.settings.percent + '% · ' + view.settings.perPeriod + ' lần/kỳ' : 'Đang tắt'}
        tint="sky" metric="limit" sub={<a href="#/settings?group=advance" data-test="advances-link-settings">Đổi trong Cài đặt</a>}/>
    </div>
    <PageHead sub={<Seg scope="advances" act="advance-filter" label="Lọc đơn" value={filter} onChange={setFilter}
      items={[['pending', 'Chờ duyệt · ' + count('pending')], ['approved', 'Đã duyệt · ' + count('approved')], ['other', 'Từ chối, huỷ · ' + count('other')], ['all', 'Tất cả']]}/>}/>
    <section className="card panel">{rows.length
      ? <div className="leave-list">{rows.map(row => <Row key={row.id} row={row} admin action={row.status === 'pending' ? <>
        <button type="button" className="btn btn-sm btn-ghost" data-test="advances-reject" data-id={row.id} onClick={() => reject(row)}>Từ chối</button>
        <button type="button" className="btn btn-sm btn-primary" data-test="advances-approve" data-id={row.id} onClick={() => approve(row)}><Check className="ico"/>Duyệt</button>
      </> : null}/>)}</div>
      : <Empty scope="advances" icon={Banknote}>Không có đơn nào.</Empty>}</section>
  </>;
}

function MyAdvances({ view, reload }: { view: AdvanceView; reload: () => void }) {
  const [asking, setAsking] = useState(false);
  const limit = view.limit!;
  const can = view.settings.enabled && view.active && limit.left > 0 && limit.countLeft > 0;

  const cancel = async (row: AdvanceRow) => {
    if ((await confirmBox({ title: 'Huỷ đơn ứng ' + money(row.amount) + '?', confirm: 'Huỷ đơn', danger: true })) === null) return;
    try { await cancelAdvance(row.id); notify('Đã huỷ đơn.'); emitChanged(); reload(); }
    catch (error) { notify((error as Error).message, 'error'); reload(); }
  };

  return <>
    {view.settings.enabled ? <div className="kpis">
      <Kpi scope="advances" label="Có thể ứng" value={money(limit.left)} tint="teal" metric="left" sub={'Tối đa ' + view.settings.percent + '% lương tạm tính'}/>
      <Kpi scope="advances" label={'Lương tạm tính ' + view.period.label.toLowerCase()} value={money(limit.earned)} tint="violet" metric="earned"
        sub={'Tính đến hết ' + vnShort(view.upto)}/>
      <Kpi scope="advances" label="Số lần còn lại" value={limit.countLeft + '/' + view.settings.perPeriod} tint="sky" metric="count" sub="Trong kỳ này"/>
    </div> : <p className="hint-box warn" data-test="advances-disabled-hint"><AlertCircle className="ico"/><span>Quán chưa bật ứng lương.</span></p>}
    <Panel title={<>Đơn ứng lương của tôi <CountChip n={view.items.length}/></>}
      right={view.settings.enabled ? <button type="button" className="btn btn-sm btn-primary" data-test="advances-add" disabled={!can}
        onClick={() => setAsking(true)}><Plus className="ico"/>Xin ứng lương</button> : null}>
      {view.items.length
        ? <div className="leave-list">{view.items.map(row => <Row key={row.id} row={row} admin={false} action={row.status === 'pending'
          ? <button type="button" className="btn btn-sm btn-ghost" data-test="advances-cancel" data-id={row.id} onClick={() => cancel(row)}>Huỷ</button>
          : null}/>)}</div>
        : <p className="muted sm" data-test="advances-empty">Bạn chưa xin ứng lần nào.</p>}
    </Panel>
    {asking && <AdvanceRequestSheet limit={limit} periodLabel={view.period.label} onClose={() => setAsking(false)} onSaved={() => { setAsking(false); reload(); }}/>}
  </>;
}
