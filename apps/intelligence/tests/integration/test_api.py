import json
import logging
from collections.abc import Iterator
from uuid import UUID

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
from app.main import app, create_app

TEST_SECRET = "test-only-internal-secret-000000000000000000"
BODY = {
    "studentId": "20000000-0000-4000-8000-000000000001",
    "agent": "edututor",
    "message": "Explain a concept",
    "history": [],
    "context": {},
}


@pytest.fixture
def client() -> Iterator[TestClient]:
    app.dependency_overrides[get_settings] = lambda: Settings(
        _env_file=None,
        app_env="test",
        ai_engine_shared_secret=TEST_SECRET,
        model_provider="disabled",
    )
    with TestClient(app, raise_server_exceptions=False) as instance:
        yield instance
    app.dependency_overrides.clear()


def test_health_exposes_only_operational_status_and_security_headers(client: TestClient) -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "edupilot-ai-engine"}
    assert response.headers.get("x-content-type-options") == "nosniff"
    assert response.headers.get("cache-control") == "no-store"
    assert response.headers.get("referrer-policy") == "no-referrer"
    assert response.headers.get("x-frame-options") == "DENY"
    UUID(response.headers["x-request-id"])


def test_readiness_requires_auth_and_distinguishes_provider_state(client: TestClient) -> None:
    unauthenticated = client.get("/ready")
    assert unauthenticated.status_code == 401

    response = client.get("/ready", headers={"Authorization": "Bearer " + TEST_SECRET})
    assert response.status_code == 200
    assert response.json() == {
        "status": "not_ready",
        "service": "edupilot-ai-engine",
        "internal_auth_configured": True,
        "provider_configured": False,
        "provider": "disabled",
    }


def test_valid_request_id_is_preserved_and_invalid_replaced(client: TestClient) -> None:
    valid_id = "11111111-1111-4111-8111-111111111111"
    preserved = client.get("/health", headers={"X-Request-Id": valid_id})
    assert preserved.headers["x-request-id"] == valid_id

    replaced = client.get("/health", headers={"X-Request-Id": "not-a-uuid"})
    assert replaced.headers["x-request-id"] != "not-a-uuid"
    UUID(replaced.headers["x-request-id"])


@pytest.mark.parametrize(
    "headers",
    [
        {},
        {"Authorization": "Basic dXNlcjpwYXNz"},
        {"Authorization": "Bearer    "},
        {"Authorization": "Bearer wrong-secret-token-never-log"},
    ],
)
def test_internal_authentication_is_required_and_not_logged(
    client: TestClient,
    caplog: pytest.LogCaptureFixture,
    headers: dict[str, str],
) -> None:
    from app.core.logging import JsonFormatter

    logger = logging.getLogger("edupilot")
    logger.addHandler(caplog.handler)
    try:
        response = client.post("/v1/agents/respond", json=BODY, headers=headers)
    finally:
        logger.removeHandler(caplog.handler)
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "UNAUTHORIZED"
    assert "content" not in response.json()
    assert "wrong-secret-token-never-log" not in response.text
    rendered = "\n".join(
        JsonFormatter().format(record) for record in caplog.records if record.name == "edupilot"
    )
    assert "wrong-secret-token-never-log" not in rendered
    assert TEST_SECRET not in rendered


def test_unconfigured_internal_secret_fails_closed() -> None:
    isolated = create_app(
        Settings(
            _env_file=None,
            app_env="test",
            ai_engine_shared_secret=None,
            model_provider="disabled",
        )
    )
    with TestClient(isolated, raise_server_exceptions=False) as instance:
        response = instance.post(
            "/v1/agents/respond",
            json=BODY,
            headers={"Authorization": "Bearer " + TEST_SECRET},
        )
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "SERVICE_UNAVAILABLE"


def test_production_app_disables_docs_and_enforces_allowed_hosts() -> None:
    prod_app = create_app(
        Settings(
            _env_file=None,
            app_env="production",
            ai_engine_shared_secret=TEST_SECRET,
            ALLOWED_HOSTS="intelligence.internal",
            model_provider="disabled",
        )
    )
    with TestClient(
        prod_app,
        base_url="http://intelligence.internal",
        raise_server_exceptions=False,
    ) as instance:
        assert instance.get("/health").status_code == 200
        assert instance.get("/docs").status_code == 404
        assert instance.get("/openapi.json").status_code == 404
        assert instance.get("/health", headers={"Host": "untrusted.example"}).status_code == 400


def test_missing_provider_does_not_fabricate_response(client: TestClient) -> None:
    response = client.post(
        "/v1/agents/respond", json=BODY, headers={"Authorization": "Bearer " + TEST_SECRET}
    )
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "PROVIDER_NOT_CONFIGURED"
    assert "content" not in response.json()


def test_oversized_payload_is_rejected_with_correlation_and_security_headers(
    client: TestClient,
) -> None:
    request_id = "22222222-2222-4222-8222-222222222222"
    oversized = json.dumps({**BODY, "message": "x" * 1_000_100}).encode("utf-8")
    response = client.post(
        "/v1/agents/respond",
        content=oversized,
        headers={
            "Authorization": "Bearer " + TEST_SECRET,
            "Content-Type": "application/json",
            "X-Request-Id": request_id,
        },
    )
    assert response.status_code == 413
    assert response.json()["error"]["code"] == "PAYLOAD_TOO_LARGE"
    assert response.json()["error"]["requestId"] == request_id
    assert response.headers["x-request-id"] == request_id
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["cache-control"] == "no-store"


def test_prompt_is_not_echoed_in_errors_or_logs(
    client: TestClient, caplog: pytest.LogCaptureFixture
) -> None:
    from app.core.logging import JsonFormatter

    logger = logging.getLogger("edupilot")
    logger.addHandler(caplog.handler)
    text = "private-student-text-never-log"
    try:
        response = client.post(
            "/v1/agents/respond",
            json={**BODY, "message": text},
            headers={"Authorization": "Bearer " + TEST_SECRET},
        )
    finally:
        logger.removeHandler(caplog.handler)
    assert text not in response.text
    records = [record for record in caplog.records if record.name == "edupilot"]
    assert any(record.getMessage() == "http_request" for record in records)
    rendered = "\n".join(JsonFormatter().format(record) for record in records)
    assert text not in rendered
