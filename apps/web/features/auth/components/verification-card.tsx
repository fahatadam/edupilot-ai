'use client';
import { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { emailSchema } from '@edupilot/validators';
import { Mail, MailCheck, CheckCircle2, ShieldCheck, ArrowRight } from 'lucide-react';
import { AuthNotice, EmailInput, SubmitButton } from './form-controls';
import { useCooldown } from '../hooks/use-cooldown';
import { accountRequest, AccountRequestError } from '../services/account';
import { PreviewNotice } from '@/components/preview-notice';
import { useAuthPreview } from './auth-preview-provider';
import s from './auth.module.css';

export function VerificationCard({
  configured,
  email,
  cooldown = 0,
  verified = false,
  invalidLink = false,
  registrationComplete = false,
  onChangeEmail,
  preview = false,
}: {
  configured: boolean;
  email?: string;
  cooldown?: number;
  verified?: boolean;
  invalidLink?: boolean;
  registrationComplete?: boolean;
  onChangeEmail?: () => void;
  preview?: boolean;
}) {
  const authPreview = useAuthPreview();
  const router = useRouter();
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [address, setAddress] = useState(
    email ?? (preview ? (authPreview?.verificationEmail ?? 'student@example.test') : ''),
  );
  const [status, setStatus] = useState<{ error?: string; message?: string }>({});
  const { remaining, startCooldown } = useCooldown(cooldown);
  const form = useForm<{ email: string }>({
    resolver: zodResolver(emailSchema),
    mode: 'onTouched',
    defaultValues: { email: '' },
  });
  const resend = async (targetEmail: string) => {
    if (lock.current || remaining || (!configured && !preview)) return;
    lock.current = true;
    setBusy(true);
    setStatus({});
    try {
      if (preview) {
        setAddress(targetEmail.trim().toLowerCase());
        startCooldown(60);
        setStatus({ message: 'Resend interaction previewed. No verification email was sent.' });
        return;
      }
      const result = await accountRequest('resend-verification', { email: targetEmail });
      setAddress(targetEmail.trim().toLowerCase());
      startCooldown(result.retryAfterSeconds ?? 60);
      setStatus({ message: result.message });
    } catch (error) {
      setStatus({
        error:
          error instanceof Error ? error.message : 'Unable to request another verification email.',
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
      if (!preview) await accountRequest('clear-verification', {});
      if (onChangeEmail) onChangeEmail();
      else {
        router.replace('/register');
        if (!preview) router.refresh();
      }
    } catch (error) {
      setStatus({
        error: error instanceof Error ? error.message : 'Unable to return to registration.',
      });
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  if (verified && !preview)
    return (
      <div className={s.state}>
        <div className={s.stateIcon}>
          <ShieldCheck size={40} strokeWidth={1.5} aria-hidden="true" />
        </div>
        <span className={s.badge}>
          <CheckCircle2 size={13} aria-hidden="true" /> Your email is confirmed
        </span>
        <h1>Your Email Is Verified</h1>
        <p className={s.intro}>
          Your account is ready. A smarter learning journey starts with your next step.
        </p>
        {email && (
          <div className={s.emailDisplay}>
            <Mail size={17} aria-hidden="true" />
            <strong>{email}</strong>
          </div>
        )}
        <Link className={[s.primary, s.fullWidth].join(' ')} href="/dashboard">
          Continue to Your Dashboard <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </div>
    );
  return (
    <div className={s.state}>
      <div className={s.stateIcon}>
        <MailCheck size={40} strokeWidth={1.5} aria-hidden="true" />
      </div>
      {registrationComplete && (
        <span className={s.badge} role="status">
          <CheckCircle2 size={13} aria-hidden="true" />{' '}
          {preview ? 'Registration preview complete' : 'Registration received'}
        </span>
      )}
      <h1>Verify Your Email Address</h1>
      <p className={s.intro}>
        {preview
          ? 'This is the email verification screen preview. No account has been created, no email has been sent and no address has been verified.'
          : address
            ? 'Check your inbox for a verification link to activate your EduPilot AI account. Your email still needs to be confirmed.'
            : 'Enter the email address you used to register and request a fresh verification link.'}
      </p>
      {preview && <PreviewNotice />}
      {!configured && !preview && (
        <AuthNotice>
          Email verification requests will be available once authentication and secure email flows
          are configured.
        </AuthNotice>
      )}
      {invalidLink && (
        <AuthNotice variant="error">
          This verification link is invalid, expired or already used. Sign in if you have already
          verified, or request a new link.
        </AuthNotice>
      )}
      {address ? (
        <div className={s.emailDisplay}>
          <Mail size={17} aria-hidden="true" />
          <strong>{address}</strong>
        </div>
      ) : (
        <form
          noValidate
          aria-busy={busy}
          onSubmit={form.handleSubmit((data) => resend(data.email))}
        >
          <EmailInput
            id="verification-email"
            field={form.register('email')}
            error={form.formState.errors.email?.message}
            disabled={busy}
          />
          <SubmitButton busy={busy} disabled={(!configured && !preview) || remaining > 0}>
            Request Verification Email
          </SubmitButton>
        </form>
      )}
      {status.error && <AuthNotice variant="error">{status.error}</AuthNotice>}
      {status.message && <AuthNotice variant="success">{status.message}</AuthNotice>}
      <p className={s.inboxHint}>
        <strong>Can’t find the email?</strong>Check your spam or junk folder.
      </p>
      <div className={s.stateActions}>
        {preview && (
          <Link className={[s.primary, s.fullWidth].join(' ')} href="/dashboard">
            Open Preview Dashboard <ArrowRight size={17} aria-hidden="true" />
          </Link>
        )}
        {registrationComplete && (
          <Link className={[s.primary, s.fullWidth].join(' ')} href="/verify-email">
            Go to Email Verification <ArrowRight size={17} aria-hidden="true" />
          </Link>
        )}
        {address && (
          <button
            type="button"
            className={s.secondary}
            disabled={(!configured && !preview) || busy || remaining > 0}
            onClick={() => {
              void resend(address);
            }}
          >
            {busy
              ? 'Please wait…'
              : remaining
                ? `Resend available in ${remaining}s`
                : 'Resend Verification Email'}
          </button>
        )}
        {remaining > 0 && (
          <span className={s.cooldown} aria-label="Verification resend cooldown">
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
      <p className={s.hint}>
        Using a different email starts a new registration. An existing account keeps its original
        email.
      </p>
      <p className={s.switch}>
        <Link href="/login">Back to login</Link>
      </p>
    </div>
  );
}
