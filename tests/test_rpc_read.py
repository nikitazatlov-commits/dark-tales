import unittest
from unittest.mock import Mock
from automation.rpc_read import rpc_read


class ReadOnlyRpcTests(unittest.TestCase):
    def test_signing_and_broadcast_methods_never_reach_the_network(self):
        for method in ['eth_sendRawTransaction', 'eth_sendTransaction', 'eth_sign', 'personal_sign', 'wallet_sendCalls']:
            opener = Mock()
            with self.subTest(method=method), self.assertRaises(ValueError):
                rpc_read([{'jsonrpc': '2.0', 'id': 1, 'method': method, 'params': []}], opener)
            opener.assert_not_called()

    def test_a_mixed_batch_is_rejected_before_any_request(self):
        opener = Mock()
        with self.assertRaises(ValueError):
            rpc_read([
                {'jsonrpc': '2.0', 'id': 1, 'method': 'eth_chainId', 'params': []},
                {'jsonrpc': '2.0', 'id': 2, 'method': 'eth_sendRawTransaction', 'params': ['0x00']},
            ], opener)
        opener.assert_not_called()


if __name__ == '__main__':
    unittest.main()
