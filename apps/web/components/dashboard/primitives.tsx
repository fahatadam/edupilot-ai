'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useId, type ReactNode, type ComponentProps } from 'react';
import { ArrowUpRight, Check, X, CircleHelp, LoaderCircle } from 'lucide-react';
import { Button, Dialog, DialogContent, DialogTitle, DialogDescription } from '@edupilot/ui';
import { useDashboard } from './dashboard-provider';

export function PageHeader({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="d-page-header">
      <div>
        <span className="d-eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {children && <div className="d-header-actions">{children}</div>}
    </div>
  );
}
export function SectionHeader({
  title,
  description,
  href,
  action,
  children,
}: {
  title: string;
  description?: string;
  href?: string;
  action?: string;
  children?: ReactNode;
}) {
  return (
    <div className="d-section-header">
      <div>
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {href && (
        <Link className="d-text-link" href={href}>
          {action ?? 'View all'}
          <ArrowUpRight size={15} />
        </Link>
      )}
      {children}
    </div>
  );
}
export function Panel({ children, className = '', ...props }: ComponentProps<'section'>) {
  return (
    <section className={`d-panel ${className}`} {...props}>
      {children}
    </section>
  );
}
export function Avatar({ src, name, size = 40 }: { src?: string; name: string; size?: number }) {
  return (
    <span className="d-avatar" style={{ width: size, height: size }}>
      {src ? (
        <Image
          src={src}
          alt={`${name} — demonstration avatar`}
          width={size}
          height={size}
          unoptimized
        />
      ) : (
        <span aria-label={name}>
          {name
            .split(' ')
            .map((part) => part[0])
            .slice(0, 2)
            .join('')}
        </span>
      )}
    </span>
  );
}
export function Chip({
  children,
  tone = 'blue',
}: {
  children: ReactNode;
  tone?: 'blue' | 'green' | 'amber' | 'neutral' | 'violet';
}) {
  return <span className={`d-chip d-chip-${tone}`}>{children}</span>;
}
export function ProgressBar({
  value,
  label,
  tone = 'blue',
}: {
  value: number;
  label: string;
  tone?: string;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div
      className={`d-progress d-progress-${tone}`}
      role="progressbar"
      aria-label={label}
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <span style={{ width: `${clamped}%` }} />
    </div>
  );
}
export function ProgressRing({
  value,
  label,
  size = 76,
}: {
  value: number;
  label: string;
  size?: number;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div
      className="d-progress-ring"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${label}: ${clamped}%`}
    >
      <svg viewBox="0 0 80 80" aria-hidden="true">
        <circle cx="40" cy="40" r="34" className="d-ring-track" />
        <circle
          cx="40"
          cy="40"
          r="34"
          className="d-ring-fill"
          strokeDasharray={`${clamped * 2.136} 213.6`}
        />
      </svg>
      <strong>
        {clamped}
        <small>%</small>
      </strong>
    </div>
  );
}
export function DemoLabel({
  children = 'Demonstration data · local changes only',
}: {
  children?: ReactNode;
}) {
  return (
    <p className="d-demo-label">
      <span aria-hidden="true" />
      {children}
    </p>
  );
}
export function Empty({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="d-empty">
      <span className="d-empty-icon">
        <CircleHelp size={24} />
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
      {children}
    </div>
  );
}
export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  wide = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const { theme } = useDashboard();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={`dialog-content d-portal d-dialog ${wide ? 'd-dialog-wide' : ''}`}
        data-theme={theme}
      >
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
        {children}
      </DialogContent>
    </Dialog>
  );
}
export function Toggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="d-toggle-row">
      <div>
        <label id={id}>{label}</label>
        {description && <p>{description}</p>}
      </div>
      <button
        type="button"
        className="d-switch"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id}
        onClick={() => onChange(!checked)}
      >
        <span />
      </button>
    </div>
  );
}
export function MultiSelect({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: string[];
  value: string[];
  onChange: (value: string[]) => void;
}) {
  return (
    <fieldset className="d-multiselect">
      <legend>{label}</legend>
      <div>
        {options.map((option) => (
          <button
            type="button"
            key={option}
            aria-pressed={value.includes(option)}
            onClick={() =>
              onChange(
                value.includes(option)
                  ? value.filter((item) => item !== option)
                  : [...value, option],
              )
            }
          >
            {value.includes(option) && <Check size={13} />}
            {option}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
export function FormField({
  label,
  htmlFor,
  error,
  optional = false,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  optional?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="d-field">
      <label htmlFor={htmlFor}>
        {label}
        {optional && <span>Optional</span>}
      </label>
      {children}
      {error && (
        <span className="d-field-error" id={`${htmlFor}-error`} role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
export function SavingButton({
  saving,
  children = 'Save changes',
  ...props
}: ComponentProps<typeof Button> & { saving: boolean }) {
  return (
    <Button {...props} disabled={saving || props.disabled} aria-busy={saving}>
      {saving ? (
        <>
          <LoaderCircle size={16} className="d-spin" />
          Saving locally…
        </>
      ) : (
        children
      )}
    </Button>
  );
}
export function Toasts() {
  const { toasts, dismissToast } = useDashboard();
  return (
    <div className="d-toasts" aria-label="Workspace feedback">
      {toasts.map((item) => (
        <div className={`d-toast d-toast-${item.variant}`} key={item.id}>
          <span role={item.variant === 'error' ? 'alert' : 'status'}>
            {item.variant === 'success' && <Check size={17} aria-hidden="true" />}
            {item.message}
          </span>
          <button aria-label="Dismiss notification" onClick={() => dismissToast(item.id)}>
            <X size={15} />
          </button>
        </div>
      ))}
    </div>
  );
}
export async function copyText(text: string, onSuccess: () => void, onError: () => void) {
  try {
    await window.navigator.clipboard.writeText(text);
    onSuccess();
  } catch {
    onError();
  }
}
