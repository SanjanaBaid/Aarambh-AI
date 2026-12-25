import hashlib
import json
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from app.schemas.schemes import KnowledgeDoc

KNOWLEDGE_PATH = Path(__file__).resolve().parent / "knowledge" / "schemes.json"

SECTION_LABELS = {
    "overview": "Overview",
    "benefits": "Benefits and limits",
    "eligibility": "Who can apply",
    "how_to_apply": "How to apply",
    "caveats": "Things to check",
}


@dataclass(frozen=True)
class Chunk:
    id: str
    doc_id: str
    section: str
    text: str


@lru_cache(maxsize=1)
def load_knowledge() -> tuple[KnowledgeDoc, ...]:
    raw = json.loads(KNOWLEDGE_PATH.read_text(encoding="utf-8"))
    return tuple(KnowledgeDoc.model_validate(item) for item in raw)


def knowledge_by_id() -> dict[str, KnowledgeDoc]:
    return {doc.id: doc for doc in load_knowledge()}


def fingerprint(docs) -> str:
    payload = json.dumps([doc.model_dump() for doc in docs], sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def build_chunks(docs) -> list[Chunk]:
    chunks: list[Chunk] = []
    for doc in docs:
        overview = f"{doc.title}. {doc.sections['overview']} Status: {doc.status}"
        chunks.append(Chunk(f"{doc.id}:overview", doc.id, "overview", overview))
        for section in ("benefits", "eligibility", "how_to_apply"):
            text = doc.sections.get(section)
            if text:
                chunks.append(
                    Chunk(
                        f"{doc.id}:{section}",
                        doc.id,
                        section,
                        f"{doc.title} ({SECTION_LABELS[section]}): {text}",
                    )
                )
        if doc.caveats:
            chunks.append(
                Chunk(
                    f"{doc.id}:caveats",
                    doc.id,
                    "caveats",
                    f"{doc.title} ({SECTION_LABELS['caveats']}): {' '.join(doc.caveats)}",
                )
            )
    return chunks