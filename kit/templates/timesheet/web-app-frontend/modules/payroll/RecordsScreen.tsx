// #/records?tab=attendance|payroll[&period=YYYY-MM]: the period list, or one period's attendance or payroll (SPEC O5, O8).
import { ChevronLeft, ChevronRight, Timer } from 'lucide-react';
import { vnShort } from 'backend/contract';
import type { AttendanceView, PayrollView, PeriodInfo } from './records-api';
import { Chip, Loaded, PageHead, SegLinks } from '../../core/components/Kit';
import { useApi } from '../../core/hooks/use-api';
import { todayDate } from '../../core/hooks/use-clock';
import { useAuth } from '../staff-auth';
import type { ScreenProps } from '../../core/screens';
import AttendanceDetail from './AttendanceDetail';
import PayrollDetail from './PayrollDetail';
import { attState, payState, PeriodTimeline, recordHref } from './RecordsParts';
import type { Kind } from './RecordsParts';

export default function RecordsScreen({ query }: ScreenProps) {
  const { user } = useAuth();
  const admin = user.role === 'admin';
  const tab: Kind = query.get('tab') === 'payroll' ? 'payroll' : 'attendance';
  const key = query.get('period') ?? '';
  const list = useApi<{ periods: PeriodInfo[] }>('/records');
  const today = todayDate();
  return <Loaded scope="records" state={list}>{({ periods }) => {
    const valid = periods.some(row => row.key === key);
    const tabs = <SegLinks label="Công và lương" testName="records-tab" current={tab}
      items={[['attendance', 'Bảng công', recordHref('attendance', valid ? key : '')], ['payroll', 'Bảng lương', recordHref('payroll', valid ? key : '')]]}/>;
    if (!valid) {
      return <>
        <PageHead sub={tabs} right={<span className="muted sm row"><Timer className="ico"/> Tự tính lúc 00:05 mỗi đêm{admin && <> · <a href="#/settings?group=period" data-test="records-settings">Đổi ngày chốt</a></>}</span>}/>
        <div className="period-list">{periods.map(period => {
          const [att, attTint] = attState(period);
          const [pay, payTint] = payState(period);
          return <a key={period.key} className="card period-row" href={recordHref(tab, period.key)} data-test="records-open-period" data-id={period.key}>
            <span className="date-box"><b>{period.key.slice(5)}</b><small>{period.key.slice(0, 4)}</small></span>
            <span className="pr-title"><strong>{period.label}</strong><small className="muted">{vnShort(period.start)} – {vnShort(period.end)}</small></span>
            <PeriodTimeline period={period} today={today}/>
            <span className="pr-chips">
              <span className="step"><small>Công</small><Chip label={att} tint={attTint}/></span>
              <span className="step"><small>Lương</small><Chip label={pay} tint={payTint}/></span>
              {period.openReports > 0 && <Chip label={period.openReports + ' báo sai'} tint="rose" dot={false} testId="records-open-reports"/>}
            </span>
            <ChevronRight className="ico"/>
          </a>;
        })}</div>
      </>;
    }
    return <>
      <PageHead sub={<><a className="btn btn-sm" href={recordHref(tab)} data-test="records-back"><ChevronLeft className="ico"/>Các kỳ</a>{tabs}</>}/>
      {tab === 'attendance' ? <AttendanceView periodKey={key} admin={admin} today={today}/> : <PayrollViewBox periodKey={key} admin={admin} today={today}/>}
    </>;
  }}</Loaded>;
}

function AttendanceView({ periodKey, admin, today }: { periodKey: string; admin: boolean; today: string }) {
  const state = useApi<AttendanceView>(`/records/${periodKey}/attendance`);
  return <Loaded scope="records" state={state}>{view => <AttendanceDetail view={view} admin={admin} today={today} reload={state.reload}/>}</Loaded>;
}
function PayrollViewBox({ periodKey, admin, today }: { periodKey: string; admin: boolean; today: string }) {
  const state = useApi<PayrollView>(`/records/${periodKey}/payroll`);
  return <Loaded scope="records" state={state}>{view => <PayrollDetail view={view} admin={admin} today={today} reload={state.reload}/>}</Loaded>;
}
