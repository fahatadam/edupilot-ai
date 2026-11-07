export type AgentId = 'edututor' | 'mentor';
export interface ApiErrorBody {
  error: { code: string; message: string; requestId: string };
}
export interface HealthResponse {
  status: 'ok';
  service: string;
}
export interface StudentProfile {
  id: string;
  full_name: string;
  university_id: string | null;
  programme_id: string | null;
  study_level: number | null;
  career_goal: string | null;
  onboarding_completed: boolean;
}
export interface CatalogueItem {
  id: string;
  name: string;
}
export interface Programme extends CatalogueItem {
  department_id: string;
  university_id: string;
}
export interface Course {
  id: string;
  title: string;
  description: string;
  skill_level: string;
}
export interface PortfolioItem {
  id: string;
  title: string;
  description: string;
  project_url: string | null;
  visibility: 'private' | 'public';
  created_at: string;
}
export interface AiMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}
export interface AiConversation {
  id: string;
  agent: AgentId;
  title: string;
  created_at: string;
}
export interface AiReply {
  conversationId: string;
  message: AiMessage;
}
export interface DashboardData {
  profile: StudentProfile;
  enrolledCourses: number;
  portfolioItems: number;
  conversations: number;
}
