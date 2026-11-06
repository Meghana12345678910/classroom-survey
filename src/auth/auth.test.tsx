import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import App from '../App';

const auth = vi.hoisted(() => ({
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
  unsubscribe: vi.fn(),
}));
vi.mock('../lib/supabase', () => ({ getSupabaseClient: () => ({ auth }) }));
vi.mock('../lib/surveys', async (original) => ({
  ...(await original<typeof import('../lib/surveys')>()),
  listSurveys: () => Promise.resolve([]),
}));
vi.mock('../lib/student-survey', async (original) => ({
  ...(await original<typeof import('../lib/student-survey')>()),
  loadStudentSurvey: () => Promise.resolve({ kind: 'not_found' }),
}));

const session: Session = {
  access_token: 'synthetic-test-token',
  refresh_token: 'synthetic-refresh-token',
  token_type: 'bearer',
  expires_in: 3600,
  user: {
    id: 'test-instructor',
    email: 'instructor@example.test',
    app_metadata: {},
    user_metadata: {},
    aud: 'authenticated',
    created_at: '2026-01-01T00:00:00Z',
    is_anonymous: false,
  },
};
let listener: (event: AuthChangeEvent, next: Session | null) => void;

function renderRoute(path = '/login') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

async function login() {
  const user = userEvent.setup();
  await user.type(
    await screen.findByLabelText('Email'),
    'instructor@example.test',
  );
  await user.type(screen.getByLabelText('Password'), 'test-password');
  await user.click(screen.getByRole('button', { name: 'Log In' }));
}

beforeEach(() => {
  auth.getSession
    .mockReset()
    .mockResolvedValue({ data: { session: null }, error: null });
  auth.signInWithPassword
    .mockReset()
    .mockResolvedValue({ data: { session }, error: null });
  auth.signOut.mockReset().mockResolvedValue({ error: null });
  auth.onAuthStateChange.mockImplementation((callback) => {
    listener = callback;
    return { data: { subscription: { unsubscribe: auth.unsubscribe } } };
  });
});

describe('Phase 3 instructor authentication', () => {
  it('keeps the landing page public and enables its instructor login link', () => {
    renderRoute('/');
    expect(
      screen.getByRole('link', { name: 'Instructor Login' }),
    ).toHaveAttribute('href', '/login');
    expect(auth.getSession).not.toHaveBeenCalled();
  });

  it('does not put public student URLs behind instructor login', async () => {
    renderRoute('/s/example');
    expect(
      await screen.findByRole('heading', { name: 'Survey not found.' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Instructor Login' }),
    ).not.toBeInTheDocument();
    expect(auth.getSession).not.toHaveBeenCalled();
  });

  it.each([
    '/dashboard',
    '/surveys/new',
    '/surveys/example/results',
    '/surveys/example/present',
  ])('redirects signed-out users from %s to login', async (path) => {
    renderRoute(path);
    expect(
      await screen.findByRole('heading', { name: 'Instructor Login' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Dashboard' }),
    ).not.toBeInTheDocument();
  });

  it('waits for restoration and restores an instructor on direct load/refresh', async () => {
    let resolve!: (value: { data: { session: Session }; error: null }) => void;
    auth.getSession.mockReturnValue(
      new Promise((done) => {
        resolve = done;
      }),
    );
    renderRoute('/dashboard');
    expect(screen.getByRole('status')).toHaveTextContent('Restoring session');
    expect(
      screen.queryByRole('heading', { name: 'Instructor Login' }),
    ).not.toBeInTheDocument();
    await act(async () => resolve({ data: { session }, error: null }));
    expect(
      await screen.findByText('Signed in as instructor@example.test'),
    ).toBeInTheDocument();
  });

  it('signs in using email/password and shows the instructor on the dashboard', async () => {
    renderRoute();
    await login();
    expect(auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'instructor@example.test',
      password: 'test-password',
    });
    expect(
      await screen.findByRole('heading', { name: 'Dashboard' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Signed in as instructor@example.test'),
    ).toBeInTheDocument();
  });

  it('requires email and password before calling Auth', async () => {
    renderRoute();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Log In' }),
    );
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Email')).toBeRequired();
    expect(screen.getByLabelText('Password')).toBeRequired();
  });

  it('redirects an existing session away from login', async () => {
    auth.getSession.mockResolvedValue({ data: { session }, error: null });
    renderRoute();
    expect(
      await screen.findByRole('heading', { name: 'Dashboard' }),
    ).toBeInTheDocument();
  });

  it('shows friendly credential errors without raw SDK details and clears the password', async () => {
    auth.signInWithPassword.mockResolvedValue({
      data: { session: null },
      error: { code: 'invalid_credentials', message: 'RAW_PRIVATE_DETAIL' },
    });
    renderRoute();
    await login();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Email or password is incorrect.',
    );
    expect(screen.getByLabelText('Password')).toHaveValue('');
    expect(screen.queryByText(/RAW_PRIVATE_DETAIL/)).not.toBeInTheDocument();
  });

  it('handles a rejected login request without leaking raw errors', async () => {
    auth.signInWithPassword.mockRejectedValue(new Error('RAW_PRIVATE_DETAIL'));
    renderRoute();
    await login();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Check your connection',
    );
    expect(screen.queryByText(/RAW_PRIVATE_DETAIL/)).not.toBeInTheDocument();
  });

  it('disables duplicate login submissions while waiting', async () => {
    let resolve!: (value: { data: { session: Session }; error: null }) => void;
    auth.signInWithPassword.mockReturnValue(
      new Promise((done) => {
        resolve = done;
      }),
    );
    renderRoute();
    await login();
    expect(screen.getByRole('button', { name: 'Logging in…' })).toBeDisabled();
    expect(auth.signInWithPassword).toHaveBeenCalledTimes(1);
    await act(async () => resolve({ data: { session }, error: null }));
  });

  it('logs out and prevents protected content from returning', async () => {
    auth.getSession.mockResolvedValue({ data: { session }, error: null });
    renderRoute('/dashboard');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Logout' }),
    );
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(
      await screen.findByRole('heading', { name: 'Instructor Login' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Signed in as instructor@example.test'),
    ).not.toBeInTheDocument();
  });

  it('retains the dashboard and reports a failed logout', async () => {
    auth.getSession.mockResolvedValue({ data: { session }, error: null });
    auth.signOut.mockResolvedValue({
      error: { message: 'RAW_PRIVATE_DETAIL' },
    });
    renderRoute('/dashboard');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Logout' }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Unable to log out',
    );
    expect(
      screen.getByRole('heading', { name: 'Dashboard' }),
    ).toBeInTheDocument();
  });

  it('disables logout while the request is in progress', async () => {
    let resolve!: (value: { error: null }) => void;
    auth.getSession.mockResolvedValue({ data: { session }, error: null });
    auth.signOut.mockReturnValue(
      new Promise((done) => {
        resolve = done;
      }),
    );
    renderRoute('/dashboard');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Logout' }),
    );
    expect(screen.getByRole('button', { name: 'Logging out…' })).toBeDisabled();
    expect(auth.signOut).toHaveBeenCalledTimes(1);
    await act(async () => resolve({ error: null }));
    expect(
      await screen.findByRole('heading', { name: 'Instructor Login' }),
    ).toBeInTheDocument();
  });

  it('handles sign-in, token-refresh, and sign-out events without another getSession call', async () => {
    renderRoute('/dashboard');
    await screen.findByRole('heading', { name: 'Instructor Login' });
    act(() => listener('SIGNED_IN', session));
    expect(
      await screen.findByRole('heading', { name: 'Dashboard' }),
    ).toBeInTheDocument();
    act(() =>
      listener('TOKEN_REFRESHED', {
        ...session,
        user: { ...session.user, email: 'updated@example.test' },
      }),
    );
    expect(
      screen.getByText('Signed in as updated@example.test'),
    ).toBeInTheDocument();
    act(() => listener('SIGNED_OUT', null));
    expect(
      await screen.findByRole('heading', { name: 'Instructor Login' }),
    ).toBeInTheDocument();
    expect(auth.getSession).toHaveBeenCalledTimes(1);
  });

  it('does not restore a stale session after a newer sign-out event', async () => {
    let resolve!: (value: { data: { session: Session }; error: null }) => void;
    auth.getSession.mockReturnValue(
      new Promise((done) => {
        resolve = done;
      }),
    );
    renderRoute('/dashboard');
    act(() => listener('SIGNED_OUT', null));
    await act(async () => resolve({ data: { session }, error: null }));
    expect(
      await screen.findByRole('heading', { name: 'Instructor Login' }),
    ).toBeInTheDocument();
  });

  it('denies anonymous Supabase Auth sessions instructor access', async () => {
    auth.getSession.mockResolvedValue({
      data: {
        session: { ...session, user: { ...session.user, is_anonymous: true } },
      },
      error: null,
    });
    renderRoute('/dashboard');
    expect(
      await screen.findByRole('heading', { name: 'Instructor Login' }),
    ).toBeInTheDocument();
  });

  it('fails closed with a useful message when restoration fails', async () => {
    auth.getSession.mockRejectedValue(new Error('RAW_PRIVATE_DETAIL'));
    renderRoute('/dashboard');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Unable to restore your session',
    );
    expect(
      screen.queryByRole('heading', { name: 'Dashboard' }),
    ).not.toBeInTheDocument();
  });

  it('unsubscribes when instructor routes unmount', async () => {
    const view = renderRoute();
    await screen.findByRole('heading', { name: 'Instructor Login' });
    view.unmount();
    await waitFor(() => expect(auth.unsubscribe).toHaveBeenCalledTimes(1));
  });
});

it('redirects signed-out users away from the duplication route', async () => {
  auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
  renderRoute('/surveys/source/duplicate');
  expect(
    await screen.findByRole('heading', { name: 'Instructor Login' }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole('heading', { name: 'Duplicate Survey' }),
  ).not.toBeInTheDocument();
});
