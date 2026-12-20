import { afterEach, describe, expect, it, mock } from "bun:test";
import fs from "node:fs/promises";
import path from "node:path";
import config from "../config/config.js";
import { AiEngineClient, aiEngineClient } from "../services/aiEngine.client.js";
import {
  deleteStoredFile,
  getIngestSource,
  isR2Enabled,
  resetR2Client,
  uploadPdfFile,
} from "../services/storage.service.js";

const originalR2 = { ...config.r2 };
const createdFiles = [];

afterEach(async () => {
  Object.assign(config.r2, originalR2);
  resetR2Client();
  while (createdFiles.length > 0) {
    await fs.rm(createdFiles.pop(), { force: true });
  }
});

describe("Cloudflare R2 storage + local fallback", () => {
  it("falls back to local disk when R2 credentials are not configured and cleans up orphans", async () => {
    Object.assign(config.r2, {
      endpoint: "",
      accessKeyId: "",
      secretAccessKey: "",
      bucketName: "",
    });
    expect(isR2Enabled()).toBe(false);

    const pdfBytes = Buffer.from("%PDF-1.4\n%%EOF");
    const docId = `test-local-${Date.now()}`;
    const storagePath = await uploadPdfFile({
      buffer: pdfBytes,
      workspaceId: "ws1",
      documentId: docId,
      mimeType: "application/pdf",
    });
    createdFiles.push(storagePath);

    expect(path.isAbsolute(storagePath)).toBe(true);
    expect(await fs.readFile(storagePath)).toEqual(pdfBytes);

    const source = await getIngestSource(storagePath);
    expect(source).toEqual({ filePath: path.resolve(storagePath) });

    const deleted = await deleteStoredFile(storagePath);
    expect(deleted).toBe(true);
    await expect(fs.access(storagePath)).rejects.toThrow();
  });

  it("distinguishes relative local paths and URLs from R2 keys even when R2 is enabled", async () => {
    Object.assign(config.r2, {
      endpoint: "https://acc123.r2.cloudflarestorage.com",
      accessKeyId: "key",
      secretAccessKey: "secret",
      bucketName: "opscopilot-docs",
    });

    const localRelativeSource = await getIngestSource("storage/uploads/doc2.pdf");
    expect(localRelativeSource).toEqual({
      filePath: path.resolve("storage/uploads/doc2.pdf"),
    });

    const dotRelativeSource = await getIngestSource("./uploads/doc2.pdf");
    expect(dotRelativeSource).toEqual({
      filePath: path.resolve("./uploads/doc2.pdf"),
    });

    const directUrlSource = await getIngestSource("https://cdn.example.com/policy.pdf");
    expect(directUrlSource).toEqual({
      fileUrl: "https://cdn.example.com/policy.pdf",
    });
  });

  it("throws a clear error when reading an R2 key while R2 is unconfigured", async () => {
    Object.assign(config.r2, {
      endpoint: "",
      accessKeyId: "",
      secretAccessKey: "",
      bucketName: "",
    });

    await expect(getIngestSource("workspaces/ws1/doc1.pdf")).rejects.toThrow(
      "Cloudflare R2 is not configured",
    );
  });

  it("uploads to Cloudflare R2 with path-style client, generates presigned URL, and deletes orphans", async () => {
    const sent = [];
    const clientConfigs = [];

    mock.module("@aws-sdk/client-s3", () => ({
      S3Client: class {
        constructor(opts) {
          clientConfigs.push(opts);
        }
        async send(cmd) {
          sent.push({ type: cmd.constructor.name, input: cmd.input });
          return {};
        }
      },
      PutObjectCommand: class PutObjectCommand {
        constructor(input) {
          this.input = input;
        }
      },
      GetObjectCommand: class GetObjectCommand {
        constructor(input) {
          this.input = input;
        }
      },
      DeleteObjectCommand: class DeleteObjectCommand {
        constructor(input) {
          this.input = input;
        }
      },
    }));
    mock.module("@aws-sdk/s3-request-presigner", () => ({
      getSignedUrl: async (_client, cmd, opts) =>
        `https://r2.example/${cmd.input.Key}?expires=${opts.expiresIn}`,
    }));

    const storage = await import(`../services/storage.service.js?r2=${Date.now()}`);
    Object.assign(config.r2, {
      endpoint: "https://acc123.r2.cloudflarestorage.com",
      accessKeyId: "key",
      secretAccessKey: "secret",
      bucketName: "opscopilot-docs",
      presignExpiresIn: 300,
    });
    storage.resetR2Client();

    const pdfBytes = Buffer.from("%PDF-1.4\n%%EOF");
    const key = await storage.uploadPdfFile({
      buffer: pdfBytes,
      workspaceId: "ws1",
      documentId: "doc1",
      mimeType: "application/pdf",
    });

    expect(key).toBe("workspaces/ws1/doc1.pdf");
    expect(clientConfigs[0].endpoint).toBe("https://acc123.r2.cloudflarestorage.com");
    expect(clientConfigs[0].forcePathStyle).toBe(true);
    expect(sent[0]).toEqual({
      type: "PutObjectCommand",
      input: {
        Bucket: "opscopilot-docs",
        Key: "workspaces/ws1/doc1.pdf",
        Body: pdfBytes,
        ContentType: "application/pdf",
      },
    });

    const source = await storage.getIngestSource(key);
    expect(source).toEqual({
      fileUrl: "https://r2.example/workspaces/ws1/doc1.pdf?expires=300",
    });

    const deleted = await storage.deleteStoredFile(key);
    expect(deleted).toBe(true);
    expect(sent[1]).toEqual({
      type: "DeleteObjectCommand",
      input: {
        Bucket: "opscopilot-docs",
        Key: "workspaces/ws1/doc1.pdf",
      },
    });

    // Rebuilds S3Client when R2 endpoint or credentials change
    Object.assign(config.r2, {
      endpoint: "https://acc999.r2.cloudflarestorage.com",
    });
    await storage.getIngestSource(key);
    expect(clientConfigs.length).toBe(2);
    expect(clientConfigs[1].endpoint).toBe("https://acc999.r2.cloudflarestorage.com");
  });

  it("forwards fileUrl or filePath in aiEngineClient.ingestDocument and maps AI errors", async () => {
    const originalFetch = globalThis.fetch;
    const requests = [];
    globalThis.fetch = async (url, init) => {
      requests.push({ url, body: JSON.parse(init.body) });
      return new Response(JSON.stringify({ status: "success", chunksIndexed: 3 }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };

    try {
      await aiEngineClient.ingestDocument({
        documentId: "doc1",
        workspaceId: "ws1",
        fileName: "policy.pdf",
        fileUrl: "https://r2.example/workspaces/ws1/doc1.pdf?sig=1",
      });
      await aiEngineClient.ingestDocument({
        documentId: "doc2",
        workspaceId: "ws1",
        fileName: "local.pdf",
        filePath: "storage/uploads/doc2.pdf",
      });

      expect(requests[0].body).toEqual({
        documentId: "doc1",
        workspaceId: "ws1",
        fileName: "policy.pdf",
        fileUrl: "https://r2.example/workspaces/ws1/doc1.pdf?sig=1",
      });
      expect(requests[1].body.fileUrl).toBeUndefined();
      expect(requests[1].body.filePath).toBe(path.resolve("storage/uploads/doc2.pdf"));

      const client = new AiEngineClient("http://127.0.0.1:8000");

      globalThis.fetch = async () =>
        new Response(
          JSON.stringify({ detail: [{ msg: "Either fileUrl or filePath is required" }] }),
          { status: 422, headers: { "Content-Type": "application/json" } },
        );
      await expect(
        client.ingestDocument({
          documentId: "doc4",
          workspaceId: "ws1",
          fileName: "policy.pdf",
          fileUrl: "https://r2.example/doc4.pdf",
        }),
      ).rejects.toThrow("Either fileUrl or filePath is required");

      globalThis.fetch = async () => {
        const err = new Error("Unable to connect");
        err.cause = { code: "ECONNREFUSED" };
        throw err;
      };
      await expect(
        client.ingestDocument({
          documentId: "doc5",
          workspaceId: "ws1",
          fileName: "policy.pdf",
          fileUrl: "https://r2.example/doc5.pdf",
        }),
      ).rejects.toThrow("Could not reach AI Service");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
