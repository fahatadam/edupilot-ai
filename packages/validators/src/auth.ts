import { z } from 'zod';

export const passwordRules = [
  { id: 'length', label: 'At least 8 characters', test: (value: string) => value.length >= 8 },
  { id: 'upper', label: 'One uppercase letter', test: (value: string) => /[A-Z]/.test(value) },
  { id: 'lower', label: 'One lowercase letter', test: (value: string) => /[a-z]/.test(value) },
  { id: 'number', label: 'One number', test: (value: string) => /[0-9]/.test(value) },
  {
    id: 'symbol',
    label: 'One special character',
    test: (value: string) => /[^A-Za-z0-9\s]/.test(value),
  },
] as const;
export const password = z
  .string()
  .max(128, 'Use no more than 128 characters.')
  .superRefine((value, context) => {
    for (const rule of passwordRules)
      if (!rule.test(value)) context.addIssue({ code: 'custom', message: rule.label + '.' });
  });
export const emailSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(
      z
        .email({ error: 'Enter a valid email address.' })
        .max(254, 'Use no more than 254 characters.'),
    ),
});
export const personalInformationSchema = emailSchema
  .extend({
    firstName: z.string().trim().min(1, 'Enter your first name.').max(50),
    lastName: z.string().trim().min(1, 'Enter your last name.').max(50),
    middleName: z.string().trim().max(40).optional(),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[\d\s()-]{7,24}$/, 'Enter a valid phone number.')
      .refine((value) => {
        const count = value.replace(/\D/g, '').length;
        return count >= 7 && count <= 15;
      }, 'Use 7–15 digits, including your country code where needed.'),
    password,
    confirmPassword: z.string().min(1, 'Confirm your password.'),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Your passwords do not match.',
  })
  .refine(
    (value) =>
      [value.firstName, value.middleName, value.lastName].filter(Boolean).join(' ').length <= 120,
    { path: ['lastName'], message: 'Use no more than 120 characters for your full name.' },
  );
export const degreeOptions = [
  "Bachelor's Degree",
  'HND',
  'Diploma',
  "Master's Degree",
  'PhD',
  'Other',
] as const;
export const academicLevels = [
  '100',
  '200',
  '300',
  '400',
  '500',
  '600',
  'Postgraduate',
  'Other',
] as const;
export const interestOptions = [
  'Artificial Intelligence',
  'Software Engineering',
  'Web Development',
  'Mobile App Development',
  'Data Science',
  'Cybersecurity',
  'Cloud Computing',
  'Blockchain and Web3',
  'UI/UX Design',
  'Business and Entrepreneurship',
  'Research and Innovation',
  'Digital Marketing',
  'Other',
] as const;
export const developmentGoals = [
  'Improve academic performance',
  'Understand difficult subjects',
  'Conduct better research',
  'Learn practical technical skills',
  'Build real-world projects',
  'Prepare for internships',
  'Build a professional portfolio',
  'Prepare for employment',
  'Discover scholarships and opportunities',
  'Develop a career roadmap',
] as const;
export const academicInformationSchema = z
  .object({
    country: z.string().trim().min(2, 'Enter your country.').max(80),
    institution: z.string().trim().min(2, 'Enter your institution.').max(200),
    faculty: z.string().trim().min(2, 'Enter your faculty or school.').max(200),
    department: z.string().trim().min(2, 'Enter your department or course of study.').max(200),
    degree: z.enum(degreeOptions, { error: 'Select your degree or programme.' }),
    degreeOther: z.string().trim().max(100).optional(),
    level: z.enum(academicLevels, { error: 'Select your current academic level.' }),
    levelOther: z.string().trim().max(100).optional(),
    graduationYear: z
      .string()
      .regex(/^\d{4}$/, 'Enter a four-digit graduation year.')
      .refine((value) => {
        const year = Number(value);
        return year >= new Date().getUTCFullYear() && year <= new Date().getUTCFullYear() + 20;
      }, 'Choose this year or a future year within the next 20 years.'),
  })
  .superRefine((value, context) => {
    if (value.degree === 'Other' && (value.degreeOther?.trim().length ?? 0) < 2)
      context.addIssue({
        code: 'custom',
        path: ['degreeOther'],
        message: 'Enter your degree or programme (at least 2 characters).',
      });
    if (value.level === 'Other' && (value.levelOther?.trim().length ?? 0) < 2)
      context.addIssue({
        code: 'custom',
        path: ['levelOther'],
        message: 'Enter your academic level (at least 2 characters).',
      });
  });
export const interestsGoalsSchema = z
  .object({
    interests: z
      .array(z.enum(interestOptions))
      .max(13)
      .refine((items) => new Set(items).size === items.length, 'Select each interest once.')
      .optional(),
    otherInterest: z.string().trim().max(100).optional(),
    goals: z
      .array(z.enum(developmentGoals))
      .max(10)
      .refine((items) => new Set(items).size === items.length, 'Select each goal once.')
      .optional(),
    skillLevel: z.enum(['', 'beginner', 'intermediate', 'advanced']).optional(),
    learningStyle: z
      .enum(['', 'reading', 'video', 'projects', 'exercises', 'combination'])
      .optional(),
  })
  .refine(
    (value) =>
      !value.interests?.includes('Other') || (value.otherInterest?.trim().length ?? 0) >= 2,
    {
      path: ['otherInterest'],
      message: 'Tell us your other area of interest (at least 2 characters).',
    },
  );
export const POLICY_VERSION = 'pilot-2026-11-v1';
export const accountPreferencesSchema = z.object({
  displayName: z.string().trim().max(80).optional(),
  portfolioPreference: z.enum(['public', 'private', 'later']).optional(),
  acceptTerms: z.boolean().refine(Boolean, 'Read and accept the Terms of Service.'),
  acceptPrivacy: z.boolean().refine(Boolean, 'Read and acknowledge the Privacy Policy.'),
  marketingConsent: z.boolean().optional(),
});
export const registerSchema = z.intersection(
  z.intersection(personalInformationSchema, academicInformationSchema),
  z.intersection(interestsGoalsSchema, accountPreferencesSchema),
);
export type RegistrationInput = z.infer<typeof registerSchema>;
export const resetPasswordSchema = z
  .object({ password, confirmPassword: z.string().min(1, 'Confirm your new password.') })
  .refine((value) => value.password === value.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Your passwords do not match.',
  });

/** Non-credential signup payload consumed by the database bootstrap trigger. */
export function registrationDetails(value: RegistrationInput) {
  const interests: string[] = (value.interests ?? []).filter((item) => item !== 'Other');
  if (
    value.interests?.includes('Other') &&
    value.otherInterest &&
    !interests.includes(value.otherInterest)
  )
    interests.push(value.otherInterest);
  return {
    first_name: value.firstName,
    last_name: value.lastName,
    middle_name: value.middleName || null,
    phone: value.phone,
    country: value.country,
    institution: value.institution,
    faculty: value.faculty,
    department: value.department,
    degree: value.degree === 'Other' ? value.degreeOther : value.degree,
    academic_level: value.level === 'Other' ? value.levelOther : value.level,
    graduation_year: Number(value.graduationYear),
    interests,
    goals: value.goals ?? [],
    skill_level: value.skillLevel || null,
    learning_style: value.learningStyle || null,
    display_name: value.displayName || null,
    portfolio_preference: value.portfolioPreference ?? 'later',
    terms_accepted: value.acceptTerms,
    privacy_accepted: value.acceptPrivacy,
    marketing_consent: value.marketingConsent ?? false,
    policy_version: POLICY_VERSION,
  };
}
