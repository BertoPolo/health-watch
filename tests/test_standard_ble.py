import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock
from tools.standard_ble import BASE, decode, read_standard


class StandardReads(unittest.IsolatedAsyncioTestCase):
    def test_invalid(self):
        for payload in (b"", bytes([101]), bytes([1, 2])):
            self.assertIsNone(decode(BASE.format("2a19"), payload))
        for payload in (b"\x1b[31m", b"\xff", b""):
            self.assertIsNone(decode(BASE.format("2a24"), payload))

    async def test_only_allowlisted_reads(self):
        def field(code, props=("read",)):
            return SimpleNamespace(uuid=BASE.format(code), properties=props)
        battery = field("2a19")
        model = field("2a24")
        services = [
            SimpleNamespace(uuid=BASE.format("180f"), characteristics=[battery, model]),
            SimpleNamespace(uuid=BASE.format("180a"), characteristics=[field("2a25"), model]),
            SimpleNamespace(uuid=BASE.format("180f"), characteristics=[field("2a19", ("write",))]),
        ]
        client = SimpleNamespace(services=services, read_gatt_char=AsyncMock(side_effect=[bytes([0]), b"DEMO"]))
        result = await read_standard(client)
        self.assertEqual(result, {"Batería": "0 %", "Modelo declarado": "DEMO"})
        self.assertEqual(client.read_gatt_char.await_count, 2)
