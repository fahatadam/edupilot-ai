import Link from 'next/link';
import { GraduationCap } from 'lucide-react';
export function Brand() {
  return (
    <Link href="/" className="brand" aria-label="EduPilot AI home">
      <span className="brand-mark">
        <GraduationCap size={24} />
      </span>
      <span>
        EduPilot<span className="brand-ai"> AI</span>
      </span>
    </Link>
  );
}
