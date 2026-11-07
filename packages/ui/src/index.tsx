'use client';
import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import * as D from '@radix-ui/react-dialog';
import * as M from '@radix-ui/react-dropdown-menu';
import * as T from '@radix-ui/react-tabs';
import * as H from '@radix-ui/react-tooltip';
import { cva, type VariantProps } from 'class-variance-authority';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
export const cn = (...v: ClassValue[]) => twMerge(clsx(v));
const styles = cva('button', {
  variants: {
    variant: {
      primary: 'button-primary',
      secondary: 'button-secondary',
      ghost: 'button-ghost',
      destructive: 'button-destructive',
    },
    size: { default: '', small: 'button-small', icon: 'button-icon' },
  },
  defaultVariants: { variant: 'primary', size: 'default' },
});
export function Button({
  asChild,
  variant,
  size,
  className,
  ...props
}: React.ComponentProps<'button'> & VariantProps<typeof styles> & { asChild?: boolean }) {
  const C = asChild ? Slot : 'button';
  return <C className={cn(styles({ variant, size }), className)} {...props} />;
}
export function Card({ className, ...props }: React.ComponentProps<'div'>) {
  return <div className={cn('card', className)} {...props} />;
}
export function Input({ className, ...props }: React.ComponentProps<'input'>) {
  return <input className={cn('input', className)} {...props} />;
}
export function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return <textarea className={cn('input textarea', className)} {...props} />;
}
export function Select(props: React.ComponentProps<'select'>) {
  return <select className="input" {...props} />;
}
export function Label(props: React.ComponentProps<'label'>) {
  return <label className="label" {...props} />;
}
export function Badge({ className, ...props }: React.ComponentProps<'span'>) {
  return <span className={cn('badge', className)} {...props} />;
}
export function Alert({
  variant = 'info',
  children,
}: {
  variant?: 'info' | 'error' | 'success';
  children: React.ReactNode;
}) {
  return (
    <div className={'alert alert-' + variant} role={variant === 'error' ? 'alert' : 'status'}>
      {children}
    </div>
  );
}
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton', className)} aria-hidden="true" />;
}
export function Progress({ value, label }: { value: number; label: string }) {
  return (
    <div
      className="progress"
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <span style={{ width: Math.max(0, Math.min(100, value)) + '%' }} />
    </div>
  );
}
export function EmptyState({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <Card className="empty-state">
      <div className="empty-symbol" aria-hidden="true">
        ○
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      {children}
    </Card>
  );
}
export function Table(props: React.ComponentProps<'table'>) {
  return (
    <div className="table-scroll">
      <table className="table" {...props} />
    </div>
  );
}
export const Dialog = D.Root,
  DialogTrigger = D.Trigger,
  DialogTitle = D.Title,
  DialogDescription = D.Description,
  DialogClose = D.Close;
export function DialogContent({ children, ...props }: React.ComponentProps<typeof D.Content>) {
  return (
    <D.Portal>
      <D.Overlay className="dialog-overlay" />
      <D.Content className="dialog-content" {...props}>
        {children}
        <D.Close className="dialog-close" aria-label="Close dialog">
          ×
        </D.Close>
      </D.Content>
    </D.Portal>
  );
}
export const DropdownMenu = M.Root,
  DropdownMenuTrigger = M.Trigger;
export function DropdownMenuContent(props: React.ComponentProps<typeof M.Content>) {
  return (
    <M.Portal>
      <M.Content className="dropdown-content" sideOffset={8} {...props} />
    </M.Portal>
  );
}
export function DropdownMenuItem(props: React.ComponentProps<typeof M.Item>) {
  return <M.Item className="dropdown-item" {...props} />;
}
export const Tabs = T.Root,
  TabsContent = T.Content;
export function TabsList(props: React.ComponentProps<typeof T.List>) {
  return <T.List className="tabs-list" {...props} />;
}
export function TabsTrigger(props: React.ComponentProps<typeof T.Trigger>) {
  return <T.Trigger className="tabs-trigger" {...props} />;
}
export function Tooltip({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <H.Provider>
      <H.Root>
        <H.Trigger asChild>{children}</H.Trigger>
        <H.Portal>
          <H.Content className="tooltip" sideOffset={6}>
            {text}
          </H.Content>
        </H.Portal>
      </H.Root>
    </H.Provider>
  );
}
