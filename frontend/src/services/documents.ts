import { appConfig } from "@/lib/config";
import { apiClient, normalizeApiError } from "@/services/api";
import { mockUploadDocument } from "@/services/mocks";
import {
  AgentResponseSchema,
  DocumentTypeSchema,
  type AgentResponse,
} from "@/types/contracts";

export interface UploadDocumentOptions {
  readonly onUploadProgress?: (percentage: number) => void;
  readonly useMock?: boolean;
}

/**
 * Adapts backend upload payloads into the Plan `AgentResponse` (p. 11).
 *
 * - SOURCE-CONFIRMED: the direct `AgentResponse` shape (Plan p. 11) is validated as-is.
 *   `validation.needs_review` is owned by the backend (Plan pp. 14, 23) and is never
 *   recomputed for this shape.
 * - TEMPORARY COMPATIBILITY (awaiting P1/P3/P4 confirmation): `docs/CONTRACTS.md`
 *   `DocumentResult` (`doc_type`, `structured_data`, `confidence_score`) has no
 *   `needs_review` and no `agent`. Only for that legacy shape, `needs_review` is derived
 *   from `appConfig.reviewThreshold` (env-configurable, never hardcoded) and `agent` is
 *   inferred from `doc_type`. Remove this branch once the contract is settled.
 */
export function adaptAgentResponse(raw: unknown): AgentResponse {
  const direct = AgentResponseSchema.safeParse(raw);
  if (direct.success) {
    return direct.data;
  }

  if (typeof raw === "object" && raw !== null) {
    const record = raw as Record<string, unknown>;

    // Fallback adapter for `docs/CONTRACTS.md` `DocumentResult` shape
    if (
      typeof record.document_id === "string" &&
      typeof record.doc_type === "string" &&
      typeof record.structured_data === "object" &&
      record.structured_data !== null
    ) {
      const parsedDocType = DocumentTypeSchema.safeParse(record.doc_type);
      const confidence =
        typeof record.confidence_score === "number"
          ? record.confidence_score
          : 0;
      const docType = parsedDocType.success ? parsedDocType.data : "generic";
      const inferredAgent =
        docType === "invoice"
          ? "finance"
          : docType === "cv" || docType === "resume"
            ? "hr"
            : docType === "email"
              ? "email"
              : "supervisor";

      return AgentResponseSchema.parse({
        document_id: record.document_id,
        document_type: docType,
        agent: inferredAgent,
        result: record.structured_data as Record<string, unknown>,
        validation: {
          needs_review: confidence < appConfig.reviewThreshold,
        },
        confidence,
      });
    }
  }

  return AgentResponseSchema.parse(raw);
}

export async function uploadDocument(
  file: File,
  options: UploadDocumentOptions = {},
): Promise<AgentResponse> {
  const useMock = options.useMock ?? appConfig.useMock;
  try {
    if (useMock) {
      options.onUploadProgress?.(100);
      return await mockUploadDocument(file.name);
    }

    const formData = new FormData();
    formData.append("file", file);

    const response = await apiClient.post<unknown>(
      "/documents/upload",
      formData,
      {
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total && progressEvent.total > 0) {
            const pct = Math.round(
              (progressEvent.loaded * 100) / progressEvent.total,
            );
            options.onUploadProgress?.(pct);
          }
        },
      },
    );

    return adaptAgentResponse(response.data);
  } catch (error) {
    throw normalizeApiError(error);
  }
}
