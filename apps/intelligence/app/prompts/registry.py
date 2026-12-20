"""In-memory versioned registry for reusable PromptTemplate definitions.

Storage & migration note:
Prompts are registered as immutable versioned Python definitions in Phase 2 so changes
are code-reviewed, type-checked, and deterministically deployed without introducing a
separate prompt database prematurely. Because lookups flow exclusively through
`PromptRegistry` / `PromptManager`, a read-only database or cache adapter can back the
same interface in future phases if runtime authoring is ever required.
"""

from __future__ import annotations

import logging

from app.prompts.exceptions import (
    PromptDefinitionError,
    PromptNotFoundError,
    PromptVersionError,
)
from app.prompts.models import PromptStatus, PromptTemplate, parse_semver

logger = logging.getLogger("edupilot.intelligence.prompts.registry")


class PromptRegistry:
    """Stores immutable versioned PromptTemplates and resolves active or pinned versions."""

    def __init__(self) -> None:
        self._store: dict[str, dict[str, PromptTemplate]] = {}
        self._pinned_active: dict[str, str] = {}

    def register(
        self,
        template: object,
        *,
        pin_active: bool = False,
    ) -> PromptTemplate:
        """Register an immutable PromptTemplate version, rejecting duplicate overwrites."""
        if not isinstance(template, PromptTemplate):
            raise PromptDefinitionError(
                "Only validated PromptTemplate instances can be registered."
            )

        versions = self._store.setdefault(template.prompt_id, {})
        if template.version in versions:
            raise PromptDefinitionError(
                f"Prompt '{template.prompt_id}' version '{template.version}' is already "
                "registered; publish a new semantic version instead of overwriting.",
                prompt_id=template.prompt_id,
                version=template.version,
            )

        versions[template.version] = template
        if pin_active:
            self.set_active_version(template.prompt_id, template.version)
        return template

    def set_active_version(self, prompt_id: str, version: str) -> PromptTemplate:
        """Explicitly pin an existing ACTIVE version as the default for `prompt_id`."""
        cleaned_id = prompt_id.strip()
        cleaned_ver = version.strip()
        versions = self._store.get(cleaned_id)
        if not versions:
            raise PromptNotFoundError(
                f"Prompt '{cleaned_id}' is not registered.",
                prompt_id=cleaned_id,
            )
        target = versions.get(cleaned_ver)
        if target is None:
            raise PromptVersionError(
                f"Version '{cleaned_ver}' is not registered for prompt '{cleaned_id}'.",
                prompt_id=cleaned_id,
                version=cleaned_ver,
            )
        if target.status is not PromptStatus.ACTIVE:
            raise PromptVersionError(
                f"Cannot pin version '{cleaned_ver}' of prompt '{cleaned_id}' as active "
                f"because its status is '{target.status}'.",
                prompt_id=cleaned_id,
                version=cleaned_ver,
                status_code=400,
            )
        self._pinned_active[cleaned_id] = cleaned_ver
        return target

    def is_registered(self, prompt_id: str, *, version: str | None = None) -> bool:
        """Return True if `prompt_id` (and optional `version`) exists in the registry."""
        cleaned_id = prompt_id.strip()
        versions = self._store.get(cleaned_id)
        if not versions:
            return False
        if version is None:
            return True
        return version.strip() in versions

    def list_prompt_ids(self) -> tuple[str, ...]:
        """Return all registered prompt identifiers in registration order."""
        return tuple(self._store.keys())

    def list_versions(self, prompt_id: str) -> tuple[PromptTemplate, ...]:
        """Return all registered versions for `prompt_id` ordered by ascending SemVer."""
        cleaned_id = prompt_id.strip()
        versions = self._store.get(cleaned_id)
        if not versions:
            raise PromptNotFoundError(
                f"Prompt '{cleaned_id}' is not registered.",
                prompt_id=cleaned_id,
            )
        return tuple(sorted(versions.values(), key=lambda item: item.semver_tuple))

    def resolve_active(self, prompt_id: str) -> PromptTemplate:
        """Deterministically resolve the active version for `prompt_id`."""
        cleaned_id = prompt_id.strip()
        versions = self._store.get(cleaned_id)
        if not versions:
            raise PromptNotFoundError(
                f"Prompt '{cleaned_id}' is not registered.",
                prompt_id=cleaned_id,
            )

        pinned_ver = self._pinned_active.get(cleaned_id)
        if pinned_ver is not None:
            pinned_template = versions.get(pinned_ver)
            if pinned_template is not None and pinned_template.status is PromptStatus.ACTIVE:
                return pinned_template

        active_candidates = [
            item for item in versions.values() if item.status is PromptStatus.ACTIVE
        ]
        if not active_candidates:
            raise PromptVersionError(
                f"Prompt '{cleaned_id}' has no active versions available.",
                prompt_id=cleaned_id,
                status_code=404,
            )
        return max(active_candidates, key=lambda item: item.semver_tuple)

    def get(
        self,
        prompt_id: str,
        *,
        version: str | None = None,
        allow_non_active: bool = False,
    ) -> PromptTemplate:
        """Retrieve either the active version or an explicitly requested SemVer version."""
        if version is None:
            return self.resolve_active(prompt_id)

        cleaned_id = prompt_id.strip()
        versions = self._store.get(cleaned_id)
        if not versions:
            raise PromptNotFoundError(
                f"Prompt '{cleaned_id}' is not registered.",
                prompt_id=cleaned_id,
            )

        cleaned_ver = version.strip()
        try:
            parse_semver(cleaned_ver)
        except ValueError as error:
            raise PromptVersionError(
                f"Invalid semantic version '{cleaned_ver}' requested for '{cleaned_id}'.",
                prompt_id=cleaned_id,
                version=cleaned_ver,
                status_code=400,
            ) from error

        target = versions.get(cleaned_ver)
        if target is None:
            raise PromptVersionError(
                f"Version '{cleaned_ver}' is not registered for prompt '{cleaned_id}'.",
                prompt_id=cleaned_id,
                version=cleaned_ver,
                status_code=404,
            )

        if target.status in (PromptStatus.DRAFT, PromptStatus.INACTIVE) and not allow_non_active:
            raise PromptVersionError(
                f"Prompt '{cleaned_id}' version '{cleaned_ver}' has status '{target.status}' "
                "and is unavailable for execution.",
                prompt_id=cleaned_id,
                version=cleaned_ver,
                status_code=400,
            )

        if target.status is PromptStatus.DEPRECATED:
            logger.warning(
                "deprecated_prompt_version_used",
                extra={"prompt_id": cleaned_id, "prompt_version": cleaned_ver},
            )

        return target
