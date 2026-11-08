'use client';
import { useRef, useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { resetPasswordSchema } from '@edupilot/validators';
import { z } from 'zod';
import { LockKeyhole, ShieldCheck, Link2Off, ArrowRight } from 'lucide-react';
import { PasswordInput, AuthNotice, SubmitButton } from './form-controls';
import { PasswordStrength } from './password-strength';
import { accountRequest, AccountRequestError } from '../services/account';
import { PreviewNotice } from '@/components/preview-notice';
import s from './auth.module.css';

export function ResetPasswordForm({
  configured,
  validLink,
  unavailable = false,
  preview = false,
}: {
  configured: boolean;
  validLink: boolean;
  unavailable?: boolean;
  preview?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [updated, setUpdated] = useState(false);
  const [expired, setExpired] = useState(!validLink);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const form = useForm<z.infer<typeof resetPasswordSchema>>({
    resolver: zodResolver(resetPasswordSchema),
    mode: 'onTouched',
    defaultValues: { password: '', confirmPassword: '' },
  });
  const submit = form.handleSubmit(async (data) => {
    if ((!configured && !preview) || !validLink || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      if (!preview) await accountRequest('reset-password', data);
      form.reset({ password: '', confirmPassword: '' });
      setUpdated(true);
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : 'Unable to update your password. Please try again.',
      );
      if (failure instanceof AccountRequestError && failure.status === 401) setExpired(true);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  });
  if (updated)
    return (
      <div className={s.state}>
        <div className={s.stateIcon}>
          <ShieldCheck size={40} strokeWidth={1.5} aria-hidden="true" />
        </div>
        <span className={s.eyebrow}>
          <i /> SECURE. READY. YOURS.
        </span>
        <h1>{preview ? 'Password Reset Preview Complete.' : 'Your Password Has Been Updated.'}</h1>
        <p className={s.intro} role="status">
          {preview
            ? 'Your passwords passed validation. No account password has been changed.'
            : 'You can now securely sign in with your new password.'}
        </p>
        <Link href="/login" className={[s.primary, s.fullWidth].join(' ')}>
          Continue to Login <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </div>
    );
  if (expired)
    return (
      <div className={s.state}>
        <div className={s.stateIcon}>
          <Link2Off size={40} strokeWidth={1.5} aria-hidden="true" />
        </div>
        <span className={s.eyebrow}>
          <i /> A FRESH LINK, A FRESH START
        </span>
        <h1>{unavailable ? 'Unable to check your reset link' : 'Let’s get you a new link'}</h1>
        <p className={s.intro}>
          {unavailable
            ? 'Account recovery is temporarily unavailable. Please try opening your link again shortly.'
            : 'This recovery link is missing, invalid, expired or already used. Request a new password reset link to continue securely.'}
        </p>
        {preview && <PreviewNotice />}
        {!configured && !preview && (
          <AuthNotice>
            Password recovery requires configured authentication and secure email flows.
          </AuthNotice>
        )}
        {error && <AuthNotice variant="error">{error}</AuthNotice>}
        <Link href="/forgot-password" className={[s.primary, s.fullWidth].join(' ')}>
          Request a New Reset Link <ArrowRight size={17} aria-hidden="true" />
        </Link>
        <p className={s.switch}>
          <Link href="/login">Back to login</Link>
        </p>
      </div>
    );
  return (
    <div className={s.form}>
      <div className={s.stateIcon}>
        <LockKeyhole size={38} strokeWidth={1.5} aria-hidden="true" />
      </div>
      <span className={s.eyebrow}>
        <i /> A STRONGER START
      </span>
      <h1>Create a New Password</h1>
      <p className={s.intro}>Choose a strong password to secure your EduPilot AI account.</p>
      {preview && <PreviewNotice />}
      <form noValidate onSubmit={submit} aria-busy={busy}>
        <PasswordInput
          id="new-password"
          label="New password"
          field={form.register('password', {
            onChange: () => {
              if (form.getValues('confirmPassword')) void form.trigger('confirmPassword');
            },
          })}
          error={form.formState.errors.password?.message}
          hint="reset-password-requirements"
          disabled={busy}
        />
        <PasswordStrength id="reset-password-requirements" value={form.watch('password') ?? ''} />
        <PasswordInput
          id="confirm-new-password"
          label="Confirm new password"
          field={form.register('confirmPassword')}
          error={form.formState.errors.confirmPassword?.message}
          disabled={busy}
        />
        {error && <AuthNotice variant="error">{error}</AuthNotice>}
        <SubmitButton busy={busy} disabled={!configured && !preview}>
          {busy ? 'Updating password…' : 'Update Password'}
        </SubmitButton>
      </form>
      {preview && (
        <p className={s.switch}>
          <Link href="/reset-password?notice=invalid-link">Preview an expired reset link</Link>
        </p>
      )}
      <p className={s.secureNote}>
        <LockKeyhole size={12} aria-hidden="true" />
        Your reset session is temporary. Sign in again after updating.
      </p>
      <p className={s.switch}>
        <Link href="/login">Back to login</Link>
      </p>
    </div>
  );
}
