import type { ApiClient } from '@edupilot/api-client';

/** Feature contract shared by the local preview and the existing session gateway. */
export type StudentApi = Pick<
  ApiClient,
  | 'profile'
  | 'saveProfile'
  | 'dashboard'
  | 'catalogue'
  | 'courses'
  | 'enroll'
  | 'portfolio'
  | 'createPortfolio'
  | 'deletePortfolio'
  | 'conversations'
  | 'messages'
  | 'ask'
>;
