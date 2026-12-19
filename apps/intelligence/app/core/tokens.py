import secrets


def valid_backend_token(provided: str, expected: str) -> bool:
    """Compare configured internal credentials without exposing their contents."""
    if not provided or not expected:
        return False
    return secrets.compare_digest(provided.encode("utf-8"), expected.encode("utf-8"))
