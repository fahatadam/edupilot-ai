# EduPilot AI design system

The default is a light, quiet academic workspace with navy structure and blue actions. Visual hierarchy comes from typography, spacing, borders and meaningful content; avoid fabricated metrics and decorative dashboards.

| Token        | Value / use                                       |
| ------------ | ------------------------------------------------- |
| Primary navy | #142B4A → brand, strong headings                  |
| Action blue  | #2864DC → primary actions and selected navigation |
| Accent cyan  | #37B8D8 → restrained accents                      |
| Background   | #F7F9FC                                           |
| Surface      | #FFFFFF                                           |
| Text         | #172B45                                           |
| Muted text   | #62738A                                           |
| Border       | #E4EAF2                                           |
| Radius       | 8–14 px controls/cards, 20 px marketing surfaces  |
| Spacing      | 4 px base; common 8/12/16/20/24/32/48/64 px steps |

Typography uses Inter when available with Segoe UI/Arial fallbacks, avoiding a network font dependency. Marketing headings scale 45–66 px, app headings 28–38 px, section headings 23–34 px, body 13–16 px, supporting text 10–12 px. Small labels are reserved for supporting information.

Shared owned primitives live in packages/ui: buttons, inputs, selects, textareas, cards, badges, alerts, accessible Radix dialogs/dropdowns/tabs/tooltips, tables, progress, skeletons and empty states. components.json establishes shadcn registry conventions; shared styles/tokens live in apps/web/app/globals.css. A Recharts component accepts real progress data and shows an empty state otherwise.

The redesigned marketing route uses a scoped midnight-navy/electric-blue theme, a layered dashboard hero, white editorial sections and an asymmetric module collection. Its layout and interactions are documented in [landing redesign](landing-redesign.md). The student shell uses a fixed desktop sidebar, top navigation, fluid content and a modal mobile menu. Cards collapse to one column on small screens. Focus rings, labels, validation states, semantic dialog names, skip links and reduced-motion handling are provided.

## Screen collection and states

| Screen             | Default and meaningful interactions                                                                |
| ------------------ | -------------------------------------------------------------------------------------------------- |
| Landing            | Product journey, anchor navigation, registration/login actions                                     |
| Auth               | Validated forms, submitting/disabled states, success and sanitized failures                        |
| Onboarding/profile | Loaded private data, academic catalogue selection, validation and save                             |
| Dashboard          | Real record counts, profile-completion action, honest zero activity                                |
| EduTutor/Mentor    | Conversation list, new/select history, suggestions, prompt validation, loading/error/real response |
| Academy            | Published catalogue, search/filter/pagination, empty/error and enrolment                           |
| Portfolio          | Empty state, create modal, explicit visibility, URL validation and confirmed delete                |
| Settings           | Tabs for security/privacy/notifications; recovery link; unavailable preferences disabled           |
| Expansion          | Named coming-soon states with ecosystem navigation                                                 |

Notifications explain that delivery is not implemented. Upload controls remain disabled. Conversation errors do not appear as assistant messages. University-facing UI never implies access to private consultations.

## Accessibility and implementation work

Controls support keyboard access through native/Radix behavior. Component tests cover labelled dialogs, dismissal, disabled controls and form validation. Desktop/mobile browser tests verify public navigation and protected redirects; public screen captures are linked from the [MVP screen guide](mvp-screen-guide.md). Manual contrast, zoom and screen-reader checks, and authenticated journeys against a configured database, remain pre-pilot work.
