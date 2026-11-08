'use client';
import { useFormContext } from 'react-hook-form';
import type { RegistrationInput } from '@edupilot/validators';
import { EmailInput, FormField, PasswordInput } from './form-controls';
import { PasswordStrength } from './password-strength';
import s from './auth.module.css';
export function PersonalInformationStep({ disabled }: { disabled: boolean }) {
  const {
    register,
    watch,
    trigger,
    getValues,
    formState: { errors },
  } = useFormContext<RegistrationInput>();
  return (
    <>
      <div className={s.grid}>
        <FormField
          id="first-name"
          label="First name"
          field={register('firstName')}
          error={errors.firstName?.message}
          autoComplete="given-name"
          placeholder="Your first name"
          maxLength={50}
          disabled={disabled}
        />
        <FormField
          id="last-name"
          label="Last name"
          field={register('lastName')}
          error={errors.lastName?.message}
          autoComplete="family-name"
          placeholder="Your last name"
          maxLength={50}
          disabled={disabled}
        />
        <FormField
          id="middle-name"
          label="Middle name"
          field={register('middleName')}
          error={errors.middleName?.message}
          autoComplete="additional-name"
          placeholder="Your middle name"
          maxLength={40}
          optional
          disabled={disabled}
        />
        <FormField
          id="phone"
          label="Phone number"
          field={register('phone')}
          error={errors.phone?.message}
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          placeholder="e.g. +234 801 234 5678"
          maxLength={24}
          disabled={disabled}
        />
      </div>
      <EmailInput field={register('email')} error={errors.email?.message} disabled={disabled} />
      <div className={s.grid}>
        <PasswordInput
          id="register-password"
          label="Password"
          field={register('password', {
            onChange: () => {
              if (getValues('confirmPassword')) void trigger('confirmPassword');
            },
          })}
          error={errors.password?.message}
          hint="password-requirements"
          disabled={disabled}
        />
        <PasswordInput
          id="confirm-password"
          label="Confirm password"
          field={register('confirmPassword')}
          error={errors.confirmPassword?.message}
          disabled={disabled}
        />
      </div>
      <PasswordStrength value={watch('password') ?? ''} />
    </>
  );
}
