'use client';
import type { ReactNode } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Dialog, DialogTrigger, DialogContent, DialogTitle, DialogDescription } from '@edupilot/ui';
import s from './landing.module.css';
export function InfoDialog({
  title,
  description,
  label = 'Learn more',
  children,
  subtle = false,
}: {
  title: string;
  description: string;
  label?: string;
  children: ReactNode;
  subtle?: boolean;
}) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button type="button" className={subtle ? s.footerLink : s.textLink}>
          {label}
          {!subtle && <ArrowUpRight size={16} aria-hidden="true" />}
        </button>
      </DialogTrigger>
      <DialogContent className={s.infoDialog}>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
        <div className={s.infoBody}>{children}</div>
      </DialogContent>
    </Dialog>
  );
}
