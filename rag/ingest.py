from .document_loader import load_documents
from .chunking import split_documents
from .embeddings import create_embeddings, create_embedding_model
from .vector_store import create_vectorstores
from pathlib import Path
from langchain_qdrant import QdrantVectorStore


PROJECT_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_DATA_DIR = str(PROJECT_ROOT / "data" / "knowledge_bases")
DEFAULT_QDRANT_PATH = str(PROJECT_ROOT / "data" / "vector_store")

def ingest_documents(
    data_dir: str = DEFAULT_DATA_DIR,
    qdrant_path: str = DEFAULT_QDRANT_PATH,
    domains: list[str] | None = None,
    chunk_size: int = 400,
    chunk_overlap: int = 100,
    model_name: str = "BAAI/bge-m3"
) -> dict[str, QdrantVectorStore] :

    if domains is None:
        domains = ["finance", "hr", "company"]
    else:
        domains = [domain.lower() for domain in domains]


    # 1. Load documents
    docs = load_documents(data_dir=data_dir)

    # 2. Chunk documents
    splits = split_documents(
        docs,
        chunk_size=chunk_size,
        chunk_overlap=chunk_overlap
    )

    # 3. Create embeddings
    embedding = create_embedding_model(model_name=model_name)

    vectors = create_embeddings(
        splits,
        embedding=embedding
    )

    # 4. Store vectors in Qdrant
    vectorstores = create_vectorstores(
        splits=splits,
        vectors=vectors,
        embedding=embedding,
        qdrant_path=qdrant_path,
        domains=domains
    )

    return vectorstores

### new1  
#هو مجرد "قفل أمان" بيضمن إن السيناريو 1 ميشتغلش بالغلط وإحنا في السيناريو 2.
    if __name__ == "__main__":
        print("Starting document ingestion...")
        ingest_documents()
        print("Ingestion completed successfully.")