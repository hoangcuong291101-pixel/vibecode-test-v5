// "Nhập / Sửa giờ chấm công" (admin): times of one work day; a change needs a reason (SPEC O3). Also used by the attendance table.
import { dtTime, vnDate } from 'backend/contract';
import { ATTENDANCE_MESSAGES, timeEntrySchema } from 'backend/contract';
import { saveTimes } from './attendance-api';
import type { EntryRow } from './attendance-api';
import { FormError, TextField } from '../../core/components/Field';
import SheetPanel, { CloseButton, SubmitButton } from '../../core/components/SheetPanel';
import { notify } from '../../core/components/ToastHost';
import { emitChanged } from '../../core/helpers/app-events';
import { useForm } from '../../core/hooks/use-form';

const SERVER_FIELDS = {
  [ATTENDANCE_MESSAGES.inFuture]: 'inTime', [ATTENDANCE_MESSAGES.overlap]: 'inTime', [ATTENDANCE_MESSAGES.outRule]: 'outAt',
  [ATTENDANCE_MESSAGES.reason]: 'reason', [ATTENDANCE_MESSAGES.addDate]: 'inTime',
};
type Props = { person: { id: number; fullName: string }; date: string; entry: Pick<EntryRow, 'inAt' | 'outAt'> | null; onClose: () => void; onSaved: () => void };
export default function TimeSheet({ person, date, entry, onClose, onSaved }: Props) {
  const form = useForm('time', { inTime: entry ? dtTime(entry.inAt) : '', outAt: entry?.outAt ?? '', reason: '' });
  const submit = () => form.submit(timeEntrySchema, form.values, async data => {
    await saveTimes(person.id, date, data);
    notify('Đã lưu giờ chấm công.');
    emitChanged();
    onSaved();
  }, SERVER_FIELDS);
  return <SheetPanel scope="time" title={entry ? 'Sửa giờ chấm công' : 'Nhập giờ chấm công'} desc={person.fullName + ', ' + vnDate(date)} onClose={onClose} onSubmit={submit}
    footer={<><CloseButton scope="time" onClose={onClose}/><SubmitButton scope="time" label="Lưu giờ" busy={form.busy}/></>}>
    <TextField form={form} name="inTime" label="Giờ vào" type="time"/>
    <TextField form={form} name="outAt" label="Giờ ra" type="datetime-local"/>
    <TextField form={form} name="reason" label="Lý do" hint={entry ? 'Bắt buộc khi sửa giờ.' : undefined}/>
    <FormError form={form}/>
  </SheetPanel>;
}
