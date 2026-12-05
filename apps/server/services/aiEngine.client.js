import config from "../config/config.js";
import AppError from "../utils/AppError.js";

export class AiEngineClient {
  constructor(baseUrl, internalSecret = config.internalAiSecret) {
    this.baseUrl = baseUrl ? baseUrl.replace(/\/+$/, "") : "";
    this.internalSecret = internalSecret ? String(internalSecret).trim() : "";
  }

  async _post(endpointPath, payload, timeoutMs = config.aiTimeoutMs) {
    if (!this.baseUrl) {
      throw new AppError("AI_SERVICE_URL is not configured", 500);
    }

    const headers = { "Content-Type": "application/json" };
    if (this.internalSecret) {
      headers["X-Internal-Secret"] = this.internalSecret;
    }

    try {
      const response = await fetch(`${this.baseUrl}${endpointPath}`, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (!response.ok) {
        const errorBody = await response.json().catch(() => ({}));
        throw new AppError(
          errorBody.detail || `AI Engine returned status ${response.status}`,
          response.status,
        );
      }

      return await response.json();
    } catch (error) {
      if (error.name === "TimeoutError" || error.name === "AbortError") {
        throw new AppError(
          `AI Engine request timed out after ${Math.round(timeoutMs / 1000)} seconds`,
          504,
        );
      }
      if (error.cause?.code === "ECONNREFUSED") {
        throw new AppError(
          "Could not reach AI Service. Ensure FastAPI is running on port 8000.",
          503,
        );
      }
      throw error;
    }
  }

  async ingestDocument({ documentId, workspaceId, fileUrl, fileName }) {
    return this._post(
      "/internal/v1/ingest",
      {
        documentId: documentId.toString(),
        workspaceId: workspaceId.toString(),
        fileUrl,
        fileName,
      },
      config.aiIngestTimeoutMs,
    );
  }

  async invokeTriage(payload) {
    return this._post(
      "/internal/v1/chat/triage",
      payload,
      config.aiTimeoutMs,
    );
  }

  async resumeTriage({ workspaceId, threadId, action, editedResponse, reviewerId }) {
    return this._post(
      "/internal/v1/chat/triage/resume",
      {
        workspace_id: workspaceId?.toString(),
        thread_id: threadId,
        action,
        edited_response: editedResponse || null,
        reviewer_id: reviewerId || null,
      },
      config.aiResumeTimeoutMs,
    );
  }
}

export const aiEngineClient = new AiEngineClient(config.aiServiceUrl);
