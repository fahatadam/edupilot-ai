# EduPilot AI engineering conventions

Implement the student MVP before expanding the eleven-module ecosystem. Read README and the relevant architecture/security docs before changing boundaries.

- Use strict TypeScript and typed Python. Validate untrusted input and provider outputs.
- Keep feature UI, controllers, services and shared transport/validation responsibilities clear.
- Browser privileged operations go through Next.js's session gateway and NestJS. Never expose AI/service/model keys.
- Verify Supabase tokens independently in NestJS. Derive student identity from verified tokens; retain RLS.
- Keep student records/conversations private. Public portfolios require explicit visibility.
- Never fabricate AI outputs, citations, activity metrics or completed workflows. Use honest coming-soon states.
- Do not execute uploaded/student code in application processes.
- Run meaningful tests, report only actual results, and update docs with changes.
- pnpm scripts use cross-platform quoting. On PowerShell use pnpm.cmd when script execution policy blocks wrappers.
- Do not add unnecessary orchestration dependencies or microservices before a concrete workflow needs them.

Current initialization environment has restricted network access; read docs/testing/initial-verification.md before claiming installation, builds or the full test suite are complete.
