import { useCallback, useEffect, useState } from 'react';
import { AlarmClock, Banknote, Bell as BellIcon, CheckCheck, CircleCheck, Clock, Flag, Plane } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { NoticeKind } from 'backend/contract';
import { dtDate, dtTime, vnShort } from 'backend/contract';
import type { Tint } from 'backend/contract';
import { getNotices, readAllNotices, readNotice } from './notifications-api';
import type { Notice } from './notifications-api';
import { Empty } from '../../core/components/Kit';
import SheetPanel, { CloseButton } from '../../core/components/SheetPanel';
import { notify } from '../../core/components/ToastHost';
import { emitChanged, onChanged } from '../../core/helpers/app-events';
import { todayDate } from '../../core/hooks/use-clock';
import { navigate } from '../../core/router';

export const NOTICE_KIND: Record<NoticeKind, [LucideIcon, Tint, string]> = {
  clock: [Clock, 'violet', 'Chấm công'], late: [AlarmClock, 'amber', 'Đến muộn'], leave: [Plane, 'sky', 'Xin nghỉ'],
  advance: [Banknote, 'teal', 'Ứng lương'], report: [Flag, 'rose', 'Báo sai'], period: [CircleCheck, 'slate', 'Kỳ công, lương'],
};

// Bell in the top bar (O7): unread count, sheet grouped Hôm nay / Trước đó, a row marks read and opens its page.
export default function Bell() {
  const [data, setData] = useState<{ items: Notice[]; unread: number } | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => { getNotices().then(setData, () => undefined); }, []);
  useEffect(() => { load(); window.addEventListener('hashchange', load); const off = onChanged(load);
    return () => { window.removeEventListener('hashchange', load); off(); }; }, [load]);
  const unread = data?.unread ?? 0;
  const today = todayDate();
  const list = data?.items ?? [];
  async function openRow(row: Notice) {
    try {
      if (!row.read) await readNotice(row.id);
      setOpen(false);
      if (row.link) navigate(row.link.replace(/^#/, ''));
      load();
    } catch (error) { notify((error as Error).message, 'error'); }
  }
  async function readAll() {
    setBusy(true);
    try { await readAllNotices(); load(); emitChanged(); } catch (error) { notify((error as Error).message, 'error'); } finally { setBusy(false); }
  }
  const row = (item: Notice) => {
    const [Icon, tint, label] = NOTICE_KIND[item.kind];
    return <button key={item.id} type="button" className={'notice-row' + (item.read ? '' : ' unread')} data-test="notices-row" data-id={item.id} onClick={() => openRow(item)}>
      <span className={'notice-ico t-' + tint}><Icon className="ico"/></span>
      <span className="grow"><b>{item.message}</b>
        <small>{label} · {dtDate(item.createdAt) === today ? dtTime(item.createdAt) : vnShort(dtDate(item.createdAt)) + ' ' + dtTime(item.createdAt)}</small></span>
    </button>;
  };
  const group = (title: string, rows: Notice[]) => rows.length ? <><h3 className="notice-group" data-test="notices-group">{title}</h3>{rows.map(row)}</> : null;
  return <>
    <button type="button" className="btn btn-icon top-icon bell" data-test="topbar-notices" aria-label={'Thông báo' + (unread ? ', ' + unread + ' chưa đọc' : '')}
      onClick={() => { setOpen(true); load(); }}>
      <BellIcon className="ico"/>{unread > 0 && <span className="bell-count" data-test="topbar-unread">{unread}</span>}
    </button>
    {open && <SheetPanel scope="notices" title="Thông báo" desc={unread + ' chưa đọc'} onClose={() => setOpen(false)}
      footer={unread > 0
        ? <button type="button" className="btn" data-test="notices-notices-read" disabled={busy} onClick={readAll}><CheckCheck className="ico"/>Đánh dấu đã đọc hết</button>
        : <CloseButton scope="notices" onClose={() => setOpen(false)} label="Đóng"/>}>
      {list.length ? <>{group('Hôm nay', list.filter(item => dtDate(item.createdAt) === today))}{group('Trước đó', list.filter(item => dtDate(item.createdAt) !== today))}</>
        : <Empty scope="notices" icon={BellIcon}>Chưa có thông báo nào.</Empty>}
    </SheetPanel>}
  </>;
}
