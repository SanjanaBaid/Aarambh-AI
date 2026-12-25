import hashlib
import math
import re

import chromadb
import pytest
from chromadb import Documents, EmbeddingFunction, Embeddings

from app.rag.knowledge import load_knowledge
from app.rag.retriever import COLLECTION_PREFIX, Retriever


class WordHashEmbedding(EmbeddingFunction[Documents]):
    def __init__(self):
        pass

    def __call__(self, input: Documents) -> Embeddings:
        vectors = []
        for text in input:
            vector = [0.0] * 8192
            for word in re.findall(r"[a-z0-9]+", text.lower()):
                vector[int(hashlib.md5(word.encode()).hexdigest(), 16) % 8192] += 1.0
            norm = math.sqrt(sum(value * value for value in vector)) or 1.0
            vectors.append([value / norm for value in vector])
        return vectors

    @staticmethod
    def name() -> str:
        return "word_hash_for_tests"

    def get_config(self):
        return {}

    @staticmethod
    def build_from_config(config):
        return WordHashEmbedding()


@pytest.fixture
def retriever():
    client = chromadb.EphemeralClient()
    built = Retriever(
        client, load_knowledge(), embedding_function=WordHashEmbedding(), max_distance=0.9
    )
    yield built
    for existing in client.list_collections():
        name = existing if isinstance(existing, str) else existing.name
        if name.startswith(COLLECTION_PREFIX):
            client.delete_collection(name)