// "Xin ứng lương" sheet (employee, SPEC O8).
import { ADVANCE_MESSAGES, advanceRequestSchema, overLimit } from 'backend/contract';
import { fieldErrors } from '../../core/helpers/form-errors';
import { moneyValue } from '../../core/helpers/numbers';
import { money } from 'backend/contract';
import { requestAdvance } from './advances-api';
import type { AdvanceLimit } from './advances-api';
import { AreaField, FormError, MoneyField } from '../../core/components/Field';
import SheetPanel, { CloseButton, SubmitButton } from '../../core/components/SheetPanel';
import { notify } from '../../core/components/ToastHost';
import { emitChanged } from '../../core/helpers/app-events';
import { useForm } from '../../core/hooks/use-form';

type Props = { limit: AdvanceLimit; periodLabel: string; onClose: () => void; onSaved: () => void };

export default function AdvanceRequestSheet({ limit, periodLabel, onClose, onSaved }: Props) {
  const form = useForm('advance-request', { amount: '', reason: '' });

  const submit = async () => {
    const raw = { amount: moneyValue(form.values.amount), reason: form.values.reason };
    const parsed = fieldErrors(advanceRequestSchema, raw);
    const errors = parsed.success ? {} : { ...parsed.errors };
    if (!errors.amount) {
      if (!limit.countLeft) errors.amount = ADVANCE_MESSAGES.noCount;
      else if (parsed.success && parsed.data.amount > limit.left) errors.amount = overLimit(money(limit.left));
    }
    if (Object.keys(errors).length) { form.fail(errors); return; }
    await form.submit(advanceRequestSchema, raw, async data => {
      await requestAdvance(data);
      notify('Đã gửi đơn ứng lương.');
      emitChanged();
      onSaved();
    });
  };

  return <SheetPanel scope="advance-request" title="Xin ứng lương" onClose={onClose} onSubmit={submit}
    desc={'Có thể ứng tối đa ' + money(limit.left) + ' · còn ' + limit.countLeft + ' lần trong kỳ.'}
    footer={<><CloseButton scope="advance-request" onClose={onClose}/><SubmitButton scope="advance-request" label="Gửi đơn" busy={form.busy}/></>}>
    <MoneyField form={form} name="amount" label="Số tiền" placeholder="Ví dụ: 500.000"
      hint={'Khoản được duyệt sẽ trừ vào bảng lương ' + periodLabel.toLowerCase() + '.'}/>
    <AreaField form={form} name="reason" label="Lý do"/>
    <FormError form={form}/>
  </SheetPanel>;
}
