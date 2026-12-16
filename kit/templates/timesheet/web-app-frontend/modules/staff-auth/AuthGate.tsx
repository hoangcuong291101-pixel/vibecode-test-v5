import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { getMe, signOut as signOutRequest } from './auth-api';
import type { User } from './auth-api';
import { setUnauthorizedHandler } from '../../core/api/client';
import { navigate, useHashRoute } from '../../core/router';
import { setServerNow } from '../../core/hooks/use-clock';
import AuthLayout from './AuthLayout';
import SignInScreen from './SignInScreen';
import { AuthContext } from './auth-context';

type GateState = { kind: 'loading' } | { kind: 'failed' } | { kind: 'ready'; user: User | null };

// Shows the sign-in screen (#/sign-in) until somebody is signed in, then renders the app.
export default function AuthGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<GateState>({ kind: 'loading' });
  const [checkedSession, setCheckedSession] = useState(false);
  const route = useHashRoute('');

  const isPublic = route === '/sign-in';
  const hasUser = state.kind === 'ready' && state.user !== null;

  const load = useCallback(() => {
    if (isPublic) {
      setCheckedSession(false);
      setState((prev) => (prev.kind === 'ready' && prev.user ? prev : { kind: 'ready', user: null }));
      return;
    }
    setState({ kind: 'loading' });
    getMe().then(
      (me) => {
        setCheckedSession(true);
        if (me) setServerNow(me.now);
        setState({ kind: 'ready', user: me?.user ?? null });
      },
      () => {
        setCheckedSession(true);
        setState({ kind: 'failed' });
      },
    );
  }, [isPublic]);

  useEffect(() => {
    if (!hasUser) load();
  }, [hasUser, load]);

  // Any API call that answers 401 (session expired) sends the person back to the sign-in screen.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      setCheckedSession(true);
      setState({ kind: 'ready', user: null });
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    if (state.kind === 'ready' && !state.user && route !== '/sign-in' && checkedSession) {
      window.location.replace('#/sign-in');
    } else if (state.kind === 'ready' && state.user && (!route || route === '/sign-in')) {
      navigate(state.user.role === 'admin' ? '/schedule' : '/');
    }
  }, [state, route, checkedSession]);

  const user = state.kind === 'ready' ? state.user : null;
  const value = useMemo(
    () =>
      user && {
        user,
        refresh: () => { getMe().then(me => { if (me) { setServerNow(me.now); setState({ kind: 'ready', user: me.user }); } }, () => undefined); },
        signOut: async () => {
          await signOutRequest();
          setState({ kind: 'ready', user: null });
          navigate('/sign-in');
        },
      },
    [user],
  );

  if (state.kind === 'loading') {
    return (
      <p data-test="auth-loading" role="status" className="muted">
        Đang tải…
      </p>
    );
  }
  if (state.kind === 'failed') {
    return (
      <AuthLayout title="Không tải được trang">
        <p className="err" data-test="auth-error">Không kết nối được máy chủ. Hãy thử lại.</p>
        <button type="button" className="btn" data-test="auth-retry" onClick={load}>Thử lại</button>
      </AuthLayout>
    );
  }
  if (!value) {
    const onSignedIn = (signedInUser: User) => {
      navigate(signedInUser.role === 'admin' ? '/schedule' : '/');
      load();
    };
    return <SignInScreen onSignedIn={onSignedIn} />;
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
