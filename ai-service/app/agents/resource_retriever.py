"""Component 5: Learning Resource Retriever (Vector Search powered)"""

from typing import List, Optional
from app.schemas.models import LearningResourceSchema
from app.vectorstore.resource_store import get_resource_store


def retrieve_learning_resources(
    query: str,
    technologies: Optional[List[str]] = None,
    difficulty: Optional[str] = None,
    top_k: int = 5,
) -> List[LearningResourceSchema]:
    """Retrieve semantically relevant, verified learning resources via vector search."""
    store = get_resource_store()
    mapped_diff = difficulty if difficulty in ("beginner", "intermediate", "advanced") else None
    if difficulty == "expert":
        mapped_diff = "advanced"
    return store.search(
        query=query,
        technologies=technologies or [],
        difficulty=mapped_diff,
        top_k=top_k,
    )
