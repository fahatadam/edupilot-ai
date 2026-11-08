import { z } from 'zod';

export const optionalWebUrl = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => {
    if (!value) return true;
    try {
      const url = new URL(value);
      return url.protocol === 'https:' || url.protocol === 'http:';
    } catch {
      return false;
    }
  }, 'Enter a full http or https URL, or leave this field empty.');

export const profileSchema = z
  .object({
    firstName: z.string().trim().min(1, 'Enter your first name.').max(80),
    middleName: z.string().trim().max(80),
    lastName: z.string().trim().min(1, 'Enter your last name.').max(80),
    email: z.email('Enter a valid email address.').max(254),
    phone: z
      .string()
      .trim()
      .max(32)
      .refine(
        (value) =>
          !value ||
          (/^[+\d ()-]+$/.test(value) &&
            value.replace(/\D/g, '').length >= 7 &&
            value.replace(/\D/g, '').length <= 15),
        'Enter a valid phone number, or leave it empty.',
      ),
    country: z.string().trim().min(1, 'Enter your country.').max(100),
    location: z.string().trim().max(120),
    university: z.string().trim().min(1, 'Enter your institution.').max(180),
    faculty: z.string().trim().min(1, 'Enter your faculty.').max(150),
    department: z.string().trim().min(1, 'Enter your department.').max(150),
    programme: z.string().trim().min(1, 'Enter your programme.').max(100),
    academicLevel: z.string().trim().min(1, 'Enter your academic level.').max(60),
    admissionYear: z.number().int().min(1980, 'Enter a valid admission year.').max(2100),
    graduationYear: z.number().int().min(1980, 'Enter a valid graduation year.').max(2100),
    ambitions: z.string().trim().max(1000),
    learningStyle: z.string().max(120),
  })
  .refine((value) => value.graduationYear >= value.admissionYear, {
    path: ['graduationYear'],
    message: 'Graduation year must be on or after admission year.',
  });

export const projectSchema = z.object({
  title: z.string().trim().min(2, 'Enter a project name with at least 2 characters.').max(120),
  description: z
    .string()
    .trim()
    .min(10, 'Describe your project in at least 10 characters.')
    .max(2000),
  technologies: z.string().trim().max(500),
  githubUrl: optionalWebUrl,
  liveUrl: optionalWebUrl,
});
export const introductionSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name.').max(180),
  headline: z.string().trim().min(2, 'Enter a professional headline.').max(180),
  biography: z.string().trim().max(2000),
  location: z.string().trim().max(120),
});
export const educationSchema = z.object({
  institution: z.string().trim().min(2, 'Enter an institution name.').max(180),
  degree: z.string().trim().min(2, 'Enter a degree or programme.').max(120),
  department: z.string().trim().min(2, 'Enter your department.').max(150),
  academicLevel: z.string().trim().min(1, 'Enter an academic level.').max(60),
  graduationYear: z.coerce.number().int().min(1980).max(2100),
});
export const skillSchema = z.object({
  name: z.string().trim().min(2, 'Enter a skill name.').max(100),
  category: z.enum(['Technical', 'Digital', 'Research', 'Professional']),
  proficiency: z.enum(['Beginner', 'Intermediate', 'Advanced']),
});
export const certificationSchema = z.object({
  title: z.string().trim().min(2, 'Enter a certificate title.').max(180),
  organisation: z.string().trim().min(2, 'Enter the issuing organisation.').max(180),
  issueDate: z.iso.date('Choose a valid issue date.'),
  credentialUrl: optionalWebUrl,
});
export const experienceSchema = z
  .object({
    position: z.string().trim().min(2, 'Enter a position.').max(120),
    organisation: z.string().trim().min(2, 'Enter an organisation.').max(180),
    description: z.string().trim().min(10, 'Include at least 10 characters.').max(2000),
    startDate: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Choose a start month.'),
    endDate: z
      .string()
      .refine(
        (value) => !value || /^\d{4}-(0[1-9]|1[0-2])$/.test(value),
        'Choose a valid end month.',
      ),
  })
  .refine((value) => !value.endDate || value.endDate >= value.startDate, {
    path: ['endDate'],
    message: 'End date must be on or after the start date.',
  });
export const socialLinksSchema = z.object({
  linkedin: optionalWebUrl,
  github: optionalWebUrl,
  website: optionalWebUrl,
});
export const supportSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name.').max(120),
  email: z.email('Enter a valid email address.'),
  topic: z.string().min(1, 'Select a topic.'),
  message: z.string().trim().min(15, 'Please include at least 15 characters.').max(2000),
});
export const chatSchema = z
  .string()
  .trim()
  .min(1, 'Write a message first.')
  .max(4000, 'Keep your message under 4,000 characters.');
