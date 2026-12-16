// #/people (admin): profiles filtered by schedule type; the sheet edits profile, schedule, pay and account in one save.
import { useState } from 'react';
import { Pencil, Plus, ShieldCheck, Users } from 'lucide-react';
import { money } from 'backend/contract';
import type { PeopleData, PersonRow } from './people-api';
import { Avatar, Chip, Empty, Loaded, PageHead, Seg } from '../../core/components/Kit';
import { useApi } from '../../core/hooks/use-api';
import { todayDate } from '../../core/hooks/use-clock';
import { emitChanged } from '../../core/helpers/app-events';
import EmployeeSheet from './EmployeeSheet';

type Filter = 'all' | 'fixed' | 'shift';
export const SCHEDULE_LABEL = { fixed: 'Hành chính', shift: 'Theo ca' } as const;

const statusOf = (person: PersonRow): [string, 'slate' | 'teal' | 'rose'] =>
  !person.typeEnabled ? ['Loại lịch đã tắt', 'slate'] : person.status === 'active' ? ['Đang làm', 'teal'] : ['Ngừng hoạt động', 'rose'];
function age(birth: string, today: string) {
  return Number(today.slice(0, 4)) - Number(birth.slice(0, 4)) - Number(today.slice(5) < birth.slice(5));
}

export default function PeopleScreen() {
  const state = useApi<PeopleData>('/people');
  const [filter, setFilter] = useState<Filter>('all');
  const [sheet, setSheet] = useState<{ person: PersonRow | null } | null>(null);
  const today = todayDate();
  return <Loaded scope="people" state={state}>{data => {
    const count = (key: Filter) => data.items.filter(person => key === 'all' || person.scheduleType === key).length;
    const list = data.items.filter(person => filter === 'all' || person.scheduleType === filter);
    const open = (person: PersonRow | null) => setSheet({ person });
    return <>
      <PageHead
        sub={<Seg scope="people" act="people-type" label="Lọc loại lịch" value={filter} onChange={setFilter}
          items={[['all', 'Tất cả · ' + count('all')], ['fixed', 'Hành chính · ' + count('fixed')], ['shift', 'Theo ca · ' + count('shift')]]}/>}
        right={<button type="button" className="btn btn-primary" data-test="people-employee-add" onClick={() => open(null)}><Plus className="ico"/>Thêm nhân viên</button>}/>
      <section className="card"><div className="tbl-wrap"><table className="tbl people-list">
        <thead><tr><th>Nhân viên</th><th>Loại lịch</th><th>Lương</th><th>Tài khoản</th><th>Trạng thái</th><th><span className="sr-only">Thao tác</span></th></tr></thead>
        <tbody>{list.length ? list.map(person => {
          const [status, tint] = statusOf(person);
          return <tr key={person.id} className="open-row" data-test="people-row" data-id={person.id} onClick={() => open(person)}>
            <td><span className="row"><Avatar person={person}/><span>
              <button type="button" className="name-link" data-test="people-open-profile" data-id={person.id}
                onClick={event => { event.stopPropagation(); open(person); }}>{person.fullName}</button>
              <small className="muted block">{person.position}{person.birthDate ? ' · ' + age(person.birthDate, today) + ' tuổi' : ''}</small>
            </span></span></td>
            <td><Chip label={SCHEDULE_LABEL[person.scheduleType]} tint={person.scheduleType === 'fixed' ? 'violet' : 'sky'} dot={false}/></td>
            <td className="num">{person.rate ? <>{money(person.rate.amount)}<small className="muted">{person.rate.kind === 'hourly' ? '/giờ' : '/tháng'}</small></> : '—'}</td>
            <td>{person.username ? <span className="row sm"><ShieldCheck className="ico"/>{person.username}</span> : <span className="muted sm">Chưa cấp</span>}</td>
            <td><Chip label={status} tint={tint}/></td>
            <td><button type="button" className="btn btn-ghost btn-sm btn-icon" data-test="people-employee-edit" data-id={person.id} aria-label={'Sửa ' + person.fullName}
              onClick={event => { event.stopPropagation(); open(person); }}><Pencil className="ico"/></button></td>
          </tr>;
        }) : <tr><td colSpan={6}><Empty scope="people" icon={Users}>Chưa có nhân viên thuộc loại này.</Empty></td></tr>}</tbody>
      </table></div></section>
      {sheet && <EmployeeSheet person={sheet.person} options={data.options} preferType={filter === 'shift' ? 'shift' : 'fixed'} today={today}
        onClose={() => setSheet(null)} onSaved={() => { setSheet(null); state.reload(); emitChanged(); }}/>}
    </>;
  }}</Loaded>;
}
