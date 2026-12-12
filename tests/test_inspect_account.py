import io
import json
import unittest
from unittest.mock import Mock
from urllib.error import HTTPError

from automation.inspect_account import API_URL, USERNAME, inspect_account, main
from test_check_opensea import Response, TEST_KEY


class PublicAccountTests(unittest.TestCase):
    def test_only_the_expected_public_profile_is_accepted(self):
        address = "0x" + "12" * 20
        response = Response(json.dumps({"username": USERNAME, "address": address, "unused": TEST_KEY}).encode())
        network = Mock(return_value=response)
        output = io.StringIO()
        self.assertEqual(main({"OPENSEA_API_KEY": TEST_KEY}, network, output), 0)
        report = json.loads(output.getvalue())
        self.assertEqual(report["address"], address)
        self.assertEqual(report["wallet_authorization"], "not_tested")
        self.assertNotIn(TEST_KEY, output.getvalue())
        self.assertEqual(network.call_args.args[0].full_url, API_URL)
        self.assertEqual(network.call_args.args[0].get_method(), "GET")

    def test_wrong_accounts_and_invalid_addresses_are_rejected(self):
        for data in [
            {"username": "someone-else", "address": "0x" + "12" * 20},
            {"username": USERNAME, "address": "0x" + "00" * 20},
            {"username": USERNAME, "address": "not-a-wallet"},
            {"username": USERNAME},
            [],
        ]:
            with self.subTest(data=data):
                self.assertFalse(inspect_account(TEST_KEY, Mock(return_value=Response(json.dumps(data).encode())))["ok"])

    def test_missing_secret_does_not_make_a_request(self):
        network = Mock()
        self.assertFalse(inspect_account("", network)["ok"])
        network.assert_not_called()

    def test_api_error_does_not_expose_credentials(self):
        network = Mock(side_effect=HTTPError(API_URL, 403, TEST_KEY, {}, io.BytesIO(TEST_KEY.encode())))
        output = io.StringIO()
        self.assertEqual(main({"OPENSEA_API_KEY": TEST_KEY}, network, output), 1)
        self.assertNotIn(TEST_KEY, output.getvalue())
        network.assert_called_once()


if __name__ == "__main__":
    unittest.main()
