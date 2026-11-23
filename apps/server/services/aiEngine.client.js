import path from "node:path";
import config from "../config/config.js";
import AppError from "../utils/AppError.js";

class AiEngineClient {
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
  }

  async ingestDocument({ documentId, workspaceId, filePath, fileName }) {
    const url = `${this.baseUrl}/internal/v1/ingest`;

    const absolutePath = path.resolve(filePath);

    const payload = {
      documentId: documentId.toString(),
      workspaceId: workspaceId.toString(),
      filePath: absolutePath,
      fileName,
    };

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(60000),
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
      if (error.name === "TimeoutError") {
        throw new AppError("AI Engine request timed out after 60 seconds", 504);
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

  async invokeTriage(payload) {
    try {
      const url = `${this.baseUrl}/internal/v1/chat/triage`;
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new AppError("Failed to created ticket", 500);
      }

      return await response.json();
    } catch (error) {
      if (error.name === "TimeoutError") {
        throw new AppError("AI Engine request timed out after 60 seconds", 504);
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

  async resumeTriage({ threadId, action, editedResponse, reviewerId }) {
    try {
      const url = `${this.baseUrl}/internal/v1/chat/triage/resume`;

            const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          thread_id: threadId,
          action: action,
          edited_response: editedResponse || null,
          reviewer_id: reviewerId || null,
        }),
      });

      if (!response.ok) throw new AppError("Failed to resolve the ticket", 500);

      return await response.json();
    } catch (error) {
      if (error.name === "TimeoutError") {
        throw new AppError("AI Engine request timed out after 60 seconds", 504);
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
}

export const aiEngineClient = new AiEngineClient(config.aiServiceUrl);
