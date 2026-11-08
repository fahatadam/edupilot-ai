import { ApiError } from '@edupilot/api-client';
import type { AiConversation, AiMessage } from '@edupilot/types';
import {
  aiRequestSchema,
  onboardingSchema,
  portfolioSchema,
  profileSchema,
  uuid,
} from '@edupilot/validators';
import type { StudentApi } from '../student-api';
import { previewCatalogue, previewCourses, previewPortfolio, previewProfile } from './fixtures';

export type PreviewApi = StudentApi & {
  saveMessage: StudentApi['ask'];
  enrollments: () => Promise<string[]>;
};

/** Fresh, in-memory state for one mounted workspace; never fetches or uses browser storage. */
export function createPreviewApi(): PreviewApi {
  let profile = structuredClone(previewProfile);
  let portfolio = structuredClone(previewPortfolio);
  const enrolled = new Set<string>();
  const conversations: AiConversation[] = [];
  const messages = new Map<string, AiMessage[]>();
  const notFound = () =>
    new ApiError(404, 'PREVIEW_NOT_FOUND', 'This preview item is unavailable.');

  return {
    profile: async () => structuredClone(profile),
    saveProfile: async (input, onboarding = false) => {
      const data = (
        onboarding || profile.onboarding_completed ? onboardingSchema : profileSchema
      ).parse(input);
      const institution = previewCatalogue.universities.find(
        (item) => item.id === data.university_id,
      );
      const programme = previewCatalogue.programmes.find((item) => item.id === data.programme_id);
      if (
        (data.university_id && !institution) ||
        (data.programme_id && (!programme || programme.university_id !== data.university_id))
      )
        throw new ApiError(
          400,
          'INVALID_PREVIEW_PROFILE',
          'Choose a programme at your selected university.',
        );
      profile = {
        ...profile,
        ...data,
        onboarding_completed: profile.onboarding_completed || onboarding,
      };
      return structuredClone(profile);
    },
    dashboard: async () => ({
      profile: structuredClone(profile),
      enrolledCourses: enrolled.size,
      portfolioItems: portfolio.length,
      conversations: conversations.length,
    }),
    catalogue: async () => structuredClone(previewCatalogue),
    courses: async () => structuredClone(previewCourses),
    enrollments: async () => [...enrolled],
    enroll: async (id) => {
      uuid.parse(id);
      if (!previewCourses.some((course) => course.id === id)) throw notFound();
      enrolled.add(id);
      return { enrolled: true };
    },
    portfolio: async () => structuredClone(portfolio),
    createPortfolio: async (input) => {
      const data = portfolioSchema.parse(input);
      const item = { ...data, id: crypto.randomUUID(), created_at: new Date().toISOString() };
      portfolio = [item, ...portfolio];
      return structuredClone(item);
    },
    deletePortfolio: async (id) => {
      uuid.parse(id);
      if (!portfolio.some((item) => item.id === id)) throw notFound();
      portfolio = portfolio.filter((item) => item.id !== id);
      return { deleted: true };
    },
    conversations: async (agent) =>
      structuredClone(conversations.filter((item) => item.agent === agent)),
    messages: async (id) => {
      uuid.parse(id);
      if (!messages.has(id)) throw notFound();
      return structuredClone(messages.get(id)!);
    },
    ask: async () => {
      throw new ApiError(
        503,
        'AI_DISCONNECTED',
        'AI responses are unavailable in the frontend preview.',
      );
    },
    saveMessage: async (input) => {
      const data = aiRequestSchema.parse(input);
      let thread = conversations.find(
        (item) => item.id === data.conversationId && item.agent === data.agent,
      );
      if (data.conversationId && !thread) throw notFound();
      if (!thread) {
        thread = {
          id: crypto.randomUUID(),
          agent: data.agent,
          title: data.message.slice(0, 80),
          created_at: new Date().toISOString(),
        };
        conversations.unshift(thread);
        messages.set(thread.id, []);
      }
      const message: AiMessage = {
        id: crypto.randomUUID(),
        role: 'user',
        content: data.message,
        created_at: new Date().toISOString(),
      };
      messages.get(thread.id)!.push(message);
      return { conversationId: thread.id, message: structuredClone(message) };
    },
  };
}
