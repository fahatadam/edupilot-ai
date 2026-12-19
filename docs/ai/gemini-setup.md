# Google Gemini Local Setup Guide (`apps/intelligence`)

> **Status:** SDK Installed & Locked (`google-genai>=3.12,<4`). Live `GeminiProvider` adapter is **not yet implemented** (see [provider-integration-strategy.md](./provider-integration-strategy.md)).

---

## 1. Prerequisites

- Python `3.12` or `3.13` (verified locally on `3.13.7`)
- `uv` (`0.13.7` recommended — matches CI and Dockerfile)
- Access to Google AI Studio (only required when performing an optional live smoke test)

---

## 2. Install Dependencies

From the repository root:

```sh
uv sync --frozen --extra dev --project apps/intelligence
```

Or from `apps/intelligence/`:

```sh
uv sync --frozen --extra dev
```

This installs the locked `google-genai` SDK alongside existing runtime and dev packages.

---

## 3. Obtain a Gemini API Key (Official Platform)

1. Sign in to **Google AI Studio** at https://aistudio.google.com/.
2. Navigate to **Get API key** → create a key in an approved development project.
3. **Privacy warning:** On the unpaid/free tier (outside EEA/UK/Switzerland), Google may use prompts to improve its products. **Never** submit real student records, academic submissions, or personal data during local setup or testing. Use a paid billing-enabled tier (or Vertex AI) before any pilot involving real student data.

---

## 4. Configure Local Environment Variables

1. Copy the template (if not already done):
   ```sh
   cp apps/intelligence/.env.example apps/intelligence/.env
   ```
2. Set your local values (never commit `.env`):
   ```env
   MODEL_PROVIDER=disabled
   GEMINI_API_KEY=<your-local-key-from-google-ai-studio>
   GEMINI_MODEL=gemini-2.5-flash
   AI_DEFAULT_TEMPERATURE=0.7
   # AI_DEFAULT_MAX_OUTPUT_TOKENS=2000
   MODEL_TIMEOUT_SECONDS=45
   ```
   - Keep `MODEL_PROVIDER=disabled` until the `GeminiProvider` adapter is implemented in a subsequent task.
   - `GEMINI_API_KEY` belongs **only** inside `apps/intelligence/.env` — never in `apps/web/.env.local` or `apps/backend/.env`.

---

## 5. Verify SDK Installation & Configuration (Offline-Safe)

Run the included dependency/config verification script (makes **no** live API call):

```powershell
# Windows PowerShell
apps/intelligence/.venv/Scripts/python.exe apps/intelligence/scripts/verify_gemini_sdk.py
```

```sh
# macOS / Linux
apps/intelligence/.venv/bin/python apps/intelligence/scripts/verify_gemini_sdk.py
```

This checks:

1. `from google import genai` and `google.genai.types` import cleanly.
2. Installed `google-genai` version.
3. `Settings` loads cleanly and masks `GEMINI_API_KEY`.
4. Reports whether `GEMINI_API_KEY` and `GEMINI_MODEL` are configured (without ever printing the key!).
5. Confirms missing credentials fail cleanly rather than crashing `/health`.

To run an **optional manual live smoke test** later (only when you explicitly set a real key in your local environment):

```sh
# NOT run automatically in CI or pytest. Uses a harmless synthetic prompt.
apps/intelligence/.venv/bin/python apps/intelligence/scripts/verify_gemini_sdk.py --live
```

---

## 6. Troubleshooting

| Symptom                                               | Cause / Fix                                                                                                                                                      |
| :---------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ModuleNotFoundError: google.genai`                   | Run `uv sync --frozen --extra dev --project apps/intelligence` and invoke the venv Python directly.                                                              |
| `503 PROVIDER_NOT_CONFIGURED` on `/v1/agents/respond` | Expected while `MODEL_PROVIDER=disabled` or while `GeminiProvider` remains a structural placeholder.                                                             |
| `Invalid AI configuration. Check settings: ...`       | Check numeric bounds (`AI_DEFAULT_TEMPERATURE` in `0.0..2.0`, `MODEL_TIMEOUT_SECONDS` in `1..50`) or `AI_ENGINE_SHARED_SECRET` length (`>=32`, non-placeholder). |
| `403` / `401` on optional `--live` check              | Verify API key validity, API enablement, and project quota in Google AI Studio. Never paste the key into issues or chat.                                         |

---

## 7. Avoiding Credential Exposure

- `.env` and `.env.*` (except `.env.example`) are ignored by both root `.gitignore` and `apps/intelligence/.gitignore`.
- `Settings` stores `GEMINI_API_KEY` as `SecretStr`, masking it in `repr()`, `str()`, and `safe_summary()`.
- `google`, `google_genai`, and `urllib3` loggers are pinned to `WARNING` in `app/core/logging.py`.
- If a key is ever exposed or committed, revoke and rotate it immediately in Google AI Studio.

---

## 8. How the Future `GeminiProvider` Adapter Will Consume This Config

In the next implementation task, `apps/intelligence/app/providers/adapters/gemini.py` will:

1. Read `gemini_api_key`, `gemini_model`, `ai_default_temperature`, `ai_default_max_output_tokens`, and `model_timeout_seconds` from `Settings`.
2. Reject missing/whitespace/placeholder credentials with `ProviderNotConfigured` (`503`).
3. Use `genai.Client(api_key=...).aio` asynchronously inside FastAPI with `GenerateContentConfig(system_instruction=..., temperature=..., max_output_tokens=...)`.
4. Normalize outputs and `usage_metadata` into `AgentResponse`, and convert `APIError`/`ClientError`/`ServerError` into sanitized `ProviderUnavailable` (`502`).
