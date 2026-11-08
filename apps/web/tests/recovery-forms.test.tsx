import { afterEach, describe, it, expect, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ForgotPasswordForm } from '../features/auth/components/forgot-password-form';
import { ResetPasswordForm } from '../features/auth/components/reset-password-form';
import { VerificationCard } from '../features/auth/components/verification-card';
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }) }));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
const providerError = () =>
  Response.json(
    {
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'Email requests are temporarily unavailable.',
        requestId: '20000000-0000-4000-8000-000000000001',
      },
    },
    { status: 503 },
  );
describe('Verification and password recovery interfaces', () => {
  it('validates recovery email and shows neutral success only after an accepted request', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json({
        message: 'If an account exists for this email, you will receive a reset link.',
        retryAfterSeconds: 60,
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    render(<ForgotPasswordForm configured />);
    fireEvent.change(screen.getByLabelText(/^Email address/), { target: { value: 'invalid' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send Reset Link' }));
    await screen.findByText('Enter a valid email address.');
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/^Email address/), {
      target: { value: 'student@example.test' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send Reset Link' }));
    await screen.findByRole('heading', { name: 'Check Your Inbox' });
    expect(screen.getByText(/If an account exists for this email address/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Resend available in/ })).toBeDisabled();
  });
  it('keeps recovery failures visible without claiming delivery', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(providerError()));
    render(<ForgotPasswordForm configured />);
    fireEvent.change(screen.getByLabelText(/^Email address/), {
      target: { value: 'student@example.test' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send Reset Link' }));
    await screen.findByRole('alert');
    expect(screen.queryByRole('heading', { name: 'Check Your Inbox' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send Reset Link' })).toBeEnabled();
  });
  it('restores pending recovery and lets the student correct the email', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ message: 'You can enter a different email.' })),
    );
    render(<ForgotPasswordForm configured pendingEmail="student@example.test" cooldown={30} />);
    expect(screen.getByRole('heading', { name: 'Check Your Inbox' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Change email address' }));
    await screen.findByRole('heading', { name: 'Forgot your password?' });
    expect(screen.getByLabelText(/^Email address/)).toHaveValue('student@example.test');
    expect(screen.getByRole('button', { name: 'Send Reset Link' })).toBeEnabled();
  });
  it('enforces resend cooldowns without marking the email verified after resending', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json({
        message: 'If this address can be registered, check your inbox for a verification link.',
        retryAfterSeconds: 60,
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    render(<VerificationCard configured email="student@example.test" cooldown={2} />);
    expect(screen.getByRole('button', { name: /Resend available in 2s/ })).toBeDisabled();
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByRole('button', { name: 'Resend Verification Email' })).toBeEnabled();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Resend Verification Email' }));
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: /Resend available in 60s/ })).toBeDisabled();
    expect(
      screen.queryByRole('heading', { name: 'Your Email Is Verified' }),
    ).not.toBeInTheDocument();
  });
  it('shows invalid verification links with a usable resend path', () => {
    render(<VerificationCard configured invalidLink />);
    expect(screen.getByRole('alert')).toHaveTextContent('invalid, expired or already used');
    expect(screen.getByRole('button', { name: 'Request Verification Email' })).toBeEnabled();
    expect(screen.getByRole('link', { name: 'Back to login' })).toHaveAttribute('href', '/login');
  });
  it('displays verified completion when server-confirmed state is supplied', () => {
    render(<VerificationCard configured verified email="student@example.test" />);
    expect(screen.getByRole('heading', { name: 'Your Email Is Verified' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Continue to Your Dashboard' })).toHaveAttribute(
      'href',
      '/dashboard',
    );
  });
  it('hides password inputs for invalid, expired or already-used links', () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    render(<ResetPasswordForm configured validLink={false} />);
    expect(screen.queryByLabelText(/^New password/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Request a New Reset Link' })).toHaveAttribute(
      'href',
      '/forgot-password',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('checks matching passwords and clears inputs after provider success', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(Response.json({ message: 'Password updated.', redirect: '/login' }));
    vi.stubGlobal('fetch', fetchMock);
    render(<ResetPasswordForm configured validLink />);
    fireEvent.change(screen.getByLabelText(/^New password/), {
      target: { value: 'FixtureStrong1!' },
    });
    fireEvent.change(screen.getByLabelText(/^Confirm new password/), {
      target: { value: 'Different1!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Update Password' }));
    await screen.findByText('Your passwords do not match.');
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/^Confirm new password/), {
      target: { value: 'FixtureStrong1!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Update Password' }));
    await screen.findByRole('heading', { name: 'Your Password Has Been Updated.' });
    expect(screen.queryByLabelText(/^New password/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Continue to Login' })).toHaveAttribute(
      'href',
      '/login',
    );
  });
  it('handles reset sessions that expire during submission', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json(
          {
            error: {
              code: 'UNAUTHORIZED',
              message: 'Your reset link is invalid or has expired.',
              requestId: '20000000-0000-4000-8000-000000000001',
            },
          },
          { status: 401 },
        ),
      ),
    );
    render(<ResetPasswordForm configured validLink />);
    fireEvent.change(screen.getByLabelText(/^New password/), {
      target: { value: 'FixtureStrong1!' },
    });
    fireEvent.change(screen.getByLabelText(/^Confirm new password/), {
      target: { value: 'FixtureStrong1!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Update Password' }));
    await waitFor(() =>
      expect(screen.getByRole('link', { name: 'Request a New Reset Link' })).toBeInTheDocument(),
    );
    expect(screen.queryByLabelText(/^New password/)).not.toBeInTheDocument();
  });
});
