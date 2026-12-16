// #/settings?group=… (admin): sub-menu of 4 groups / 11 items; single values are edited on the card, lists in sheets.
import { Fragment, useState } from 'react';
import type { ComponentType } from 'react';
import { AlarmClock, Banknote, Bell, Calendar, CircleCheck, Gift, Plane, Repeat, SlidersHorizontal, Timer, Wallet } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { SettingsView } from './settings-api';
import { Loaded } from '../../core/components/Kit';
import { notify } from '../../core/components/ToastHost';
import { emitChanged } from '../../core/helpers/app-events';
import { useApi } from '../../core/hooks/use-api';
import { todayDate } from '../../core/hooks/use-clock';
import type { ScreenProps } from '../../core/screens';
import { HolidaysGroup, PayGroup, ShiftGroup } from './ListGroups';
import { AdvanceGroup, FixedGroup, LateGroup, LeaveGroup, NotifyGroup, OvertimeGroup, PeriodGroup, TypesGroup } from './SimpleGroups';
import type { GroupProps } from './SettingsParts';

type Item = [string, string, LucideIcon, ComponentType<GroupProps>];
const GROUPS: [string, Item[]][] = [
  ['Lịch làm', [['types', 'Loại lịch', SlidersHorizontal, TypesGroup], ['fixed', 'Hành chính', Calendar, FixedGroup], ['shift', 'Theo ca', Repeat, ShiftGroup],
    ['holidays', 'Ngày nghỉ lễ', Gift, HolidaysGroup]]],
  ['Chấm công', [['late', 'Đi muộn', AlarmClock, LateGroup], ['overtime', 'Tăng ca', Timer, OvertimeGroup], ['leave', 'Nghỉ phép', Plane, LeaveGroup]]],
  ['Lương', [['pay', 'Khoản cộng, trừ', Wallet, PayGroup], ['advance', 'Ứng lương', Banknote, AdvanceGroup], ['period', 'Kỳ công và lương', CircleCheck, PeriodGroup]]],
  ['Khác', [['notify', 'Thông báo', Bell, NotifyGroup]]],
];

export default function SettingsScreen({ query }: ScreenProps) {
  const state = useApi<SettingsView>('/settings');
  const [saved, setSaved] = useState<SettingsView | null>(null);
  // Bumped after each save so the forms start again from the saved values.
  const [version, setVersion] = useState(0);
  const today = todayDate();
  const onSaved = (view: SettingsView, message: string) => { setSaved(view); setVersion(n => n + 1); notify(message); emitChanged(); };
  return <Loaded scope="settings" state={{ ...state, data: saved ?? state.data }}>{view => {
    const hidden = (id: string) => (id === 'fixed' || id === 'shift') && !view.settings.types[id];
    const all = GROUPS.flatMap(([, items]) => items).filter(([id]) => !hidden(id));
    const asked = query.get('group');
    const current = all.find(([id]) => id === asked) ?? all.find(([id]) => id !== 'types')!;
    const Body = current[3];
    return <div className="settings">
      <nav className="subnav card" aria-label="Nhóm cài đặt">
        {GROUPS.map(([title, items]) => <Fragment key={title}>
          <p className="nav-label">{title}</p>
          {items.filter(([id]) => !hidden(id)).map(([id, label, Icon]) => <a key={id} className={'sub-item' + (id === current[0] ? ' on' : '')} href={'#/settings?group=' + id}
            data-test="settings-link-settings" data-id={id} aria-current={id === current[0] ? 'page' : undefined}><Icon className="ico lg"/><b>{label}</b></a>)}
        </Fragment>)}
      </nav>
      <div className="set-body"><Body key={current[0] + version} view={view} today={today} onSaved={onSaved}/></div>
    </div>;
  }}</Loaded>;
}
