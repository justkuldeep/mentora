from typing import List, Optional
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from app.schemas.models import LearningResourceSchema
from app.vectorstore.catalog import VERIFIED_RESOURCES


class ResourceVectorStore:
    """In-memory semantic vector index over verified official learning resources.

    Uses character+word n-gram TF-IDF embeddings with L2-normalized cosine similarity
    combined with structured tag overlap and difficulty affinity scoring.
    """

    def __init__(self, records: Optional[List[dict]] = None):
        self.records = records if records is not None else list(VERIFIED_RESOURCES)
        self.vectorizer = TfidfVectorizer(
            ngram_range=(1, 2),
            stop_words="english",
            sublinear_tf=True,
        )
        corpus = [self._record_to_document(r) for r in self.records]
        self.doc_matrix = self.vectorizer.fit_transform(corpus)

    @staticmethod
    def _record_to_document(record: dict) -> str:
        tags = " ".join(record.get("topic_tags", []))
        return (
            f"{record['title']} {record['provider']} "
            f"{tags} {tags} {record['description']} {record['difficulty']}"
        )

    def search(
        self,
        query: str,
        technologies: Optional[List[str]] = None,
        difficulty: Optional[str] = None,
        top_k: int = 5,
    ) -> List[LearningResourceSchema]:
        tech_list = [t.strip().lower() for t in (technologies or []) if t.strip()]
        combined_query = f"{query} {' '.join(tech_list)}".strip()
        if not combined_query:
            combined_query = "software engineering web development"

        query_vec = self.vectorizer.transform([combined_query])
        cos_scores = cosine_similarity(query_vec, self.doc_matrix).flatten()

        ranked = []
        for idx, rec in enumerate(self.records):
            base_score = float(cos_scores[idx])
            rec_tags = {t.lower() for t in rec.get("topic_tags", [])}

            # Boost for direct technology matches
            tag_hits = 0
            for tech in tech_list:
                if tech in rec_tags or any(tech in rt or rt in tech for rt in rec_tags):
                    tag_hits += 1
            tag_boost = min(0.35, tag_hits * 0.14)

            # Soft difficulty affinity boost
            diff_boost = 0.0
            if difficulty and rec.get("difficulty") == difficulty:
                diff_boost = 0.08

            final_score = min(0.99, round(base_score + tag_boost + diff_boost, 3))
            ranked.append((final_score, rec))

        ranked.sort(key=lambda item: item[0], reverse=True)

        results: List[LearningResourceSchema] = []
        seen_urls = set()
        for score, rec in ranked:
            if rec["url"] in seen_urls:
                continue
            seen_urls.add(rec["url"])
            results.append(
                LearningResourceSchema(
                    title=rec["title"],
                    url=rec["url"],
                    resource_type=rec["resource_type"],
                    provider=rec["provider"],
                    topic_tags=rec["topic_tags"],
                    difficulty=rec["difficulty"],
                    description=rec["description"],
                    relevance_score=max(0.15, score),
                )
            )
            if len(results) >= top_k:
                break

        return results


_store_instance: Optional[ResourceVectorStore] = None


def get_resource_store() -> ResourceVectorStore:
    global _store_instance
    if _store_instance is None:
        _store_instance = ResourceVectorStore()
    return _store_instance
