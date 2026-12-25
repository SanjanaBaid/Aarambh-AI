import chromadb

from app.rag.knowledge import load_knowledge
from app.rag.retriever import COLLECTION_PREFIX, Retriever
from conftest import WordHashEmbedding


def top_ids(retriever, query, k=4):
    return [hit.doc.id for hit in retriever.search(query, k=k)]


def test_loan_question_finds_the_loan_schemes(retriever):
    found = top_ids(retriever, "collateral free loan for women entrepreneurs", k=8)
    assert "cgtmse" in found
    assert "pmmy" in found
    assert "gst" not in found


def test_gst_question_finds_gst(retriever):
    assert top_ids(retriever, "GST registration limit turnover")[0] == "gst"


def test_food_licence_question_finds_fssai(retriever):
    assert top_ids(retriever, "food licence basic registration turnover")[0] == "fssai"


def test_artisan_question_finds_vishwakarma(retriever):
    assert top_ids(retriever, "traditional artisans craftspeople toolkit stipend trades")[0] == "pm_vishwakarma"


def test_unrelated_question_returns_nothing(retriever):
    assert retriever.search("quantum physics lecture notes") == []


def test_hits_carry_the_source_details(retriever):
    hit = retriever.search("PMEGP subsidy rate", k=1)[0]
    assert hit.doc.id == "pmegp"
    assert hit.doc.source_url.startswith("https://")
    assert hit.doc.verified_on


def test_changed_knowledge_replaces_the_old_index():
    client = chromadb.EphemeralClient()
    docs = list(load_knowledge())
    Retriever(client, docs, embedding_function=WordHashEmbedding())
    changed = [docs[0].model_copy(update={"title": docs[0].title + " updated"})] + docs[1:]
    Retriever(client, changed, embedding_function=WordHashEmbedding())
    names = [c if isinstance(c, str) else c.name for c in client.list_collections()]
    ours = [n for n in names if n.startswith(COLLECTION_PREFIX)]
    assert len(ours) == 1
    client.delete_collection(ours[0])