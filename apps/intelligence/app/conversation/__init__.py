"""Conversation History and Context Management for EduPilot AI (Phase 2 – Task 07).

Prepares validated, ordered, token-budgeted multi-turn context for `LLMManager`
using trusted system instructions from `PromptManager` and Task 05 contracts.
Contains zero vendor SDK imports and zero independent student authorization logic.
"""

from app.conversation.budget_manager import BudgetManager
from app.conversation.context_builder import ContextBuilder
from app.conversation.dependencies import build_conversation_manager, get_conversation_manager
from app.conversation.exceptions import (
    ConversationBudgetError,
    ConversationContextError,
    ConversationError,
    ConversationIdentifierError,
    ConversationMessageError,
    ConversationOrderError,
    ConversationSummaryError,
    ConversationTokenLimitExceededError,
)
from app.conversation.history import HistoryProcessor
from app.conversation.manager import ConversationManager
from app.conversation.message_validator import MessageValidator
from app.conversation.models import (
    ContextBudgetBreakdown,
    ContextPreparationMetadata,
    ContextStrategy,
    ConversationMessage,
    PreparedConversationContext,
    TokenBudgetPolicy,
    TokenCountSource,
    validate_conversation_id,
)
from app.conversation.summaries import (
    ConversationSummary,
    SummaryProvider,
    format_summary_as_history_message,
    validate_summary_for_conversation,
)
from app.conversation.token_counter import (
    HeuristicTokenCounter,
    ProviderTokenCounterAdapter,
    TokenCounter,
    TokenCountResult,
)
from app.conversation.truncation import (
    DEFAULT_TRUNCATION_STRATEGIES,
    RecentExchangePriorityStrategy,
    SlidingWindowStrategy,
    SummaryAndRecentStrategy,
    TruncationResult,
    TruncationStrategy,
)
from app.llm.contracts import MessageRole

__all__ = [
    "DEFAULT_TRUNCATION_STRATEGIES",
    "BudgetManager",
    "ContextBudgetBreakdown",
    "ContextBuilder",
    "ContextPreparationMetadata",
    "ContextStrategy",
    "ConversationBudgetError",
    "ConversationContextError",
    "ConversationError",
    "ConversationIdentifierError",
    "ConversationManager",
    "ConversationMessage",
    "ConversationMessageError",
    "ConversationOrderError",
    "ConversationSummary",
    "ConversationSummaryError",
    "ConversationTokenLimitExceededError",
    "HeuristicTokenCounter",
    "HistoryProcessor",
    "MessageRole",
    "MessageValidator",
    "PreparedConversationContext",
    "ProviderTokenCounterAdapter",
    "RecentExchangePriorityStrategy",
    "SlidingWindowStrategy",
    "SummaryAndRecentStrategy",
    "SummaryProvider",
    "TokenBudgetPolicy",
    "TokenCountResult",
    "TokenCountSource",
    "TokenCounter",
    "TruncationResult",
    "TruncationStrategy",
    "build_conversation_manager",
    "format_summary_as_history_message",
    "get_conversation_manager",
    "validate_conversation_id",
    "validate_summary_for_conversation",
]
