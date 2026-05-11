"""Tape listener service.

Tails whitelisted Hyperliquid wallets, normalizes position deltas into the
canonical Decision schema, pins each decision's hash to Arc, and serves the
decision content to buyers who have paid via AccessGate.
"""

__version__ = "0.1.0"
