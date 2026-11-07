import type {
  AiConversation,
  AiMessage,
  AiReply,
  Course,
  DashboardData,
  PortfolioItem,
  StudentProfile,
  CatalogueItem,
  Programme,
} from '@edupilot/types';
import { z } from 'zod';
import {
  studentProfileResponseSchema,
  catalogueResponseSchema,
  courseResponseSchema,
  portfolioItemResponseSchema,
  aiConversationResponseSchema,
  aiMessageResponseSchema,
  aiReplyResponseSchema,
  dashboardResponseSchema,
  enrolledResponseSchema,
  deletedResponseSchema,
} from '@edupilot/validators';

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}
export class ApiClient {
  constructor(
    private baseUrl: string,
    private token: () => Promise<string | null>,
  ) {}
  request<T>(path: string, options: RequestInit, schema: z.ZodType<T>): Promise<T>;
  request(path: string, options?: RequestInit): Promise<unknown>;
  async request<T>(
    path: string,
    options: RequestInit = {},
    schema?: z.ZodType<T>,
  ): Promise<unknown> {
    const token = await this.token();
    const headers = new Headers(options.headers);
    headers.set('Content-Type', 'application/json');
    if (token) headers.set('Authorization', `Bearer ${token}`);
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl.replace(/\/$/, '')}${path}`, {
        ...options,
        headers,
        signal: options.signal ?? AbortSignal.timeout(65000),
        cache: 'no-store',
      });
    } catch {
      throw new ApiError(
        0,
        'NETWORK_ERROR',
        'Unable to reach EduPilot. Check your connection and try again.',
      );
    }
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const error = body && typeof body === 'object' && 'error' in body ? body.error : null;
      const detail = error && typeof error === 'object' ? (error as Record<string, unknown>) : {};
      throw new ApiError(
        response.status,
        typeof detail.code === 'string' ? detail.code : 'REQUEST_FAILED',
        typeof detail.message === 'string' ? detail.message : 'The request could not be completed.',
        typeof detail.requestId === 'string' ? detail.requestId : undefined,
      );
    }
    if (schema) {
      const result = schema.safeParse(body);
      if (!result.success)
        throw new ApiError(
          response.status,
          'INVALID_RESPONSE',
          'EduPilot returned an unexpected response. Please try again.',
          response.headers.get('X-Request-Id') ?? undefined,
        );
      return result.data;
    }
    return body;
  }
  profile = () => this.request<StudentProfile>('/v1/students/me', {}, studentProfileResponseSchema);
  saveProfile = (data: Omit<StudentProfile, 'id' | 'onboarding_completed'>, onboarding = false) =>
    this.request<StudentProfile>(
      `/v1/students/me${onboarding ? '/onboarding' : ''}`,
      { method: 'PATCH', body: JSON.stringify(data) },
      studentProfileResponseSchema,
    );
  dashboard = () =>
    this.request<DashboardData>('/v1/students/me/dashboard', {}, dashboardResponseSchema);
  catalogue = () =>
    this.request<{ universities: CatalogueItem[]; programmes: Programme[] }>(
      '/v1/catalogue',
      {},
      catalogueResponseSchema,
    );
  courses = () => this.request<Course[]>('/v1/academy/courses', {}, z.array(courseResponseSchema));
  enroll = (id: string) =>
    this.request<{ enrolled: true }>(
      `/v1/academy/courses/${id}/enroll`,
      { method: 'POST' },
      enrolledResponseSchema,
    );
  portfolio = () =>
    this.request<PortfolioItem[]>('/v1/portfolio', {}, z.array(portfolioItemResponseSchema));
  createPortfolio = (data: Omit<PortfolioItem, 'id' | 'created_at'>) =>
    this.request<PortfolioItem>(
      '/v1/portfolio',
      { method: 'POST', body: JSON.stringify(data) },
      portfolioItemResponseSchema,
    );
  deletePortfolio = (id: string) =>
    this.request<{ deleted: true }>(
      `/v1/portfolio/${id}`,
      { method: 'DELETE' },
      deletedResponseSchema,
    );
  conversations = (agent: string) =>
    this.request<AiConversation[]>(
      `/v1/ai/conversations?agent=${encodeURIComponent(agent)}`,
      {},
      z.array(aiConversationResponseSchema),
    );
  messages = (id: string) =>
    this.request<AiMessage[]>(
      `/v1/ai/conversations/${id}/messages`,
      {},
      z.array(aiMessageResponseSchema),
    );
  ask = (data: { agent: 'edututor' | 'mentor'; message: string; conversationId?: string }) =>
    this.request<AiReply>(
      '/v1/ai/messages',
      { method: 'POST', body: JSON.stringify(data) },
      aiReplyResponseSchema,
    );
}
