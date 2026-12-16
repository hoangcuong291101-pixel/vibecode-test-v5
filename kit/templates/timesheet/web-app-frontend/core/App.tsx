import type { ComponentType } from 'react';
import { AlertCircle } from 'lucide-react';
import AppLayout from './layouts/TimesheetLayout';
import { allowed, groups } from './nav';
import { ConfirmHost } from './components/ConfirmBox';
import { Empty } from './components/Kit';
import { ToastHost } from './components/ToastHost';
import AuthGate from '../modules/staff-auth/AuthGate';
import { useAuth } from '../modules/staff-auth/auth-context';
import { useHashRoute } from './router';
import { SCREENS } from './screens';

function Page() {
  const { user } = useAuth();
  const [path, search = ''] = useHashRoute('/').split('?');
  const item = groups.flatMap(group => group.items).find(entry => entry.path === path);
  const Screen: ComponentType<{ query: URLSearchParams }> | undefined = item && allowed(user, item) ? SCREENS[item.id] : undefined;
  return <AppLayout current={path} title={Screen && item ? item.label : 'Trang không khả dụng'}>
    {Screen ? <Screen query={new URLSearchParams(search)}/>
      : <Empty scope="page" icon={AlertCircle} action={<a className="btn" href="#/" data-test="page-link-home">Về chấm công</a>}>Bạn không có quyền xem trang này.</Empty>}
  </AppLayout>;
}

export default function App() {
  return <AuthGate><Page/><ConfirmHost/><ToastHost/></AuthGate>;
}
