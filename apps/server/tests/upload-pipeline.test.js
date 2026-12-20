import { afterEach, describe, expect, it, mock, spyOn } from "bun:test";
import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { Readable } from "node:stream";
import express from "express";
import mongoose from "mongoose";
import app from "../app.js";
import config from "../config/config.js";
import { hasPdfMagicBytes, uploadDocument } from "../controllers/document.controller.js";
import errorHandler from "../middleware/errorHandler.js";
import { uploadPdf } from "../middleware/uploadDoc.js";
import { Document } from "../models/document.model.js";
import { aiEngineClient } from "../services/aiEngine.client.js";
import { resetR2Client } from "../services/storage.service.js";

const originalR2 = { ...config.r2 };
const createdFiles = [];

const dispatchExpress = async (
  expressApp,
  { method = "GET", url = "/", headers = {}, formData = null, body = null } = {},
) => {
  const normalizedHeaders = {};
  for (const [k, v] of Object.entries(headers)) {
    normalizedHeaders[k.toLowerCase()] = v;
  }

  let bodyBuffer = Buffer.alloc(0);
  if (formData) {
    const encoded = new Response(formData);
    normalizedHeaders["content-type"] = encoded.headers.get("content-type");
    bodyBuffer = Buffer.from(await encoded.arrayBuffer());
    normalizedHeaders["content-length"] = String(bodyBuffer.length);
  } else if (body !== null) {
    bodyBuffer = Buffer.isBuffer(body) ? body : Buffer.from(String(body));
    normalizedHeaders["content-length"] = String(bodyBuffer.length);
  }

  return new Promise((resolve, reject) => {
    const req = new Readable({
      autoDestroy: false,
      read() {
        if (bodyBuffer.length > 0) {
          this.push(bodyBuffer);
          bodyBuffer = Buffer.alloc(0);
        }
        this.push(null);
      },
    });
    req.method = method;
    req.url = url;
    req.headers = normalizedHeaders;
    req.connection = req.socket = { remoteAddress: "127.0.0.1" };

    const res = new http.ServerResponse(req);
    const chunks = [];
    let settled = false;

    const finish = () => {
      if (settled) return;
      settled = true;
      const text = Buffer.concat(chunks).toString("utf8");
      const rawHeaders = res.getHeaders();
      let json = null;
      if (text) {
        try {
          json = JSON.parse(text);
        } catch {
          json = null;
        }
      }
      resolve({
        status: res.statusCode,
        headers: rawHeaders,
        text,
        json,
      });
    };

    res.write = (chunk) => {
      if (chunk) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      return true;
    };
    res.end = (chunk) => {
      if (chunk) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      finish();
    };
    res.on("error", reject);

    expressApp(req, res);
  });
};

const buildUploadTestApp = () => {
  const testApp = express();
  testApp.use(express.json());
  testApp.post(
    "/api/v1/ws/:workspaceId/docs",
    (req, _res, next) => {
      req.workspaceId = req.params.workspaceId;
      req.user = { _id: new mongoose.Types.ObjectId("66f100000000000000000001") };
      next();
    },
    uploadPdf.single("document"),
    uploadDocument,
  );
  testApp.post("/json-echo", (req, res) => {
    res.status(200).json({ ok: true, body: req.body });
  });
  testApp.use(errorHandler);
  return testApp;
};

afterEach(async () => {
  mock.restore();
  Object.assign(config.r2, originalR2);
  resetR2Client();

  while (createdFiles.length > 0) {
    await fs.rm(createdFiles.pop(), { force: true });
  }
});

describe("CORS, health, and Document model indexes", () => {
  it("exposes /health and handles allowed & disallowed CORS origins", async () => {
    Object.assign(config.r2, {
      endpoint: "",
      accessKeyId: "",
      secretAccessKey: "",
      bucketName: "",
    });

    const healthRes = await dispatchExpress(app, { method: "GET", url: "/health" });
    expect(healthRes.status).toBe(200);
    expect(healthRes.json).toEqual({
      status: "ok",
      health: "healthy",
      storage: "local",
    });

    const preflightRes = await dispatchExpress(app, {
      method: "OPTIONS",
      url: "/api/v1/ws/66f200000000000000000001/docs",
      headers: {
        Origin: "http://localhost:5173",
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "authorization,x-workspace-id",
      },
    });
    expect(preflightRes.status).toBe(204);
    expect(preflightRes.headers["access-control-allow-origin"]).toBe(
      "http://localhost:5173",
    );
    expect(preflightRes.headers["access-control-allow-credentials"]).toBe("true");
    expect(preflightRes.headers["access-control-allow-headers"]).toContain(
      "x-workspace-id",
    );

    const blockedRes = await dispatchExpress(app, {
      method: "GET",
      url: "/health",
      headers: { Origin: "https://malicious.example.com" },
    });
    expect(blockedRes.status).toBe(200);
    expect(blockedRes.headers["access-control-allow-origin"]).toBe(
      "http://localhost:5173",
    );
  });

  it("defines partial unique deduplication index on Document schema", () => {
    const indexes = Document.schema.indexes();
    const dedupIndex = indexes.find(
      ([fields]) => fields.workspaceId === 1 && fields.fileHash === 1,
    );
    expect(dedupIndex).toBeDefined();
    expect(dedupIndex[1].unique).toBe(true);
    expect(dedupIndex[1].partialFilterExpression).toEqual({
      status: { $in: ["uploaded", "processing", "indexed"] },
    });
  });
});

describe("Document upload middleware, validation, orphan cleanup, and response status", () => {
  it("converts MulterError limit/field errors and invalid JSON into 4xx JSON responses", async () => {
    const testApp = buildUploadTestApp();
    const wsId = "66f200000000000000000001";

    // Wrong field name -> LIMIT_UNEXPECTED_FILE (400)
    const wrongFieldForm = new FormData();
    wrongFieldForm.append(
      "file",
      new File([Buffer.from("%PDF-1.4\n%%EOF")], "policy.pdf", {
        type: "application/pdf",
      }),
    );
    const wrongFieldRes = await dispatchExpress(testApp, {
      method: "POST",
      url: `/api/v1/ws/${wsId}/docs`,
      formData: wrongFieldForm,
    });
    expect(wrongFieldRes.status).toBe(400);
    expect(wrongFieldRes.json.code).toBe("LIMIT_UNEXPECTED_FILE");

    // Oversized file > 10MB -> LIMIT_FILE_SIZE (413)
    const oversizedBuf = Buffer.alloc(10 * 1024 * 1024 + 10, 0x20);
    Buffer.from("%PDF-1.4\n").copy(oversizedBuf);
    const bigForm = new FormData();
    bigForm.append(
      "document",
      new File([oversizedBuf], "huge.pdf", { type: "application/pdf" }),
    );
    const bigRes = await dispatchExpress(testApp, {
      method: "POST",
      url: `/api/v1/ws/${wsId}/docs`,
      formData: bigForm,
    });
    expect(bigRes.status).toBe(413);
    expect(bigRes.json.code).toBe("LIMIT_FILE_SIZE");

    // Non-PDF mime -> 400
    const badMimeForm = new FormData();
    badMimeForm.append(
      "document",
      new File([Buffer.from("plain text")], "notes.txt", { type: "text/plain" }),
    );
    const badMimeRes = await dispatchExpress(testApp, {
      method: "POST",
      url: `/api/v1/ws/${wsId}/docs`,
      formData: badMimeForm,
    });
    expect(badMimeRes.status).toBe(400);
    expect(badMimeRes.json.message).toBe("Only pdf files are allowed");

    // Malformed JSON -> 400
    const badJsonRes = await dispatchExpress(testApp, {
      method: "POST",
      url: "/json-echo",
      headers: { "Content-Type": "application/json" },
      body: "{bad json",
    });
    expect(badJsonRes.status).toBe(400);
    expect(badJsonRes.json.message).toBe("Invalid JSON request payload.");
  });

  it("rejects missing files, empty files, and spoofed non-PDF bytes via magic-byte validation", async () => {
    const findOneSpy = spyOn(Document, "findOne").mockResolvedValue(null);
    const testApp = buildUploadTestApp();
    const wsId = "66f200000000000000000001";

    // No file at all -> 400 NO_FILE
    const noFileRes = await dispatchExpress(testApp, {
      method: "POST",
      url: `/api/v1/ws/${wsId}/docs`,
      formData: new FormData(),
    });
    expect(noFileRes.status).toBe(400);
    expect(noFileRes.json.error.code).toBe("NO_FILE");

    // 0-byte PDF -> 400 EMPTY_FILE
    const zeroForm = new FormData();
    zeroForm.append(
      "document",
      new File([new Uint8Array(0)], "empty.pdf", { type: "application/pdf" }),
    );
    const zeroRes = await dispatchExpress(testApp, {
      method: "POST",
      url: `/api/v1/ws/${wsId}/docs`,
      formData: zeroForm,
    });
    expect(zeroRes.status).toBe(400);
    expect(zeroRes.json.error.code).toBe("EMPTY_FILE");

    // Spoofed file claiming .pdf + application/octet-stream without %PDF- bytes -> 400 INVALID_PDF
    const spoofForm = new FormData();
    spoofForm.append(
      "document",
      new File([Buffer.from("<html>not a pdf</html>")], "spoof.pdf", {
        type: "application/octet-stream",
      }),
    );
    const spoofRes = await dispatchExpress(testApp, {
      method: "POST",
      url: `/api/v1/ws/${wsId}/docs`,
      formData: spoofForm,
    });
    expect(spoofRes.status).toBe(400);
    expect(spoofRes.json.error.code).toBe("INVALID_PDF");
    expect(findOneSpy).not.toHaveBeenCalled();

    // Magic-byte edge cases: optional UTF-8 BOM + leading whitespace within first 1024 bytes
    const bomWhitespacePdf = Buffer.concat([
      Buffer.from([0xef, 0xbb, 0xbf]),
      Buffer.from(" \t\r\n%PDF-1.4\n%%EOF"),
    ]);
    expect(hasPdfMagicBytes(bomWhitespacePdf)).toBe(true);
    expect(hasPdfMagicBytes(Buffer.from("   \n%PDF-1.7"))).toBe(true);
    expect(
      hasPdfMagicBytes(Buffer.concat([Buffer.alloc(1022, 0x20), Buffer.from("%PDF-1.4")])),
    ).toBe(false);
    expect(hasPdfMagicBytes(Buffer.from("<html>%PDF-1.4"))).toBe(false);
  });

  it("accepts UTF-8 BOM and leading whitespace before %PDF- in upload requests", async () => {
    Object.assign(config.r2, {
      endpoint: "",
      accessKeyId: "",
      secretAccessKey: "",
      bucketName: "",
    });

    const wsId = "66f200000000000000000001";
    spyOn(Document, "findOne").mockResolvedValue(null);
    spyOn(Document, "create").mockImplementation(async (doc) => {
      createdFiles.push(doc.storagePath);
      return doc;
    });
    spyOn(Document, "findByIdAndUpdate").mockImplementation(async (id, update) => ({
      _id: id,
      fileName: "Bom_Policy.pdf",
      ...update,
    }));
    spyOn(aiEngineClient, "ingestDocument").mockResolvedValue({
      status: "success",
      chunksIndexed: 2,
    });

    const bomPdfBytes = Buffer.concat([
      Buffer.from([0xef, 0xbb, 0xbf]),
      Buffer.from("  \r\n\t%PDF-1.4\n%%EOF"),
    ]);
    const form = new FormData();
    form.append(
      "document",
      new File([bomPdfBytes], "Bom_Policy.pdf", { type: "application/pdf" }),
    );

    const res = await dispatchExpress(buildUploadTestApp(), {
      method: "POST",
      url: `/api/v1/ws/${wsId}/docs`,
      formData: form,
    });

    expect(res.status).toBe(201);
    expect(res.json.success).toBe(true);
    expect(res.json.data.status).toBe("indexed");
    expect(res.json.data.chunkCount).toBe(2);
  });

  it("returns 409 DUPLICATE_DOCUMENT without writing to storage", async () => {
    Object.assign(config.r2, {
      endpoint: "",
      accessKeyId: "",
      secretAccessKey: "",
      bucketName: "",
    });

    const existingId = new mongoose.Types.ObjectId();
    const findOneSpy = spyOn(Document, "findOne").mockResolvedValue({
      _id: existingId,
      fileName: "Existing_Policy.pdf",
    });
    const createSpy = spyOn(Document, "create");

    const testApp = buildUploadTestApp();
    const wsId = "66f200000000000000000001";
    const form = new FormData();
    form.append(
      "document",
      new File([Buffer.from("%PDF-1.4\ndup\n%%EOF")], "policy.pdf", {
        type: "application/pdf",
      }),
    );

    const res = await dispatchExpress(testApp, {
      method: "POST",
      url: `/api/v1/ws/${wsId}/docs`,
      formData: form,
    });

    expect(res.status).toBe(409);
    expect(res.json.error.code).toBe("DUPLICATE_DOCUMENT");
    expect(res.json.error.existingDocumentId).toBe(existingId.toString());
    expect(findOneSpy.mock.calls[0][0].status).toEqual({
      $in: ["uploaded", "processing", "indexed"],
    });
    expect(createSpy).not.toHaveBeenCalled();
  });

  it("cleans up stored file when Document.create fails or hits a 11000 duplicate race", async () => {
    Object.assign(config.r2, {
      endpoint: "",
      accessKeyId: "",
      secretAccessKey: "",
      bucketName: "",
    });

    let storedPathCaptured = null;
    const findOneSpy = spyOn(Document, "findOne").mockResolvedValue(null);
    const createSpy = spyOn(Document, "create").mockImplementation(async (doc) => {
      storedPathCaptured = doc.storagePath;
      throw new Error("Simulated Mongo write error");
    });

    const testApp = buildUploadTestApp();
    const wsId = "66f200000000000000000001";

    // 1. Generic DB error -> orphan deleted, 500
    const errForm = new FormData();
    errForm.append(
      "document",
      new File([Buffer.from("%PDF-1.4\norphan\n%%EOF")], "orphan.pdf", {
        type: "application/pdf",
      }),
    );
    const errRes = await dispatchExpress(testApp, {
      method: "POST",
      url: `/api/v1/ws/${wsId}/docs`,
      formData: errForm,
    });

    expect(errRes.status).toBe(500);
    expect(storedPathCaptured).toBeTruthy();
    expect(path.isAbsolute(storedPathCaptured)).toBe(true);
    await expect(fs.access(storedPathCaptured)).rejects.toThrow();

    // 2. Concurrent E11000 race -> orphan deleted, 409 DUPLICATE_DOCUMENT
    const winnerId = new mongoose.Types.ObjectId();
    findOneSpy
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ _id: winnerId, fileName: "race.pdf" });
    createSpy.mockImplementationOnce(async (doc) => {
      storedPathCaptured = doc.storagePath;
      const dupErr = new Error("E11000 duplicate key");
      dupErr.code = 11000;
      throw dupErr;
    });

    const raceForm = new FormData();
    raceForm.append(
      "document",
      new File([Buffer.from("%PDF-1.4\nrace\n%%EOF")], "race.pdf", {
        type: "application/pdf",
      }),
    );
    const raceRes = await dispatchExpress(testApp, {
      method: "POST",
      url: `/api/v1/ws/${wsId}/docs`,
      formData: raceForm,
    });

    expect(raceRes.status).toBe(409);
    expect(raceRes.json.error.code).toBe("DUPLICATE_DOCUMENT");
    expect(raceRes.json.error.existingDocumentId).toBe(winnerId.toString());
    await expect(fs.access(storedPathCaptured)).rejects.toThrow();
  });

  it("returns post-ingestion 'indexed' status on success and 'failed' status when AI fails", async () => {
    Object.assign(config.r2, {
      endpoint: "",
      accessKeyId: "",
      secretAccessKey: "",
      bucketName: "",
    });

    const wsId = "66f200000000000000000001";
    spyOn(Document, "findOne").mockResolvedValue(null);
    spyOn(Document, "create").mockImplementation(async (doc) => {
      createdFiles.push(doc.storagePath);
      return doc;
    });
    spyOn(Document, "findByIdAndUpdate").mockImplementation(async (id, update) => ({
      _id: id,
      fileName: "Refund_Policy.pdf",
      ...update,
    }));

    const ingestSpy = spyOn(aiEngineClient, "ingestDocument").mockResolvedValue({
      status: "success",
      chunksIndexed: 7,
    });

    const testApp = buildUploadTestApp();

    // 1. Successful upload & ingestion (including application/octet-stream browser fallback + path traversal sanitization)
    const okForm = new FormData();
    okForm.append(
      "document",
      new File([Buffer.from("%PDF-1.4\nhello\n%%EOF")], "../../Refund_Policy.pdf", {
        type: "application/octet-stream",
      }),
    );
    const okRes = await dispatchExpress(testApp, {
      method: "POST",
      url: `/api/v1/ws/${wsId}/docs`,
      formData: okForm,
    });

    expect(okRes.status).toBe(201);
    expect(okRes.json.success).toBe(true);
    expect(okRes.json.data.fileName).toBe("Refund_Policy.pdf");
    expect(okRes.json.data.status).toBe("indexed");
    expect(okRes.json.data.chunkCount).toBe(7);
    expect(okRes.json.data.errorReason).toBeNull();
    expect(ingestSpy.mock.calls[0][0].fileName).toBe("Refund_Policy.pdf");

    // 2. Ingestion failure -> 503 with failed status and errorReason
    const aiErr = new Error("Could not reach AI Service.");
    aiErr.statusCode = 503;
    ingestSpy.mockRejectedValueOnce(aiErr);

    const failForm = new FormData();
    failForm.append(
      "document",
      new File([Buffer.from("%PDF-1.4\nfail\n%%EOF")], "Refund_Policy.pdf", {
        type: "application/pdf",
      }),
    );
    const failRes = await dispatchExpress(testApp, {
      method: "POST",
      url: `/api/v1/ws/${wsId}/docs`,
      formData: failForm,
    });

    expect(failRes.status).toBe(503);
    expect(failRes.json.success).toBe(false);
    expect(failRes.json.error.code).toBe("INGESTION_FAILED");
    expect(failRes.json.data.status).toBe("failed");
    expect(failRes.json.data.errorReason).toBe("Could not reach AI Service.");
  });
});
