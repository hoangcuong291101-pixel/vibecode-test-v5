import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { getMe, signOut as signOutRequest } from "../../../core/api/auth";
import type { User } from "../../../core/api/auth";
import { setUnauthorizedHandler } from "../../../core/api/client";
import { Button } from "../../../core/components/ui/button";
import ErrorText from "../../../core/components/ErrorText";
import { navigate, useRoute } from "../../../core/router";
import AuthLayout from "../../../core/layouts/AuthLayout";
import SignInScreen from '../screens/SignInScreen';
import SignUpScreen from '../screens/SignUpScreen';
import { AuthContext } from '../auth-context';

type GateState = { kind: 'loading' } | { kind: 'failed' } | { kind: 'ready'; user: User | null };

// Shows the sign-in (#/sign-in) or sign-up (#/sign-up) screen until somebody is signed in, then renders the app.
export default function AuthGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<GateState>({ kind: 'loading' });
  const { path: route, query } = useRoute();
  const invite = route === '/sign-up' ? query.get('invite') : null;

  const isPublic = route === '/sign-in' || route === '/sign-up';
  const hasUser = state.kind === 'ready' && state.user !== null;

  const load = useCallback(() => {
    if (isPublic) {
      setState((prev) => (prev.kind === 'ready' && prev.user ? prev : { kind: 'ready', user: null }));
      return;
    }
    setState({ kind: 'loading' });
    getMe().then(
      (user) => setState({ kind: 'ready', user }),
      () => setState({ kind: 'failed' }),
    );
  }, [isPublic]);

  useEffect(() => {
    if (!hasUser) load();
  }, [hasUser, load]);

  // Any API call that answers 401 (session expired) sends the person back to the sign-in screen.
  useEffect(() => {
    setUnauthorizedHandler(() => setState({ kind: 'ready', user: null }));
    return () => setUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    if (state.kind === 'ready' && !state.user && route !== '/sign-up' && route !== '/sign-in') {
      navigate('/sign-in', undefined, true);
    }
  }, [state, route]);

  const user = state.kind === 'ready' ? state.user : null;
  const value = useMemo(
    () =>
      user && {
        user,
        setUser: (next: User) => setState({ kind: 'ready', user: next }),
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
      <p data-test="auth-loading" role="status" className="p-8 text-center text-muted-foreground">
        Đang tải…
      </p>
    );
  }
  if (state.kind === 'failed') {
    return (
      <AuthLayout title="Không tải được trang">
        <ErrorText testId="auth-error">Không kết nối được máy chủ. Hãy thử lại.</ErrorText>
        <div className="mt-3">
          <Button data-test="auth-retry" variant="outline" onClick={load}>
            Thử lại
          </Button>
        </div>
      </AuthLayout>
    );
  }
  if (!value || invite) {
    const onSignedIn = (signedInUser: User) => {
      navigate('/');
      setState({ kind: 'ready', user: signedInUser });
    };
    return route === '/sign-up' ? <SignUpScreen key={invite ?? ''} invite={invite} onSignedIn={onSignedIn} /> : <SignInScreen onSignedIn={onSignedIn} />;
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
