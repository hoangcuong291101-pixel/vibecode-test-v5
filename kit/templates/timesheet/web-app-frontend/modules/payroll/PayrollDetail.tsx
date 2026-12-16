// Bảng lương of one period: empty before attClose, then KPI + one row per person → payslip sheet; the admin changes items while under review (SPEC O4, O5).
import { useState } from 'react';
import { ChevronRight, CircleCheck, Pencil, Timer, Trash2 } from 'lucide-react';
import { addDays, vnDate, vnShort } from 'backend/contract';
import { fmtNum, money, moneySigned } from 'backend/contract';
import { isExtraItem } from 'backend/contract';
import type { PayItem } from 'backend/contract';
import { editItemSchema, manualItemSchema } from 'backend/contract';
import { addPayItem, editPayItem, removePayItem } from './records-api';
import type { PayRow, PayrollView, PeriodInfo } from './records-api';
import { Avatar, Chip, Empty, HintBox, Kpi } from '../../core/components/Kit';
import { FormError, MoneyField, SelectField, TextField } from '../../core/components/Field';
import ExportButton from '../../core/components/ExportButton';
import { confirmBox } from '../../core/components/ConfirmBox';
import SheetPanel, { CloseButton, SubmitButton } from '../../core/components/SheetPanel';
import { notify } from '../../core/components/ToastHost';
import { moneyValue } from '../../core/helpers/numbers';
import { useForm } from '../../core/hooks/use-form';
import { DetailHead, payState, recordHref, ReportButton, ReportPanel, ReportSheet } from './RecordsParts';

const part = (line: PayRow, test: (item: PayItem) => boolean) => line.items.filter(test).reduce((sum, item) => sum + item.amount, 0);
const notExtra = (item: PayItem) => !isExtraItem(item);
const DIRECTIONS: [string, string][] = [['add', 'Cộng'], ['subtract', 'Trừ']];

type Props = { view: PayrollView; admin: boolean; today: string; reload: () => void };
export default function PayrollDetail({ view, admin, today, reload }: Props) {
  const { period, lines, reports } = view;
  const [open, setOpen] = useState<number | null>(null);
  const [reporting, setReporting] = useState(false);
  const actions = <>{admin && period.payrollReady && <ExportButton scope="records" path={'/exports/payroll.csv?period=' + period.key}/>}
    {!admin && period.payrollEditable && <ReportButton kind="payroll" onClick={() => setReporting(true)}/>}</>;
  const head = <DetailHead title={'Bảng lương ' + period.label.toLowerCase()} state={payState(period)} actions={actions} period={period} today={today}/>;
  if (!period.payrollReady) {
    return <>{head}<Empty scope="records" icon={Timer} action={<a className="btn" href={recordHref('attendance', period.key)} data-test="records-open-attendance">Mở bảng công</a>}>
      Bảng lương sẽ tự tính ngày <b>{vnDate(period.attClose)}</b>, ngay khi chốt công.{admin ? ' Có thể xem công đang ghi ở Bảng công.' : ''}</Empty></>;
  }
  const totals = lines.reduce((a, line) => ({ base: a.base + line.base, extra: a.extra + part(line, isExtraItem), other: a.other + part(line, notExtra), net: a.net + line.net }), { base: 0, extra: 0, other: 0, net: 0 });
  const line = lines.find(row => row.employee === open);
  return <>
    {head}
    <HintBox icon={period.payrollEditable ? Pencil : CircleCheck} done={!period.payrollEditable}>{period.payrollEditable
      ? <>Đang soát. {admin ? <>Sửa khoản cộng/trừ của từng phiếu đến hết <b>{vnDate(addDays(period.payClose, -1))}</b>; ngày {vnShort(period.payClose)} hệ thống chốt lương.</>
        : <>Số liệu có thể còn thay đổi. Thấy sai thì bấm Báo sai trước <b>{vnDate(period.payClose)}</b>.</>}</>
      : <>Đã chốt ngày {vnDate(period.payClose)}.</>}</HintBox>
    <div className="kpis">
      <Kpi scope="records" label="Lương cơ bản" value={money(totals.base)} tint="violet" metric="base"/>
      <Kpi scope="records" label="Tăng ca, ngày lễ" value={moneySigned(totals.extra)} tint="amber" metric="extra"/>
      <Kpi scope="records" label="Khoản cộng/trừ khác" value={moneySigned(totals.other)} tint={totals.other >= 0 ? 'teal' : 'rose'} metric="adjust"/>
      <Kpi scope="records" label="Thực nhận" value={money(totals.net)} tint="sky" metric="net"/>
    </div>
    <ReportPanel kind="payroll" reports={reports} admin={admin} onChanged={reload}/>
    <section className="card"><div className="tbl-wrap"><table className="tbl">
      <thead><tr><th>Nhân viên</th><th className="r">Lương cơ bản</th><th className="r">Tăng ca, lễ</th><th className="r">Cộng/trừ khác</th><th className="r">Thực nhận</th><th><span className="sr-only">Phiếu</span></th></tr></thead>
      <tbody>{lines.map(row => <tr key={row.employee} className="open-row" data-test="records-row" data-id={row.employee} onClick={() => setOpen(row.employee)}>
        <th scope="row"><span className="row"><Avatar person={{ id: row.employee, fullName: row.name }}/><span>{row.name}<small className="muted block">{row.baseNote}</small></span></span></th>
        <td className="r num">{money(row.base)}</td><td className="r num">{part(row, isExtraItem) ? moneySigned(part(row, isExtraItem)) : '—'}</td>
        <td className="r num">{moneySigned(part(row, notExtra))}{row.items.some(item => item.edited || item.manual) && <> <Chip label="Sửa tay" tint="amber" dot={false}/></>}</td>
        <td className="r num"><b data-test="records-net">{money(row.net)}</b></td>
        <td className="r"><button type="button" className="btn btn-ghost btn-sm" data-test="records-open-person" data-id={row.employee} onClick={event => { event.stopPropagation(); setOpen(row.employee); }}>Phiếu<ChevronRight className="ico"/></button></td>
      </tr>)}</tbody>
    </table></div></section>
    {line && <PayslipSheet line={line} period={period} admin={admin} onClose={() => setOpen(null)} onChanged={reload} onReport={() => { setOpen(null); setReporting(true); }}/>}
    {reporting && <ReportSheet kind="payroll" period={period} onClose={() => setReporting(false)} onSaved={() => { setReporting(false); reload(); }}/>}
  </>;
}

type SlipProps = { line: PayRow; period: PeriodInfo; admin: boolean; onClose: () => void; onChanged: () => void; onReport: () => void };
function PayslipSheet({ line, period, admin, onClose, onChanged, onReport }: SlipProps) {
  const editable = admin && period.payrollEditable;
  const [editing, setEditing] = useState<PayItem | null>(null);
  const form = useForm('payslip', { name: '', direction: 'add', value: '', reason: '' });
  if (editing) return <PayItemSheet item={editing} line={line} period={period} onBack={() => setEditing(null)} onSaved={() => { setEditing(null); onChanged(); }}/>;
  const add = () => form.submit(manualItemSchema, { ...form.values, value: moneyValue(form.values.value) }, async data => {
    await addPayItem(period.key, line.employee, data);
    form.setValues({ name: '', direction: 'add', value: '', reason: '' });
    notify('Đã thêm khoản phát sinh.');
    onChanged();
  });
  const remove = async (item: PayItem) => {
    if ((await confirmBox({ title: 'Bỏ khoản này khỏi phiếu?', confirm: 'Bỏ khoản', danger: true })) === null) return;
    try { await removePayItem(period.key, line.employee, item.key); notify('Đã bỏ khoản.'); } catch (error) { notify((error as Error).message, 'error'); }
    onChanged();
  };
  return <SheetPanel scope="payslip" title="Phiếu lương" desc={line.name + ' · ' + period.label + (period.payrollEditable ? ' · đang soát' : '')} onClose={onClose} onSubmit={editable ? add : undefined}
    footer={editable ? <><CloseButton scope="payslip" onClose={onClose} label="Đóng"/><SubmitButton scope="payslip" label="Thêm khoản" busy={form.busy}/></>
      : !admin && period.payrollEditable ? <ReportButton kind="payroll" onClick={onReport}/> : <CloseButton scope="payslip" onClose={onClose} label="Đóng"/>}>
    <div className="slip-total"><small>Thực nhận</small><b className="num" data-test="payslip-net">{money(line.net)}</b></div>
    <div className="stepline"><span>Lương cơ bản<small>{line.baseNote}</small></span><b className="num">{money(line.base)}</b></div>
    {line.items.map(item => <div key={item.key} className="stepline" data-test="payslip-item" data-id={item.key}>
      <span>{item.name}{item.note && <small>{item.note}</small>}</span>
      {(item.edited || item.manual) && <Chip label="Sửa tay" tint="amber" dot={false}/>}
      <b className="num">{moneySigned(item.amount)}</b>
      {editable && <span className="row">
        <button type="button" className="btn btn-ghost btn-sm btn-icon" data-test="payslip-edit-item" data-id={item.key} aria-label={'Sửa ' + item.name} onClick={() => setEditing(item)}><Pencil className="ico"/></button>
        <button type="button" className="btn btn-ghost btn-sm btn-icon" data-test="payslip-remove-item" data-id={item.key} aria-label={'Bỏ ' + item.name} onClick={() => remove(item)}><Trash2 className="ico"/></button>
      </span>}
    </div>)}
    {editable && <>
      <h3 className="form-sec">Thêm khoản phát sinh</h3>
      <div className="grid2">
        <TextField form={form} name="name" label="Tên khoản" placeholder="Ví dụ: Thưởng doanh số"/>
        <SelectField form={form} name="direction" label="Cộng hoặc trừ" options={DIRECTIONS}/>
        <MoneyField form={form} name="value" label="Số tiền"/>
        <TextField form={form} name="reason" label="Lý do"/>
      </div>
      <FormError form={form}/>
    </>}
  </SheetPanel>;
}

function PayItemSheet({ item, line, period, onBack, onSaved }: { item: PayItem; line: PayRow; period: PeriodInfo; onBack: () => void; onSaved: () => void }) {
  const form = useForm('pay-item', { direction: item.amount < 0 ? 'subtract' : 'add', value: fmtNum(item.amount), reason: '' });
  const submit = () => form.submit(editItemSchema, { ...form.values, value: moneyValue(form.values.value) }, async data => {
    await editPayItem(period.key, line.employee, item.key, data);
    notify('Đã sửa khoản.');
    onSaved();
  });
  return <SheetPanel scope="pay-item" title={'Sửa khoản · ' + item.name} desc={'Giá trị tự tính: ' + item.note} onClose={onBack} onSubmit={submit}
    footer={<><CloseButton scope="pay-item" onClose={onBack} label="Quay lại"/><SubmitButton scope="pay-item" label="Lưu khoản" busy={form.busy}/></>}>
    <SelectField form={form} name="direction" label="Cộng hoặc trừ" options={DIRECTIONS}/>
    <MoneyField form={form} name="value" label="Số tiền"/>
    <TextField form={form} name="reason" label="Lý do sửa"/>
    <FormError form={form}/>
  </SheetPanel>;
}
