# Streaming AI Response Infrastructure (`app/streaming`)

> **Status:** Implemented & Tested (Phase 2 – Task 08)
> **Scope:** Provider-independent streaming event contract, lifecycle state machine, Server-Sent Events (SSE) serializer, FastAPI SSE endpoint (`POST /v1/agents/stream`), and NestJS incremental SSE consumer/proxy. Contains **zero** vendor SDK imports.

---

## 1. End-to-End Streaming Architecture & Service Responsibilities

```text
Next.js Frontend (authenticated fetch + ReadableStream; never EventSource with URL tokens)
  │  POST /api/ai/messages/stream (session cookie / Bearer via Next.js gateway)
  ▼
NestJS Backend (`apps/backend/src/modules/ai/ai.controller.ts` & `ai.service.ts`)
  │  1. Authenticates student & verifies conversation ownership (`owned()`)
  │  2. Fetches authorized history & profile context
  │  3. Opens authenticated SSE stream to FastAPI (`AI_ENGINE_SHARED_SECRET`)
  │  4. Proxies validated SSE frames progressively & propagates `AbortSignal` on disconnect
  ▼
FastAPI Intelligence Service (`POST /v1/agents/stream`)
  │  1. `verify_backend` validates internal bearer secret
  │  2. `PromptManager` (Task 06) + `ConversationManager` (Task 07) prepare bounded context
  │  3. `StreamingManager` invokes `LLMManager.stream()` (Task 04)
  │  4. `StreamLifecycleController` + `SseEventSerializer` emit progressive `text/event-stream` frames
  ▼
LLMManager ──▶ Provider Adapter (`GeminiProvider.stream()` / future providers)
```

- **FastAPI (`app/streaming/`):** Owns prompt/context preparation, provider-independent event normalization, monotonic sequence allocation, lifecycle state enforcement, and SSE framing. Never authenticates students or queries Supabase directly.
- **NestJS (`apps/backend/src/integrations/ai-engine/streaming.ts`, `ai-engine.client.ts`, `ai.controller.ts`):** Owns student authentication, conversation ownership checks, internal service authentication, incremental SSE parsing (`parseSseStream`), and progressive SSE forwarding (`POST /ai/messages/stream`) without exposing `AI_ENGINE_SHARED_SECRET` or FastAPI URLs to the browser.
- **Next.js Frontend Strategy:** Browser-native `EventSource` only supports `GET` requests and cannot send custom `Authorization` headers without leaking tokens in URLs. Therefore, Next.js must consume NestJS `POST /ai/messages/stream` via authenticated `fetch()` + `response.body.getReader()` (or its existing Next.js session gateway proxy), never via URL query-string credentials.

---

## 2. Normalized Event Contract (`StreamingEvent`)

Every provider stream is normalized into `StreamingEvent` (`app/streaming/events.py` and mirrored Zod schema in `apps/backend/src/integrations/ai-engine/streaming.ts`):

| Event (`event`)    | Terminal? | Purpose & Payload (`data`)                                                                                                                                |
| :----------------- | :-------: | :-------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `stream_start`     |    No     | Stream initialized (`provider`, `model`).                                                                                                                 |
| `content_delta`    |    No     | Incremental text chunk (`data.text`). Reconstruct full text by concatenating `data.text` in `sequence` order.                                             |
| `stream_metadata`  |    No     | Context-preparation metadata (`data.context`) or provider token usage (`data.usage`).                                                                     |
| `stream_complete`  |    Yes    | Normal completion (`data.finish_reason`, `provider`, `model`, optional `usage`).                                                                          |
| `stream_error`     |    Yes    | Sanitized failure (`data.code`, `data.message`, `retryable`, `partial`). When `partial=true`, content was already emitted and the response is incomplete. |
| `stream_cancelled` |    Yes    | Downstream client disconnect or request cancellation (`data.reason`, `partial`).                                                                          |

### SSE Wire Format Example

```text
id: 0
event: stream_start
data: {"event":"stream_start","request_id":"req-123","conversation_id":"conv-456","sequence":0,"data":{"provider":"gemini","model":"gemini-3.5-flash-lite"},"timestamp":"2026-12-21T12:00:00Z","metadata":{}}

id: 1
event: content_delta
data: {"event":"content_delta","request_id":"req-123","conversation_id":"conv-456","sequence":1,"data":{"text":"Newton's second law "},"timestamp":"2026-12-21T12:00:01Z","metadata":{}}

id: 2
event: stream_complete
data: {"event":"stream_complete","request_id":"req-123","conversation_id":"conv-456","sequence":2,"data":{"finish_reason":"stop","provider":"gemini","model":"gemini-3.5-flash-lite"},"timestamp":"2026-12-21T12:00:02Z","metadata":{}}
```

SSE headers set `Content-Type: text/event-stream; charset=utf-8`, `Cache-Control: no-store, no-transform`, and `X-Accel-Buffering: no` to prevent proxy buffering.

---

## 3. Lifecycle, Cancellation & Error Handling

- **State Machine (`StreamLifecycleController`):** `initializing` → `streaming` → (`completed` | `failed` | `cancelled`). Any attempt to emit a second terminal event or emit deltas after termination raises `StreamingLifecycleError`.
- **Pre-Stream vs. Mid-Stream Failures:**
  - Auth (`401`), Pydantic input (`422`), and unconfigured provider (`503`) failures return standard JSON error envelopes **before** opening the SSE stream.
  - Failures after `stream_start` emit a single sanitized `stream_error` event with `partial=true` (when deltas were already sent) and never emit `stream_complete`.
- **Cancellation Propagation:**
  - When a browser/client disconnects from NestJS `POST /ai/messages/stream`, NestJS aborts its `AbortController`, cancelling `fetch()` to FastAPI `POST /v1/agents/stream`.
  - FastAPI checks `http_request.is_disconnected` between chunks and closes the `StreamingManager` generator via `aclosing(...)`, which invokes `aclose()` on `LLMManager.stream()` and releases provider resources.
