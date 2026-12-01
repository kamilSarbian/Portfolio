import asyncio
import threading

import pytest
from core.concurrency import BoundedWorkers, WorkerBusyError


def test_run_executes_work_off_the_event_loop_thread():
    workers = BoundedWorkers(limit=1, wait_timeout_s=1.0)
    loop_thread = threading.get_ident()

    worker_thread = asyncio.run(workers.run(threading.get_ident))

    assert worker_thread != loop_thread


def test_run_raises_busy_when_no_slot_becomes_free():
    workers = BoundedWorkers(limit=1, wait_timeout_s=0.05)
    assert workers._slots.acquire(timeout=1)
    try:
        with pytest.raises(WorkerBusyError):
            asyncio.run(workers.run(lambda: None))
    finally:
        workers._slots.release()


def test_slot_is_released_after_the_work_fails():
    workers = BoundedWorkers(limit=1, wait_timeout_s=0.05)

    def fail() -> None:
        raise ValueError("work failed")

    with pytest.raises(ValueError):
        asyncio.run(workers.run(fail))

    assert asyncio.run(workers.run(lambda: "ok")) == "ok"


def test_limit_must_be_positive():
    with pytest.raises(ValueError):
        BoundedWorkers(limit=0, wait_timeout_s=1.0)
