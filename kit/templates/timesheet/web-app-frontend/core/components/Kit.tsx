// Small building blocks with the sketch look (classes live in styles/app.css): chip, avatar, segmented control,
// KPI, panel, empty / loading / error states. Screens compose these instead of raw markup.
import type { ReactNode } from 'react';
import { CircleAlert, Inbox } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { initials, tintOf } from 'backend/contract';
import type { Tint } from 'backend/contract';
import { testId } from '../helpers/test-id';

export const STATUS_TINT: Record<string, Tint> = {
  'Đang trong ca': 'violet', 'Chưa vào ca': 'amber', 'Chờ duyệt': 'amber', 'Đang soát': 'amber', 'Chờ chốt': 'amber',
  'Nghỉ có lương': 'sky', 'Đang ghi công': 'violet', 'Đã ra ca': 'teal', 'Đã duyệt': 'teal', 'Đã chốt': 'teal', 'Đã xử lý': 'teal', 'Đang làm': 'teal',
  'Từ chối': 'rose', 'Nghỉ không lương': 'rose', 'Vắng': 'rose', 'Chưa xử lý': 'rose', 'Đã huỷ': 'slate', 'Chưa tính': 'slate', 'Sửa tay': 'amber',
};

export function Chip({ label, tint, dot = true, testId: test }: { label: string; tint?: Tint; dot?: boolean; testId?: string }) {
  return <span className={'chip t-' + (tint ?? STATUS_TINT[label] ?? 'slate') + (dot ? ' dot' : '')} data-test={test}>{label}</span>;
}

export type Person = { id: number; fullName: string };
export function Avatar({ person, big }: { person: Person; big?: boolean }) {
  return <span className={'avatar t-' + tintOf(person.id) + (big ? ' big' : '')} aria-hidden="true">{initials(person.fullName)}</span>;
}
export function AvatarStack({ people, max = 3 }: { people: Person[]; max?: number }) {
  return <span className="avatars">
    {people.slice(0, max).map(person => <Avatar key={person.id} person={person}/>)}
    {people.length > max && <span className="avatar more" aria-hidden="true">+{people.length - max}</span>}
  </span>;
}

// Segmented buttons (aria-pressed). data-test '<scope>-<act>' and data-id = key, like the sketch.
export function Seg<K extends string>({ scope, act, items, value, onChange, label }: {
  scope: string; act: string; items: [K, string][]; value: K; onChange: (key: K) => void; label: string;
}) {
  return <div className="seg" role="group" aria-label={label}>
    {items.map(([key, text]) => <button key={key} type="button" data-test={testId(scope, act)} data-id={key} aria-pressed={key === value}
      onClick={() => onChange(key)}>{text}</button>)}
  </div>;
}
// Tabs that are links (route changes), as in the sketch's seg-links.
export function SegLinks({ items, current, label, testName }: { items: [string, string, string][]; current: string; label: string; testName?: string }) {
  return <nav className="seg seg-links" aria-label={label}>
    {items.map(([key, text, href]) => <a key={key} className={'tab' + (key === current ? ' on' : '')} href={href} data-test={testName} data-id={testName ? key : undefined}
      aria-current={key === current ? 'page' : undefined}>{text}</a>)}
  </nav>;
}

export function PageHead({ sub, right }: { sub?: ReactNode; right?: ReactNode }) {
  if (!sub && !right) return null;
  return <div className="page-head"><div className="page-sub">{sub}</div><div className="row wrap">{right}</div></div>;
}
export function Panel({ title, right, children, className = '' }: { title: ReactNode; right?: ReactNode; children: ReactNode; className?: string }) {
  return <section className={'card panel ' + className}><div className="panel-h"><h2>{title}</h2>{right}</div>{children}</section>;
}
export const CountChip = ({ n }: { n: number | string }) => <span className="count-chip">{n}</span>;

export function Kpi({ scope, label, value, tint, metric, sub }: { scope: string; label: string; value: ReactNode; tint: Tint; metric: string; sub?: ReactNode }) {
  return <div className={'kpi t-' + tint} data-metric={metric} data-test={scope + '-metric'} data-id={metric}>
    <small>{label}</small><b className="num">{value}</b>{sub && <small>{sub}</small>}
  </div>;
}
export const DateBox = ({ date, tint }: { date: string; tint?: Tint }) =>
  <span className={'date-box' + (tint ? ' t-' + tint : '')}><b>{date.slice(8, 10)}</b><small>Th{Number(date.slice(5, 7))}</small></span>;

export function HintBox({ icon: Icon, children, done, warn }: { icon: LucideIcon; children: ReactNode; done?: boolean; warn?: boolean }) {
  return <p className={'hint-box' + (done ? ' done' : '') + (warn ? ' warn' : '')}><Icon className="ico"/><span>{children}</span></p>;
}

export function Empty({ scope, icon: Icon = Inbox, children, action }: { scope: string; icon?: LucideIcon; children: ReactNode; action?: ReactNode }) {
  return <div className="empty" data-test={scope + '-empty'}><Icon className="ico"/><p>{children}</p>{action}</div>;
}
export function Loading({ scope }: { scope: string }) {
  return <div className="card card-b loading-card" role="status" data-test={scope + '-loading'}>
    <span className="skel"/><span className="skel"/><span className="skel short"/><span className="sr-only">Đang tải dữ liệu…</span>
  </div>;
}
export function ErrorBox({ scope, onRetry, message }: { scope: string; onRetry: () => void; message?: string }) {
  return <div className="err-box card card-b" data-test={scope + '-error'}>
    <CircleAlert className="ico lg"/>
    <p>{message || 'Không tải được dữ liệu. Kiểm tra kết nối rồi thử lại.'}</p>
    <button type="button" className="btn btn-primary" data-test={scope + '-retry'} onClick={onRetry}>Thử lại</button>
  </div>;
}
// Loading / error / content in one place for screens that read one API.
export function Loaded<T>({ scope, state, children }: {
  scope: string; state: { data: T | null; error: string; loading: boolean; reload: () => void }; children: (data: T) => ReactNode;
}) {
  if (state.error && !state.data) return <ErrorBox scope={scope} onRetry={state.reload}/>;
  if (!state.data) return <Loading scope={scope}/>;
  return <>{children(state.data)}</>;
}
