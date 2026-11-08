export const supportFaqs = [
  {
    question: 'How do I get started with EduPilot AI?',
    answer:
      'Explore the dashboard, review the example profile, then choose a sample course or tutoring demonstration. This frontend preview uses fictional data and needs no account.',
    category: 'Getting started',
  },
  {
    question: 'Are the EduTutor responses real AI answers?',
    answer:
      'No. Every response is an authored, clearly labelled demonstration. No AI provider is connected, and your message is not sent to a model.',
    category: 'EduTutor',
  },
  {
    question: 'What happens when I attach lecture notes?',
    answer:
      'The interface displays filenames and sizes only. It does not read the content, upload the file or summarise your notes.',
    category: 'EduTutor',
  },
  {
    question: 'Can I enrol in courses and complete lessons?',
    answer:
      'You can try local enrolment, read original sample lessons and mark them complete in the preview. No real enrolment, assessed achievement or certificate is created.',
    category: 'Academy',
  },
  {
    question: 'Will my profile and portfolio changes be saved?',
    answer:
      'Changes stay in React memory while you navigate the workspace. Reloading, leaving the workspace or resetting the preview restores the fictional examples.',
    category: 'Profile & portfolio',
  },
  {
    question: 'Is my public portfolio actually published?',
    answer:
      'No. The visibility switch changes the local layout preference only. Public publishing and enforceable privacy settings are part of a later phase.',
    category: 'Profile & portfolio',
  },
  {
    question: 'Do I need to study at Federal University Dutse?',
    answer:
      'No. FUD is the initial pilot example, but the profile fields accept other universities, faculties, departments and programmes.',
    category: 'Getting started',
  },
  {
    question: 'Are the opportunities and course ratings verified?',
    answer:
      'No. Opportunity cards, course ratings, instructors and historic activity are fictional demonstration data, labelled for design review. There are no real applications or verified listings here.',
    category: 'Getting started',
  },
  {
    question: 'Can I use a dark theme?',
    answer:
      'Yes. Open Settings, select Appearance and choose light, dark or system preference. The choice applies throughout the local dashboard until reload.',
    category: 'Settings',
  },
  {
    question: 'Does the Mentor assess which career is right for me?',
    answer:
      'No. The roadmap and career paths are illustrative examples. No suitability assessment or personalised recommendation service is connected.',
    category: 'Mentor',
  },
];

export const supportGuides = [
  {
    id: 'getting-started',
    title: 'Your first steps',
    subtitle: 'Find your way around the workspace.',
    steps: [
      'Review your sample academic profile and interests.',
      'Explore the four MVP tools from the dashboard.',
      'Try a local edit, then navigate back to see the change.',
    ],
    href: '/dashboard/profile',
    action: 'Review your profile',
  },
  {
    id: 'tutor',
    title: 'Explore EduTutor',
    subtitle: 'A workspace for your academic curiosity.',
    steps: [
      'Choose a suggested prompt or write a question.',
      'Send it to view an authored demonstration response.',
      'Try conversation history, copy and replay controls. Files are filename previews only.',
    ],
    href: '/dashboard/edututor',
    action: 'Open EduTutor',
  },
  {
    id: 'academy',
    title: 'Learn in the Academy',
    subtitle: 'Try a skill, lesson and practical exercise.',
    steps: [
      'Search or filter the original sample catalogue.',
      'Enrol locally and explore a short written lesson.',
      'Save a note and mark a sample lesson complete. No certificate is issued.',
    ],
    href: '/dashboard/academy',
    action: 'Explore the Academy',
  },
  {
    id: 'portfolio',
    title: 'Build your portfolio',
    subtitle: 'Bring your learning and projects together.',
    steps: [
      'Edit your introduction, skills and education.',
      'Add a sample project and describe your contribution.',
      'Preview the public-facing design. The preview never publishes anything.',
    ],
    href: '/dashboard/portfolio',
    action: 'Open My Portfolio',
  },
];
