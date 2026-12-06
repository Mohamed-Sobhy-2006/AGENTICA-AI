from langchain_huggingface import HuggingFaceEmbeddings
from langchain_core.documents import Document

def create_embedding_model(model_name: str) -> HuggingFaceEmbeddings:

    embedding = HuggingFaceEmbeddings(
        model_name=model_name
    )

    return embedding




def create_embeddings(splits: list[Document], embedding: HuggingFaceEmbeddings) -> list[list[float]]:


    # Extract texts and metadata
    texts = [doc.page_content for doc in splits]
    metadatas = [doc.metadata for doc in splits]

    # Generate vectors
    vectors = embedding.embed_documents(texts)


    ### assert len(splits) == len(texts) == len(metadatas) == len(vectors)

    # Validation check suitable for production
    if not (len(splits) == len(texts) == len(metadatas) == len(vectors)):
        raise ValueError(
            f"Embedding mismatch: splits={len(splits)}, texts={len(texts)}, "
            f"metadatas={len(metadatas)}, vectors={len(vectors)}"
        )

    return vectors