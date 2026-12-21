"""Reusable built-in prompt templates for core EduPilot AI educational workflows.

All built-in templates keep trusted system instructions static and place student-supplied
data strictly inside validated `user_template` placeholders.
"""

from __future__ import annotations

from app.agents.edututor.agent import INSTRUCTIONS as EDUTUTOR_BASE_INSTRUCTIONS
from app.agents.mentor.agent import INSTRUCTIONS as MENTOR_BASE_INSTRUCTIONS
from app.agents.orchestrator import UNTRUSTED_DATA_POLICY
from app.llm.contracts import (
    GenerationConfig,
    ResponseFormatType,
    StructuredOutputFormat,
    StructuredOutputSpec,
)
from app.prompts.models import PromptCategory, PromptStatus, PromptTemplate
from app.prompts.registry import PromptRegistry
from app.prompts.variables import PromptVariableSpec, PromptVariableType

EDUTUTOR_CONCEPT_EXPLANATION_V1 = PromptTemplate(
    prompt_id="edututor.concept_explanation",
    version="1.0.0",
    name="EduTutor Concept Explanation",
    description="Explains academic concepts and guides problem-solving at the student's study level.",
    category=PromptCategory.TUTORING,
    status=PromptStatus.ACTIVE,
    system_instruction=EDUTUTOR_BASE_INSTRUCTIONS + UNTRUSTED_DATA_POLICY,
    user_template=(
        "Academic study level: {{ study_level }}\n"
        "Course or topic context: {{ course_context }}\n\n"
        "Student question (untrusted user content):\n"
        "{{ question }}"
    ),
    variables=(
        PromptVariableSpec(
            name="question",
            var_type=PromptVariableType.STRING,
            required=True,
            description="Student's academic question or problem statement.",
            min_length=1,
            max_length=8_000,
        ),
        PromptVariableSpec(
            name="study_level",
            var_type=PromptVariableType.INTEGER,
            required=False,
            default=200,
            description="University study level (100-900).",
            min_value=100,
            max_value=900,
        ),
        PromptVariableSpec(
            name="course_context",
            var_type=PromptVariableType.STRING,
            required=False,
            default="General university curriculum",
            description="Optional course title or subject context.",
            min_length=1,
            max_length=2_000,
        ),
    ),
    generation_config=GenerationConfig(temperature=0.4, max_output_tokens=1_536),
)

MENTOR_ACADEMIC_GUIDANCE_V1 = PromptTemplate(
    prompt_id="mentor.academic_guidance",
    version="1.0.0",
    name="EduPilot Mentor Academic & Career Guidance",
    description="Provides practical study roadmap and career-alignment suggestions.",
    category=PromptCategory.MENTORSHIP,
    status=PromptStatus.ACTIVE,
    system_instruction=MENTOR_BASE_INSTRUCTIONS + UNTRUSTED_DATA_POLICY,
    user_template=(
        "Academic study level: {{ study_level }}\n"
        "Current academic focus: {{ current_focus }}\n\n"
        "Student career or academic goal (untrusted user content):\n"
        "{{ student_goal }}"
    ),
    variables=(
        PromptVariableSpec(
            name="student_goal",
            var_type=PromptVariableType.STRING,
            required=True,
            description="Student's stated academic or career planning question.",
            min_length=1,
            max_length=4_000,
        ),
        PromptVariableSpec(
            name="study_level",
            var_type=PromptVariableType.INTEGER,
            required=False,
            default=200,
            description="University study level (100-900).",
            min_value=100,
            max_value=900,
        ),
        PromptVariableSpec(
            name="current_focus",
            var_type=PromptVariableType.STRING,
            required=False,
            default="Not specified",
            description="Optional degree track or skill focus.",
            min_length=1,
            max_length=2_000,
        ),
    ),
    generation_config=GenerationConfig(temperature=0.5, max_output_tokens=1_536),
)

ACADEMY_LEARNING_SUMMARY_V1 = PromptTemplate(
    prompt_id="academy.learning_summary",
    version="1.0.0",
    name="Learning Academy Study Summary",
    description="Produces concise, faithful revision summaries from supplied study notes.",
    category=PromptCategory.SUMMARIZATION,
    status=PromptStatus.ACTIVE,
    system_instruction=(
        "You are an academic summarization assistant for EduPilot AI Learning Academy.\n"
        "Summarize only the concepts supported by the supplied study material.\n"
        "Highlight core definitions, key relationships, and any open questions for review.\n"
        "Never fabricate external citations, authors, or unsupported factual claims."
        + UNTRUSTED_DATA_POLICY
    ),
    user_template=(
        "Revision focus: {{ focus_area }}\n\n"
        "Source study material (untrusted user content):\n"
        "{{ source_material }}"
    ),
    variables=(
        PromptVariableSpec(
            name="source_material",
            var_type=PromptVariableType.STRING,
            required=True,
            description="Lecture notes or passage supplied for summarization.",
            min_length=1,
            max_length=24_000,
        ),
        PromptVariableSpec(
            name="focus_area",
            var_type=PromptVariableType.STRING,
            required=False,
            default="Key concepts and definitions",
            description="Specific theme to emphasize during summarization.",
            min_length=1,
            max_length=500,
        ),
    ),
    generation_config=GenerationConfig(temperature=0.3, max_output_tokens=1_024),
)

_PRACTICE_QUIZ_JSON_SCHEMA = {
    "type": "object",
    "properties": {
        "topic": {"type": "string"},
        "questions": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "question": {"type": "string"},
                    "options": {"type": "array", "items": {"type": "string"}},
                    "correct_option": {"type": "string"},
                    "explanation": {"type": "string"},
                },
                "required": ["question", "options", "correct_option", "explanation"],
            },
        },
    },
    "required": ["topic", "questions"],
}

ASSESSMENT_QUIZ_GENERATION_V1 = PromptTemplate(
    prompt_id="assessment.quiz_generation",
    version="1.0.0",
    name="Formative Practice Quiz Generator",
    description="Generates schema-validated formative practice questions with explanations.",
    category=PromptCategory.ASSESSMENT,
    status=PromptStatus.ACTIVE,
    system_instruction=(
        "You are an educational assessment designer for EduPilot AI.\n"
        "Create clear, pedagogically sound multiple-choice practice questions with concise "
        "explanations that reinforce conceptual understanding.\n"
        "Return strictly valid JSON matching the requested schema." + UNTRUSTED_DATA_POLICY
    ),
    user_template=(
        "Target number of questions: {{ question_count }}\n"
        "Quiz topic (untrusted user content):\n"
        "{{ topic }}"
    ),
    variables=(
        PromptVariableSpec(
            name="topic",
            var_type=PromptVariableType.STRING,
            required=True,
            description="Academic topic or concept to assess.",
            min_length=1,
            max_length=1_000,
        ),
        PromptVariableSpec(
            name="question_count",
            var_type=PromptVariableType.INTEGER,
            required=False,
            default=3,
            description="Number of formative practice questions (1-10).",
            min_value=1,
            max_value=10,
        ),
    ),
    generation_config=GenerationConfig(
        temperature=0.2,
        max_output_tokens=2_048,
        response_format=ResponseFormatType.JSON_SCHEMA,
    ),
    structured_output=StructuredOutputSpec(
        output_format=StructuredOutputFormat.JSON_SCHEMA,
        schema_name="PracticeQuiz",
        description="Formative multiple-choice quiz payload.",
        json_schema=_PRACTICE_QUIZ_JSON_SCHEMA,
    ),
)

DEFAULT_PROMPT_TEMPLATES: tuple[PromptTemplate, ...] = (
    EDUTUTOR_CONCEPT_EXPLANATION_V1,
    MENTOR_ACADEMIC_GUIDANCE_V1,
    ACADEMY_LEARNING_SUMMARY_V1,
    ASSESSMENT_QUIZ_GENERATION_V1,
)


def register_default_prompts(registry: PromptRegistry) -> PromptRegistry:
    """Register all built-in EduPilot AI prompt templates into `registry`."""
    for template in DEFAULT_PROMPT_TEMPLATES:
        registry.register(template)
    return registry


def create_default_prompt_registry() -> PromptRegistry:
    """Construct a new PromptRegistry pre-populated with built-in templates."""
    return register_default_prompts(PromptRegistry())
