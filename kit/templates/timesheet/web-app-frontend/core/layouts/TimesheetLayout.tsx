import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { CalendarDays, LogOut, Menu, Moon, Sun } from 'lucide-react';
import { vnLong } from 'backend/contract';
import { request } from '../api/client';
import { Avatar } from '../components/Kit';
import { notify } from '../components/ToastHost';
import { onChanged } from '../helpers/app-events';
import { useClock } from '../hooks/use-clock';
import { useAuth } from '../../modules/staff-auth/auth-context';
import { getMode, setMode } from '../theme-mode';
import type { Mode } from '../theme-mode';
import Bell from '../../modules/timesheet-notifications/Bell';
import { visibleGroups } from '../nav';

// Full-screen shell (O9): fixed sidebar with grouped menu and badges, top bar with title, date and bell.
// Under 1024px the sidebar becomes a drawer opened from the menu button.
export default function AppLayout({ current, title, children }: { current: string; title: string; children: ReactNode }) {
  const { user, signOut } = useAuth();
  const now = useClock();
  const [drawer, setDrawer] = useState(false);
  const [mode, setCurrentMode] = useState<Mode>(getMode);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [changes, setChanges] = useState(0);
  useEffect(() => onChanged(() => setChanges(n => n + 1)), []);
  useEffect(() => setDrawer(false), [current]);
  useEffect(() => {
    if (user.role !== 'admin') return;
    let active = true;
    request<Record<string, number>>('GET', '/admin/badges').then(data => { if (active) setCounts(data); }, () => undefined);
    return () => { active = false; };
  }, [user.role, current, changes]);
  useEffect(() => {
    if (!drawer) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setDrawer(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawer]);
  async function logout() {
    try { await signOut(); } catch { notify('Không đăng xuất được. Hãy thử lại.', 'error'); }
  }
  const toggleMode = () => { const next: Mode = mode === 'dark' ? 'light' : 'dark'; setMode(next); setCurrentMode(next); };
  const me = { id: user.employeeId ?? 0, fullName: user.role === 'admin' ? 'Admin' : user.displayName };
  return <div className="app">
    <aside className={'sidebar' + (drawer ? ' open' : '')}>
      <div className="sb-head"><span className="sb-logo" aria-hidden="true"/><div><div className="sb-title">Chấm công</div><div className="sb-sub">Quán cà phê Mộc</div></div></div>
      <nav className="sb-nav" aria-label="Menu chính">
        {visibleGroups(user).map(group => <div className="nav-group" key={group.name}>
          <p className="nav-label">{group.name}</p>
          {group.items.map(({ id, path, label, icon: Icon }) => <a key={id} className={'nav-item' + (current === path ? ' active' : '')} data-test={'sidebar-' + id}
            href={'#' + path} aria-current={current === path ? 'page' : undefined}>
            <Icon className="ico lg"/><span className="lbl">{label}</span>
            {counts[id] > 0 && <span className="nav-badge" data-test="sidebar-badge" data-id={id}>{counts[id]}</span>}
          </a>)}
        </div>)}
      </nav>
      <div className="sb-foot">
        <Avatar person={me}/>
        <div className="grow"><strong>{me.fullName}</strong><small className="muted">{user.role === 'admin' ? 'Quản trị' : user.scheduleType === 'fixed' ? 'Hành chính' : 'Theo ca'}</small></div>
        <button type="button" className="btn btn-ghost btn-icon" data-test="sidebar-mode" aria-label={mode === 'dark' ? 'Chế độ sáng' : 'Chế độ tối'} onClick={toggleMode}>
          {mode === 'dark' ? <Sun className="ico"/> : <Moon className="ico"/>}
        </button>
        <button type="button" className="btn btn-icon" data-test="sidebar-logout" aria-label="Đăng xuất" onClick={logout}><LogOut className="ico"/></button>
      </div>
    </aside>
    <div className={'backdrop' + (drawer ? ' show' : '')} onClick={() => setDrawer(false)} aria-hidden="true"/>
    <div className="main">
      <header className="topbar">
        <button type="button" className="menu-btn btn btn-icon" data-test="topbar-menu" aria-label="Mở menu" aria-expanded={drawer} onClick={() => setDrawer(true)}><Menu className="ico"/></button>
        <h1 data-test="page-title">{title}</h1>
        <span className="top-date" data-test="topbar-date"><CalendarDays className="ico"/>{vnLong(now.slice(0, 10))}</span>
        <Bell/>
      </header>
      <main id="content" className="content">{children}</main>
    </div>
  </div>;
}
