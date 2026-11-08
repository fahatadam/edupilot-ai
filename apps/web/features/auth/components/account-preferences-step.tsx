'use client';
import { useFormContext } from 'react-hook-form';
import { Globe2, LockKeyhole, Clock3 } from 'lucide-react';
import type { RegistrationInput } from '@edupilot/validators';
import { FormField } from './form-controls';
import { PolicyDialog } from './policy-dialog';
import s from './auth.module.css';
const visibilityOptions = [
  { value: 'public', label: 'Public portfolio', Icon: Globe2 },
  { value: 'private', label: 'Private portfolio', Icon: LockKeyhole },
  { value: 'later', label: 'Decide later', Icon: Clock3 },
] as const;
export function AccountPreferencesStep({ disabled }: { disabled: boolean }) {
  const {
    register,
    formState: { errors },
  } = useFormContext<RegistrationInput>();
  return (
    <>
      <FormField
        id="display-name"
        label="Preferred display name"
        field={register('displayName')}
        error={errors.displayName?.message}
        placeholder="What should we call you?"
        maxLength={80}
        autoComplete="nickname"
        optional
        disabled={disabled}
      />
      <fieldset className={s.selectionGroup} aria-describedby="visibility-hint visibility-error">
        <legend>Profile visibility preference</legend>
        <div className={s.visibilityOptions}>
          {visibilityOptions.map(({ value, label, Icon }) => (
            <label className={s.visibilityOption} key={value}>
              <span>
                <Icon size={20} aria-hidden="true" />
                <input
                  type="radio"
                  value={value}
                  {...register('portfolioPreference')}
                  disabled={disabled}
                />
              </span>
              <strong>{label}</strong>
            </label>
          ))}
        </div>
        <p className={s.hint} id="visibility-hint">
          Your academic records and conversations stay private. You choose which portfolio items to
          publish when you add them.
        </p>
        <span id="visibility-error" className={s.fieldError} aria-live="polite">
          {errors.portfolioPreference?.message}
        </span>
      </fieldset>
      <div className={s.agreements}>
        <div className={s.agreement}>
          <input
            id="accept-terms"
            type="checkbox"
            {...register('acceptTerms')}
            disabled={disabled}
            required
            aria-invalid={!!errors.acceptTerms}
            aria-describedby="terms-error"
            aria-labelledby="terms-label"
          />
          <span id="terms-label">
            <label htmlFor="accept-terms">I agree to the </label>
            <PolicyDialog policy="terms" />
            <span className={s.required} aria-hidden="true">
              {' '}
              *
            </span>
          </span>
        </div>
        <span id="terms-error" className={s.fieldError} aria-live="polite">
          {errors.acceptTerms?.message}
        </span>
        <div className={s.agreement}>
          <input
            id="accept-privacy"
            type="checkbox"
            {...register('acceptPrivacy')}
            disabled={disabled}
            required
            aria-invalid={!!errors.acceptPrivacy}
            aria-describedby="privacy-error"
            aria-labelledby="privacy-label"
          />
          <span id="privacy-label">
            <label htmlFor="accept-privacy">I have read the </label>
            <PolicyDialog policy="privacy" />
            <span className={s.required} aria-hidden="true">
              {' '}
              *
            </span>
          </span>
        </div>
        <span id="privacy-error" className={s.fieldError} aria-live="polite">
          {errors.acceptPrivacy?.message}
        </span>
        <div className={s.agreement}>
          <input
            id="marketing-consent"
            type="checkbox"
            {...register('marketingConsent')}
            disabled={disabled}
            aria-describedby="marketing-hint"
          />
          <label htmlFor="marketing-consent">
            I agree to receive optional product updates and educational announcements.{' '}
            <span className={s.optional}>(optional)</span>
          </label>
        </div>
        <p className={s.consentHint} id="marketing-hint">
          Product updates are optional and off by default. Essential account messages, such as
          verification, security and recovery emails, are separate.
        </p>
        <p className={s.consentHint}>
          These are versioned pilot disclosures. Full public policies are being prepared.
        </p>
      </div>
    </>
  );
}
