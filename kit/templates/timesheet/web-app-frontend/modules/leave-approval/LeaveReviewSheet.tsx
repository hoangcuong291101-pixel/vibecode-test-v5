// "Xét đơn xin nghỉ" (admin): paid (takes from the yearly allowance), unpaid, or rejected with a reason (SPEC O6).
import { vnDate } from 'backend/contract';
import { LEAVE_MESSAGES, leaveReviewSchema } from 'backend/contract';
import { reviewLeave } from './leave-api';
import type { LeaveRow } from './leave-api';
import { AreaField, FormError } from '../../core/components/Field';
import SheetPanel, { CloseButton, SubmitButton } from '../../core/components/SheetPanel';
import { notify } from '../../core/components/ToastHost';
import { emitChanged } from '../../core/helpers/app-events';
import { useForm } from '../../core/hooks/use-form';
import { SCHEDULE_LABEL } from '../staff-accounts';

const SCOPE = 'leave-review';
type Props = { row: LeaveRow; left: number; onClose: () => void; onSaved: () => void };
export default function LeaveReviewSheet({ row, left, onClose, onSaved }: Props) {
  const form = useForm(SCOPE, { decision: row.days <= left ? 'paid' : 'unpaid', note: '' });
  const serverFields = { [LEAVE_MESSAGES.noPaid(left)]: 'decision', [LEAVE_MESSAGES.decisionLocked]: 'decision', [LEAVE_MESSAGES.decisionClocked]: 'decision' };
  const submit = () => form.submit(leaveReviewSchema, form.values, async data => {
    await reviewLeave(row.id, data);
    notify('Đã lưu quyết định.');
    emitChanged();
    onSaved();
  }, serverFields);
  const pick = (value: string, title: string, sub: string, tint: string) => <label aria-label={title} className={'pick t-' + tint}>
    <input type="radio" name="decision" value={value} data-test={SCOPE + '-decision'} data-id={value} checked={form.values.decision === value} onChange={() => form.set('decision', value)}/>
    <span><b>{title}</b><small>{sub}</small></span>
  </label>;
  return <SheetPanel scope={SCOPE} title="Xét đơn xin nghỉ" desc={row.fullName + ' · ' + SCHEDULE_LABEL[row.scheduleType]} onClose={onClose} onSubmit={submit}
    footer={<><CloseButton scope={SCOPE} onClose={onClose}/><SubmitButton scope={SCOPE} label="Lưu quyết định" busy={form.busy}/></>}>
    <div className="kv"><span>Ngày nghỉ</span><b>{vnDate(row.start)}{row.end !== row.start ? ' – ' + vnDate(row.end) : ''}</b></div>
    <div className="kv"><span>Số ngày làm bị ảnh hưởng</span><b data-test={SCOPE + '-days'}>{row.days} ngày</b></div>
    <div className="kv"><span>Phép có lương còn lại</span><b data-test={SCOPE + '-left'}>{left} ngày</b></div>
    <div className="kv"><span>Lý do</span><b>{row.reason}</b></div>
    <fieldset className="picks picks-1"><legend>Quyết định</legend>
      {pick('paid', 'Duyệt · nghỉ có lương', 'Trừ ' + row.days + ' ngày phép, còn ' + (left - row.days) + ' ngày', 'sky')}
      {pick('unpaid', 'Duyệt · nghỉ không lương', 'Không trả lương những ngày này', 'violet')}
      {pick('rejected', 'Từ chối', 'Nhân viên vẫn đi làm theo lịch', 'rose')}
      <span className="err" data-test={SCOPE + '-decision-error'}>{form.errors.decision ?? ''}</span>
    </fieldset>
    <AreaField form={form} name="note" label="Ghi chú cho nhân viên" placeholder="Bắt buộc khi từ chối"/>
    <FormError form={form}/>
  </SheetPanel>;
}
