"""Safe, single-pass, non-executing template renderer for EduPilot AI prompts.

Security properties:
- Never invokes `eval`, `exec`, `str.format`, or Jinja/expression evaluation.
- Accepts strictly `{{ variable_name }}` placeholders matching `^[a-z][a-z0-9_]{0,63}$`.
- Rejects malformed `{{ ... }}`, unclosed `{{`, stray `}}`, or `{% ... %}` blocks in templates.
- Performs single-pass regex substitution so `{{ anything }}` inside untrusted user
  variable values is emitted verbatim and NEVER re-evaluated as template syntax.
- Leaves single `{` and `}` untouched so JSON examples in prompts require zero escaping.
"""

from __future__ import annotations

import re
from collections.abc import Mapping

from app.prompts.exceptions import PromptDefinitionError, PromptRenderError

_VALID_PLACEHOLDER_RE = re.compile(r"\{\{\s*([a-z][a-z0-9_]{0,63})\s*\}\}")
_TOKEN_SCAN_RE = re.compile(r"\{\{|\}\}|\{%|%\}|\{#|#\}")


def extract_template_placeholders(
    template_text: str,
    *,
    template_label: str = "template",
    prompt_id: str | None = None,
    version: str | None = None,
) -> tuple[str, ...]:
    """Validate template delimiter syntax and return ordered unique placeholder names."""
    # Strip valid `{{ var_name }}` occurrences first; if any `{{`, `}}`, `{%`, `%}`, `{#`, `#}`
    # delimiters remain, the template contains malformed or expression-like syntax.
    stripped = _VALID_PLACEHOLDER_RE.sub("", template_text)
    leftover = _TOKEN_SCAN_RE.search(stripped)
    if leftover is not None:
        token = leftover.group(0)
        raise PromptDefinitionError(
            f"Malformed template syntax near '{token}' in {template_label}; "
            "only '{{ variable_name }}' placeholders are permitted.",
            prompt_id=prompt_id,
            version=version,
        )

    ordered_unique: list[str] = []
    seen: set[str] = set()
    for match in _VALID_PLACEHOLDER_RE.finditer(template_text):
        var_name = match.group(1)
        if var_name not in seen:
            seen.add(var_name)
            ordered_unique.append(var_name)
    return tuple(ordered_unique)


class PromptRenderer:
    """Stateless, single-pass renderer substituting pre-validated bindings into templates."""

    def render_text(
        self,
        template_text: str,
        bindings: Mapping[str, str],
        *,
        template_label: str = "template",
        prompt_id: str | None = None,
        version: str | None = None,
    ) -> str:
        """Substitute `{{ var }}` placeholders in a single pass without recursive evaluation."""
        try:
            placeholders = extract_template_placeholders(
                template_text,
                template_label=template_label,
                prompt_id=prompt_id,
                version=version,
            )
        except PromptDefinitionError as error:
            raise PromptRenderError(
                error.message,
                prompt_id=prompt_id,
                version=version,
            ) from error

        missing = [name for name in placeholders if name not in bindings]
        if missing:
            raise PromptRenderError(
                f"Missing rendered binding(s) for {template_label}: {', '.join(missing)}.",
                prompt_id=prompt_id,
                version=version,
            )

        def _replace(match: re.Match[str]) -> str:
            return bindings[match.group(1)]

        return _VALID_PLACEHOLDER_RE.sub(_replace, template_text)
