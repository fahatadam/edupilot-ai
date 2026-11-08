import Link from 'next/link';
import { BrandMark } from '@/components/brand-mark';
import s from './login.module.css';

export function LoginBrand() {
  return (
    <Link href="/" className={s.brand} aria-label="EduPilot AI home">
      <BrandMark />
      <span>
        EduPilot <span className={s.ai}>AI</span>
      </span>
    </Link>
  );
}
