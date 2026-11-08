import { BookOpen, Compass, Code2, BriefcaseBusiness, FolderOpen } from 'lucide-react';
import s from './landing.module.css';
export function TrustStrip() {
  return (
    <section className={s.trustStrip} aria-label="Platform value">
      <div className={s.container}>
        <p>
          From academic learning to <strong>real-world possibility.</strong>
        </p>
        <div>
          {[
            { icon: BookOpen, label: 'AI-powered learning' },
            { icon: Compass, label: 'Personalised guidance' },
            { icon: Code2, label: 'Practical skills' },
            { icon: FolderOpen, label: 'Professional portfolios' },
            { icon: BriefcaseBusiness, label: 'Career opportunities' },
          ].map(({ icon: Icon, label }) => (
            <span key={label}>
              <Icon size={17} strokeWidth={1.5} />
              {label}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
