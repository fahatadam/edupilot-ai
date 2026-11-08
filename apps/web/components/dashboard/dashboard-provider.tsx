'use client';

import {
  createContext,
  useContext,
  useEffect,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type {
  AccountPreferences,
  Agent,
  DashboardState,
  Portfolio,
  Student,
} from '@/types/dashboard';
import { dashboardReducer, initialDashboardState } from '@/lib/dashboard/state';
import { chatSchema } from '@/lib/dashboard/validation';
import { demonstrationResponse } from '@/data/mockConversations';

export interface ToastMessage {
  id: string;
  message: string;
  variant: 'success' | 'error' | 'info';
}
const identifier = () => globalThis.crypto.randomUUID();
const timestamp = () => new Date().toISOString();

interface DashboardWorkspace {
  state: DashboardState;
  revision: number;
  theme: 'light' | 'dark';
  toasts: ToastMessage[];
  busyConversations: string[];
  toast: (message: string, variant?: ToastMessage['variant']) => void;
  dismissToast: (id: string) => void;
  imagePreview: (file: File) => string | null;
  reset: () => void;
  updateStudent: (student: Student) => void;
  updatePortfolio: (portfolio: Portfolio) => void;
  updatePreferences: (preferences: AccountPreferences) => void;
  enroll: (courseId: string) => void;
  completeLesson: (courseId: string, lessonId: string, complete: boolean) => void;
  saveNotes: (lessonId: string, value: string) => void;
  readNotification: (id?: string) => void;
  deleteNotification: (id: string) => void;
  completeMilestone: (id: string) => void;
  createConversation: (agent: Agent) => string;
  deleteConversation: (id: string) => void;
  sendMessage: (id: string, agent: Agent, message: string, attachments: string[]) => boolean;
  regenerate: (id: string, agent: Agent, messageId: string, prompt: string) => void;
}

const DashboardContext = createContext<DashboardWorkspace | null>(null);

export function DashboardProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(dashboardReducer, undefined, initialDashboardState);
  const [revision, setRevision] = useState(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [busyConversations, setBusyConversations] = useState<string[]>([]);
  const [systemDark, setSystemDark] = useState(false);
  const chatTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const toastTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const locks = useRef(new Set<string>());
  const imageUrls = useRef(new Set<string>());

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const change = () => setSystemDark(media.matches);
    change();
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);

  useEffect(() => {
    const chats = chatTimers.current,
      notices = toastTimers.current,
      images = imageUrls.current;
    return () => {
      chats.forEach(clearTimeout);
      notices.forEach(clearTimeout);
      images.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  function dismissToast(id: string) {
    const timer = toastTimers.current.get(id);
    if (timer) clearTimeout(timer);
    toastTimers.current.delete(id);
    setToasts((items) => items.filter((item) => item.id !== id));
  }
  function toast(message: string, variant: ToastMessage['variant'] = 'success') {
    const id = identifier();
    setToasts((items) => [...items.slice(-3), { id, message, variant }]);
    toastTimers.current.set(
      id,
      setTimeout(() => dismissToast(id), 6000),
    );
  }
  function activity(
    title: string,
    category: 'Learning' | 'AI Assistance' | 'Projects' | 'Profile Updates',
    href: string,
  ) {
    dispatch({
      type: 'activity',
      value: {
        id: identifier(),
        title,
        category,
        href,
        createdAt: timestamp(),
        description:
          'Local demonstration interaction. No account record or completed workflow was created.',
      },
    });
  }
  function finishSimulation(id: string, callback: () => void) {
    chatTimers.current.set(
      id,
      setTimeout(() => {
        callback();
        locks.current.delete(id);
        chatTimers.current.delete(id);
        setBusyConversations((items) => items.filter((item) => item !== id));
      }, 850),
    );
  }
  const value: DashboardWorkspace = {
    state,
    revision,
    toasts,
    busyConversations,
    theme:
      state.preferences.theme === 'system'
        ? systemDark
          ? 'dark'
          : 'light'
        : state.preferences.theme,
    toast,
    dismissToast,
    imagePreview(file) {
      if (
        !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) ||
        file.size > 2 * 1024 * 1024
      ) {
        return null;
      }
      const url = URL.createObjectURL(file);
      imageUrls.current.add(url);
      return url;
    },
    reset() {
      imageUrls.current.forEach((url) => URL.revokeObjectURL(url));
      imageUrls.current.clear();
      chatTimers.current.forEach(clearTimeout);
      chatTimers.current.clear();
      locks.current.clear();
      toastTimers.current.forEach(clearTimeout);
      toastTimers.current.clear();
      setBusyConversations([]);
      setToasts([]);
      setRevision((number) => number + 1);
      dispatch({ type: 'reset' });
    },
    updateStudent(student) {
      dispatch({ type: 'student', value: student });
      activity('Edited your demonstration profile', 'Profile Updates', '/dashboard/profile');
      toast('Profile saved in this preview only. Changes reset on reload.');
    },
    updatePortfolio(portfolio) {
      dispatch({ type: 'portfolio', value: portfolio });
      activity('Updated your demonstration portfolio', 'Projects', '/dashboard/portfolio');
      toast('Portfolio updated locally. Nothing has been published.');
    },
    updatePreferences(preferences) {
      dispatch({ type: 'preferences', value: preferences });
    },
    enroll(courseId) {
      if (state.enrollments.some((item) => item.courseId === courseId)) return;
      dispatch({ type: 'enroll', courseId, timestamp: timestamp() });
      activity('Enrolled in a sample course', 'Learning', `/dashboard/academy/courses/${courseId}`);
      toast('Sample course added to your learning list. No real enrolment was created.');
    },
    completeLesson(courseId, lessonId, complete) {
      dispatch({ type: 'lesson', courseId, lessonId, complete, timestamp: timestamp() });
      if (complete)
        activity(
          'Marked a sample lesson complete',
          'Learning',
          `/dashboard/academy/courses/${courseId}`,
        );
      toast(
        complete
          ? 'Sample lesson marked complete in this preview.'
          : 'Sample lesson marked incomplete.',
      );
    },
    saveNotes(lessonId, value) {
      dispatch({ type: 'notes', lessonId, value });
      toast('Notes saved in memory for this preview.');
    },
    readNotification(id) {
      dispatch({ type: 'notification-read', id });
    },
    deleteNotification(id) {
      dispatch({ type: 'notification-delete', id });
      toast('Sample notification deleted.');
    },
    completeMilestone(id) {
      dispatch({ type: 'roadmap-complete', id });
      activity('Advanced the sample roadmap', 'AI Assistance', '/dashboard/mentor');
      toast('Demonstration milestone marked complete. This is not an assessment.');
    },
    createConversation(agent) {
      const id = identifier();
      dispatch({
        type: 'conversation-create',
        value: { id, agent, title: 'New conversation', updatedAt: timestamp(), messages: [] },
      });
      return id;
    },
    deleteConversation(id) {
      const timer = chatTimers.current.get(id);
      if (timer) clearTimeout(timer);
      chatTimers.current.delete(id);
      locks.current.delete(id);
      setBusyConversations((items) => items.filter((item) => item !== id));
      dispatch({ type: 'conversation-delete', id });
      toast('Demonstration conversation deleted.');
    },
    sendMessage(id, agent, message, attachments) {
      const parsed = chatSchema.safeParse(message);
      if (!parsed.success || locks.current.has(id)) return false;
      locks.current.add(id);
      setBusyConversations((items) => [...items, id]);
      dispatch({
        type: 'message',
        conversationId: id,
        value: {
          id: identifier(),
          role: 'user',
          content: parsed.data,
          attachmentNames: attachments,
          createdAt: timestamp(),
        },
      });
      finishSimulation(id, () => {
        dispatch({
          type: 'message',
          conversationId: id,
          value: {
            ...demonstrationResponse(agent, parsed.data),
            id: identifier(),
            createdAt: timestamp(),
          },
        });
      });
      return true;
    },
    regenerate(id, agent, messageId, prompt) {
      if (locks.current.has(id)) return;
      locks.current.add(id);
      setBusyConversations((items) => [...items, id]);
      finishSimulation(id, () => {
        dispatch({
          type: 'message-replace',
          conversationId: id,
          messageId,
          value: { ...demonstrationResponse(agent, prompt), id: messageId, createdAt: timestamp() },
        });
        toast('Prepared example replayed. No AI response was generated.', 'info');
      });
    },
  };
  return <DashboardContext.Provider value={value}>{children}</DashboardContext.Provider>;
}

export function useDashboard() {
  const context = useContext(DashboardContext);
  if (!context) throw new Error('Dashboard features require the local DashboardProvider.');
  return context;
}
