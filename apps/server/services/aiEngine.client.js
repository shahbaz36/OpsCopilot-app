import config from "../config/config.js";
import AppError from "../utils/AppError.js";

function getJwtExpiryMs(token) {
  try {
    const payloadSegment = token.split(".")[1];
    if (!payloadSegment) return Date.now() + 50 * 60 * 1000;
    const payload = JSON.parse(
      Buffer.from(payloadSegment, "base64url").toString("utf8"),
    );
    if (typeof payload?.exp === "number") {
      return payload.exp * 1000;
    }
  } catch {
    // Fallback to 50m cache if token payload cannot be parsed
  }
  return Date.now() + 50 * 60 * 1000;
}

export class AiEngineClient {
  constructor(
    baseUrl,
    internalSecret = config.internalAiSecret,
    options = {},
  ) {
    this.baseUrl = baseUrl ? baseUrl.replace(/\/+$/, "") : "";
    this.internalSecret = internalSecret ? String(internalSecret).trim() : "";

    // Cloud Run automatically injects K_SERVICE into running containers
    this.useCloudRunIam =
      options.useCloudRunIam !== undefined
        ? Boolean(options.useCloudRunIam)
        : process.env.CLOUD_RUN_IAM_AUTH !== "false" &&
          Boolean(process.env.K_SERVICE) &&
          this.baseUrl.startsWith("https://");

    this._cachedIdToken = null;
    this._idTokenExpiresAt = 0;
    this._idTokenPromise = null;
  }

  async _getCloudRunIdToken() {
    if (this._cachedIdToken && Date.now() < this._idTokenExpiresAt - 60_000) {
      return this._cachedIdToken;
    }

    if (!this._idTokenPromise) {
      this._idTokenPromise = (async () => {
        const audience = new URL(this.baseUrl).origin;
        const metadataUrl = `http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/identity?audience=${encodeURIComponent(audience)}`;

        const res = await fetch(metadataUrl, {
          headers: { "Metadata-Flavor": "Google" },
          signal: AbortSignal.timeout(3000),
        });

        if (!res.ok) {
          throw new AppError(
            `Failed to fetch Cloud Run identity token (${res.status})`,
            502,
          );
        }

        const token = (await res.text()).trim();
        if (!token) {
          throw new AppError(
            "Cloud Run metadata server returned an empty identity token",
            502,
          );
        }

        this._cachedIdToken = token;
        this._idTokenExpiresAt = getJwtExpiryMs(token);
        return token;
      })().finally(() => {
        this._idTokenPromise = null;
      });
    }

    return this._idTokenPromise;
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
      if (this.useCloudRunIam) {
        const idToken = await this._getCloudRunIdToken();
        headers["X-Serverless-Authorization"] = `Bearer ${idToken}`;
      }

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