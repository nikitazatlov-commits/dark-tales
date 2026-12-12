import io
import json
import unittest
from unittest.mock import Mock
from urllib.error import HTTPError, URLError

from automation.check_opensea import API_URL, MAX_BODY, NoRedirects, check_access, main

TEST_KEY = "local-test-fixture-not-a-real-api-key"


class Response:
    def __init__(self, body=b'{"collections": []}', content_type="application/json", status=200):
        self.body, self.status = body, status
        self.headers = {"Content-Type": content_type}

    def read(self, size):
        return self.body[:size]

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False


class ConnectionCheckTests(unittest.TestCase):
    def test_missing_secret_does_not_make_a_request(self):
        network = Mock()
        self.assertEqual(check_access("", network)["code"], "MISSING_SECRET")
        network.assert_not_called()

    def test_newline_in_secret_is_rejected_before_network(self):
        network = Mock()
        self.assertEqual(check_access("bad\nheader", network)["code"], "INVALID_SECRET")
        network.assert_not_called()

    def test_read_only_request_and_valid_response(self):
        network = Mock(return_value=Response())
        report = check_access(TEST_KEY, network)
        self.assertTrue(report["ok"])
        self.assertEqual(report["wallet_authorization"], "not_tested")
        req = network.call_args.args[0]
        self.assertEqual(req.full_url, API_URL)
        self.assertEqual(req.get_method(), "GET")
        self.assertIsNone(req.data)
        self.assertIn(TEST_KEY, req.headers.values())
        network.assert_called_once()

    def test_error_bodies_and_exception_messages_do_not_leak_the_key(self):
        for error in [
            HTTPError(API_URL, 401, TEST_KEY, {}, io.BytesIO(TEST_KEY.encode())),
            HTTPError(API_URL, 403, TEST_KEY, {}, io.BytesIO(TEST_KEY.encode())),
            HTTPError(API_URL, 429, TEST_KEY, {}, io.BytesIO(TEST_KEY.encode())),
            URLError(TEST_KEY),
        ]:
            with self.subTest(error=type(error).__name__, status=getattr(error, "code", None)):
                network = Mock(side_effect=error)
                output = io.StringIO()
                self.assertEqual(main({"OPENSEA_API_KEY": TEST_KEY}, network, output), 1)
                self.assertNotIn(TEST_KEY, output.getvalue())
                self.assertFalse(json.loads(output.getvalue())["ok"])
                network.assert_called_once()

    def test_non_api_and_malformed_responses_never_confirm_access(self):
        for response in [
            Response(b'<html>Access denied</html>', "text/html"),
            Response(b'not-json'),
            Response(b'{"error": "denied"}'),
            Response(b'{"collections": "not-an-array"}'),
            Response(b'{"collections": [null]}'),
            Response(b'x' * (MAX_BODY + 1)),
            Response(status=503),
        ]:
            with self.subTest(response=response.body[:40]):
                self.assertFalse(check_access(TEST_KEY, Mock(return_value=response))["ok"])

    def test_redirect_is_blocked_without_retry(self):
        network = Mock(side_effect=HTTPError(API_URL, 302, "redirect", {"Location": "https://example.invalid"}, None))
        self.assertEqual(check_access(TEST_KEY, network)["code"], "REDIRECT_BLOCKED")
        network.assert_called_once()
        self.assertIsNone(NoRedirects().redirect_request(None, None, 302, "redirect", {}, "https://example.invalid"))

    def test_success_output_omits_response_details(self):
        network = Mock(return_value=Response(json.dumps({"collections": [{"description": TEST_KEY}]}).encode()))
        output = io.StringIO()
        self.assertEqual(main({"OPENSEA_API_KEY": TEST_KEY}, network, output), 0)
        self.assertNotIn(TEST_KEY, output.getvalue())


if __name__ == "__main__":
    unittest.main()
