import Link from 'next/link';
import { ArrowUpRight, ArrowRight, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { AnimatedLink } from './animated-link';
import s from './landing.module.css';

export function Mark({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <path d="M6 28 17 7h6l11 21-14 7L6 28Z" fill="currentColor" opacity=".12" />
      <path
        d="m9 27 11-20 11 20-11 7-11-7Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M20 7v27M9 27l11-7 11 7M15 17h10"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="m20 20-5-3 5-10 5 10-5 3Z" fill="currentColor" />
    </svg>
  );
}
export function LandingBrand() {
  return (
    <Link href="/" className={s.brand} aria-label="EduPilot AI home">
      <Mark />
      <span>
        EduPilot<span className={s.brandAi}> AI</span>
      </span>
    </Link>
  );
}
export function ActionLink({
  href,
  children,
  secondary = false,
  dark = false,
}: {
  href: string;
  children: ReactNode;
  secondary?: boolean;
  dark?: boolean;
}) {
  return (
    <AnimatedLink
      href={href}
      className={[
        s.action,
        secondary ? s.secondaryAction : s.primaryAction,
        dark ? s.darkAction : '',
      ].join(' ')}
    >
      {children}
      {secondary ? (
        <ArrowUpRight size={18} aria-hidden="true" />
      ) : (
        <ArrowRight size={18} aria-hidden="true" />
      )}
    </AnimatedLink>
  );
}
export function SectionHeading({
  eyebrow,
  title,
  children,
  centered = false,
}: {
  eyebrow: string;
  title: ReactNode;
  children?: ReactNode;
  centered?: boolean;
}) {
  return (
    <div className={[s.sectionHeading, centered ? s.centered : ''].join(' ')}>
      <span className={s.eyebrow}>{eyebrow}</span>
      <h2>{title}</h2>
      {children && <p>{children}</p>}
    </div>
  );
}
export function IconTile({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className={s.iconTile}>
      <Icon size={22} strokeWidth={1.6} aria-hidden="true" />
    </span>
  );
}
export function PreviewLabel({ planned = false }: { planned?: boolean }) {
  return (
    <figcaption className={s.previewCaption}>
      <span className={s.previewDot} />
      Illustrative preview · fictional student data{planned ? ' · includes planned features' : ''}
    </figcaption>
  );
}
