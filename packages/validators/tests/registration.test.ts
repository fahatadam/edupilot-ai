import { describe, expect, it } from 'vitest';
import {
  registerSchema,
  registrationDetails,
  resetPasswordSchema,
  password,
  accountPreferencesSchema,
  academicInformationSchema,
} from '../src/index';

export const registrationFixture = {
  firstName: 'Amina',
  lastName: 'Yusuf',
  middleName: '',
  email: 'amina@example.test',
  phone: '+234 801 234 5678',
  password: 'FixtureStrong1!',
  confirmPassword: 'FixtureStrong1!',
  country: 'Nigeria',
  institution: 'Federal University Dutse',
  faculty: 'Science',
  department: 'Computer Science',
  degree: "Bachelor's Degree" as const,
  degreeOther: '',
  level: '200' as const,
  levelOther: '',
  graduationYear: String(new Date().getUTCFullYear() + 3),
  interests: [] as ('Artificial Intelligence' | 'Other')[],
  otherInterest: '',
  goals: [] as 'Build real-world projects'[],
  skillLevel: '' as const,
  learningStyle: '' as const,
  displayName: '',
  portfolioPreference: 'later' as const,
  acceptTerms: true,
  acceptPrivacy: true,
  marketingConsent: false,
};
describe('Shared registration and password contracts', () => {
  it('allows optional personalisation and marketing fields to be omitted from an account request', () => {
    const minimal: Record<string, unknown> = { ...registrationFixture };
    for (const field of [
      'middleName',
      'displayName',
      'interests',
      'otherInterest',
      'goals',
      'skillLevel',
      'learningStyle',
      'portfolioPreference',
      'marketingConsent',
    ])
      delete minimal[field];
    const details = registrationDetails(registerSchema.parse(minimal));
    expect(details.interests).toEqual([]);
    expect(details.goals).toEqual([]);
    expect(details.marketing_consent).toBe(false);
    expect(details.portfolio_preference).toBe('later');
  });
  it('accepts every essential field with genuinely empty optional selections', () => {
    expect(registerSchema.safeParse(registrationFixture).success).toBe(true);
    expect(
      registerSchema.safeParse({
        ...registrationFixture,
        middleName: undefined,
        displayName: undefined,
        otherInterest: undefined,
        degreeOther: undefined,
        levelOther: undefined,
      }).success,
    ).toBe(true);
  });
  it.each([
    'firstName',
    'lastName',
    'email',
    'phone',
    'password',
    'confirmPassword',
    'country',
    'institution',
    'faculty',
    'department',
    'degree',
    'level',
    'graduationYear',
  ])('rejects missing essential %s', (field) => {
    expect(registerSchema.safeParse({ ...registrationFixture, [field]: '' }).success).toBe(false);
  });
  it.each([
    'short',
    'lowercase1!',
    'UPPERCASE1!',
    'NoNumbersHere!',
    'NoSymbolsHere1',
    'NoSymbolsHere1 ',
  ])('rejects passwords missing a requirement: %s', (value) => {
    expect(password.safeParse(value).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ password: value, confirmPassword: value }).success).toBe(
      false,
    );
  });
  it('preserves password whitespace, enforces all rules, and checks confirmation', () => {
    expect(password.parse(' Strong1! ')).toBe(' Strong1! ');
    expect(
      registerSchema.safeParse({ ...registrationFixture, confirmPassword: 'Different1!' }).success,
    ).toBe(false);
    expect(
      resetPasswordSchema.safeParse({ password: 'Strong1!', confirmPassword: 'Strong2!' }).success,
    ).toBe(false);
  });
  it('accepts custom institutions and programmes without requiring catalogue membership', () => {
    expect(
      academicInformationSchema.safeParse({
        ...registrationFixture,
        country: 'Japan',
        institution: 'Student-entered International University',
        department: 'Environmental Studies',
        degree: 'Other',
        degreeOther: 'Professional Certificate',
        level: 'Other',
        levelOther: 'Year seven',
      }).success,
    ).toBe(true);
    expect(
      academicInformationSchema.safeParse({
        ...registrationFixture,
        degree: 'Other',
        degreeOther: '',
      }).success,
    ).toBe(false);
    expect(
      academicInformationSchema.safeParse({
        ...registrationFixture,
        level: 'Other',
        levelOther: '',
      }).success,
    ).toBe(false);
  });
  it('requires custom interests only when Other is selected and rejects duplicates', () => {
    expect(
      registerSchema.safeParse({ ...registrationFixture, interests: ['Other'], otherInterest: '' })
        .success,
    ).toBe(false);
    expect(
      registerSchema.safeParse({
        ...registrationFixture,
        interests: ['Other'],
        otherInterest: 'Robotics',
      }).success,
    ).toBe(true);
    expect(
      registerSchema.safeParse({
        ...registrationFixture,
        interests: ['Artificial Intelligence', 'Artificial Intelligence'],
      }).success,
    ).toBe(false);
  });
  it('requires both agreements while keeping marketing and public visibility opt-in', () => {
    for (const field of ['acceptTerms', 'acceptPrivacy'])
      expect(
        accountPreferencesSchema.safeParse({ ...registrationFixture, [field]: false }).success,
      ).toBe(false);
    const parsed = accountPreferencesSchema.parse(registrationFixture);
    expect(parsed.marketingConsent).toBe(false);
    expect(parsed.portfolioPreference).toBe('later');
  });
  it('normalizes emails and produces only non-credential bootstrap data', () => {
    const value = registerSchema.parse({
      ...registrationFixture,
      email: '  AMINA@EXAMPLE.TEST  ',
      firstName: ' Amina ',
    });
    expect(value.email).toBe('amina@example.test');
    const details = registrationDetails(value);
    expect(details.first_name).toBe('Amina');
    expect(details).not.toHaveProperty('password');
    expect(details).not.toHaveProperty('confirmPassword');
    expect(details).not.toHaveProperty('email');
    expect(details.marketing_consent).toBe(false);
  });
});
