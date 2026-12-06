from .ingest import DEFAULT_QDRANT_PATH , ingest_documents
from .embeddings import create_embedding_model
from .vector_store import load_vectorstores
from .retriever import retrieve_chunks
from .context_builder import build_context
from .prompt import build_prompt
from .llm import llm
from pathlib import Path


VALID_DOMAINS = ["hr", "finance", "company"]
SCORE_THRESHOLD = 0.3
MODEL_NAME = "BAAI/bge-m3"

# هيتخزن هنا مرة واحدة بس طول ما السيرفر شغال
_VECTOR_STORES = None


def get_vector_stores():
    global _VECTOR_STORES
    if _VECTOR_STORES is None:
        if not Path(DEFAULT_QDRANT_PATH).exists():
            _VECTOR_STORES = ingest_documents()
        else:
            embedding = create_embedding_model(model_name=MODEL_NAME)
            _VECTOR_STORES = load_vectorstores(
                embedding=embedding,
                qdrant_path=DEFAULT_QDRANT_PATH,
                domains=VALID_DOMAINS
            )
    return _VECTOR_STORES


def run_rag_pipeline(query: str,
                    domain: str | None = None,
                    max_classification_level: int = 1):
    # 1. Normalize & Validate domain
    if domain is not None:
        domain = domain.strip().lower()
        if domain not in VALID_DOMAINS:
            return {
                "answer": "The requested domain is not supported.",
                "sources": [],
                "domain": domain,
                "confidence": 0.0,
                "status": "unsupported_domain"
            }

    # 2. Load existing vector stores (فوري بعد أول مرة)
    vector_stores = get_vector_stores()

    # 3. Retrieve
    retrieved_chunks = retrieve_chunks(
        query=query,
        domain=domain,
        vectorstores=vector_stores,
        max_classification_level=max_classification_level,
        k=10
    )

    

    # 3. Check empty results
    if not retrieved_chunks:
        return {
            "answer": "Not found in the documents.",
            "sources": [],
            "domain": domain,
            "confidence": 0.0,
            "status": "no_relevant_chunks (no retrieved_chunks)"
        }

    # 4. Check relevance score
    highest_score = max(
        chunk.get("score", 0.0)
        for chunk in retrieved_chunks
    )

    if highest_score < SCORE_THRESHOLD:
        return {
            "answer": "Not found in the documents.",
            "sources": [],
            "domain": domain,
            "confidence": 0.0,
            "status": "no_relevant_chunks (not relevant)"
        }

    # 5. Build context
    builded_context = build_context(retrieved_chunks=retrieved_chunks,
                                    max_tokens= 3000,             # already default
                                    similarity_threshold= 0.90    # already default
                                     )

    if not builded_context["context"]:
        return {
            "answer": "Not found in the documents.",
            "sources": [],
            "domain": domain,
            "confidence": 0.0,
            "status": "no_relevant_chunks (no builded_context)"
        }

    # 6. Build prompt
    prompt = build_prompt(
        builded_context=builded_context,
        query=query
    )

    # 7. Call LLM
    answer = llm.invoke(prompt)

    return {
        "answer": "".join(
            block["text"]
            for block in answer.content
            if isinstance(block, dict) and block.get("type") == "text"
        ),
        
        "domain": domain,
        "confidence": highest_score,
        "status": "success",
        "sources": builded_context["sources"]
    }

   