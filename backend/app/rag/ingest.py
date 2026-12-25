from app.rag.retriever import get_retriever

IN_SCOPE = [
    "collateral free loan for women entrepreneurs",
    "gst registration limit",
    "food licence for home kitchen",
    "subsidy for starting a manufacturing unit",
]
OUT_OF_SCOPE = [
    "weather today in Ahmedabad",
    "best cricket team in the world",
    "how to cook biryani",
]


def best_distance(retriever, query: str) -> float:
    hits = retriever.search(query, k=1, max_distance=2.0)
    return hits[0].distance if hits else float("nan")


def main() -> None:
    retriever = get_retriever()
    print(f"Knowledge base ready: {retriever.collection.count()} passages from {len(retriever.docs)} sources")
    print(f"Relevance cutoff: {retriever.max_distance} (set RAG_MAX_DISTANCE to change it)")
    print()
    print("Questions about schemes should score BELOW the cutoff:")
    for query in IN_SCOPE:
        print(f"  {best_distance(retriever, query):.2f}  {query}")
    print("Unrelated questions should score ABOVE the cutoff:")
    for query in OUT_OF_SCOPE:
        print(f"  {best_distance(retriever, query):.2f}  {query}")


if __name__ == "__main__":
    main()