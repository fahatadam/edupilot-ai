"""Usage repository boundary with a bounded in-memory implementation.

The Intelligence Service remains stateless in this phase. Production persistence is
intentionally isolated behind this Protocol so a future approved sink (for example a
NestJS-owned Supabase table) can be added without changing LLMManager or tracker code.
"""

from __future__ import annotations

from collections import deque
from threading import RLock
from typing import Protocol, runtime_checkable

from app.usage.schemas import RequestOutcome, UsageRecord


@runtime_checkable
class UsageRepository(Protocol):
    """Write/query boundary for normalized usage records."""

    def record(self, usage_record: UsageRecord) -> bool:
        """Persist one record, returning False when it is an idempotent duplicate."""
        ...

    def list_records(
        self,
        *,
        limit: int | None = None,
        provider: str | None = None,
        model: str | None = None,
        feature: str | None = None,
        request_id: str | None = None,
        outcome: RequestOutcome | None = None,
    ) -> tuple[UsageRecord, ...]:
        """Return matching records in insertion order (latest N when limit is set)."""
        ...

    def count(self) -> int:
        """Return the number of stored records."""
        ...

    def clear(self) -> None:
        """Remove all in-memory or test records."""
        ...


class InMemoryUsageRepository:
    """Thread-safe, bounded usage repository for tests, local runs, and metrics wiring."""

    def __init__(self, *, max_records: int = 10_000) -> None:
        if max_records < 1:
            raise ValueError("max_records must be at least 1.")
        self._max_records = max_records
        self._records: deque[UsageRecord] = deque()
        self._record_ids: set[str] = set()
        self._deduplication_keys: set[str] = set()
        self._lock = RLock()

    @property
    def max_records(self) -> int:
        return self._max_records

    def record(self, usage_record: UsageRecord) -> bool:
        record_id = str(usage_record.record_id)
        with self._lock:
            if (
                record_id in self._record_ids
                or usage_record.deduplication_key in self._deduplication_keys
            ):
                return False
            if len(self._records) >= self._max_records:
                evicted = self._records.popleft()
                self._record_ids.discard(str(evicted.record_id))
                self._deduplication_keys.discard(evicted.deduplication_key)
            self._records.append(usage_record)
            self._record_ids.add(record_id)
            self._deduplication_keys.add(usage_record.deduplication_key)
            return True

    def list_records(
        self,
        *,
        limit: int | None = None,
        provider: str | None = None,
        model: str | None = None,
        feature: str | None = None,
        request_id: str | None = None,
        outcome: RequestOutcome | None = None,
    ) -> tuple[UsageRecord, ...]:
        with self._lock:
            records = list(self._records)
        matching = [
            item
            for item in records
            if (provider is None or item.provider == provider)
            and (model is None or item.model == model)
            and (feature is None or item.feature == feature)
            and (request_id is None or item.request_id == request_id)
            and (outcome is None or item.outcome is outcome)
        ]
        if limit is not None:
            if limit < 0:
                raise ValueError("limit cannot be negative.")
            return tuple(matching[-limit:]) if limit > 0 else ()
        return tuple(matching)

    def count(self) -> int:
        with self._lock:
            return len(self._records)

    def clear(self) -> None:
        with self._lock:
            self._records.clear()
            self._record_ids.clear()
            self._deduplication_keys.clear()
