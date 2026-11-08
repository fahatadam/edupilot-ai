import { z } from 'zod';

export const uuid = z.uuid();
export const password = z.string().min(12, 'Use at least 12 characters.').max(128);
export const loginSchema = z.object({ email: z.email(), password: z.string().min(1) });
export const loginRequestSchema = loginSchema.extend({ rememberMe: z.boolean().optional() });
export const registerSchema = loginSchema.extend({
  password,
  fullName: z.string().trim().min(2).max(120),
});
export const profileSchema = z
  .object({
    full_name: z.string().trim().min(2).max(120),
    university_id: uuid.nullable(),
    programme_id: uuid.nullable(),
    study_level: z.number().int().min(100).max(900).nullable(),
    career_goal: z.string().trim().max(1000).nullable(),
  })
  .strict();
export const onboardingSchema = profileSchema.superRefine((profile, context) => {
  for (const field of ['university_id', 'programme_id', 'study_level'] as const) {
    if (profile[field] === null)
      context.addIssue({
        code: 'custom',
        path: [field],
        message: 'Select this field to complete your academic profile.',
      });
  }
});
export const portfolioSchema = z
  .object({
    title: z.string().trim().min(3).max(120),
    description: z.string().trim().min(10).max(3000),
    project_url: z
      .url()
      .max(2000)
      .refine((u) => /^https?:\/\//.test(u), 'Use an HTTP or HTTPS URL.')
      .nullable(),
    visibility: z.enum(['private', 'public']),
  })
  .strict();
export const aiRequestSchema = z
  .object({
    agent: z.enum(['edututor', 'mentor']),
    message: z.string().trim().min(1).max(8000),
    conversationId: uuid.optional(),
  })
  .strict();
export const internalAiRequestSchema = z
  .object({
    studentId: uuid,
    agent: z.enum(['edututor', 'mentor']),
    message: z.string().trim().min(1).max(8000),
    history: z
      .array(
        z
          .object({
            role: z.enum(['user', 'assistant']),
            content: z.string().trim().min(1).max(12000),
          })
          .strict(),
      )
      .max(20),
    context: z
      .object({
        studyLevel: z.number().int().min(100).max(900).nullable(),
        careerGoal: z.string().max(1000).nullable(),
      })
      .strict(),
  })
  .strict();
export const internalAiResponseSchema = z
  .object({
    content: z.string().trim().min(1).max(12000),
    provider: z.string().min(1),
    model: z.string().min(1),
  })
  .strict();

// Runtime contracts accompany TypeScript types at the HTTP boundary.
export const studentProfileResponseSchema = profileSchema.extend({
  id: uuid,
  onboarding_completed: z.boolean(),
});
export const catalogueItemSchema = z.object({ id: uuid, name: z.string().min(2).max(200) });
export const catalogueResponseSchema = z.object({
  universities: z.array(catalogueItemSchema),
  programmes: z.array(catalogueItemSchema.extend({ department_id: uuid, university_id: uuid })),
});
export const courseResponseSchema = z.object({
  id: uuid,
  title: z.string().min(3).max(200),
  description: z.string().max(5000),
  skill_level: z.enum(['beginner', 'intermediate', 'advanced']),
});
export const portfolioItemResponseSchema = portfolioSchema.extend({
  id: uuid,
  created_at: z.iso.datetime({ offset: true }),
});
export const aiMessageResponseSchema = z.object({
  id: uuid,
  role: z.enum(['user', 'assistant']),
  content: z.string().min(1).max(12000),
  created_at: z.iso.datetime({ offset: true }),
});
export const aiConversationResponseSchema = z.object({
  id: uuid,
  agent: z.enum(['edututor', 'mentor']),
  title: z.string().min(1).max(120),
  created_at: z.iso.datetime({ offset: true }),
});
export const aiReplyResponseSchema = z.object({
  conversationId: uuid,
  message: aiMessageResponseSchema,
});
export const dashboardResponseSchema = z.object({
  profile: studentProfileResponseSchema,
  enrolledCourses: z.number().int().nonnegative(),
  portfolioItems: z.number().int().nonnegative(),
  conversations: z.number().int().nonnegative(),
});
export const enrolledResponseSchema = z.object({ enrolled: z.literal(true) });
export const deletedResponseSchema = z.object({ deleted: z.literal(true) });
export const authResponseSchema = z.union([
  z.object({
    error: z.object({ code: z.string().min(1), message: z.string().min(1), requestId: uuid }),
  }),
  z.object({ message: z.string().min(1), redirect: z.enum(['/dashboard', '/login']).optional() }),
]);
export const uploadPolicy = {
  maxBytes: 10 * 1024 * 1024,
  mimeTypes: ['application/pdf', 'text/plain', 'text/csv'],
  extensions: ['pdf', 'txt', 'csv'],
} as const;
export function validateUpload(file: { name: string; type: string; size: number }): string | null {
  const extension = file.name.toLowerCase().split('.').pop();
  if (file.size === 0 || file.size > uploadPolicy.maxBytes)
    return 'Choose a non-empty file smaller than 10 MB.';
  if (
    !uploadPolicy.mimeTypes.some((type) => type === file.type) ||
    !uploadPolicy.extensions.some((ext) => ext === extension)
  )
    return 'Only PDF, TXT and CSV files are permitted.';
  return null;
}
