const RAW_API_BASE = import.meta.env?.VITE_API_BASE_URL || "";
const API_BASE_URL = RAW_API_BASE.replace(/\/+$/, "");
const MAX_PDF_BYTES = 10 * 1024 * 1024;

const REFRESH_ERROR_MESSAGES = {
  NOT_FOUND: "Session expired or not found. Please sign in again.",
  REUSED: "Refresh token reuse detected. Please sign in again.",
  REVOKED: "Your session has been revoked. Please sign in again.",
  EXPIRED: "Your session has expired. Please sign in again.",
  USER_NOT_FOUND: "User account no longer exists.",
  PASSWORD_CHANGED: "Password was recently changed. Please sign in again.",
};

const SKIP_REFRESH_PATHS = new Set([
  "/api/v1/auth/signin",
  "/api/v1/auth/signup",
  "/api/v1/auth/refresh",
  "/api/v1/auth/signout",
]);

let accessToken = null;
let refreshInFlightPromise = null;

export function setAccessToken(token) {
  accessToken = typeof token === "string" && token.trim() ? token : null;
}

export function getAccessToken() {
  return accessToken;
}

export function getApiErrorMessage(err) {
  if (!err) return "An unexpected error occurred.";
  if (typeof err === "string") {
    return REFRESH_ERROR_MESSAGES[err] || err;
  }

  const payload = err?.data || err?.response?.data || err;

  if (payload && typeof payload === "object") {
    if (
      payload.error &&
      typeof payload.error === "object" &&
      typeof payload.error.message === "string" &&
      payload.error.message.trim()
    ) {
      return payload.error.message;
    }
    if (typeof payload.error === "string" && payload.error.trim()) {
      return REFRESH_ERROR_MESSAGES[payload.error] || payload.error;
    }
    if (typeof payload.detail === "string" && payload.detail.trim()) {
      return payload.detail;
    }
    if (typeof payload.message === "string" && payload.message.trim()) {
      return payload.message;
    }
  }

  if (typeof err?.message === "string" && err.message.trim()) {
    return err.message;
  }

  return "An unexpected error occurred.";
}

class ApiError extends Error {
  constructor(statusCode, payload) {
    const msg = getApiErrorMessage(payload);
    super(msg);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.data = payload;
    if (payload && typeof payload === "object") {
      if ("status" in payload) this.status = payload.status;
      if ("success" in payload) this.success = payload.success;
      if ("error" in payload) {
        this.error = payload.error;
        if (
          payload.error &&
          typeof payload.error === "object" &&
          typeof payload.error.code === "string"
        ) {
          this.code = payload.error.code;
        }
      }
    }
  }
}

async function parseResponseBody(response) {
  const text = await response.text();
  if (!text) return null;

  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    try {
      return JSON.parse(text);
    } catch {
      return {
        status: response.ok ? "success" : "error",
        message: text,
      };
    }
  }

  try {
    return JSON.parse(text);
  } catch {
    return {
      status: response.ok ? "success" : response.status >= 500 ? "error" : "fail",
      message: text,
    };
  }
}

function normalizeHttpError(response, payload) {
  if (payload && typeof payload === "object") {
    return new ApiError(response.status, payload);
  }

  const fallbackMessage =
    response.status >= 502 && response.status <= 504
      ? "OpsCopilot API server is unavailable. Please verify the backend service is running."
      : response.statusText || `Request failed with status ${response.status}`;

  return new ApiError(response.status, {
    status: response.status >= 500 ? "error" : "fail",
    message: fallbackMessage,
  });
}

async function executeRefreshSingleFlight() {
  if (refreshInFlightPromise) {
    return refreshInFlightPromise;
  }

  refreshInFlightPromise = (async () => {
    let response;
    try {
      response = await fetch(`${API_BASE_URL}/api/v1/auth/refresh`, {
        method: "POST",
        credentials: "include",
      });
    } catch (networkErr) {
      setAccessToken(null);
      throw new ApiError(0, {
        status: "error",
        message:
          networkErr?.message ||
          "Unable to reach OpsCopilot API server during session refresh.",
      });
    }

    const payload = await parseResponseBody(response);
    if (!response.ok) {
      setAccessToken(null);
      throw normalizeHttpError(response, payload);
    }

    const nextToken = payload?.accessToken || null;
    setAccessToken(nextToken);
    return payload;
  })();

  try {
    return await refreshInFlightPromise;
  } finally {
    refreshInFlightPromise = null;
  }
}

async function request(path, options = {}) {
  const {
    method = "GET",
    body,
    workspaceId,
    headers: customHeaders = {},
    allowRefresh = true,
  } = options;

  const requestHeaders = { ...customHeaders };
  const isFormData =
    typeof FormData !== "undefined" && body instanceof FormData;

  let serializedBody = body;
  if (body !== undefined && body !== null && !isFormData) {
    if (!requestHeaders["Content-Type"]) {
      requestHeaders["Content-Type"] = "application/json";
    }
    serializedBody = typeof body === "string" ? body : JSON.stringify(body);
  }

  if (accessToken) {
    requestHeaders.Authorization = `Bearer ${accessToken}`;
  }
  if (workspaceId) {
    requestHeaders["x-workspace-id"] = workspaceId;
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: requestHeaders,
      body: serializedBody,
      credentials: "include",
    });
  } catch (networkErr) {
    throw new ApiError(0, {
      status: "error",
      message:
        networkErr instanceof TypeError
          ? "Unable to reach OpsCopilot API server. Verify the backend is running."
          : networkErr?.message || "Network request failed.",
    });
  }

  if (
    response.status === 401 &&
    allowRefresh &&
    !SKIP_REFRESH_PATHS.has(path)
  ) {
    await executeRefreshSingleFlight();
    return request(path, { ...options, allowRefresh: false });
  }

  const payload = await parseResponseBody(response);
  if (!response.ok) {
    throw normalizeHttpError(response, payload);
  }

  return payload;
}

function assertWorkspaceId(workspaceId) {
  if (!workspaceId || !String(workspaceId).trim()) {
    throw new ApiError(400, {
      success: false,
      error: "missing workspace context",
    });
  }
  return encodeURIComponent(String(workspaceId).trim());
}

export const authApi = {
  async signin({ email, password } = {}) {
    const data = await request("/api/v1/auth/signin", {
      method: "POST",
      body: { email, password },
      allowRefresh: false,
    });
    setAccessToken(data?.accessToken || null);
    return data;
  },

  async signup({ email, password, confirmPassword, fullName } = {}) {
    const data = await request("/api/v1/auth/signup", {
      method: "POST",
      body: { email, password, confirmPassword, fullName },
      allowRefresh: false,
    });
    setAccessToken(data?.accessToken || null);
    return data;
  },

  async signout() {
    try {
      return await request("/api/v1/auth/signout", {
        method: "POST",
        allowRefresh: false,
      });
    } finally {
      setAccessToken(null);
    }
  },

  async refresh() {
    return executeRefreshSingleFlight();
  },

  async me() {
    return request("/api/v1/auth/me", {
      method: "GET",
    });
  },
};

export const workspaceApi = {
  async list() {
    return request("/api/v1/ws", {
      method: "GET",
    });
  },

  async create({ name, slug } = {}) {
    return request("/api/v1/ws", {
      method: "POST",
      body: { name, slug },
    });
  },

  async getById(workspaceId) {
    const encodedWs = assertWorkspaceId(workspaceId);
    return request(`/api/v1/ws/${encodedWs}`, {
      method: "GET",
      workspaceId,
    });
  },

  async listMembers(workspaceId) {
    const encodedWs = assertWorkspaceId(workspaceId);
    return request(`/api/v1/ws/${encodedWs}/members`, {
      method: "GET",
      workspaceId,
    });
  },

  async addMember(workspaceId, { email, role } = {}) {
    const encodedWs = assertWorkspaceId(workspaceId);
    return request(`/api/v1/ws/${encodedWs}/members`, {
      method: "POST",
      workspaceId,
      body: { email, role },
    });
  },
};

export const documentApi = {
  async list(workspaceId) {
    const encodedWs = assertWorkspaceId(workspaceId);
    return request(`/api/v1/ws/${encodedWs}/docs`, {
      method: "GET",
      workspaceId,
    });
  },

  async upload(workspaceId, fileOrFormData) {
    const encodedWs = assertWorkspaceId(workspaceId);

    if (!fileOrFormData) {
      throw new ApiError(400, {
        error: "No PDF file uploaded",
      });
    }

    let formData;
    if (typeof FormData !== "undefined" && fileOrFormData instanceof FormData) {
      formData = fileOrFormData;
      const entry = formData.get("document");
      if (!entry) {
        throw new ApiError(400, {
          error: "No PDF file uploaded",
        });
      }
    } else {
      const fileName = String(fileOrFormData.name || "").trim();
      const mimeType = fileOrFormData.type || "";
      const fileSize = Number(fileOrFormData.size ?? 0);

      const isPdfName = fileName.toLowerCase().endsWith(".pdf");
      const isPdfMime = mimeType === "application/pdf" || mimeType === "";
      if (!fileName || !isPdfName || !isPdfMime) {
        throw new ApiError(400, {
          status: "fail",
          message: "Only pdf files are allowed",
        });
      }

      if (fileSize > MAX_PDF_BYTES) {
        throw new ApiError(400, {
          status: "fail",
          message: "File size exceeds 10MB maximum upload limit",
        });
      }

      formData = new FormData();
      formData.append("document", fileOrFormData);
    }

    return request(`/api/v1/ws/${encodedWs}/docs`, {
      method: "POST",
      workspaceId,
      body: formData,
    });
  },
};

export const ticketApi = {
  async list(workspaceId) {
    const encodedWs = assertWorkspaceId(workspaceId);
    return request(`/api/v1/ws/${encodedWs}/tickets`, {
      method: "GET",
      workspaceId,
    });
  },

  async getById(workspaceId, ticketId) {
    const encodedWs = assertWorkspaceId(workspaceId);
    if (!ticketId || !String(ticketId).trim()) {
      throw new ApiError(400, {
        status: "fail",
        message: "Ticket ID is required",
      });
    }
    const encodedTicket = encodeURIComponent(String(ticketId).trim());
    return request(`/api/v1/ws/${encodedWs}/tickets/${encodedTicket}`, {
      method: "GET",
      workspaceId,
    });
  },

  async create(workspaceId, { rawEmail, customerEmail, customerName } = {}) {
    const encodedWs = assertWorkspaceId(workspaceId);
    return request(`/api/v1/ws/${encodedWs}/tickets`, {
      method: "POST",
      workspaceId,
      body: {
        rawEmail,
        customerEmail,
        customerName,
      },
    });
  },

  async resolve(workspaceId, ticketId, { action, editedResponse } = {}) {
    const encodedWs = assertWorkspaceId(workspaceId);
    if (!ticketId || !String(ticketId).trim()) {
      throw new ApiError(400, {
        status: "fail",
        message: "Ticket id and action both are required to resolve a ticket",
      });
    }
    const encodedTicket = encodeURIComponent(String(ticketId).trim());
    return request(`/api/v1/ws/${encodedWs}/tickets/${encodedTicket}/resolve`, {
      method: "POST",
      workspaceId,
      body: {
        action,
        editedResponse,
      },
    });
  },
};
