# Login experience

The existing `/login` route uses a dedicated desktop split layout: 52% midnight-navy brand panel and 48% light form panel. The [registration and recovery experience](authentication-experience.md) extends this design through `AuthPageLayout`, shared branding and a self-hosted Inter font. Registration uses four validated steps; verification and recovery add provider-confirmed states while retaining the server session gateway.

The brand panel connects academic learning, AI assistance, development planning and portfolio building through one layered dashboard composition. The geometric brand mark is shared with the landing page. A visible caption identifies fictional student data and planned features; career discovery is labelled coming soon. The preview is an illustration, with no simulated AI answers or pretend controls.

Below 960px, the form takes priority with compact branding, home navigation and a privacy reminder. The email/password controls have associated validation messages, visible focus, autofill support, a keyboard-accessible password toggle and reserved validation space. Passwords are neither trimmed nor subjected to registration's stronger password rules during login.

## Authentication and state

`LoginForm` owns interaction state; `services/login.ts` validates the request and response contract and calls the existing same-origin `/api/auth/login` gateway with a 20-second timeout. No browser Supabase client, token persistence or new dependency is introduced. Requests are locked while validation/submission is pending and after a validated successful response; failures allow retry. Verified success replaces the login history entry with `/dashboard` and refreshes server state.

The gateway retains Origin checks, bounded request bodies, generic credential errors and non-cacheable responses. NestJS token verification and protected application routes are unchanged. The session proxy redirects already-authenticated login visitors to the dashboard and preserves refreshed cookies on redirects.

Remember me defaults off. Both server and proxy cookie adapters apply the same policy: HttpOnly, production Secure, SameSite=Lax, path `/`. Unchecked sign-in uses browser-session cookies; checked sign-in uses a 30-day cookie lifetime, renewed when Supabase refresh writes cookies. An HttpOnly session-mode cookie carries the preference across refresh. Supabase expiry/revocation still applies; this preference does not grant access. Logout and revoked/chunked-cookie removal preserve deletion semantics. Cookie-write failure during login produces a sanitized error rather than claiming success.

Browser session restoration may retain session cookies; this option is not a guarantee of logout when a window closes. Use explicit logout on shared devices. Existing sessions without a preference adopt browser-session persistence when refreshed.

## Google OAuth

Google sign-in is not configured and no initiation route exists, so the login page omits the social button and its divider. To enable it later, configure Google's OAuth client and Supabase's Google provider, approve exact callback/origin URLs, add a same-origin server initiation flow using the existing PKCE callback, and verify successful and rejected provider flows before exposing the button. Google client secrets belong in the provider configuration, never in `NEXT_PUBLIC_*` variables. The existing Supabase URL and anon key are sufficient for the email/password interface; no new environment variable is required.

## Motion and verification

Framer Motion supplies a brief visible-content entrance and error/password transitions. CSS handles focus, hover, press and loading feedback. Reduced-motion preferences disable movement and spinner animation; access to the form never waits for a reveal. No remote visual assets or font download is required.

Verified on 8 November 2026:

- Web strict TypeScript checks, repository ESLint, formatting and the Next.js production build passed.
- All **34** web/component and session-gateway tests passed across six files. The initial sandboxed attempt timed out starting workers; the complete rerun outside the sandbox passed after correcting the checkbox's accessible label.
- All **24** production browser tests passed in installed Microsoft Edge: desktop and Pixel 7 layouts, the existing landing suite, login validation, keyboard password visibility, recovery/registration navigation and responsive layouts at 320, 360, 390, 768, 1024, 1440 and 1920px. No horizontal overflow or login runtime errors were observed.
- Visual review caught an overlap between the floating portfolio panel and career preview. After adjusting spacing and enlarging the sample-data caption, the production build and all **8** login browser tests passed again; the public references were refreshed.

The public references are [desktop](screenshots/login-desktop.png) and [mobile](screenshots/login-mobile.png), exported from the production build with authentication unconfigured and reduced motion enabled. Regenerate them with `PLAYWRIGHT_CHANNEL=msedge node infrastructure/scripts/capture-design.mjs --login-only` (PowerShell: set `$env:PLAYWRIGHT_CHANNEL='msedge'` first).

Live Supabase sign-in remains unverified: this checkout has no configured Supabase credentials or test account. Provider fixtures verify integration contracts and cookie behavior, not actual authentication. Google OAuth remains unavailable pending setup and real-flow testing.
