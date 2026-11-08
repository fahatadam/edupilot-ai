import type { Agent, ChatMessage, Conversation } from '@/types/dashboard';

export const tutorPrompts = [
  'Explain a difficult topic',
  'Summarise my lecture notes',
  'Generate examination questions',
  'Create flashcards',
  'Explain programming concepts',
  'Help me solve a problem step by step',
];
export const mentorPrompts = [
  'What career paths suit my degree?',
  'Which skills should I develop?',
  'Help me create a career roadmap',
  'How can I improve my academic performance?',
  'What projects should I build?',
];

export const mockConversations: Conversation[] = [
  {
    id: 'chat-recursion',
    agent: 'edututor',
    title: 'Understanding recursion',
    updatedAt: '2026-11-07T16:00:00Z',
    messages: [
      {
        id: 'recursion-user',
        role: 'user',
        content: 'Can you help me understand recursion?',
        createdAt: '2026-11-07T16:00:00Z',
      },
      {
        id: 'recursion-demo',
        role: 'assistant',
        content:
          'Recursion is a way to solve a problem by solving a smaller version of the same problem. A base case stops the process. Imagine opening nested boxes: each box contains a smaller box, until you reach an empty one.\n\nIn a program, check the base case first, then make a recursive call with a smaller input. This prepared example illustrates response formatting; it was not generated for your question.',
        code: 'def factorial(n):\n    if n <= 1:\n        return 1\n    return n * factorial(n - 1)',
        reference: {
          title: 'Python tutorial: defining functions',
          url: 'https://docs.python.org/3/tutorial/controlflow.html#defining-functions',
        },
        createdAt: '2026-11-07T16:00:01Z',
      },
    ],
  },
  {
    id: 'chat-study',
    agent: 'edututor',
    title: 'Planning a study session',
    updatedAt: '2026-11-06T10:00:00Z',
    messages: [
      {
        id: 'study-demo',
        role: 'assistant',
        content:
          'Try a focused study block: choose one topic, review an example, solve a small exercise, and write down one unanswered question. This is a prepared demonstration, not an AI assessment or a personalised learning plan.',
        createdAt: '2026-11-06T10:00:00Z',
      },
    ],
  },
  {
    id: 'chat-mentor',
    agent: 'mentor',
    title: 'My software development direction',
    updatedAt: '2026-11-05T11:00:00Z',
    messages: [
      {
        id: 'mentor-demo',
        role: 'assistant',
        content:
          'A sample software-development path could begin with programming fundamentals, move to a small web project, and finish with a clear portfolio description. Your interests and circumstances should guide the actual plan. This example is not a suitability assessment.',
        createdAt: '2026-11-05T11:00:00Z',
      },
    ],
  },
];

/** Returns authored examples only. Never invokes a model or processes attachments. */
export function demonstrationResponse(
  agent: Agent,
  prompt: string,
): Omit<ChatMessage, 'id' | 'createdAt'> {
  if (agent === 'mentor')
    return {
      role: 'assistant',
      content:
        'Here is a prepared example of a development plan:\n\n1. Reflect on one subject or project you enjoy.\n2. Choose one practical skill to explore this month.\n3. Build a small project that uses that skill.\n4. Record your process and reflect on what you learned.\n\nYou can explore the sample roadmap below. This response is a static interface demonstration; it does not assess your career suitability or analyse your profile.',
    };
  const text = prompt.toLowerCase();
  if (text.includes('program') || text.includes('code') || text.includes('recurs'))
    return {
      role: 'assistant',
      content:
        'Prepared programming example: a function takes an input, performs a task and can return a result. This small Python function returns a greeting. Notice how the parameter is separate from the value passed in.\n\nTry changing the name and predicting the output. This authored example is shown to demonstrate code presentation; no AI model answered your message.',
      code: 'def greet(name):\n    return f"Hello, {name}!"\n\nprint(greet("Student"))',
      reference: {
        title: 'Python tutorial: defining functions',
        url: 'https://docs.python.org/3/tutorial/controlflow.html#defining-functions',
      },
    };
  if (text.includes('flash') || text.includes('question') || text.includes('exam'))
    return {
      role: 'assistant',
      content:
        'Prepared practice-card example:\n\nQuestion: What is a function parameter?\nAnswer: A named input defined by a function.\n\nQuestion: Why use a small example when learning a concept?\nAnswer: It makes assumptions and behaviour easier to inspect.\n\nThese cards are authored sample content. They were not generated from your course, notes or question.',
    };
  if (text.includes('note') || text.includes('summaris'))
    return {
      role: 'assistant',
      content:
        'Prepared note-taking example:\n\nMain idea → supporting explanation → worked example → open question.\n\nOrganise a topic under those four headings, then explain it in your own words. Attachments in this preview show filenames only; their contents are never uploaded, read or summarised. This is a static demonstration response.',
    };
  return {
    role: 'assistant',
    content:
      'Let’s explore a prepared example of learning step by step:\n\n1. Describe the concept in one sentence.\n2. Connect it to something familiar.\n3. Work through a small example.\n4. Explain your reasoning and identify what is still unclear.\n\nThis is authored demonstration content for the chat interface. It does not answer or analyse your specific question; real AI tutoring will be connected in a later phase.',
  };
}
