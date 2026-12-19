# AI architecture

FastAPI is an internal service. NestJS authenticates students, loads their private profile/history under RLS, and supplies scoped context. FastAPI accepts backend requests only with the configured shared bearer secret. Production traffic uses private networking and TLS.

## Request lifecycle

`POST /v1/agents/respond` accepts a UUID student identity, registered agent, bounded message/history, and a minimal context object. Pydantic forbids extra fields and system-role history. The engine selects a registered definition and uses the model-provider interface.

EduTutor supports conceptual learning; EduPilot Mentor supports academic/career planning. Both definitions distinguish trusted instructions from untrusted student data, prohibit invented citations/opportunities and avoid claiming tools that are not available.

The configured OpenAI adapter uses the Responses API, an explicitly selected model, bounded output and disabled application response storage (`store=False`). This does not guarantee zero provider retention; review the account's actual data controls before the pilot. Student context is serialized into a user-message data envelope; system instructions never contain student goals or messages. SDK types and error boundaries have been checked with the installed dependencies. A real-provider evaluation remains required before enabling student access.

The request contract and privacy distinction were checked against official OpenAI documentation on 7 November 2026: [text generation](https://developers.openai.com/api/docs/guides/text) documents Responses inputs, instructions and output handling; [data controls](https://developers.openai.com/api/docs/guides/your-data) distinguishes application state from abuse-monitoring logs. The latter can retain content despite application storage being disabled. No real-provider request was made during verification.

## Configuration and failure behavior

Default `MODEL_PROVIDER=disabled` raises a clear provider-not-configured error. `openai` requires a real, non-placeholder `OPENAI_API_KEY` and `OPENAI_MODEL`. Empty, whitespace, or example-placeholder credentials are rejected rather than passed to the SDK, and no model is silently substituted or success text fabricated. `Settings` loads `apps/intelligence/.env` relative to the engine package directory and rejects whitespace or example-placeholder `AI_ENGINE_SHARED_SECRET` values. See the [AI engine audit](ai-engine-audit.md) for the Phase 1 verification record and module inventory.

Provider output is validated in the engine and again in NestJS. Timeouts are bounded; automatic provider retries are disabled to avoid unexpected duplicate cost. Logs omit prompts, student context and responses. The provider client is closed after each request. Failed generation is not stored as an assistant success.

The engine exposes operational `/health` without configuration details. This endpoint confirms process operation, not provider readiness.

## Future intelligence workflows

- Document processing: safe MIME/signature checks, size/page limits, scanning, bounded extraction and private storage. Treat all content as untrusted.
- RAG: backend-verified ownership, student-scoped documents/chunks and pgvector indexes/policies. Do not mix one student's retrieval with another's.
- Agent orchestration: add LangGraph only for real multi-step tools/state. Add LlamaIndex only where it simplifies validated document retrieval.
- Evaluation: consented or synthetic test materials; tutor accuracy, uncertainty, citation grounding, prompt-injection resistance, cross-student retrieval isolation and mentor usefulness.
- Memory: no global student memory. Persist only approved, owned context through NestJS.
- Code execution: external isolated sandbox with resource/network limits. Never run student code inside these services.

Prompt instructions are a safeguard, not proof of injection resistance. Retrieval, tool permissions and evaluations must enforce the actual boundary before enabling new actions.
