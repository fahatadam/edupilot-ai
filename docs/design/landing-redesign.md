# EduPilot AI landing page redesign

The public root route now presents EduPilot AI as one connected student success platform. Its visual direction combines midnight navy, electric blue and cyan with spacious white and neutral editorial sections. A geometric navigation mark, fine grids and layered interface illustrations provide the visual identity without stock imagery or a device mockup.

## Page architecture

The existing marketing route composes Navbar, Hero, TrustStrip, ProblemSection, EcosystemSection, ModulesSection, HowItWorks, MentorShowcase, LearningCareerSection, InstitutionSection, ImpactSection, FinalCTA and Footer. Feature components and a scoped CSS module live in apps/web/features/marketing; dashboard, authentication and shared application styles are preserved.

Most sections render on the server. Client boundaries are limited to navigation, informational dialogs, the ecosystem selector, roadmap tabs and reusable Framer Motion wrappers. Motion uses transforms and opacity, reveals only once, and respects reduced-motion preferences. Static content remains visible without JavaScript. No new dependency, tracker or external font request was added.

## Information architecture and interactions

- Navigation opens accessible Platform/Solutions dropdowns on desktop and a modal drawer on mobile. Anchor destinations identify actual page sections; account actions use existing login and registration routes.
- The hero shows a fictional Amina Yusuf student workspace, with sample learning/portfolio progress, a tutor entry, a development plan, an example course and opportunity categories. It is explicitly an illustrative concept, not account activity or a live AI response.
- Ecosystem controls explain seven connected stages and their availability. The four visually featured modules use different interface compositions; the other seven use editorial rows and individual concept illustrations.
- Module detail dialogs explain both implemented foundations and deferred capabilities. Mentor preview tabs switch between two labelled example plans; they do not generate or save a student roadmap.
- The learning/project/portfolio composition shows an illustrative path from Python foundations to a campus study planner and a private portfolio draft.
- Institutional information describes planned collaboration and explicitly excludes automatic administrator access to private student AI consultations. No partnership, endorsement, placement or measured impact is claimed.
- Footer FAQs use native disclosure controls. Contact/help and legal items open honest informational panels because official contact channels, a dedicated help centre and complete public policies are still in preparation. Documentation links to the configured GitHub repository. No social destination is invented.

## Availability and privacy

MVP foundations depend on configured authentication, storage, catalogues and AI services. Document uploads, generated learning assets, dedicated roadmaps, lesson delivery, progress tracking and expansion modules remain planned. Every non-live module is labelled coming soon; sample metrics appear only inside disclosed concept illustrations.

The legal panels are preliminary disclosures, not finalized public policies. Complete terms, retention information and official privacy/support contacts remain required before public launch. The page does not collect enquiries or suggest that an informational dialog submits a partnership request.

## Responsive and accessibility approach

Large layouts use an asymmetric hero, editorial columns and a varied module grid. Tablet layouts simplify navigation and previews. Phone layouts stack dashboard content, replace the desktop connector diagram with a readable stage selector, expand module rows, and use a single-column learning journey. CTAs remain available in the header and hero.

Semantic sections, heading hierarchy, labelled controls, focus rings, modal focus management and keyboard-operable tabs/menus are provided. Screen-reader and full manual contrast review remain release checks.

## Validation

Repository lint, web strict type checks, formatting and the production Next.js build passed. All 16 Playwright tests passed using Microsoft Edge; the final isolated run completed in 2.5 minutes and exited cleanly. The suite exercises eight journeys on desktop and mobile, including navigation, protected redirects, ecosystem selection, modal availability details, roadmap tabs, privacy disclosures, SEO titles, anchor destinations and overflow at 360/390/768/1024/1440 px.

The first browser run against a reused development server failed client interactions because it served stale JavaScript. A direct comparison confirmed that a fresh production server hydrated correctly. The suite now starts its own production server on port 3100 and never reuses the development process. This tests the built application; it does not establish container or cloud deployment readiness.

The test server is launched directly through Node to avoid a Windows pnpm/batch process tree that prevented teardown. The final run executed outside the restricted sandbox so Windows could clean up its temporary processes. Next.js emits its standalone-output warning when the host test server uses next start; container runtime verification remains a separate deployment check.

Full-page and hero-only desktop/mobile screenshots are exported from the production build with reduced motion enabled. See the [screen guide](mvp-screen-guide.md). Existing database/container/live-provider limitations in the foundation verification record still apply.
