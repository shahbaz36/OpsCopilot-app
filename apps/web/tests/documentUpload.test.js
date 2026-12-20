import { afterEach, describe, expect, it } from "bun:test";
import {
  MAX_PDF_BYTES,
  documentApi,
  getAccessToken,
  getApiErrorMessage,
  setAccessToken,
  validatePdfFile,
} from "../src/api/index.js";
import viteConfig from "../vite.config.js";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
  setAccessToken(null);
});

describe("PDF validation and upload contract", () => {
  it("validates PDF extension, MIME type, size bounds, and %PDF- magic header", async () => {
    expect(await validatePdfFile(null)).toMatchObject({
      valid: false,
      code: "NO_FILE",
    });

    const txtFile = new File(["%PDF-1.4\n%%EOF"], "policy.txt", {
      type: "text/plain",
    });
    expect(await validatePdfFile(txtFile)).toMatchObject({
      valid: false,
      code: "INVALID_FILE_TYPE",
    });

    const wrongMime = new File(["%PDF-1.4\n%%EOF"], "policy.pdf", {
      type: "image/png",
    });
    expect(await validatePdfFile(wrongMime)).toMatchObject({
      valid: false,
      code: "INVALID_FILE_TYPE",
    });

    const emptyPdf = new File([], "empty.pdf", { type: "application/pdf" });
    expect(await validatePdfFile(emptyPdf)).toMatchObject({
      valid: false,
      code: "EMPTY_FILE",
    });

    const oversizedStub = {
      name: "huge.pdf",
      type: "application/pdf",
      size: MAX_PDF_BYTES + 1,
    };
    expect(await validatePdfFile(oversizedStub)).toMatchObject({
      valid: false,
      code: "FILE_TOO_LARGE",
    });

    const disguisedPdf = new File(["not really a pdf"], "disguised.pdf", {
      type: "application/pdf",
    });
    expect(await validatePdfFile(disguisedPdf)).toMatchObject({
      valid: false,
      code: "INVALID_PDF_HEADER",
    });

    const validPdf = new File(["%PDF-1.7\n1 0 obj\n%%EOF"], "policy.pdf", {
      type: "application/pdf",
    });
    expect(await validatePdfFile(validPdf)).toEqual({
      valid: true,
      code: null,
      message: null,
    });

    const bomPdfEmptyMime = new File(["\uFEFF\n%PDF-1.4\n%%EOF"], "win.pdf", {
      type: "",
    });
    expect(await validatePdfFile(bomPdfEmptyMime)).toEqual({
      valid: true,
      code: null,
      message: null,
    });

    const octetStreamPdf = new File(["%PDF-1.4\n%%EOF"], "windows-upload.pdf", {
      type: "application/octet-stream",
    });
    expect(await validatePdfFile(octetStreamPdf)).toEqual({
      valid: true,
      code: null,
      message: null,
    });

    const disguisedOctetStream = new File(["MZ\x90\x00not a pdf"], "malware.pdf", {
      type: "application/octet-stream",
    });
    expect(await validatePdfFile(disguisedOctetStream)).toMatchObject({
      valid: false,
      code: "INVALID_PDF_HEADER",
    });
  });

  it("normalizes empty and octet-stream MIME types to application/pdf in FormData uploads", async () => {
    setAccessToken("jwt-token-123");
    let capturedUrl = null;
    let capturedInit = null;

    globalThis.fetch = async (url, init) => {
      capturedUrl = url;
      capturedInit = init;
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            documentId: "doc_1",
            fileName: "refund.pdf",
            status: "indexed",
            chunkCount: 4,
          },
        }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      );
    };

    const file = new File(["%PDF-1.4\n%%EOF"], "refund.pdf", { type: "" });
    const res = await documentApi.upload("ws 123", file);

    expect(capturedUrl).toBe("/api/v1/ws/ws%20123/docs");
    expect(capturedInit.method).toBe("POST");
    expect(capturedInit.credentials).toBe("include");
    expect(capturedInit.headers.Authorization).toBe("Bearer jwt-token-123");
    expect(capturedInit.headers["x-workspace-id"]).toBe("ws 123");
    expect(capturedInit.headers["Content-Type"]).toBeUndefined();
    expect(capturedInit.body).toBeInstanceOf(FormData);

    const uploadedFile = capturedInit.body.get("document");
    expect(uploadedFile.name).toBe("refund.pdf");
    expect(uploadedFile.type).toBe("application/pdf");
    expect(res.data.status).toBe("indexed");

    const octetFile = new File(["%PDF-1.4\n%%EOF"], "octet.pdf", {
      type: "application/octet-stream",
    });
    await documentApi.upload("ws123", octetFile);
    expect(capturedInit.body.get("document").type).toBe("application/pdf");
  });

  it("parses 409 duplicate errors, 502 proxy errors, and HTML Multer errors cleanly", async () => {
    setAccessToken("jwt-token-123");
    const validPdf = new File(["%PDF-1.4\n%%EOF"], "policy.pdf", {
      type: "application/pdf",
    });

    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          success: false,
          error: {
            code: "DUPLICATE_DOCUMENT",
            message: "This exact document already exists as 'policy.pdf'.",
          },
        }),
        { status: 409, headers: { "Content-Type": "application/json" } },
      );

    await expect(documentApi.upload("ws1", validPdf)).rejects.toMatchObject({
      statusCode: 409,
      code: "DUPLICATE_DOCUMENT",
      message: "This exact document already exists as 'policy.pdf'.",
    });

    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          success: false,
          error: {
            code: "INGESTION_FAILED",
            message: "Could not reach AI Service. Ensure FastAPI is running on port 8000.",
          },
          data: {
            documentId: "doc_failed_1",
            fileName: "policy.pdf",
            status: "failed",
            chunkCount: 0,
            errorReason: "Could not reach AI Service. Ensure FastAPI is running on port 8000.",
          },
        }),
        { status: 503, headers: { "Content-Type": "application/json" } },
      );

    await expect(documentApi.upload("ws1", validPdf)).rejects.toMatchObject({
      statusCode: 503,
      code: "INGESTION_FAILED",
      message: "Could not reach AI Service. Ensure FastAPI is running on port 8000.",
    });

    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          status: "fail",
          code: "LIMIT_FILE_SIZE",
          message: "File size exceeds the 10 MB maximum upload limit.",
        }),
        { status: 413, headers: { "Content-Type": "application/json" } },
      );

    await expect(documentApi.upload("ws1", validPdf)).rejects.toMatchObject({
      statusCode: 413,
      code: "LIMIT_FILE_SIZE",
      message: "File size exceeds the 10 MB maximum upload limit.",
    });

    globalThis.fetch = async () =>
      new Response(
        "<!DOCTYPE html><html><body><pre>MulterError: File too large</pre></body></html>",
        { status: 500, headers: { "Content-Type": "text/html" } },
      );

    try {
      await documentApi.upload("ws1", validPdf);
      throw new Error("Expected upload to fail");
    } catch (err) {
      expect(err.statusCode).toBe(500);
      expect(getApiErrorMessage(err)).toBe(
        "File size exceeds the 10 MB maximum upload limit.",
      );
    }

    globalThis.fetch = async () => new Response(null, { status: 502 });
    try {
      await documentApi.upload("ws1", validPdf);
      throw new Error("Expected upload to fail");
    } catch (err) {
      expect(err.statusCode).toBe(502);
      expect(getApiErrorMessage(err)).toContain("OpsCopilot API server is unavailable");
    }
  });

  it("refreshes expired token on 401 and clears token if retry still returns 401", async () => {
    setAccessToken("expired-token");
    const validPdf = new File(["%PDF-1.4\n%%EOF"], "policy.pdf", {
      type: "application/pdf",
    });

    const calls = [];
    globalThis.fetch = async (url, init) => {
      calls.push({ url, auth: init?.headers?.Authorization });
      if (url === "/api/v1/auth/refresh") {
        return new Response(
          JSON.stringify({ success: true, accessToken: "fresh-token" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (calls.length === 1) {
        return new Response(JSON.stringify({ status: "fail", message: "jwt expired" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(
        JSON.stringify({ success: true, data: { documentId: "doc_2", status: "indexed" } }),
        { status: 202, headers: { "Content-Type": "application/json" } },
      );
    };

    const res = await documentApi.upload("ws1", validPdf);
    expect(res.data.documentId).toBe("doc_2");
    expect(calls).toEqual([
      { url: "/api/v1/ws/ws1/docs", auth: "Bearer expired-token" },
      { url: "/api/v1/auth/refresh", auth: undefined },
      { url: "/api/v1/ws/ws1/docs", auth: "Bearer fresh-token" },
    ]);
    expect(getAccessToken()).toBe("fresh-token");

    globalThis.fetch = async (url) => {
      if (url === "/api/v1/auth/refresh") {
        return new Response(
          JSON.stringify({ success: true, accessToken: "still-bad" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({ status: "fail", message: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    };

    await expect(documentApi.upload("ws1", validPdf)).rejects.toMatchObject({
      statusCode: 401,
    });
    expect(getAccessToken()).toBeNull();
  });

  it("configures Vite dev and preview /api proxy with 502 error handling", () => {
    const resolved = viteConfig({ mode: "development" });
    for (const section of [resolved.server, resolved.preview]) {
      expect(section.proxy["/api"].target).toBe("http://localhost:3000");
      expect(section.proxy["/api"].changeOrigin).toBe(true);
      expect(section.proxy["/api"].timeout).toBeGreaterThanOrEqual(120000);

      let registeredHandler = null;
      section.proxy["/api"].configure({
        on(event, handler) {
          if (event === "error") registeredHandler = handler;
        },
      });
      expect(typeof registeredHandler).toBe("function");

      let statusWritten = null;
      let headersWritten = null;
      let bodyWritten = "";
      registeredHandler(
        new Error("ECONNREFUSED"),
        {},
        {
          headersSent: false,
          writeHead(status, headers) {
            statusWritten = status;
            headersWritten = headers;
          },
          end(chunk) {
            bodyWritten = chunk;
          },
        },
      );

      expect(statusWritten).toBe(502);
      expect(headersWritten["Content-Type"]).toBe("application/json");
      expect(JSON.parse(bodyWritten).message).toContain(
        "OpsCopilot API server is unavailable",
      );
    }
  });
});
