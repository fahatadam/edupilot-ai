"""Controlled centralized ToolRegistry for approved application tool definitions."""

from __future__ import annotations

import inspect
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from typing import Any

from app.llm.contracts import ToolDeclaration
from app.tools.exceptions import ToolNotFoundError, ToolRegistrationError
from app.tools.models import (
    ToolAuthorizationContext,
    ToolDefinition,
)

ToolHandler = Callable[
    [dict[str, Any], ToolAuthorizationContext],
    dict[str, Any] | list[Any] | Awaitable[dict[str, Any] | list[Any]],
]


@dataclass
class _RegisteredTool:
    definition: ToolDefinition
    handler: ToolHandler | None = None


class ToolRegistry:
    """Manages explicitly approved tool definitions and optional registered handlers.

    Never auto-discovers or exposes arbitrary Python functions to models.
    """

    def __init__(self) -> None:
        self._by_id: dict[str, _RegisteredTool] = {}
        self._id_by_name: dict[str, str] = {}

    def register(
        self,
        definition: object,
        *,
        handler: ToolHandler | None = None,
    ) -> ToolDefinition:
        """Register an approved ToolDefinition and optional execution handler."""
        if not isinstance(definition, ToolDefinition):
            raise ToolRegistrationError(
                "Only validated ToolDefinition instances can be registered."
            )
        if definition.tool_id in self._by_id:
            raise ToolRegistrationError(
                f"Tool id '{definition.tool_id}' is already registered.",
                tool_name=definition.name,
            )
        if definition.name in self._id_by_name:
            raise ToolRegistrationError(
                f"Tool name '{definition.name}' is already registered.",
                tool_name=definition.name,
            )
        if handler is not None and not callable(handler):
            raise ToolRegistrationError(
                f"Handler for tool '{definition.name}' must be callable.",
                tool_name=definition.name,
            )

        self._by_id[definition.tool_id] = _RegisteredTool(definition=definition, handler=handler)
        self._id_by_name[definition.name] = definition.tool_id
        return definition

    def register_handler(self, tool_name_or_id: str, handler: ToolHandler) -> None:
        """Attach an execution handler to an already-registered tool."""
        if not callable(handler):
            raise ToolRegistrationError(
                f"Handler for tool '{tool_name_or_id}' must be callable.",
                tool_name=tool_name_or_id,
            )
        entry = self._resolve_entry(tool_name_or_id)
        entry.handler = handler

    def _resolve_entry(self, tool_name_or_id: str) -> _RegisteredTool:
        cleaned = tool_name_or_id.strip()
        if cleaned in self._by_id:
            return self._by_id[cleaned]
        mapped_id = self._id_by_name.get(cleaned)
        if mapped_id is not None:
            return self._by_id[mapped_id]
        raise ToolNotFoundError(
            f"Tool '{cleaned}' is not registered.",
            tool_name=cleaned,
        )

    def is_registered(self, tool_name_or_id: str) -> bool:
        cleaned = tool_name_or_id.strip()
        return cleaned in self._by_id or cleaned in self._id_by_name

    def get(self, tool_id: str) -> ToolDefinition:
        cleaned = tool_id.strip()
        entry = self._by_id.get(cleaned)
        if entry is None:
            raise ToolNotFoundError(f"Tool id '{cleaned}' is not registered.", tool_name=cleaned)
        return entry.definition

    def get_by_name(self, tool_name: str) -> ToolDefinition:
        cleaned = tool_name.strip()
        mapped_id = self._id_by_name.get(cleaned)
        if mapped_id is None:
            raise ToolNotFoundError(
                f"Tool '{cleaned}' is not registered.",
                tool_name=cleaned,
            )
        return self._by_id[mapped_id].definition

    def get_handler(self, tool_name_or_id: str) -> ToolHandler | None:
        return self._resolve_entry(tool_name_or_id).handler

    def set_enabled(self, tool_name_or_id: str, *, enabled: bool) -> ToolDefinition:
        entry = self._resolve_entry(tool_name_or_id)
        updated = entry.definition.model_copy(update={"enabled": enabled})
        entry.definition = updated
        return updated

    def disable(self, tool_name_or_id: str) -> ToolDefinition:
        return self.set_enabled(tool_name_or_id, enabled=False)

    def enable(self, tool_name_or_id: str) -> ToolDefinition:
        return self.set_enabled(tool_name_or_id, enabled=True)

    def remove(self, tool_name_or_id: str) -> None:
        entry = self._resolve_entry(tool_name_or_id)
        self._id_by_name.pop(entry.definition.name, None)
        self._by_id.pop(entry.definition.tool_id, None)

    def list_for_feature(self, feature: str | None = None) -> tuple[ToolDefinition, ...]:
        """Return only enabled tools permitted for `feature`."""
        result: list[ToolDefinition] = []
        for entry in self._by_id.values():
            defn = entry.definition
            if not defn.enabled:
                continue
            if defn.allowed_features and (feature is None or feature not in defn.allowed_features):
                continue
            result.append(defn)
        return tuple(result)

    def list_declarations_for_feature(
        self,
        feature: str | None = None,
    ) -> tuple[ToolDeclaration, ...]:
        """Return provider-independent ToolDeclarations for enabled feature tools."""
        return tuple(defn.to_llm_declaration() for defn in self.list_for_feature(feature))

    async def invoke_handler(
        self,
        tool_name: str,
        arguments: dict[str, Any],
        context: ToolAuthorizationContext,
    ) -> dict[str, Any] | list[Any]:
        """Invoke the registered handler for `tool_name` (sync or async)."""
        entry = self._resolve_entry(tool_name)
        if entry.handler is None:
            raise ToolNotFoundError(
                f"No execution handler is registered for tool '{entry.definition.name}'.",
                tool_name=entry.definition.name,
            )
        outcome = entry.handler(arguments, context)
        if inspect.isawaitable(outcome):
            return await outcome
        return outcome
