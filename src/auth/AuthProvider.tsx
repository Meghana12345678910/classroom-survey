import { useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { getSupabaseClient } from '../lib/supabase';
import { AuthContext, type AuthState } from './auth-context';

const instructorSession = (session: Session | null) =>
  session && !session.user.is_anonymous ? session : null;

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    session: null,
    loading: true,
    error: null,
  });

  useEffect(() => {
    let mounted = true;
    let revision = 0;
    let unsubscribe: (() => void) | undefined;

    async function restoreSession() {
      try {
        const auth = getSupabaseClient().auth;
        const { data } = auth.onAuthStateChange((_event, session) => {
          // Keep this synchronous: no Supabase calls inside the auth callback.
          if (!mounted) return;
          revision += 1;
          setState({
            session: instructorSession(session),
            loading: false,
            error: null,
          });
        });
        unsubscribe = () => data.subscription.unsubscribe();
        const expectedRevision = revision;
        const result = await auth.getSession();
        // A newer sign-in/sign-out/refresh event supersedes this snapshot.
        if (!mounted || revision !== expectedRevision) return;
        if (result.error) throw new Error();
        setState({
          session: instructorSession(result.data.session),
          loading: false,
          error: null,
        });
      } catch {
        if (mounted && revision === 0) {
          setState({
            session: null,
            loading: false,
            error:
              'Unable to restore your session. Check your connection and configuration, then reload.',
          });
        }
      }
    }

    void restoreSession();
    return () => {
      mounted = false;
      unsubscribe?.();
    };
  }, []);

  async function signIn(email: string, password: string) {
    let result;
    try {
      result = await getSupabaseClient().auth.signInWithPassword({
        email: email.trim(),
        password,
      });
    } catch {
      throw new Error(
        'Unable to sign in. Check your connection and try again.',
      );
    }
    if (result.error) {
      const messages: Record<string, string> = {
        invalid_credentials: 'Email or password is incorrect.',
        email_not_confirmed:
          'Your instructor email must be confirmed before signing in.',
        over_request_rate_limit:
          'Too many login attempts. Please wait and try again.',
      };
      throw new Error(
        messages[result.error.code ?? ''] ??
          'Unable to sign in. Check your credentials and connection, then try again.',
      );
    }
    const session = instructorSession(result.data.session);
    if (!session) throw new Error('An instructor account is required.');
    setState({ session, loading: false, error: null });
  }

  async function signOut() {
    try {
      const { error } = await getSupabaseClient().auth.signOut({
        scope: 'local',
      });
      if (error) throw new Error();
    } catch {
      throw new Error(
        'Unable to log out. Check your connection and try again.',
      );
    }
    setState({ session: null, loading: false, error: null });
  }

  return (
    <AuthContext.Provider value={{ ...state, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}
