'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useForm, FormProvider, type FieldPath } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { registerSchema, type RegistrationInput } from '@edupilot/validators';
import {
  ArrowLeft,
  LockKeyhole,
  UserRound,
  GraduationCap,
  Sparkles,
  Settings2,
} from 'lucide-react';
import { PersonalInformationStep } from './personal-information-step';
import { AcademicInformationStep } from './academic-information-step';
import { InterestsGoalsStep } from './interests-goals-step';
import { AccountPreferencesStep } from './account-preferences-step';
import { RegistrationProgress } from './registration-progress';
import { AuthNotice, SubmitButton } from './form-controls';
import { VerificationCard } from './verification-card';
import { accountRequest, AccountRequestError } from '../services/account';
import { PreviewNotice } from '@/components/preview-notice';
import { useAuthPreview } from './auth-preview-provider';
import s from './auth.module.css';

const steps = [
  {
    title: 'Personal information',
    description: 'Let’s start with the essentials.',
    Icon: UserRound,
    fields: [
      'firstName',
      'lastName',
      'middleName',
      'email',
      'phone',
      'password',
      'confirmPassword',
    ],
  },
  {
    title: 'Academic information',
    description: 'Connect your studies with your ambitions.',
    Icon: GraduationCap,
    fields: [
      'country',
      'institution',
      'faculty',
      'department',
      'degree',
      'degreeOther',
      'level',
      'levelOther',
      'graduationYear',
    ],
  },
  {
    title: 'Interests & development goals',
    description: 'Make space for what matters to you.',
    Icon: Sparkles,
    fields: ['interests', 'otherInterest', 'goals', 'skillLevel', 'learningStyle'],
  },
  {
    title: 'Your account, your preferences',
    description: 'A few final choices, then you’re on your way.',
    Icon: Settings2,
    fields: [
      'displayName',
      'portfolioPreference',
      'acceptTerms',
      'acceptPrivacy',
      'marketingConsent',
    ],
  },
] satisfies {
  title: string;
  description: string;
  Icon: typeof UserRound;
  fields: FieldPath<RegistrationInput>[];
}[];

export function RegisterForm({
  configured,
  pendingEmail,
  cooldown = 0,
  preview = false,
}: {
  configured: boolean;
  pendingEmail?: string;
  cooldown?: number;
  preview?: boolean;
}) {
  const authPreview = useAuthPreview();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [complete, setComplete] = useState<{ email: string; cooldown: number } | null>(
    pendingEmail ? { email: pendingEmail, cooldown } : null,
  );
  const [retryAt, setRetryAt] = useState(0);
  const submission = useRef(false);
  const pendingFocus = useRef<FieldPath<RegistrationInput> | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef(0);
  const form = useForm<RegistrationInput>({
    resolver: zodResolver(registerSchema),
    mode: 'onTouched',
    shouldUnregister: false,
    defaultValues: {
      firstName: '',
      lastName: '',
      middleName: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
      country: '',
      institution: '',
      faculty: '',
      department: '',
      degreeOther: '',
      levelOther: '',
      graduationYear: '',
      interests: [],
      otherInterest: '',
      goals: [],
      skillLevel: '',
      learningStyle: '',
      displayName: '',
      portfolioPreference: 'later',
      acceptTerms: false,
      acceptPrivacy: false,
      marketingConsent: false,
    },
  });
  const setFocus = form.setFocus;
  useEffect(() => {
    if (busy) return;
    // Disabled inputs cannot receive focus. Wait for React to re-enable the controls.
    if (pendingFocus.current) {
      setFocus(pendingFocus.current);
      pendingFocus.current = null;
    } else if (previousStep.current !== step) heading.current?.focus();
    previousStep.current = step;
  }, [busy, step, setFocus]);
  useEffect(() => {
    if (!retryAt) return;
    const timer = window.setInterval(() => {
      if (Date.now() >= retryAt) setRetryAt(0);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [retryAt]);
  const finalSubmit = form.handleSubmit(
    async (data) => {
      if (!configured && !preview) return;
      const response = preview ? null : await accountRequest('register', data);
      if (preview) authPreview?.setVerificationEmail(data.email.trim().toLowerCase());
      setComplete({
        email: data.email.trim().toLowerCase(),
        cooldown: response?.retryAfterSeconds ?? 60,
      });
      // Passwords are never persisted and are removed from the form immediately after acceptance.
      form.resetField('password', { defaultValue: '' });
      form.resetField('confirmPassword', { defaultValue: '' });
    },
    (errors) => {
      const invalidStep = steps.findIndex((item) => item.fields.some((field) => field in errors));
      if (invalidStep >= 0) {
        pendingFocus.current = steps[invalidStep]!.fields.find((field) => field in errors) ?? null;
        setStep(invalidStep);
      }
      setError('Check the highlighted fields before creating your account.');
    },
  );
  if (complete)
    return (
      <VerificationCard
        configured={configured}
        preview={preview}
        email={complete.email}
        cooldown={complete.cooldown}
        registrationComplete
        onChangeEmail={() => {
          setComplete(null);
          setStep(0);
          setError('');
        }}
      />
    );
  const current = steps[step]!;
  const Icon = current.Icon;
  return (
    <div className={s.form}>
      <span className={s.eyebrow}>
        <i /> A FUTURE WORTH BUILDING
      </span>
      <h1>Create your account</h1>
      <p className={s.intro}>Start your EduPilot AI journey. It only takes a few minutes.</p>
      {preview && <PreviewNotice workspaceLink />}
      {!configured && !preview && (
        <AuthNotice>
          Account creation will be available once authentication and secure email flows are
          configured. You can explore the registration steps now.
        </AuthNotice>
      )}
      <RegistrationProgress step={step} />
      <FormProvider {...form}>
        <form
          noValidate
          aria-busy={busy}
          onSubmit={(event) => {
            event.preventDefault();
            if (submission.current || (step === 3 && retryAt > Date.now())) return;
            submission.current = true;
            setBusy(true);
            setError('');
            void (async () => {
              try {
                if (step < 3) {
                  if (await form.trigger(current.fields)) setStep(step + 1);
                  else
                    pendingFocus.current =
                      current.fields.find((field) => form.getFieldState(field).invalid) ?? null;
                } else await finalSubmit();
              } catch (failure) {
                setError(
                  failure instanceof Error
                    ? failure.message
                    : 'Registration is temporarily unavailable. Please try again.',
                );
                if (failure instanceof AccountRequestError && failure.retryAfterSeconds)
                  setRetryAt(Date.now() + failure.retryAfterSeconds * 1000);
              } finally {
                submission.current = false;
                setBusy(false);
              }
            })();
          }}
        >
          <div className={s.stepContent}>
            <div className={s.stepHeading}>
              <span className={s.stepIcon}>
                <Icon size={20} aria-hidden="true" />
              </span>
              <div>
                <h2 className={s.stepTitle} ref={heading} tabIndex={-1}>
                  {current.title}
                </h2>
                <p>{current.description}</p>
              </div>
            </div>
            {step === 0 ? (
              <PersonalInformationStep disabled={busy} />
            ) : step === 1 ? (
              <AcademicInformationStep disabled={busy} />
            ) : step === 2 ? (
              <InterestsGoalsStep disabled={busy} />
            ) : (
              <AccountPreferencesStep disabled={busy} />
            )}
          </div>
          {error && <AuthNotice variant="error">{error}</AuthNotice>}
          <div className={s.navigation}>
            {step > 0 ? (
              <button
                type="button"
                className={s.secondary}
                disabled={busy}
                onClick={() => {
                  setStep(step - 1);
                  setError('');
                }}
              >
                <ArrowLeft size={16} aria-hidden="true" /> Back
              </button>
            ) : (
              <span className={s.navigationNote}>
                <LockKeyhole size={13} aria-hidden="true" />
                Your details stay private
              </span>
            )}
            <SubmitButton
              fullWidth={false}
              busy={busy}
              disabled={step === 3 && ((!configured && !preview) || retryAt > 0)}
            >
              {busy
                ? step === 3
                  ? preview
                    ? 'Completing preview…'
                    : 'Creating your account…'
                  : 'Checking details…'
                : step === 3
                  ? 'Create My Account'
                  : 'Continue'}
            </SubmitButton>
          </div>
        </form>
      </FormProvider>
      <p className={s.switch}>
        Already have an account? <Link href="/login">Sign in</Link>
      </p>
    </div>
  );
}
