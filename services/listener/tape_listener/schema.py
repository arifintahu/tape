"""Compat shim — `tape_listener.schema` re-exports from `core.schema`.

The canonical module is `tape_listener.core.schema`. This file exists so
existing imports (tests, the SDK's wallet integration, the integration
suite) keep working through the v0 -> v1 layout change.
"""

from .core.schema import (  # noqa: F401
    Decision,
    Side,
    bytes32_id,
    keccak256,
)

# Legacy private name some callers reached for; keep working but discourage.
from .core.schema import keccak256 as _keccak256  # noqa: F401
