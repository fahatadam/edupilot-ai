import json

from app.schemas.requests import AgentRequest


def build_user_envelope(request: AgentRequest) -> str:
    """Serialize untrusted student context and message into a JSON user-role envelope.

    Student identity (studentId) is intentionally excluded from provider prompts.
    """
    return json.dumps(
        {
            "student_context": request.context.model_dump(),
            "student_message": request.message,
        },
        ensure_ascii=False,
    )
