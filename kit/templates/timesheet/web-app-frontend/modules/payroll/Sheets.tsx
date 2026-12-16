// Sheets of the settings lists: shift template, holiday, pay rule, weekly pattern.
import { Repeat } from 'lucide-react';
import { DOW_LONG } from 'backend/contract';
import { TINTS, fmtNum, numText, parseDecimal, parseMoney } from 'backend/contract';
import { ruleValueText } from 'backend/contract';
import type { ActiveTemplate, Holiday } from 'backend/contract';
import { PEOPLE_MESSAGES } from 'backend/contract';
import { SETTINGS_MESSAGES, holidaySchema, ruleSchema, standingSchema, templateSchema } from 'backend/contract';
import { addItem, editItem, saveStanding } from './settings-api';
import type { RuleRow, SettingsView } from './settings-api';
import { FormError, SelectField, SwitchRow, TextField } from '../../core/components/Field';
import { HintBox } from '../../core/components/Kit';
import SheetPanel, { CloseButton, SubmitButton } from '../../core/components/SheetPanel';
import { useForm } from '../../core/hooks/use-form';
import { SCHEDULE_LABEL } from '../staff-accounts';
import { scopeLabel } from './ListGroups';

type Done = (view: SettingsView, message: string) => void;
const footer = (scope: string, label: string, busy: boolean, onClose: () => void) =>
  <><CloseButton scope={scope} onClose={onClose}/><SubmitButton scope={scope} label={label} busy={busy}/></>;

export function TemplateSheet({ item, today, onClose, onSaved }: { item: ActiveTemplate | null; today: string; onClose: () => void; onSaved: Done }) {
  const form = useForm('template', { name: item?.name ?? '', start: item?.start ?? '', end: item?.end ?? '', tint: (item?.tint ?? 'violet') as string, date: today });
  const submit = () => form.submit(templateSchema, form.values, async data =>
    onSaved(await (item ? editItem('templates', item.id, data) : addItem('templates', data)), 'Đã lưu ca mẫu.'), { [SETTINGS_MESSAGES.configDate]: 'date' });
  return <SheetPanel scope="template" title={item ? 'Sửa ca mẫu' : 'Thêm ca mẫu'} desc="Ca qua đêm: giờ kết thúc nhỏ hơn giờ bắt đầu." onClose={onClose} onSubmit={submit}
    footer={footer('template', 'Lưu ca mẫu', form.busy, onClose)}>
    <TextField form={form} name="name" label="Tên ca" placeholder="Ví dụ: Ca sáng"/>
    <div className="grid2">
      <TextField form={form} name="start" label="Giờ bắt đầu" type="time"/>
      <TextField form={form} name="end" label="Giờ kết thúc" type="time"/>
    </div>
    <fieldset className="swatches"><legend>Màu trên lịch</legend>
      {TINTS.map(tint => <label key={tint} className={'swatch t-' + tint}>
        <input type="radio" name="tint" value={tint} data-test="template-tint" data-id={tint} checked={form.values.tint === tint} aria-label={'Màu ' + tint}
          onChange={() => form.set('tint', tint)}/><span/>
      </label>)}
    </fieldset>
    <TextField form={form} name="date" label="Áp dụng từ" type="date"/>
    <FormError form={form}/>
  </SheetPanel>;
}

export function HolidaySheet({ item, today, onClose, onSaved }: { item: Holiday | null; today: string; onClose: () => void; onSaved: Done }) {
  const form = useForm('holiday', { name: item?.name ?? '', start: item?.start ?? today, end: item?.end ?? today, paid: item?.paid ?? true });
  const submit = () => form.submit(holidaySchema, form.values, async data =>
    onSaved(await (item ? editItem('holidays', item.id, data) : addItem('holidays', data)), 'Đã lưu ngày lễ.'),
  { [SETTINGS_MESSAGES.holidayLocked]: 'start', [SETTINGS_MESSAGES.holidayOverlap]: 'end' });
  return <SheetPanel scope="holiday" title={item ? 'Sửa ngày lễ' : 'Thêm ngày lễ'} onClose={onClose} onSubmit={submit} footer={footer('holiday', 'Lưu ngày lễ', form.busy, onClose)}>
    <TextField form={form} name="name" label="Tên ngày lễ" placeholder="Ví dụ: Quốc khánh"/>
    <div className="grid2">
      <TextField form={form} name="start" label="Từ ngày" type="date"/>
      <TextField form={form} name="end" label="Đến ngày" type="date"/>
    </div>
    <SwitchRow form={form} name="paid" label="Nghỉ có lương" sub="Nhân viên hành chính vẫn được tính công ngày này"/>
    <FormError form={form}/>
  </SheetPanel>;
}

// The value box reads money ("200.000", "200k") or a percent ("10,5") depending on the unit.
const ruleValue = (unit: string, raw: string) => (raw.trim() === '' ? undefined : (unit === 'percent' ? parseDecimal(raw) : parseMoney(raw)) ?? Number.NaN);
export function RuleSheet({ item, view, today, onClose, onSaved }: { item: RuleRow | null; view: SettingsView; today: string; onClose: () => void; onSaved: Done }) {
  const form = useForm('rule', {
    name: item?.name ?? '', direction: (item?.direction ?? 'add') as string, unit: (item?.unit ?? 'money') as string,
    value: item ? (item.unit === 'percent' ? numText(item.value) : fmtNum(item.value)) : '', description: item?.description ?? '', employee: String(item?.scope ?? 'all'), date: today,
  });
  const values = form.values;
  const raw = () => ({ name: values.name, direction: values.direction, unit: values.unit, value: ruleValue(values.unit, values.value), description: values.description,
    scope: /^\d+$/.test(values.employee) ? Number(values.employee) : values.employee, date: values.date });
  const preview = ruleSchema.safeParse(raw());
  const submit = () => form.submit(ruleSchema, raw(), async data =>
    onSaved(await (item ? editItem('rules', item.id, data) : addItem('rules', data)), 'Đã lưu khoản lương.'), { [SETTINGS_MESSAGES.configDate]: 'date' });
  return <SheetPanel scope="rule" title={item ? 'Sửa khoản lương' : 'Thêm khoản lương'} onClose={onClose} onSubmit={submit} footer={footer('rule', 'Lưu khoản', form.busy, onClose)}>
    <div className="grid2">
      <TextField form={form} name="name" label="Tên khoản"/>
      <SelectField form={form} name="direction" label="Cộng hoặc trừ" options={[['add', 'Cộng'], ['subtract', 'Trừ']]}/>
      <SelectField form={form} name="unit" label="Đơn vị" options={[['money', 'Đồng mỗi tháng'], ['perDay', 'Đồng mỗi ngày công'], ['percent', '% lương cơ bản']]}/>
      <TextField form={form} name="value" label="Giá trị" inputMode="decimal"/>
      <TextField form={form} name="description" label="Mô tả"/>
      <SelectField form={form} name="employee" label="Áp dụng cho" options={[['all', 'Tất cả'], ['fixed', SCHEDULE_LABEL.fixed], ['shift', SCHEDULE_LABEL.shift],
        ...view.employees.map(emp => [String(emp.id), emp.fullName] as [string, string])]}/>
      <TextField form={form} name="date" label="Áp dụng từ" type="date"/>
    </div>
    <output className="rule-preview" data-test="rule-preview">{preview.success
      ? preview.data.name + ' · ' + (preview.data.direction === 'add' ? '+' : '−') + ruleValueText(preview.data) + ' · ' + scopeLabel(preview.data.scope, view) : ''}</output>
    <FormError form={form}/>
  </SheetPanel>;
}

type Person = SettingsView['shiftPeople'][number];
export function StandingSheet({ person, templates, today, onClose, onSaved }: { person: Person; templates: ActiveTemplate[]; today: string; onClose: () => void; onSaved: Done }) {
  const form = useForm('standing', { date: today, ...Object.fromEntries(DOW_LONG.map((_, i) => ['day-' + i, person.pattern[i] ? String(person.pattern[i]) : ''])) } as Record<string, string>);
  const choices: [string, string][] = [['', 'Nghỉ'], ...templates.map(item => [String(item.id), item.name + ' ' + item.start + '–' + item.end] as [string, string])];
  const submit = () => form.submit(standingSchema, { date: form.values.date, shifts: DOW_LONG.map((_, i) => (form.values['day-' + i] ? Number(form.values['day-' + i]) : null)) },
    async data => onSaved(await saveStanding(person.id, data), 'Đã lưu mẫu tuần.'),
    { [SETTINGS_MESSAGES.standingDate]: 'date', [PEOPLE_MESSAGES.patternTemplate]: 'date' });
  return <SheetPanel scope="standing" title="Mẫu tuần theo ca" desc={person.fullName + ' · lặp lại mỗi tuần'} onClose={onClose} onSubmit={submit}
    footer={footer('standing', 'Lưu mẫu tuần', form.busy, onClose)}>
    <TextField form={form} name="date" label="Áp dụng từ" type="date"/>
    <div className="grid2">{DOW_LONG.map((label, i) => <SelectField key={label} form={form} name={'day-' + i} label={label} options={choices}/>)}</div>
    <HintBox icon={Repeat}>Những ngày đã sửa riêng trên lịch giữ nguyên.</HintBox>
    <FormError form={form}/>
  </SheetPanel>;
}
