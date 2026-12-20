"""Centralized Prompt and System Instruction Management for EduPilot AI.

Provides versioned prompt registration, strict variable validation, safe single-pass
rendering, trusted/untrusted separation, and direct integration with `LLMManager`
and Task 05 unified schemas. Contains zero vendor SDK imports.
"""

from app.prompts.dependencies import build_prompt_manager, get_prompt_manager
from app.prompts.exceptions import (
    PromptDefinitionError,
    PromptError,
    PromptNotFoundError,
    PromptRenderError,
    PromptVariableValidationError,
    PromptVersionError,
)
from app.prompts.manager import PromptManager
from app.prompts.models import (
    PromptCategory,
    PromptStatus,
    PromptTemplate,
    RenderedPrompt,
    merge_generation_configs,
    parse_semver,
)
from app.prompts.registry import PromptRegistry
from app.prompts.renderer import PromptRenderer, extract_template_placeholders
from app.prompts.templates import (
    ACADEMY_LEARNING_SUMMARY_V1,
    ASSESSMENT_QUIZ_GENERATION_V1,
    DEFAULT_PROMPT_TEMPLATES,
    EDUTUTOR_CONCEPT_EXPLANATION_V1,
    MENTOR_ACADEMIC_GUIDANCE_V1,
    create_default_prompt_registry,
    register_default_prompts,
)
from app.prompts.variables import (
    PromptVariableSpec,
    PromptVariableType,
    resolve_and_validate_variables,
    validate_single_variable_value,
)

__all__ = [
    "ACADEMY_LEARNING_SUMMARY_V1",
    "ASSESSMENT_QUIZ_GENERATION_V1",
    "DEFAULT_PROMPT_TEMPLATES",
    "EDUTUTOR_CONCEPT_EXPLANATION_V1",
    "MENTOR_ACADEMIC_GUIDANCE_V1",
    "PromptCategory",
    "PromptDefinitionError",
    "PromptError",
    "PromptManager",
    "PromptNotFoundError",
    "PromptRegistry",
    "PromptRenderError",
    "PromptRenderer",
    "PromptStatus",
    "PromptTemplate",
    "PromptVariableSpec",
    "PromptVariableType",
    "PromptVariableValidationError",
    "PromptVersionError",
    "RenderedPrompt",
    "build_prompt_manager",
    "create_default_prompt_registry",
    "extract_template_placeholders",
    "get_prompt_manager",
    "merge_generation_configs",
    "parse_semver",
    "register_default_prompts",
    "resolve_and_validate_variables",
    "validate_single_variable_value",
]
