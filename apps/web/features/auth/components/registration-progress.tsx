import { Check } from 'lucide-react';
import s from './auth.module.css';
export const registrationSteps = ['Personal', 'Academic', 'Interests', 'Preferences'] as const;
export function RegistrationProgress({ step }: { step: number }) {
  return (
    <nav className={s.progress} aria-label="Registration progress">
      <div className={s.progressMeta}>
        <span>Step {step + 1} of 4</span>
        <strong>{step === 3 ? 'You’re almost there' : 'A little closer to your future'}</strong>
      </div>
      <ol className={s.stepList}>
        {registrationSteps.map((label, index) => (
          <li
            key={label}
            className={s.stepItem}
            aria-current={index === step ? 'step' : undefined}
            data-complete={index < step}
          >
            <span className={s.stepCircle} aria-hidden="true">
              {index < step ? <Check size={16} /> : index + 1}
            </span>
            <span>
              {label}
              <span className="sr-only">
                {index < step ? ', complete' : index > step ? ', upcoming' : ', current step'}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </nav>
  );
}
