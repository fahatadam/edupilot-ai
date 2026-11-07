'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { loginSchema, registerSchema, password, authResponseSchema } from '@edupilot/validators';
import { Button, Input, Label, Alert } from '@edupilot/ui';
type Mode = 'login' | 'register' | 'forgot-password' | 'reset-password';
const titles = {
  login: 'Welcome back.',
  register: 'Your next chapter starts here.',
  'forgot-password': 'Let’s get you back in.',
  'reset-password': 'Choose a new password.',
};
export function AuthForm({
  mode,
  configured,
  notice,
}: {
  mode: Mode;
  configured: boolean;
  notice?: string;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<{ error?: string; message?: string }>({});
  const schema =
    mode === 'register'
      ? registerSchema
      : mode === 'login'
        ? loginSchema
        : mode === 'forgot-password'
          ? z.object({ email: z.email() })
          : z.object({ password });
  const formSchema = z
    .object({
      email: z.string().optional(),
      password: z.string().optional(),
      fullName: z.string().optional(),
    })
    .superRefine((data, ctx) => {
      const parsed = schema.safeParse(data);
      if (!parsed.success)
        for (const issue of parsed.error.issues)
          ctx.addIssue({ code: 'custom', path: issue.path, message: issue.message });
    });
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof formSchema>>({ resolver: zodResolver(formSchema) });
  const submit = handleSubmit(async (data) => {
    setStatus({});
    try {
      const res = await fetch('/api/auth/' + mode, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(20000),
      });
      const body = authResponseSchema.parse(await res.json());
      if ('error' in body) setStatus({ error: body.error.message });
      else {
        setStatus({ message: body.message });
        if (res.ok && body.redirect) {
          router.push(body.redirect);
          router.refresh();
        }
      }
    } catch {
      setStatus({ error: 'Unable to connect. Please try again.' });
    }
  });
  return (
    <div className="auth-form">
      <span className="eyebrow">YOUR ACADEMIC COMPANION</span>
      <h1>{titles[mode]}</h1>
      <p>
        {mode === 'login'
          ? 'Sign in to continue your learning journey.'
          : mode === 'register'
            ? 'Create your account and make room for your ambitions.'
            : 'Protect your account with a secure password.'}
      </p>
      {!configured && (
        <Alert>Account access will be available once authentication is configured.</Alert>
      )}
      {notice === 'verification-error' && (
        <Alert variant="error">
          This verification link is invalid or has expired. Request a new link and try again.
        </Alert>
      )}
      <form onSubmit={submit} noValidate>
        {mode === 'register' && (
          <div className="field">
            <Label htmlFor="fullName">Full name</Label>
            <Input
              id="fullName"
              autoComplete="name"
              {...register('fullName')}
              aria-invalid={!!errors.fullName}
            />
            {errors.fullName && (
              <span className="field-error">{String(errors.fullName.message)}</span>
            )}
          </div>
        )}
        {mode !== 'reset-password' && (
          <div className="field">
            <Label htmlFor="email">Email address</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              {...register('email')}
              aria-invalid={!!errors.email}
            />
            {errors.email && <span className="field-error">{String(errors.email.message)}</span>}
          </div>
        )}
        {mode !== 'forgot-password' && (
          <div className="field">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              {...register('password')}
              aria-invalid={!!errors.password}
            />
            {errors.password && (
              <span className="field-error">{String(errors.password.message)}</span>
            )}
          </div>
        )}
        {mode === 'login' && (
          <Link className="forgot-link" href="/forgot-password">
            Forgot password?
          </Link>
        )}
        {status.error && <Alert variant="error">{status.error}</Alert>}
        {status.message && <Alert variant="success">{status.message}</Alert>}
        <Button className="full-width" disabled={!configured || isSubmitting}>
          {isSubmitting
            ? 'Please wait…'
            : mode === 'login'
              ? 'Sign in'
              : mode === 'register'
                ? 'Create account'
                : mode === 'forgot-password'
                  ? 'Send reset link'
                  : 'Update password'}
        </Button>
      </form>
      <p className="auth-switch">
        {mode === 'login' ? (
          <>
            New to EduPilot? <Link href="/register">Create an account</Link>
          </>
        ) : (
          <>
            Already have an account? <Link href="/login">Sign in</Link>
          </>
        )}
      </p>
      <p className="fine-print">
        Your private learning records and AI conversations are visible only to you. AI can make
        mistakes; verify important information.
      </p>
    </div>
  );
}
