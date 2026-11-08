'use client';
import { useRef, useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { emailSchema } from '@edupilot/validators';
import { Mail, MailCheck, LockKeyhole } from 'lucide-react';
import { EmailInput, AuthNotice, SubmitButton } from './form-controls';
import { accountRequest, AccountRequestError } from '../services/account';
import { useCooldown } from '../hooks/use-cooldown';
import { PreviewNotice } from '@/components/preview-notice';
import s from './auth.module.css';

export function ForgotPasswordForm({
  configured,
  pendingEmail,
  cooldown = 0,
  preview = false,
}: {
  configured: boolean;
  pendingEmail?: string;
  cooldown?: number;
  preview?: boolean;
}) {
  const [requestedEmail, setRequestedEmail] = useState(pendingEmail ?? '');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ error?: string; message?: string }>({});
  const lock = useRef(false);
  const { remaining, startCooldown } = useCooldown(cooldown);
  const form = useForm<{ email: string }>({
    resolver: zodResolver(emailSchema),
    mode: 'onTouched',
    defaultValues: { email: pendingEmail ?? '' },
  });
  const send = async (email: string) => {
    if (lock.current || remaining || (!configured && !preview)) return;
    lock.current = true;
    setBusy(true);
    setStatus({});
    try {
      if (preview) {
        setRequestedEmail(email.trim().toLowerCase());
        startCooldown(60);
        setStatus({ message: 'Recovery screen previewed. No password reset email was sent.' });
        return;
      }
      const response = await accountRequest('forgot-password', { email });
      setRequestedEmail(email.trim().toLowerCase());
      startCooldown(response.retryAfterSeconds ?? 60);
      setStatus({ message: response.message });
    } catch (error) {
      setStatus({
        error: error instanceof Error ? error.message : 'Unable to request a password reset.',
      });
      if (error instanceof AccountRequestError && error.retryAfterSeconds)
        startCooldown(error.retryAfterSeconds);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const changeEmail = async () => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setStatus({});
    try {
      if (!preview) await accountRequest('clear-recovery', {});
      setRequestedEmail('');
      startCooldown(0);
    } catch (error) {
      setStatus({
        error: error instanceof Error ? error.message : 'Unable to change the email address.',
      });
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  if (requestedEmail)
    return (
      <div className={s.state}>
        <div className={s.stateIcon}>
          <MailCheck size={40} strokeWidth={1.5} aria-hidden="true" />
        </div>
        <span className={s.eyebrow}>
          <i /> YOUR WAY BACK STARTS HERE
        </span>
        <h1>{preview ? 'Check Your Inbox — Preview' : 'Check Your Inbox'}</h1>
        <p className={s.intro}>
          {preview
            ? 'This is how password recovery will look. No email has been sent. You can continue to preview the new password form.'
            : 'If an account exists for this email address, you’ll receive instructions to reset your password.'}
        </p>
        <div className={s.emailDisplay}>
          <Mail size={17} aria-hidden="true" />
          <strong>{requestedEmail}</strong>
        </div>
        {status.error && <AuthNotice variant="error">{status.error}</AuthNotice>}
        {status.message && (
          <AuthNotice variant="success">
            {preview
              ? status.message
              : 'Your request was accepted. Follow the instructions in your email if your account is eligible for recovery.'}
          </AuthNotice>
        )}
        <div className={s.stateActions}>
          {preview && (
            <Link className={[s.primary, s.fullWidth].join(' ')} href="/reset-password">
              Preview New Password Form
            </Link>
          )}
          <button
            type="button"
            className={s.secondary}
            disabled={(!configured && !preview) || busy || remaining > 0}
            onClick={() => {
              void send(requestedEmail);
            }}
          >
            {busy
              ? 'Please wait…'
              : remaining
                ? `Resend available in ${remaining}s`
                : 'Resend Reset Email'}
          </button>
          {remaining > 0 && (
            <span className={s.cooldown} aria-label="Password recovery resend cooldown">
              Please wait {remaining} seconds before requesting another email.
            </span>
          )}
          <button
            type="button"
            className={s.linkButton}
            disabled={(!configured && !preview) || busy}
            onClick={() => {
              void changeEmail();
            }}
          >
            Change email address
          </button>
        </div>
        <p className={s.inboxHint}>
          <strong>Can’t find the email?</strong>Check your spam or junk folder.
        </p>
        <p className={s.switch}>
          <Link href="/login">Return to login</Link>
        </p>
      </div>
    );
  return (
    <div className={s.form}>
      <div className={s.stateIcon}>
        <LockKeyhole size={38} strokeWidth={1.5} aria-hidden="true" />
      </div>
      <span className={s.eyebrow}>
        <i /> LET’S KEEP YOUR JOURNEY MOVING
      </span>
      <h1>Forgot your password?</h1>
      <p className={s.intro}>
        Enter the email address associated with your EduPilot AI account. We’ll send you
        instructions to reset your password.
      </p>
      {preview && <PreviewNotice workspaceLink />}
      {!configured && !preview && (
        <AuthNotice>
          Password recovery will be available once authentication and secure email flows are
          configured.
        </AuthNotice>
      )}
      <form noValidate aria-busy={busy} onSubmit={form.handleSubmit((data) => send(data.email))}>
        <EmailInput
          id="recovery-email"
          field={form.register('email')}
          error={form.formState.errors.email?.message}
          disabled={busy}
          placeholder="Enter your registered email address"
        />
        {status.error && <AuthNotice variant="error">{status.error}</AuthNotice>}
        <SubmitButton busy={busy} disabled={(!configured && !preview) || remaining > 0}>
          {busy ? 'Sending request…' : remaining ? `Try again in ${remaining}s` : 'Send Reset Link'}
        </SubmitButton>
      </form>
      <p className={s.secureNote}>
        <LockKeyhole size={12} aria-hidden="true" />
        Reset links are private and expire for your security.
      </p>
      <p className={s.switch}>
        Remember your password? <Link href="/login">Sign in</Link>
      </p>
    </div>
  );
}
