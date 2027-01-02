import os
import threading
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

ON_VERCEL = bool(os.getenv("VERCEL"))
if ON_VERCEL:
    os.environ["HOME"] = "/tmp"

import chromadb
from chromadb.config import Settings as ChromaSettings

from app.rag.knowledge import build_chunks, fingerprint, load_knowledge
from app.schemas.schemes import KnowledgeDoc

COLLECTION_PREFIX = "aarambh_kb_"
INDEX_PATH = Path("/tmp/chroma_db") if ON_VERCEL else Path(__file__).resolve().parents[2] / "chroma_db"
MAX_DISTANCE = float(os.getenv("RAG_MAX_DISTANCE", "0.70"))


@dataclass(frozen=True)
class Hit:
    doc: KnowledgeDoc
    section: str
    text: str
    distance: float


class Retriever:
    def __init__(self, client, docs, embedding_function=None, max_distance=None):
        self.docs = {doc.id: doc for doc in docs}
        self.max_distance = MAX_DISTANCE if max_distance is None else max_distance
        name = COLLECTION_PREFIX + fingerprint(docs)[:12]
        for existing in client.list_collections():
            existing_name = existing if isinstance(existing, str) else existing.name
            if existing_name.startswith(COLLECTION_PREFIX) and existing_name != name:
                client.delete_collection(existing_name)
        options = {"embedding_function": embedding_function} if embedding_function else {}
        self.collection = client.get_or_create_collection(
            name=name, metadata={"hnsw:space": "cosine"}, **options
        )
        if self.collection.count() == 0:
            chunks = build_chunks(docs)
            self.collection.add(
                ids=[chunk.id for chunk in chunks],
                documents=[chunk.text for chunk in chunks],
                metadatas=[{"doc_id": chunk.doc_id, "section": chunk.section} for chunk in chunks],
            )

    def search(self, query: str, k: int = 6, max_distance: float | None = None) -> list[Hit]:
        limit = self.max_distance if max_distance is None else max_distance
        result = self.collection.query(
            query_texts=[query],
            n_results=min(k, self.collection.count()),
            include=["documents", "metadatas", "distances"],
        )
        hits = []
        for text, meta, distance in zip(
            result["documents"][0], result["metadatas"][0], result["distances"][0]
        ):
            if distance <= limit:
                hits.append(Hit(self.docs[meta["doc_id"]], meta["section"], text, float(distance)))
        return hits


_lock = threading.Lock()


@lru_cache(maxsize=1)
def _build_default() -> Retriever:
    client = chromadb.PersistentClient(
        path=str(INDEX_PATH), settings=ChromaSettings(anonymized_telemetry=False)
    )
    return Retriever(client, load_knowledge())


def get_retriever() -> Retriever:
    with _lock:
        return _build_default()