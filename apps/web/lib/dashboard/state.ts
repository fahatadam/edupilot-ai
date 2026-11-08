import type {
  DashboardState,
  Student,
  Portfolio,
  AccountPreferences,
  Conversation,
  ChatMessage,
  Activity,
} from '@/types/dashboard';
import { mockStudent, mockPreferences } from '@/data/mockStudent';
import { mockPortfolio } from '@/data/mockProjects';
import { mockCourses, mockEnrollments } from '@/data/mockCourses';
import { mockActivities } from '@/data/mockActivities';
import { mockNotifications } from '@/data/mockNotifications';
import { mockRoadmap } from '@/data/mockRoadmap';
import { mockConversations } from '@/data/mockConversations';

export function initialDashboardState(): DashboardState {
  return structuredClone({
    student: mockStudent,
    portfolio: mockPortfolio,
    enrollments: mockEnrollments,
    activities: mockActivities,
    notifications: mockNotifications,
    roadmap: mockRoadmap,
    conversations: mockConversations,
    notes: {},
    preferences: mockPreferences,
  });
}

export type DashboardAction =
  | { type: 'reset' }
  | { type: 'student'; value: Student }
  | { type: 'portfolio'; value: Portfolio }
  | { type: 'preferences'; value: AccountPreferences }
  | { type: 'enroll'; courseId: string; timestamp: string }
  | { type: 'lesson'; courseId: string; lessonId: string; complete: boolean; timestamp: string }
  | { type: 'notes'; lessonId: string; value: string }
  | { type: 'notification-read'; id?: string }
  | { type: 'notification-delete'; id: string }
  | { type: 'roadmap-complete'; id: string }
  | { type: 'conversation-create'; value: Conversation }
  | { type: 'conversation-delete'; id: string }
  | { type: 'message'; conversationId: string; value: ChatMessage }
  | { type: 'message-replace'; conversationId: string; messageId: string; value: ChatMessage }
  | { type: 'activity'; value: Activity };

export function dashboardReducer(state: DashboardState, action: DashboardAction): DashboardState {
  switch (action.type) {
    case 'reset':
      return initialDashboardState();
    case 'student':
      return { ...state, student: action.value };
    case 'portfolio':
      return { ...state, portfolio: action.value };
    case 'preferences':
      return { ...state, preferences: action.value };
    case 'enroll': {
      if (
        !mockCourses.some((course) => course.id === action.courseId) ||
        state.enrollments.some((item) => item.courseId === action.courseId)
      )
        return state;
      return {
        ...state,
        enrollments: [
          ...state.enrollments,
          { courseId: action.courseId, completedLessonIds: [], lastAccessed: action.timestamp },
        ],
      };
    }
    case 'lesson': {
      if (
        !mockCourses
          .find((course) => course.id === action.courseId)
          ?.lessons.some((lesson) => lesson.id === action.lessonId)
      )
        return state;
      return {
        ...state,
        enrollments: state.enrollments.map((item) =>
          item.courseId !== action.courseId
            ? item
            : {
                ...item,
                lastAccessed: action.timestamp,
                completedLessonIds: action.complete
                  ? [...new Set([...item.completedLessonIds, action.lessonId])]
                  : item.completedLessonIds.filter((id) => id !== action.lessonId),
              },
        ),
      };
    }
    case 'notes':
      return { ...state, notes: { ...state.notes, [action.lessonId]: action.value } };
    case 'notification-read':
      return {
        ...state,
        notifications: state.notifications.map((item) =>
          !action.id || item.id === action.id ? { ...item, read: true } : item,
        ),
      };
    case 'notification-delete':
      return {
        ...state,
        notifications: state.notifications.filter((item) => item.id !== action.id),
      };
    case 'roadmap-complete': {
      const current = state.roadmap.find((item) => !item.completed);
      if (current?.id !== action.id) return state;
      return {
        ...state,
        roadmap: state.roadmap.map((item) =>
          item.id === action.id ? { ...item, completed: true } : item,
        ),
      };
    }
    case 'conversation-create':
      return state.conversations.some((item) => item.id === action.value.id)
        ? state
        : { ...state, conversations: [action.value, ...state.conversations] };
    case 'conversation-delete':
      return {
        ...state,
        conversations: state.conversations.filter((item) => item.id !== action.id),
      };
    case 'message':
      return {
        ...state,
        conversations: state.conversations.map((item) =>
          item.id === action.conversationId
            ? {
                ...item,
                title:
                  item.messages.length === 0 && action.value.role === 'user'
                    ? action.value.content.slice(0, 48)
                    : item.title,
                updatedAt: action.value.createdAt,
                messages: [...item.messages, action.value],
              }
            : item,
        ),
      };
    case 'message-replace':
      return {
        ...state,
        conversations: state.conversations.map((item) =>
          item.id === action.conversationId
            ? {
                ...item,
                messages: item.messages.map((message) =>
                  message.id === action.messageId ? action.value : message,
                ),
              }
            : item,
        ),
      };
    case 'activity':
      return { ...state, activities: [action.value, ...state.activities] };
  }
}

export function studentFullName(student: Student) {
  return [student.firstName, student.middleName, student.lastName].filter(Boolean).join(' ');
}

export function profileCompleteness(student: Student) {
  const fields = [
    student.firstName,
    student.lastName,
    student.email,
    student.phone,
    student.country,
    student.avatar,
    student.university,
    student.faculty,
    student.department,
    student.programme,
    student.academicLevel,
    student.admissionYear,
    student.graduationYear,
    student.interests.length,
    student.ambitions,
    student.goals.length,
    student.learningStyle,
  ];
  return Math.round((fields.filter(Boolean).length / fields.length) * 100);
}

export function portfolioCompleteness(portfolio: Portfolio) {
  const sections = [
    portfolio.fullName.trim(),
    portfolio.headline.trim(),
    portfolio.biography.trim(),
    portfolio.avatar,
    portfolio.location.trim(),
    portfolio.education.length,
    portfolio.skills.length,
    portfolio.projects.length,
    portfolio.certifications.length,
    portfolio.experience.length,
    Object.values(portfolio.socialLinks).some(Boolean),
  ];
  return Math.round((sections.filter(Boolean).length / sections.length) * 100);
}

export function courseProgress(courseId: string, state: Pick<DashboardState, 'enrollments'>) {
  const course = mockCourses.find((item) => item.id === courseId);
  const enrollment = state.enrollments.find((item) => item.courseId === courseId);
  if (!course || !enrollment) return 0;
  const complete = course.lessons.filter((lesson) =>
    enrollment.completedLessonIds.includes(lesson.id),
  ).length;
  return Math.round((complete / course.lessons.length) * 100);
}

export function nextLessonId(courseId: string, state: Pick<DashboardState, 'enrollments'>) {
  const course = mockCourses.find((item) => item.id === courseId);
  const completed =
    state.enrollments.find((item) => item.courseId === courseId)?.completedLessonIds ?? [];
  return (
    course?.lessons.find((lesson) => !completed.includes(lesson.id))?.id ?? course?.lessons[0]?.id
  );
}

export function displayDate(
  iso: string,
  preferences?: Pick<AccountPreferences, 'timeZone' | 'dateFormat'>,
) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  const timeZone = preferences?.timeZone ?? 'Africa/Lagos';
  const format = preferences?.dateFormat ?? 'long';
  return new Intl.DateTimeFormat(format === 'month-first' ? 'en-US' : 'en-GB', {
    timeZone,
    day: format === 'long' ? 'numeric' : '2-digit',
    month: format === 'long' ? 'short' : '2-digit',
    year: 'numeric',
  }).format(date);
}
