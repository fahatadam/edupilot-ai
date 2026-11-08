'use client';
import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Mail, LockKeyhole, Eye, EyeOff } from 'lucide-react';
import { Input, Label } from '@edupilot/ui';
import type { UseFormRegisterReturn } from 'react-hook-form';
import s from './login.module.css';

type FieldProps = { field: UseFormRegisterReturn; error?: string; disabled: boolean };

export function EmailInput({ field, error, disabled }: FieldProps) {
  return (
    <div className={s.field}>
      <Label htmlFor="login-email">Email address</Label>
      <div className={s.inputWrap}>
        <Mail size={18} aria-hidden="true" />
        <Input
          id="login-email"
          type="email"
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="Enter your email address"
          disabled={disabled}
          aria-invalid={!!error}
          aria-describedby="login-email-error"
          {...field}
        />
      </div>
      <span id="login-email-error" className={s.fieldError} aria-live="polite">
        {error}
      </span>
    </div>
  );
}

export function PasswordInput({ field, error, disabled }: FieldProps) {
  const [visible, setVisible] = useState(false);
  const reduce = useReducedMotion();
  const Icon = visible ? EyeOff : Eye;
  return (
    <div className={s.field}>
      <Label htmlFor="login-password">Password</Label>
      <div className={s.inputWrap}>
        <LockKeyhole size={18} aria-hidden="true" />
        <Input
          id="login-password"
          type={visible ? 'text' : 'password'}
          autoComplete="current-password"
          placeholder="Enter your password"
          disabled={disabled}
          aria-invalid={!!error}
          aria-describedby="login-password-error"
          {...field}
        />
        <button
          className={s.passwordToggle}
          type="button"
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          aria-controls="login-password"
          onClick={() => setVisible(!visible)}
        >
          <motion.span
            key={String(visible)}
            initial={{ opacity: reduce ? 1 : 0.5 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.15 }}
          >
            <Icon size={19} aria-hidden="true" />
          </motion.span>
        </button>
      </div>
      <span id="login-password-error" className={s.fieldError} aria-live="polite">
        {error}
      </span>
    </div>
  );
}

export function RememberMe({
  field,
  disabled,
}: {
  field: UseFormRegisterReturn;
  disabled: boolean;
}) {
  return (
    <div>
      <label className={s.remember} htmlFor="login-remember">
        <input
          id="login-remember"
          type="checkbox"
          disabled={disabled}
          aria-describedby="remember-help"
          {...field}
        />
        <span>Remember me</span>
      </label>
      <span id="remember-help" className="sr-only">
        Keep this browser signed in for up to 30 days, subject to your account’s session limits. Use
        only on a personal device.
      </span>
    </div>
  );
}
