'use client';
import { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginRequestSchema } from '@edupilot/validators';
import { z } from 'zod';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { ArrowRight, LoaderCircle, AlertCircle, CheckCircle2, LockKeyhole } from 'lucide-react';
import { Button } from '@edupilot/ui';
import { EmailInput, PasswordInput, RememberMe } from './login-inputs';
import { signIn, type LoginInput } from '../services/login';
import { PreviewNotice } from '@/components/preview-notice';
import s from './login.module.css';

const formSchema = loginRequestSchema.extend({
  email: z.email({ error: 'Enter a valid email address.' }),
  password: z.string().min(1, 'Enter your password.'),
});

export function LoginForm({
  configured,
  notice,
  preview = false,
}: {
  configured: boolean;
  notice?: string;
  preview?: boolean;
}) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const submission = useRef(false);
  const [status, setStatus] = useState<{ error?: string; message?: string }>({});
  const {
    register,
    handleSubmit,
    resetField,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(formSchema),
    defaultValues: { email: '', password: '', rememberMe: false },
    mode: 'onBlur',
  });
  const disabled = isSubmitting || !!status.message;
  const submit = handleSubmit(async (data) => {
    if (!configured && !preview) return;
    setStatus({});
    try {
      if (preview) {
        resetField('password', { defaultValue: '' });
        setStatus({ message: 'Opening the example workspace…' });
        router.replace('/dashboard');
        return;
      }
      const body = await signIn(data);
      if ('error' in body) setStatus({ error: body.error.message });
      else if (body.redirect === '/dashboard') {
        setStatus({ message: 'Signed in. Taking you to your dashboard…' });
        router.replace(body.redirect);
        router.refresh();
      } else setStatus({ error: 'Unable to sign in. Please try again.' });
    } catch {
      setStatus({ error: 'Unable to connect. Please try again.' });
    }
  });
  return (
    <div className={s.loginForm}>
      <span className={s.formEyebrow}>
        <span /> YOUR JOURNEY CONTINUES
      </span>
      <h1>
        Welcome back<span>.</span>
      </h1>
      <p className={s.formIntro}>Sign in to continue your EduPilot AI journey.</p>
      {preview && <PreviewNotice workspaceLink />}
      {!configured && !preview && (
        <div className={s.setupNotice} role="status">
          <AlertCircle size={17} aria-hidden="true" />
          <span>Account access will be available once authentication is configured.</span>
        </div>
      )}
      {notice === 'verification-error' && (
        <div className={s.errorNotice} role="alert">
          This verification link is invalid or has expired. Request a new link and try again.
        </div>
      )}
      <form
        noValidate
        onSubmit={(event) => {
          if (submission.current || status.message) {
            event.preventDefault();
            return;
          }
          submission.current = true;
          void submit(event).finally(() => {
            submission.current = false;
          });
        }}
        aria-busy={isSubmitting}
      >
        <EmailInput field={register('email')} error={errors.email?.message} disabled={disabled} />
        <PasswordInput
          field={register('password')}
          error={errors.password?.message}
          disabled={disabled}
        />
        <div className={s.options}>
          <RememberMe field={register('rememberMe')} disabled={disabled} />
          <Link href="/forgot-password">Forgot password?</Link>
        </div>
        <AnimatePresence initial={false}>
          {(status.error || status.message) && (
            <motion.div
              key={status.error ? 'error' : 'success'}
              initial={{ opacity: reduce ? 1 : 0, y: reduce ? 0 : -3 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduce ? 0 : 0.18 }}
              className={status.error ? s.errorNotice : s.successNotice}
              role={status.error ? 'alert' : 'status'}
            >
              {status.error ? (
                <AlertCircle size={17} aria-hidden="true" />
              ) : (
                <CheckCircle2 size={17} aria-hidden="true" />
              )}
              <span>{status.error || status.message}</span>
            </motion.div>
          )}
        </AnimatePresence>
        <Button type="submit" className={s.submit} disabled={(!configured && !preview) || disabled}>
          <span>
            {isSubmitting
              ? preview
                ? 'Opening preview…'
                : 'Signing in…'
              : status.message
                ? preview
                  ? 'Opening preview'
                  : 'Signed in'
                : 'Sign In'}
          </span>
          {isSubmitting ? (
            <LoaderCircle className={s.spinner} size={18} aria-hidden="true" />
          ) : (
            <ArrowRight size={18} aria-hidden="true" />
          )}
        </Button>
      </form>
      <p className={s.secureNote}>
        <LockKeyhole size={12} aria-hidden="true" />{' '}
        {preview
          ? 'Preview only. No account or sign-in session is created.'
          : 'Secure sign-in. Your information stays private.'}
      </p>
      <div className={s.registerLink}>
        <span>Don’t have an account?</span>
        <Link href="/register">
          Create an account <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </div>
      <p className={s.formTagline}>Learn Smarter. Research Better. Build Your Future.</p>
    </div>
  );
}
