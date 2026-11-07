import unittest

from app.core.tokens import valid_backend_token


class BackendTokenTests(unittest.TestCase):
    def test_matching_token_is_accepted(self) -> None:
        self.assertTrue(valid_backend_token("test-internal-token", "test-internal-token"))

    def test_different_token_is_rejected(self) -> None:
        self.assertFalse(valid_backend_token("wrong-token", "test-internal-token"))

    def test_empty_tokens_are_rejected(self) -> None:
        self.assertFalse(valid_backend_token("", ""))

    def test_missing_request_token_is_rejected(self) -> None:
        self.assertFalse(valid_backend_token("", "configured-token"))

    def test_unconfigured_expected_token_is_rejected(self) -> None:
        self.assertFalse(valid_backend_token("provided-token", ""))

    def test_unicode_input_is_rejected_without_crashing(self) -> None:
        self.assertFalse(valid_backend_token("?????", "configured-token"))
