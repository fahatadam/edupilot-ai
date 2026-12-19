# Intelligence Service OpenAPI Specification

[`intelligence-service.openapi.json`](./intelligence-service.openapi.json) is generated **directly from the live FastAPI application** (`apps/intelligence/app/main.py`) to avoid manual schema drift.

It covers the **currently implemented** endpoints:

- `GET /health` — unauthenticated process liveness probe
- `GET /ready` — authenticated readiness probe
- `POST /v1/agents/respond` — authenticated internal agent generation endpoint

For proposed future contracts (e.g., `POST /v1/intelligence/execute` and SSE streaming), see [intelligence-service-contract.md](../intelligence-service-contract.md).

## Regenerating

From `apps/intelligence/`:

```powershell
# Windows PowerShell
.venv\Scripts\python.exe -c "import json; from pathlib import Path; from app.main import create_app; from app.core.config import Settings; spec = create_app(Settings(_env_file=None, app_env='development')).openapi(); Path('../../docs/api/openapi/intelligence-service.openapi.json').write_text(json.dumps(spec, indent=2) + '\n', encoding='utf-8')"
```

```sh
# macOS / Linux
.venv/bin/python -c "import json; from pathlib import Path; from app.main import create_app; from app.core.config import Settings; spec = create_app(Settings(_env_file=None, app_env='development')).openapi(); Path('../../docs/api/openapi/intelligence-service.openapi.json').write_text(json.dumps(spec, indent=2) + '\n', encoding='utf-8')"
```
