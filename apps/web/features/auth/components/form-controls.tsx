'use client';
import type { ComponentProps, ReactNode } from 'react';
import { useState } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { Input, Label, Select } from '@edupilot/ui';
import {
  AlertCircle,
  CheckCircle2,
  Info,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  LoaderCircle,
  ArrowRight,
} from 'lucide-react';
import s from './auth.module.css';

type FieldProps = {
  id: string;
  label: string;
  field: UseFormRegisterReturn;
  error?: string;
  disabled?: boolean;
  optional?: boolean;
  hint?: string;
};
export function FormField({
  id,
  label,
  field,
  error,
  disabled,
  optional = false,
  hint,
  ...props
}: FieldProps & Omit<ComponentProps<'input'>, 'id' | 'disabled'>) {
  return (
    <div className={s.field}>
      <Label htmlFor={id}>
        {label}{' '}
        {optional ? (
          <span className={s.optional} aria-hidden="true">
            (optional)
          </span>
        ) : (
          <span className={s.required} aria-hidden="true">
            *
          </span>
        )}
      </Label>
      <Input
        {...props}
        {...field}
        id={id}
        disabled={disabled}
        required={!optional}
        aria-invalid={!!error}
        aria-describedby={[id + '-error', hint ? id + '-hint' : ''].filter(Boolean).join(' ')}
      />
      {hint && (
        <span className={s.hint} id={id + '-hint'}>
          {hint}
        </span>
      )}
      <span className={s.fieldError} id={id + '-error'} aria-live="polite">
        {error}
      </span>
    </div>
  );
}
export function SelectField({
  id,
  label,
  field,
  error,
  disabled,
  optional = false,
  children,
}: FieldProps & { children: ReactNode }) {
  return (
    <div className={s.field}>
      <Label htmlFor={id}>
        {label}{' '}
        {optional ? (
          <span className={s.optional} aria-hidden="true">
            (optional)
          </span>
        ) : (
          <span className={s.required} aria-hidden="true">
            *
          </span>
        )}
      </Label>
      <Select
        id={id}
        {...field}
        disabled={disabled}
        required={!optional}
        aria-invalid={!!error}
        aria-describedby={id + '-error'}
      >
        {children}
      </Select>
      <span className={s.fieldError} id={id + '-error'} aria-live="polite">
        {error}
      </span>
    </div>
  );
}
export function EmailInput({
  id = 'account-email',
  label = 'Email address',
  placeholder = 'Enter your email address',
  field,
  error,
  disabled,
}: Omit<FieldProps, 'id' | 'label'> & { id?: string; label?: string; placeholder?: string }) {
  return (
    <div className={s.field}>
      <Label htmlFor={id}>
        {label}
        <span className={s.required} aria-hidden="true">
          *
        </span>
      </Label>
      <div className={s.inputWrap} data-icon="true">
        <Mail size={18} aria-hidden="true" />
        <Input
          id={id}
          {...field}
          type="email"
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          placeholder={placeholder}
          maxLength={254}
          required
          disabled={disabled}
          aria-invalid={!!error}
          aria-describedby={id + '-error'}
        />
      </div>
      <span className={s.fieldError} id={id + '-error'} aria-live="polite">
        {error}
      </span>
    </div>
  );
}
export function PasswordInput({ id, label, field, error, disabled, hint }: FieldProps) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <div className={s.field}>
      <Label htmlFor={id}>
        {label}
        <span className={s.required} aria-hidden="true">
          *
        </span>
      </Label>
      <div className={s.inputWrap} data-icon="true" data-password="true">
        <LockKeyhole size={17} aria-hidden="true" />
        <Input
          id={id}
          {...field}
          type={visible ? 'text' : 'password'}
          autoComplete="new-password"
          placeholder={
            label.toLowerCase().includes('confirm')
              ? 'Re-enter your password'
              : 'Create a strong password'
          }
          maxLength={128}
          autoCapitalize="none"
          spellCheck={false}
          required
          disabled={disabled}
          aria-invalid={!!error}
          aria-describedby={[id + '-error', hint].filter(Boolean).join(' ')}
        />
        <button
          type="button"
          className={s.toggle}
          disabled={disabled}
          onClick={() => setVisible(!visible)}
          aria-label={(visible ? 'Hide ' : 'Show ') + label.toLowerCase()}
          aria-pressed={visible}
          aria-controls={id}
        >
          <Icon size={18} aria-hidden="true" />
        </button>
      </div>
      <span className={s.fieldError} id={id + '-error'} aria-live="polite">
        {error}
      </span>
    </div>
  );
}
export function AuthNotice({
  children,
  variant = 'info',
}: {
  children: ReactNode;
  variant?: 'info' | 'error' | 'success';
}) {
  const Icon = variant === 'error' ? AlertCircle : variant === 'success' ? CheckCircle2 : Info;
  return (
    <div
      className={[
        s.notice,
        variant === 'error' ? s.error : variant === 'success' ? s.success : '',
      ].join(' ')}
      role={variant === 'error' ? 'alert' : 'status'}
    >
      <Icon size={17} aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
}
export function SubmitButton({
  children,
  busy = false,
  disabled = false,
  fullWidth = true,
}: {
  children: ReactNode;
  busy?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
}) {
  return (
    <button
      type="submit"
      className={[s.primary, fullWidth ? s.fullWidth : ''].join(' ')}
      disabled={disabled || busy}
    >
      <span>{children}</span>
      {busy ? (
        <LoaderCircle className={s.spinner} size={17} aria-hidden="true" />
      ) : (
        <ArrowRight size={17} aria-hidden="true" />
      )}
    </button>
  );
}
