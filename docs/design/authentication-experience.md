# Registration and account recovery

EduPilot AI’s `/register`, `/verify-email`, `/forgot-password` and `/reset-password` experiences share the login page’s midnight-navy brand panel, geometric logo, blue actions, Inter typography and restrained motion. Inter is self-hosted from the bundled variable font with its OFL licence; no font download is needed during a build. The registration panel reuses the clearly labelled illustrative dashboard. Recovery uses a quiet security illustration made with HTML/CSS and Lucide icons.

Desktop uses a split layout with a persistent brand panel and a generous white form. The panel can grow with its content, keeping the preview and value propositions visible. At 960px and below it gives way to compact branding. At phone widths fields stack, inputs use 16px text, controls remain touch-friendly, and step navigation follows the final field without covering inputs. Form content is visible before hydration, and reduced-motion preferences suppress movement and spinner animation.

## Registration

`RegisterForm` manages four steps with React Hook Form and the shared `@edupilot/validators` Zod contracts. Back and Continue preserve values in memory; no draft, password or student information is written to localStorage, sessionStorage or a URL. Each step validates its own fields, while the final submission validates the whole registration. Required fields have associated inline messages and invalid-state attributes. Step changes focus the new heading; validation focuses the first invalid field after controls are re-enabled.

1. Personal information includes first/last name, optional middle name, email, phone, password and confirmation. Five live requirements enforce 8–128 characters, uppercase/lowercase letters, a number and a special character. Passwords are never trimmed. Each password has an independent accessible visibility toggle.
2. Academic information accepts any country, institution, faculty and department. Country suggestions cover ISO regions; Federal University Dutse is an institution suggestion. Suggestions do not restrict free text. Degree and level dropdowns include custom Other entries and postgraduate study. Graduation years range from the current year to twenty years ahead.
3. Interests and development goals support multiple checkbox selections. They may be left empty. Skill level and learning style may be skipped. Selecting Other requires a custom interest.
4. Display name is optional. Portfolio preference defaults to Decide later; it does not publish an item or reveal private academic records. Terms and privacy acknowledgement are required; marketing remains optional and unchecked.

The policy dialogs explicitly describe versioned pilot disclosures, not approved final public policies. Acceptance timestamps and the optional marketing decision are recorded against `pilot-2026-11-v1`. Public release still requires approved full policies, retention/access/deletion details and official contacts. Account/security emails remain distinct from product announcements.

Final requests are locked during validation/submission. An accepted registration shows “Registration received” and an email-verification state, never an automatic verified-account claim. Password and confirmation fields are immediately cleared. An encrypted pending cookie restores this state after reload and makes repeated pending submissions idempotent. Resending follows provider responses and server cooldowns. Returning to registration with a different email starts a new signup request; it does not silently change an existing Auth identity. Within the registration screen this retains non-password draft fields.

## Verification and recovery

The verification page displays a pending email only from server-protected state. Direct visitors can enter their signup email to request verification. Resend requests have a visible cooldown, useful provider/network errors and inbox/spam guidance. A notice parameter can never mark an account verified: completion requires `Supabase Auth.getUser()` to report a confirmed email for the current identity.

Password recovery validates email and uses `resetPasswordForEmail` through the same-origin server gateway. Accepted requests show “If an account exists for this email address…”; user-not-found and unconfirmed-account states remain neutral. Provider outages remain errors and never masquerade as successful delivery. An encrypted pending cookie restores the accepted-request state; resends and email corrections use explicit actions.

Password reset is offered only after a provider-confirmed recovery callback. Recovery OTP verification confirms link purpose; PKCE callbacks require Supabase’s `PASSWORD_RECOVERY` event, derived from the server-issued HttpOnly verifier. Query parameters alone cannot grant reset access. A server-encrypted grant binds the verified student identity to the current access-token fingerprint and expires within twenty minutes or the token’s expiry, whichever comes first. Missing, expired, invalid and used links show a new-link action instead of password fields.

Reset validates both strong passwords on the client and server. Successful `updateUser` clears the grant/request cookies, signs out other sessions through Supabase and shows a completion card with Continue to Login. Provider errors remain visible. Process-local grant locks prevent concurrent updates and consumed-grant replay within an instance; deployment must share rate/lock state before using multiple instances. Session refresh invalidates a grant whose token fingerprint changes.

## Integration and storage

Feature components own UI state, `services/account.ts` owns typed/validated same-origin transport, `server/auth-actions.ts` owns provider orchestration, and `lib/auth-flow.ts` owns encrypted temporary state. Auth never introduces a browser Supabase client, service-role key or custom password storage. Responses are non-cacheable, bodies are bounded, Origin is checked, and provider exceptions are sanitized. Per-email limits enforce sixty seconds between emails and five requests per hour, complementing Supabase’s own limits. Clearing a browser cookie cannot bypass the process-local limiter. Shared gateway/provider protection is required for multiple replicas and broader abuse control.

Signup and recovery also require server-only `AUTH_FLOW_SECRET` and a valid callback origin. Production requires explicit `SITE_URL`; use HTTPS outside loopback development and omit paths, credentials, query strings and fragments. Missing or invalid settings leave account creation and recovery in their unconfigured states.

Next.js protected layouts, its refresh proxy and backend gateway require provider-confirmed email. NestJS still verifies signatures/issuer/audience/expiry/identity independently and also checks the matched provider user’s email confirmation, so direct API requests cannot rely on a project with email confirmation disabled.

Migration `202611080001_registration_profiles.sql` adds owner-protected registration profiles, related development goals and versioned consent records. Interests reuse the existing relation. No skill achievements, catalogue rows or public portfolio items are invented. Signup sends non-credential details as one-time metadata; the trigger validates and projects them into private tables, then removes the registration object from Auth metadata. New email-provider signups cannot omit registration details. A failure rolls back the bootstrap transaction. Existing records remain compatible.

The existing catalogue-based profile editor remains separate; custom registration details do not require institutional catalogue membership or automatically claim catalogue onboarding completion. Future preference/profile editing should use NestJS and the existing session gateway rather than direct browser database writes.

See [configuration and callbacks](../deployment/deployment-guide.md), [verification results](../testing/authentication-verification.md), and [public screen references](mvp-screen-guide.md). Live mail delivery, provider recovery and migration/RLS execution require a configured Supabase environment; fixture tests are not proof of those integrations.
