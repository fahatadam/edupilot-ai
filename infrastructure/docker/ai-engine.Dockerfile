FROM python:3.13-slim AS builder
WORKDIR /app
RUN pip install --no-cache-dir uv==0.13.7
ENV UV_PROJECT_ENVIRONMENT=/opt/venv
COPY apps/intelligence/pyproject.toml apps/intelligence/uv.lock ./
COPY apps/intelligence/app ./app
RUN uv sync --frozen --no-default-groups --no-editable

FROM python:3.13-slim AS runtime
WORKDIR /app
RUN useradd --create-home --uid 10001 edupilot
COPY --from=builder /opt/venv /opt/venv
COPY --from=builder --chown=edupilot:edupilot /app/app ./app
ENV PATH="/opt/venv/bin:$PATH" APP_ENV=production PORT=8000 PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
USER edupilot
EXPOSE 8000
CMD ["sh", "-c", "exec python -m uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --no-access-log"]
