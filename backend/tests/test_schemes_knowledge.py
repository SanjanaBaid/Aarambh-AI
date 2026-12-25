from datetime import date

from app.rag.knowledge import build_chunks, load_knowledge


def test_every_source_is_complete():
    docs = load_knowledge()
    ids = [doc.id for doc in docs]
    assert len(ids) == len(set(ids))
    for doc in docs:
        assert doc.source_url.startswith("https://")
        date.fromisoformat(doc.verified_on)
        for section in ("overview", "benefits", "eligibility", "how_to_apply"):
            assert doc.sections.get(section), (doc.id, section)
        if doc.kind == "scheme":
            assert doc.rules is not None, doc.id


def test_chunks_are_unique_and_cover_every_source():
    docs = load_knowledge()
    chunks = build_chunks(docs)
    chunk_ids = [chunk.id for chunk in chunks]
    assert len(chunk_ids) == len(set(chunk_ids))
    assert {chunk.doc_id for chunk in chunks} == {doc.id for doc in docs}


def test_knowledge_text_has_no_markdown_symbols():
    for doc in load_knowledge():
        text = " ".join(doc.sections.values()) + " ".join(doc.caveats) + doc.status
        assert "**" not in text and "##" not in text, doc.id