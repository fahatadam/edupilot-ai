import type { ApiBodyOptions } from '@nestjs/swagger';
export const profileBody: ApiBodyOptions = {
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['full_name', 'university_id', 'programme_id', 'study_level', 'career_goal'],
    properties: {
      full_name: { type: 'string', minLength: 2, maxLength: 120 },
      university_id: { type: 'string', format: 'uuid', nullable: true },
      programme_id: { type: 'string', format: 'uuid', nullable: true },
      study_level: { type: 'integer', minimum: 100, maximum: 900, nullable: true },
      career_goal: { type: 'string', maxLength: 1000, nullable: true },
    },
  },
};
export const portfolioBody: ApiBodyOptions = {
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['title', 'description', 'project_url', 'visibility'],
    properties: {
      title: { type: 'string', minLength: 3, maxLength: 120 },
      description: { type: 'string', minLength: 10, maxLength: 3000 },
      project_url: { type: 'string', format: 'uri', nullable: true, maxLength: 2000 },
      visibility: { type: 'string', enum: ['private', 'public'] },
    },
  },
};
export const aiBody: ApiBodyOptions = {
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['agent', 'message'],
    properties: {
      agent: { type: 'string', enum: ['edututor', 'mentor'] },
      message: { type: 'string', minLength: 1, maxLength: 8000 },
      conversationId: { type: 'string', format: 'uuid' },
    },
  },
};
