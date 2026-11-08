import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LoginForm } from '../features/auth/components/login-form';

const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
const fetchMock = vi.fn();
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());
function fill() {
  fireEvent.change(screen.getByLabelText('Email address'), {
    target: { value: 'fixture@example.test' },
  });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'existing-password' } });
}
const rejection = {
  error: {
    code: 'UNAUTHORIZED',
    message: 'Unable to sign in. Check your details and verify your email.',
    requestId: '41d85345-6342-4ae5-9a96-977753ed51d3',
  },
};

describe('Premium login form', () => {
  it('opens the preview dashboard without authenticating or keeping the entered password', async () => {
    render(<LoginForm configured={false} preview />);
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/dashboard'));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(router.refresh).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Password')).toHaveValue('');
    expect(screen.getByRole('status')).toHaveTextContent('Opening the example workspace');
  });
  it('disables unconfigured authentication and keeps recovery and registration available', () => {
    render(<LoginForm configured={false} />);
    expect(screen.getByRole('button', { name: 'Sign In' })).toBeDisabled();
    expect(screen.getByText(/once authentication is configured/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Forgot password?' })).toHaveAttribute(
      'href',
      '/forgot-password',
    );
    expect(screen.getByRole('link', { name: /Create an account/ })).toHaveAttribute(
      'href',
      '/register',
    );
    expect(screen.queryByRole('button', { name: /Google/ })).not.toBeInTheDocument();
  });

  it('announces email and password validation before calling the gateway', async () => {
    render(<LoginForm configured />);
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'invalid' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));
    await waitFor(() =>
      expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument(),
    );
    expect(screen.getByText('Enter your password.')).toBeInTheDocument();
    expect(screen.getByLabelText('Email address')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Password')).toHaveAttribute(
      'aria-describedby',
      'login-password-error',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('toggles password visibility without changing the value or submitting', () => {
    render(<LoginForm configured />);
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Hide password' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password');
    expect(screen.getByLabelText('Password')).toHaveValue('existing-password');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends remember-me to the same-origin gateway and presents a neutral rejection', async () => {
    fetchMock.mockResolvedValue(Response.json(rejection, { status: 401 }));
    render(<LoginForm configured />);
    fill();
    expect(screen.getByRole('checkbox', { name: 'Remember me' })).not.toBeChecked();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Remember me' }));
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(rejection.error.message),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/login',
      expect.objectContaining({
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        body: JSON.stringify({
          email: 'fixture@example.test',
          password: 'existing-password',
          rememberMe: true,
        }),
      }),
    );
    expect(router.replace).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Sign In' })).toBeEnabled();
  });

  it('prevents repeated submissions while pending and redirects only on validated success', async () => {
    let resolve!: (response: Response) => void;
    fetchMock.mockReturnValue(
      new Promise<Response>((done) => {
        resolve = done;
      }),
    );
    render(<LoginForm configured />);
    fill();
    const form = screen.getByLabelText('Email address').closest('form')!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Signing in…' })).toBeDisabled());
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await act(async () =>
      resolve(Response.json({ message: 'Signed in.', redirect: '/dashboard' })),
    );
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/dashboard'));
    expect(router.refresh).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent('Taking you to your dashboard');
    fireEvent.submit(form);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each(['network', 'invalid-contract', 'failure-with-success-body'])(
    'permits retry after %s failure without claiming authentication',
    async (failure) => {
      if (failure === 'network') fetchMock.mockRejectedValue(new Error('private transport detail'));
      else
        fetchMock.mockResolvedValue(
          Response.json(
            failure === 'invalid-contract'
              ? { redirect: 'https://external.example' }
              : { message: 'Signed in.', redirect: '/dashboard' },
            { status: 503 },
          ),
        );
      render(<LoginForm configured />);
      fill();
      fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));
      await waitFor(() =>
        expect(screen.getByRole('alert')).toHaveTextContent('Unable to connect. Please try again.'),
      );
      expect(screen.getByRole('button', { name: 'Sign In' })).toBeEnabled();
      expect(router.replace).not.toHaveBeenCalled();
      expect(screen.queryByText(/private transport/)).not.toBeInTheDocument();
    },
  );
});
