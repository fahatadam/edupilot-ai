import { Check, Circle } from 'lucide-react';
import { passwordRules } from '@edupilot/validators';
import s from './auth.module.css';

export function PasswordStrength({
  value,
  id = 'password-requirements',
}: {
  value: string;
  id?: string;
}) {
  const score = passwordRules.filter((rule) => rule.test(value)).length;
  const strength = !value
    ? 'Not entered'
    : score <= 2
      ? 'Weak'
      : score === 3
        ? 'Fair'
        : score === 4
          ? 'Good'
          : 'Strong';
  return (
    <div className={s.passwordStrength} id={id}>
      <div className={s.strengthLabel}>
        <span>Password strength</span>
        <strong aria-live="polite">{strength}</strong>
      </div>
      <div
        className={s.strengthBars}
        data-score={score}
        role="progressbar"
        aria-label="Password strength"
        aria-valuenow={score}
        aria-valuemin={0}
        aria-valuemax={5}
        aria-valuetext={strength + ': ' + score + ' of 5 requirements met'}
      >
        {passwordRules.map((rule, index) => (
          <i key={rule.id} data-filled={index < score} />
        ))}
      </div>
      <ul className={s.requirements}>
        {passwordRules.map((rule) => {
          const met = rule.test(value);
          const Icon = met ? Check : Circle;
          return (
            <li key={rule.id} data-met={met}>
              <Icon size={12} aria-hidden="true" />
              <span className="sr-only">{met ? 'Met: ' : 'Not yet met: '}</span>
              {rule.label}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
