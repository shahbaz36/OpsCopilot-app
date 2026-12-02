export const ERROR_CODES = Object.freeze({
  // generic
  VALIDATION_FAILED: "VALIDATION_FAILED",
  BAD_REQUEST: "BAD_REQUEST",
  NOT_FOUND: "NOT_FOUND",
  CONFLICT: "CONFLICT",
  INTERNAL_ERROR: "INTERNAL_ERROR",

  // Code for Auth
  UNAUTHORIZED: "UNAUTHORIZED",
  FORBIDDEN: "FORBIDDEN",
  MISSING_WORKSPACE: "MISSING_WORKSPACE",
  REFRESH_NOT_FOUND: "NOT_FOUND",
  REFRESH_REUSED: "REUSED",
  REFRESH_REVOKED: "REVOKED",
  REFRESH_EXPIRED: "EXPIRED",
  USER_NOT_FOUND: "USER_NOT_FOUND",
  PASSWORD_CHANGED: "PASSWORD_CHANGED",

  // Documents & Ingestion
  NO_FILE: "NO_FILE",
  EMPTY_FILE: "EMPTY_FILE",
  INVALID_PDF: "INVALID_PDF",
  EMPTY_DOCUMENT: "EMPTY_DOCUMENT",
  DUPLICATE_DOCUMENT: "DUPLICATE_DOCUMENT",
  DOCUMENT_NOT_FOUND: "DOCUMENT_NOT_FOUND",
  INGESTION_FAILED: "INGESTION_FAILED",
  LIMIT_FILE_SIZE: "LIMIT_FILE_SIZE",
  LIMIT_UNEXPECTED_FILE: "LIMIT_UNEXPECTED_FILE",

  // AI & LangGraph Workflows
  AI_RATE_LIMITED: "AI_RATE_LIMITED",
  AI_TIMEOUT: "AI_TIMEOUT",
  AI_UNAVAILABLE: "AI_UNAVAILABLE",
  AI_BAD_GATEWAY: "AI_BAD_GATEWAY",
  AI_SCHEMA_MISMATCH: "AI_SCHEMA_MISMATCH",
  VECTOR_DB_ERROR: "VECTOR_DB_ERROR",
  STORAGE_FETCH_ERROR: "STORAGE_FETCH_ERROR",
  SERVICE_MISCONFIGURED: "SERVICE_MISCONFIGURED",
  WORKFLOW_THREAD_NOT_FOUND: "WORKFLOW_THREAD_NOT_FOUND",
  WORKFLOW_NOT_PAUSED: "WORKFLOW_NOT_PAUSED",
});

export const RETRYABLE_ERROR_CODES = new Set([
  ERROR_CODES.AI_RATE_LIMITED,
  ERROR_CODES.AI_TIMEOUT,
  ERROR_CODES.AI_UNAVAILABLE,
  ERROR_CODES.VECTOR_DB_ERROR,
]);

export function createErrorEnvelope({
  code = ERROR_CODES.INTERNAL_ERROR,
  message = "An unexpected error occurred.",
  retryable = RETRYABLE_ERROR_CODES.has(code),
  details = [],
  requestId = null,
  correlationId = null,
  service = "opscopilot-server",
  timestamp = new Date().toISOString(),
} = {}) {
  const meta = { timestamp, service };
  if (requestId) meta.requestId = requestId;
  if (correlationId) meta.correlationId = correlationId;

  return {
    success: false,
    error: {
      code,
      message,
      retryable: Boolean(retryable),
      details: Array.isArray(details) ? details : [],
    },
    meta,
  };
}

export function isStandardErrorEnvelope(payload) {
  return Boolean(
    payload &&
    typeof payload === "object" &&
    payload.success === false &&
    payload.error &&
    typeof payload.error === "object" &&
    typeof payload.error.code === "string" &&
    typeof payload.error.message === "string",
  );
}
