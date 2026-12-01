from __future__ import annotations

import threading
from collections.abc import Callable
from typing import ParamSpec, TypeVar

from starlette.concurrency import run_in_threadpool

P = ParamSpec("P")
T = TypeVar("T")


class WorkerBusyError(RuntimeError):
    """Raised when no worker slot becomes free within the wait timeout."""


class BoundedWorkers:
    """Run blocking work in the threadpool with a cap on concurrent executions.

    CPU-heavy calls (image decoding, CLIP inference) must not run on the event
    loop, and running many of them at once can exhaust memory. Waiting for a slot
    happens inside a worker thread with a timeout, so the event loop stays free
    and the limiter does not depend on a particular event loop.
    """

    def __init__(self, limit: int, wait_timeout_s: float) -> None:
        if limit < 1:
            raise ValueError("limit must be at least 1")
        self._slots = threading.BoundedSemaphore(limit)
        self.wait_timeout_s = wait_timeout_s

    def _run_with_slot(self, func: Callable[P, T], *args: P.args, **kwargs: P.kwargs) -> T:
        if not self._slots.acquire(timeout=self.wait_timeout_s):
            raise WorkerBusyError("All worker slots are busy.")
        try:
            return func(*args, **kwargs)
        finally:
            self._slots.release()

    async def run(self, func: Callable[P, T], *args: P.args, **kwargs: P.kwargs) -> T:
        """Run ``func`` in the threadpool once a worker slot is available.

        Raises:
            WorkerBusyError: If no slot becomes free within ``wait_timeout_s``.
        """

        return await run_in_threadpool(self._run_with_slot, func, *args, **kwargs)
