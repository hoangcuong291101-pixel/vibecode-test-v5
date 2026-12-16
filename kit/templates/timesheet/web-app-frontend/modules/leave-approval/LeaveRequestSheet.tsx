// "Xin nghỉ" sheet (employee): from the leave page or from a day of the schedule (SPEC O6).
import { LEAVE_MESSAGES, leaveRequestSchema } from 'backend/contract';
import { requestLeave } from './leave-api';
import type { LeaveView } from './leave-api';
import { AreaField, FormError, TextField } from '../../core/components/Field';
import SheetPanel, { CloseButton, SubmitButton } from '../../core/components/SheetPanel';
import { notify } from '../../core/components/ToastHost';
import { emitChanged } from '../../core/helpers/app-events';
import { useApi } from '../../core/hooks/use-api';
import { useForm } from '../../core/hooks/use-form';

const SERVER_FIELDS = { [LEAVE_MESSAGES.overlap]: 'start', [LEAVE_MESSAGES.locked]: 'end', [LEAVE_MESSAGES.noWork]: 'end', [LEAVE_MESSAGES.start]: 'start' };
export default function LeaveRequestSheet({ date, today, onClose, onSaved }: { date: string; today: string; onClose: () => void; onSaved: () => void }) {
  const summary = useApi<LeaveView>('/leave');
  const form = useForm('leave-request', { start: date, end: date, reason: '' });
  const submit = () => form.submit(leaveRequestSchema(today), form.values, async data => {
    await requestLeave(data);
    notify('Đã gửi đơn xin nghỉ.');
    emitChanged();
    onSaved();
  }, SERVER_FIELDS);
  const left = summary.data?.left;
  return <SheetPanel scope="leave-request" title="Xin nghỉ" onClose={onClose} onSubmit={submit}
    desc={'Admin sẽ duyệt nghỉ có lương (trừ phép năm' + (left === undefined ? '' : ', còn ' + left + ' ngày') + ') hoặc không lương.'}
    footer={<><CloseButton scope="leave-request" onClose={onClose}/><SubmitButton scope="leave-request" label="Gửi đơn" busy={form.busy}/></>}>
    <div className="grid2">
      <TextField form={form} name="start" label="Từ ngày" type="date"/>
      <TextField form={form} name="end" label="Đến ngày" type="date"/>
    </div>
    <AreaField form={form} name="reason" label="Lý do" placeholder="Ví dụ: Về quê, khám bệnh…"/>
    <FormError form={form}/>
  </SheetPanel>;
}
