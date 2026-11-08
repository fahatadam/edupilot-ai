# MVP screen guide

The implemented screens share the navy, blue and cyan tokens and accessible primitives in `packages/ui`. The main student journey is registration → email confirmation → onboarding → dashboard → learning, mentoring and projects. Expansion modules have named coming-soon pages.

| Screen                     | Route              | Working foundation and states                                                                                                                                           |
| -------------------------- | ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Landing                    | `/`                | Product journey, toolkit anchors, registration and sign-in navigation; responsive desktop/mobile layout                                                                 |
| Registration               | `/register`        | Name, email and password validation; submitting, error, email-confirmation success and disabled configuration states                                                    |
| Login                      | `/login`           | Validated credentials; submitting, expired-verification notice, authentication error and successful navigation                                                          |
| Password recovery          | `/forgot-password` | Email validation and neutral confirmation that does not reveal account existence                                                                                        |
| Password reset             | `/reset-password`  | Verified session required; password validation, submitting, expired-link error and successful sign-out                                                                  |
| Onboarding                 | `/onboarding`      | Private academic profile; university/programme selection, field-level validation, loading, save errors and successful dashboard navigation                              |
| Dashboard                  | `/dashboard`       | Actual owned record counts; profile-completion action, learning/mentor/project navigation, loading and retry states                                                     |
| Student profile            | `/profile`         | Existing private data, optional goals, academic consistency, validated saves and success feedback                                                                       |
| EduTutor                   | `/edututor`        | Private thread list, new/select conversation, prompt suggestions, bounded composer, pending generation, real configured responses and separate errors; uploads disabled |
| EduPilot Mentor            | `/mentor`          | The same private conversation controls with academic/career guidance; roadmap tools remain coming soon                                                                  |
| Learning Academy           | `/academy`         | Published catalogue, search, skill-level filter, pagination and enrolment; empty/error states; lesson delivery and completion tracking remain coming soon               |
| Portfolio                  | `/portfolio`       | Project creation modal, URL validation, explicit visibility, private default, empty state, confirmed deletion and save errors                                           |
| Settings and notifications | `/settings`        | Security, privacy and notification tabs, recovery navigation, clear unavailable preferences; notification entry also appears in the top navigation                      |

The desktop shell provides persistent navigation, search, account menu and a main content area. Mobile uses a labelled dialog with the same destinations. Query caches belong to the current student session. Errors never appear as assistant messages, and universities have no visual or technical entitlement to private consultations.

## Public screen references

`screenshots/` contains desktop (1440px) and mobile (390px) captures of landing and authentication screens. The landing redesign includes explicitly labelled fictional interface data and planned features; it never presents them as live student activity. Authentication is unconfigured in these references, so account actions show their honest disabled state. No screenshot contains real student records.

- [Landing, desktop](screenshots/landing-desktop.png) and [mobile](screenshots/landing-mobile.png).
- [Landing hero, desktop](screenshots/landing-hero-desktop.png) and [mobile](screenshots/landing-hero-mobile.png).
- [Registration, desktop](screenshots/register-desktop.png) and [mobile](screenshots/register-mobile.png).
- [Login, desktop](screenshots/login-desktop.png) and [mobile](screenshots/login-mobile.png).
- [Recovery, desktop](screenshots/forgot-password-desktop.png) and [mobile](screenshots/forgot-password-mobile.png).
- [Password reset, desktop](screenshots/reset-password-desktop.png) and [mobile](screenshots/reset-password-mobile.png).

Build the web application first, then regenerate with `node infrastructure/scripts/capture-design.mjs`. Use `--landing-only` or `--login-only` to export one public experience. See [login design](login-redesign.md) for accessible form states, session-persistence behavior and provider setup. Set `PLAYWRIGHT_CHANNEL=msedge` or `chrome` to use an installed system browser; otherwise install Playwright Chromium. Captures respect reduced motion, and the capture server uses a free local port and shuts down after export. Authenticated screen captures require a configured development Supabase instance and consented test accounts.

For later design reviews, use a clearly labelled fictional persona such as Amina Yusuf, a 300-level FUD student interested in software engineering. Keep demonstration data outside production records and do not invent completed courses, grades, AI outputs or institutional access.
