// Settings groups with lists edited in sheets: shift templates + weekly patterns + "edit own shifts", holidays, pay rules.
import { useState } from 'react';
import { ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { DOW, diffDays, vnDate } from 'backend/contract';
import { money, numText } from 'backend/contract';
import { dateEditable } from 'backend/contract';
import { ruleValueText } from 'backend/contract';
import type { ActiveTemplate, Holiday } from 'backend/contract';
import { removeItem, saveSettings } from './settings-api';
import type { RuleRow, SettingsView } from './settings-api';
import { Avatar, Chip, DateBox } from '../../core/components/Kit';
import { confirmBox } from '../../core/components/ConfirmBox';
import { notify } from '../../core/components/ToastHost';
import { SCHEDULE_LABEL } from '../staff-accounts';
import { SetCard } from './SettingsParts';
import { TypeDefaultCard } from './SimpleGroups';
import type { GroupProps } from './SettingsParts';
import { HolidaySheet, RuleSheet, StandingSheet, TemplateSheet } from './Sheets';

const shortName = (name: string) => name.replace(/^Ca /, '');
async function run(task: () => Promise<SettingsView>, onSaved: GroupProps['onSaved'], message: string) {
  try { onSaved(await task(), message); } catch (error) { notify((error as Error).message, 'error'); }
}

export function ShiftGroup(props: GroupProps) {
  const { view, onSaved } = props;
  const [sheet, setSheet] = useState<{ kind: 'template'; item: ActiveTemplate | null } | { kind: 'standing'; person: SettingsView['shiftPeople'][number] } | null>(null);
  const templateOf = (id: number | null) => view.templates.find(item => item.id === id);
  const close = () => setSheet(null);
  const saved = (next: SettingsView, message: string) => { close(); onSaved(next, message); };
  return <div className="set-grid">
    <SetCard title="Ca mẫu" desc="Khung giờ để xếp lịch, mỗi ca một màu. Làm ngoài giờ ca được tính tăng ca.">
      <div className="tpl-grid">
        {view.templates.map(item => <button key={item.id} type="button" className={'shift-card t-' + item.tint + ' tpl'} data-test="settings-template-edit" data-id={item.id}
          aria-label={'Sửa ' + item.name} onClick={() => setSheet({ kind: 'template', item })}>
          <div className="sc-h"><b>{item.name}</b><Pencil className="ico"/></div>
          <small className="num">{item.start}–{item.end}{item.end <= item.start ? ' (+1 ngày)' : ''}</small><span className="sc-bar"/>
        </button>)}
        <button type="button" className="tpl-add" data-test="settings-template-edit" onClick={() => setSheet({ kind: 'template', item: null })}><Plus className="ico"/>Thêm ca mẫu</button>
      </div>
    </SetCard>
    <TypeDefaultCard type="shift" {...props}/>
    <SetCard title="Mẫu tuần từng người" desc="Lịch lặp lại mỗi tuần, đặt trước. Đổi riêng một ngày thì sửa trên thẻ ngày của Lịch làm việc." className="span2">
      {view.shiftPeople.length ? <div className="tbl-wrap"><table className="tbl pattern-tbl">
        <thead><tr><th>Nhân viên</th>{DOW.map(day => <th key={day}>{day}</th>)}<th><span className="sr-only">Thao tác</span></th></tr></thead>
        <tbody>{view.shiftPeople.map(person => <tr key={person.id} data-test="settings-row" data-id={person.id}>
          <th scope="row"><span className="row"><Avatar person={person}/>{person.fullName}</span></th>
          {DOW.map((day, i) => {
            const shift = templateOf(person.pattern[i]);
            return <td key={day}>{shift ? <span className={'mini t-' + shift.tint} title={shift.start + '–' + shift.end}>{shortName(shift.name)}</span> : <span className="mini off">—</span>}</td>;
          })}
          <td><button type="button" className="btn btn-ghost btn-sm btn-icon" data-test="settings-standing-edit" data-id={person.id} aria-label={'Sửa mẫu tuần ' + person.fullName}
            onClick={() => setSheet({ kind: 'standing', person })}><Pencil className="ico"/></button></td>
        </tr>)}</tbody>
      </table></div> : <p className="muted sm">Chưa có nhân viên theo ca.</p>}
    </SetCard>
    <SetCard title="Quyền tự sửa ca" desc="Người được bật tự thêm hoặc bỏ mình khỏi ca từ ngày mai trên Lịch làm việc.">
      {view.shiftPeople.length ? view.shiftPeople.map(person => <label key={person.id} className="set-row switch-row">
        <Avatar person={person}/><span className="grow">{person.fullName}<small className="muted">{person.position}</small></span>
        <input type="checkbox" className="switch" data-test="settings-own-shift" data-id={person.id} checked={person.canEditOwnShifts} aria-label={'Cho ' + person.fullName + ' tự sửa ca'}
          onChange={event => { const on = event.target.checked;
            run(() => saveSettings('/own-shift/' + person.id, { canEditOwnShifts: on }), onSaved, on ? 'Đã cho ' + person.fullName + ' tự sửa ca.' : 'Đã tắt quyền tự sửa ca.'); }}/>
      </label>) : <p className="muted sm">Chưa có nhân viên theo ca.</p>}
    </SetCard>
    {sheet?.kind === 'template' && <TemplateSheet item={sheet.item} today={props.today} onClose={close} onSaved={saved}/>}
    {sheet?.kind === 'standing' && <StandingSheet person={sheet.person} templates={view.templates} today={props.today} onClose={close} onSaved={saved}/>}
  </div>;
}

export function HolidaysGroup(props: GroupProps) {
  const { view, today, onSaved } = props;
  const [sheet, setSheet] = useState<{ item: Holiday | null } | null>(null);
  const locked = (row: Holiday) => row.start < today && !dateEditable(row.start, view.settings.period, today);
  async function remove(row: Holiday) {
    if (locked(row)) { notify('Ngày lễ thuộc kỳ công đã chốt.', 'error'); return; }
    if ((await confirmBox({ title: 'Xoá ngày lễ ' + row.name + '?', confirm: 'Xoá', danger: true })) === null) return;
    await run(() => removeItem('/holidays/' + row.id), onSaved, 'Đã xoá ngày lễ.');
  }
  return <div className="set-grid">
    <SetCard title="Ngày nghỉ lễ" className="span2"
      desc="Nhân viên hành chính được nghỉ những ngày này. Ai đi làm ngày lễ được tính theo hệ số lễ ở mục Tăng ca. Nhân viên theo ca vẫn làm theo ca đã xếp."
      right={<button type="button" className="btn btn-primary btn-sm" data-test="settings-holiday-edit" onClick={() => setSheet({ item: null })}><Plus className="ico"/>Thêm ngày lễ</button>}>
      {view.holidays.length ? <div className="rows">{view.holidays.map(row => <div key={row.id} className="set-row" data-test="settings-row" data-id={row.id}>
        <DateBox date={row.start} tint="teal"/>
        <span className="grow">{row.name}<small className="muted">{vnDate(row.start)}
          {row.end !== row.start ? ' – ' + vnDate(row.end) + ' · ' + (diffDays(row.start, row.end) + 1) + ' ngày' : ''}{row.end < today ? ' · đã qua' : ''}</small></span>
        <Chip label={row.paid ? 'Có lương' : 'Không lương'} tint={row.paid ? 'teal' : 'slate'} dot={false}/>
        <button type="button" className="btn btn-ghost btn-sm btn-icon" data-test="settings-holiday-edit" data-id={row.id} aria-label={'Sửa ' + row.name}
          onClick={() => setSheet({ item: row })}><Pencil className="ico"/></button>
        <button type="button" className="btn btn-ghost btn-sm btn-icon" data-test="settings-holiday-delete" data-id={row.id} aria-label={'Xoá ' + row.name}
          onClick={() => remove(row)}><Trash2 className="ico"/></button>
      </div>)}</div> : <p className="muted sm">Chưa có ngày lễ nào.</p>}
    </SetCard>
    {sheet && <HolidaySheet item={sheet.item} today={today} onClose={() => setSheet(null)} onSaved={(next, message) => { setSheet(null); onSaved(next, message); }}/>}
  </div>;
}

export const scopeLabel = (scope: RuleRow['scope'], view: SettingsView) =>
  scope === 'all' ? 'Tất cả' : typeof scope === 'number' ? view.employees.find(emp => emp.id === scope)?.fullName ?? '' : SCHEDULE_LABEL[scope];
export function PayGroup(props: GroupProps) {
  const { view, onSaved } = props;
  const [sheet, setSheet] = useState<{ item: RuleRow | null } | null>(null);
  const { overtime, late } = view.settings;
  const auto: [string, string, string][] = [
    ['Tăng ca', overtime.enabled ? (overtime.mode === 'multiplier' ? '× ' + numText(overtime.weekday) + ' lương giờ' : money(overtime.amount) + '/giờ') : 'Đang tắt', 'overtime'],
    ['Phạt đi muộn', late.penalty ? money(late.amount) + '/lần' : 'Đang tắt', 'late'], ['Tạm ứng', 'Trừ khoản đã duyệt trong kỳ', 'advance'],
  ];
  async function stop(row: RuleRow) {
    if ((await confirmBox({ title: 'Ngừng áp dụng khoản này từ hôm nay?', confirm: 'Ngừng áp dụng' })) === null) return;
    await run(() => removeItem('/rules/' + row.id), onSaved, 'Đã ngừng áp dụng khoản lương.');
  }
  return <div className="set-grid">
    <SetCard title="Khoản cộng và khoản trừ" desc="Tự áp vào bảng lương theo phạm vi. Sửa từng phiếu khi bảng lương đang soát."
      right={<button type="button" className="btn btn-primary btn-sm" data-test="settings-rule-edit" onClick={() => setSheet({ item: null })}><Plus className="ico"/>Thêm khoản</button>}>
      {view.rules.length ? <div className="rows">{view.rules.map(row => <div key={row.id} className="set-row" data-test="settings-row" data-id={row.id}>
        <span className={'sign ' + (row.direction === 'add' ? 't-teal' : 't-rose')}>{row.direction === 'add' ? '+' : '−'}</span>
        <span className="grow">{row.name}<small className="muted">{ruleValueText(row)}</small></span>
        <Chip label={scopeLabel(row.scope, view)} tint={row.scope === 'fixed' ? 'violet' : row.scope === 'shift' ? 'sky' : 'slate'} dot={false}/>
        <button type="button" className="btn btn-ghost btn-sm btn-icon" data-test="settings-rule-edit" data-id={row.id} aria-label={'Sửa ' + row.name}
          onClick={() => setSheet({ item: row })}><Pencil className="ico"/></button>
        <button type="button" className="btn btn-ghost btn-sm btn-icon" data-test="settings-rule-delete" data-id={row.id} aria-label={'Ngừng áp dụng ' + row.name}
          onClick={() => stop(row)}><Trash2 className="ico"/></button>
      </div>)}</div> : <p className="muted sm">Chưa có khoản nào.</p>}
    </SetCard>
    <SetCard title="Khoản tự tính khác" desc="Đặt ở mục riêng, hiện ở đây để dễ xem.">
      <div className="rows">{auto.map(([name, value, group]) => <a key={group} className="set-row link-row" href={'#/settings?group=' + group} data-test="settings-link-settings" data-id={group}>
        <span className="grow">{name}<small className="muted">{value}</small></span><ChevronRight className="ico"/>
      </a>)}</div>
    </SetCard>
    {sheet && <RuleSheet item={sheet.item} view={view} today={props.today} onClose={() => setSheet(null)} onSaved={(next, message) => { setSheet(null); onSaved(next, message); }}/>}
  </div>;
}
