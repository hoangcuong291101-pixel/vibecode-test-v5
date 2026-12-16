// Pieces shared by the attendance and payroll details: state chips, the head card with milestones, the report panel and sheet.
import type { ReactNode } from 'react';
import { Check, Flag } from 'lucide-react';
import { vnShort } from 'backend/contract';
import { RECORD_MESSAGES, reportSchema } from 'backend/contract';
import { resolveReport, sendReport } from './records-api';
import type { PeriodInfo, ReportRow } from './records-api';
import { AreaField, FormError } from '../../core/components/Field';
import { Avatar, Chip, CountChip, Panel } from '../../core/components/Kit';
import { confirmBox } from '../../core/components/ConfirmBox';
import SheetPanel, { CloseButton, SubmitButton } from '../../core/components/SheetPanel';
import Timeline from '../../core/components/Timeline';
import { notify } from '../../core/components/ToastHost';
import { emitChanged } from '../../core/helpers/app-events';
import { useForm } from '../../core/hooks/use-form';
import type { Tint } from 'backend/contract';

export type Kind = 'attendance' | 'payroll';
export const KIND_LABEL: Record<Kind, string> = { attendance: 'bảng công', payroll: 'bảng lương' };
export const recordHref = (tab: Kind, period = '') => '#/records?tab=' + tab + (period ? '&period=' + period : '');
export function attState(period: PeriodInfo): [string, Tint] {
  return period.state === 'running' || period.state === 'future' ? ['Đang ghi công', 'violet'] : period.state === 'closing' ? ['Chờ chốt', 'amber'] : ['Đã chốt', 'teal'];
}
export function payState(period: PeriodInfo): [string, Tint] {
  return period.state === 'review' ? ['Đang soát', 'amber'] : period.state === 'locked' ? ['Đã chốt', 'teal'] : ['Chưa tính', 'slate'];
}
export const PeriodTimeline = ({ period, today }: { period: PeriodInfo; today: string }) => <Timeline times={period} today={today}/>;

export function DetailHead({ title, state, actions, period, today }: { title: string; state: [string, Tint]; actions: ReactNode; period: PeriodInfo; today: string }) {
  return <section className="card detail-card">
    <div className="detail-head"><div><h2 data-test="records-detail-title">{title}</h2><Chip label={state[0]} tint={state[1]} testId="records-state"/></div><div className="row wrap">{actions}</div></div>
    <PeriodTimeline period={period} today={today}/>
  </section>;
}
export const ReportButton = ({ kind, onClick }: { kind: Kind; onClick: () => void }) =>
  <button type="button" className="btn btn-sm" data-test="records-report-add" onClick={onClick}><Flag className="ico"/>Báo sai {KIND_LABEL[kind]}</button>;

export function ReportPanel({ kind, reports, admin, onChanged }: { kind: Kind; reports: ReportRow[]; admin: boolean; onChanged: () => void }) {
  if (!reports.length) return null;
  const done = async (row: ReportRow) => {
    const reply = await confirmBox({ title: 'Đánh dấu đã xử lý?', body: 'Nhân viên sẽ nhận thông báo kèm phản hồi.', confirm: 'Đã xử lý',
      input: { label: 'Phản hồi (không bắt buộc)', placeholder: 'Ví dụ: Đã sửa giờ ra ngày 11/11.', max: 200, maxError: 'Tối đa 200 ký tự.' } });
    if (reply === null) return;
    try { await resolveReport(row.id, reply.trim()); notify('Đã xử lý báo sai.'); emitChanged(); } catch (error) { notify((error as Error).message, 'error'); }
    onChanged();
  };
  return <Panel title={<>Báo sai {KIND_LABEL[kind]} <CountChip n={reports.length}/></>} className="report-panel">
    <div className="leave-list">{reports.map(row => <div key={row.id} className="leave-row" data-test="records-report" data-id={row.id}>
      <Avatar person={{ id: row.employeeId, fullName: row.fullName }}/>
      <div className="grow"><strong>{row.fullName} · {vnShort(row.date)}</strong><small>{row.message}{row.reply ? ' · Admin: ' + row.reply : ''}</small></div>
      <Chip label={row.status === 'open' ? 'Chưa xử lý' : 'Đã xử lý'}/>
      {admin && row.status === 'open' && <button type="button" className="btn btn-sm" data-test="records-report-done" data-id={row.id} onClick={() => done(row)}><Check className="ico"/>Đã xử lý</button>}
    </div>)}</div>
  </Panel>;
}

export function ReportSheet({ kind, period, onClose, onSaved }: { kind: Kind; period: PeriodInfo; onClose: () => void; onSaved: () => void }) {
  const form = useForm('report', { message: '' });
  const submit = () => form.submit(reportSchema, { kind, message: form.values.message }, async data => {
    await sendReport(period.key, data);
    notify('Đã gửi báo sai cho admin.');
    emitChanged();
    onSaved();
  }, { [RECORD_MESSAGES.reportClosed]: 'form' });
  return <SheetPanel scope="report" title={'Báo sai ' + KIND_LABEL[kind]} desc={period.label + ' · admin sẽ sửa và báo lại cho bạn.'} onClose={onClose} onSubmit={submit}
    footer={<><CloseButton scope="report" onClose={onClose}/><SubmitButton scope="report" label="Gửi báo sai" busy={form.busy}/></>}>
    <AreaField form={form} name="message" label="Sai ở đâu?" hint="Ghi rõ ngày và giờ đúng." placeholder="Ví dụ: Ngày 05/12 em ra ca lúc 17:30 nhưng bảng ghi 17:00."/>
    <FormError form={form}/>
  </SheetPanel>;
}
