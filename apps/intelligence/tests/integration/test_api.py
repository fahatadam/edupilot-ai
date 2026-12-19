import json
import logging
from collections.abc import Iterator
from uuid import UUID

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
from app.main import app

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


def test_health_exposes_only_operational_status(client: TestClient) -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "edupilot-ai-engine"}
    assert response.headers.get("x-content-type-options") == "nosniff"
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


@pytest.mark.parametrize("headers", [{}, {"Authorization": "Bearer wrong"}])
def test_internal_authentication_is_required(client: TestClient, headers: dict[str, str]) -> None:
    response = client.post("/v1/agents/respond", json=BODY, headers=headers)
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "UNAUTHORIZED"
    assert "content" not in response.json()


def test_unconfigured_internal_secret_fails_closed() -> None:
    app.dependency_overrides[get_settings] = lambda: Settings(
        _env_file=None,
        app_env="test",
        ai_engine_shared_secret=None,
        model_provider="disabled",
    )
    try:
        with TestClient(app, raise_server_exceptions=False) as instance:
            response = instance.post(
                "/v1/agents/respond",
                json=BODY,
                headers={"Authorization": "Bearer " + TEST_SECRET},
            )
        assert response.status_code == 503
        assert response.json()["error"]["code"] == "SERVICE_UNAVAILABLE"
    finally:
        app.dependency_overrides.clear()


def test_missing_provider_does_not_fabricate_response(client: TestClient) -> None:
    response = client.post(
        "/v1/agents/respond", json=BODY, headers={"Authorization": "Bearer " + TEST_SECRET}
    )
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "PROVIDER_NOT_CONFIGURED"
    assert "content" not in response.json()


def test_oversized_payload_is_rejected_with_correlation_and_nosniff(client: TestClient) -> None:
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
