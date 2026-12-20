import { afterEach, describe, expect, it, mock, spyOn } from "bun:test";
import http from "node:http";
import { Readable } from "node:stream";
import mongoose from "mongoose";
import app from "../app.js";
import config from "../config/config.js";
import redis from "../config/redis.js";
import { createTicket, resolveTicket } from "../controllers/ticket.controller.js";
import {
  apiRateLimiter,
  authRateLimiter,
  createRateLimiter,
} from "../middleware/rateLimit.js";
import { Ticket } from "../models/ticket.model.js";
import { Workspace } from "../models/workspace.model.js";
import { AiEngineClient, aiEngineClient } from "../services/aiEngine.client.js";

const dispatchExpress = async (
  expressApp,
  { method = "GET", url = "/", headers = {}, body = null } = {},
) => {
  const normalizedHeaders = {};
  for (const [k, v] of Object.entries(headers)) {
    normalizedHeaders[k.toLowerCase()] = v;
  }

  let bodyBuffer = Buffer.alloc(0);
  if (body !== null) {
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
        headers: res.getHeaders(),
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

afterEach(() => {
  mock.restore();
  authRateLimiter.reset();
  apiRateLimiter.reset();
});

describe("Production hardening checks", () => {
  it("generates monotonic non-colliding ticket numbers and forwards workspaceId on resolve", async () => {
    let seq = 0;
    const wsId = new mongoose.Types.ObjectId("66f200000000000000000001");
    const userId = new mongoose.Types.ObjectId("66f100000000000000000001");

    spyOn(Workspace, "findByIdAndUpdate").mockImplementation(async () => {
      seq += 1;
      return { _id: wsId, ticketSequence: seq };
    });

    const invokePayloads = [];
    spyOn(aiEngineClient, "invokeTriage").mockImplementation(async (payload) => {
      invokePayloads.push(payload);
      return {
        thread_id: `thread_${payload.workspace_id}_${payload.ticket_id}`,
        issue_summary: "Billing question",
        ticket_category: "billing",
        priority: "high",
        draft_response: "Draft reply",
      };
    });

    spyOn(Ticket, "create").mockImplementation(async (doc) => ({
      _id: new mongoose.Types.ObjectId(),
      ...doc,
    }));

    const invokeController = (handler, req) =>
      new Promise((resolve, reject) => {
        const res = {
          statusCode: 200,
          status(code) {
            this.statusCode = code;
            return this;
          },
          json(payload) {
            resolve({ statusCode: this.statusCode, body: payload });
            return this;
          },
        };
        handler(req, res, (err) => {
          if (err) reject(err);
        });
      });

    const responses = [];
    for (let i = 0; i < 2; i += 1) {
      const result = await invokeController(createTicket, {
        workspaceId: wsId.toString(),
        body: { rawEmail: `Customer request ${i}` },
      });
      responses.push(result.body);
    }

    expect(responses[0].data.ticket.ticketNumber).toBe("T-10001");
    expect(responses[1].data.ticket.ticketNumber).toBe("T-10002");
    expect(invokePayloads[0].ticket_id).toBe("T-10001");
    expect(invokePayloads[1].ticket_id).toBe("T-10002");
    expect(responses[0].data.ticket.threadId).toBe(
      `thread_${wsId.toString()}_T-10001`,
    );

    const savedTicket = {
      _id: new mongoose.Types.ObjectId(),
      workspaceId: wsId,
      ticketNumber: "T-10001",
      threadId: `thread_${wsId.toString()}_T-10001`,
      status: "pending_review",
      draftResponse: "Draft reply",
      save: async () => savedTicket,
    };
    spyOn(Ticket, "findOne").mockResolvedValue(savedTicket);

    let resumeArgs = null;
    spyOn(aiEngineClient, "resumeTriage").mockImplementation(async (args) => {
      resumeArgs = args;
      return { status: "completed", final_response: "Final reply" };
    });

    const resolveRes = await invokeController(resolveTicket, {
      workspaceId: wsId.toString(),
      params: { ticketId: savedTicket._id.toString() },
      body: { action: "approve", editedResponse: "Final reply" },
      user: { _id: userId },
    });

    expect(resumeArgs.workspaceId).toBe(wsId.toString());
    expect(resumeArgs.threadId).toBe(`thread_${wsId.toString()}_T-10001`);
    expect(resolveRes.body.data.ticket.status).toBe("approved");
  });

  it("exposes /health with dependency readiness and security headers", async () => {
    const resDegraded = await dispatchExpress(app, {
      method: "GET",
      url: "/health",
    });

    expect(resDegraded.status).toBe(503);
    expect(resDegraded.json.status).toBe("degraded");
    expect(resDegraded.headers["x-powered-by"]).toBeUndefined();
    expect(resDegraded.headers["x-content-type-options"]).toBe("nosniff");
    expect(resDegraded.headers["x-frame-options"]).toBe("DENY");
    expect(resDegraded.headers["referrer-policy"]).toBe("no-referrer");

    const origReadyState = mongoose.connection.readyState;
    const origConnected = redis.connected;
    const pingSpy = spyOn(redis, "ping").mockResolvedValue("PONG");
    Object.defineProperty(mongoose.connection, "readyState", {
      value: 1,
      configurable: true,
    });
    Object.defineProperty(redis, "connected", {
      value: true,
      configurable: true,
    });

    try {
      const resHealthy = await dispatchExpress(app, {
        method: "GET",
        url: "/health",
      });
      expect(resHealthy.status).toBe(200);
      expect(resHealthy.json.status).toBe("healthy");
      expect(resHealthy.json.dependencies).toEqual({
        mongodb: "connected",
        redis: "connected",
      });
      expect(pingSpy).toHaveBeenCalledTimes(1);
    } finally {
      Object.defineProperty(mongoose.connection, "readyState", {
        value: origReadyState,
        configurable: true,
      });
      Object.defineProperty(redis, "connected", {
        value: origConnected,
        configurable: true,
      });
    }
  });

  it("enforces timeouts, workspaceId forwarding, and clean errors in AiEngineClient", async () => {
    const originalFetch = globalThis.fetch;
    const calls = [];

    try {
      const client = new AiEngineClient("http://127.0.0.1:8000/", "shared-secret");

      globalThis.fetch = async (url, init) => {
        calls.push({
          url,
          headers: init.headers,
          hasSignal: Boolean(init.signal),
          body: JSON.parse(init.body),
        });
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      };

      await client.invokeTriage({ workspace_id: "ws1", raw_email: "hello" });
      await client.resumeTriage({
        workspaceId: "ws1",
        threadId: "thread_ws1_T-10001",
        action: "approve",
        editedResponse: "Approved text",
        reviewerId: "u1",
      });

      expect(calls[0].url).toBe("http://127.0.0.1:8000/internal/v1/chat/triage");
      expect(calls[0].headers["X-Internal-Secret"]).toBe("shared-secret");
      expect(calls[0].hasSignal).toBe(true);
      expect(calls[1].url).toBe(
        "http://127.0.0.1:8000/internal/v1/chat/triage/resume",
      );
      expect(calls[1].hasSignal).toBe(true);
      expect(calls[1].body.workspace_id).toBe("ws1");

      globalThis.fetch = async () => {
        const err = new Error("The operation timed out");
        err.name = "TimeoutError";
        throw err;
      };
      await expect(
        client.invokeTriage({ workspace_id: "ws1", raw_email: "slow" }),
      ).rejects.toThrow("AI Engine request timed out after 45 seconds");

      globalThis.fetch = async () => {
        const err = new Error("connect failed");
        err.cause = { code: "ECONNREFUSED" };
        throw err;
      };
      await expect(
        client.resumeTriage({
          workspaceId: "ws1",
          threadId: "t1",
          action: "approve",
        }),
      ).rejects.toThrow("Could not reach AI Service");

      const unconfigured = new AiEngineClient("");
      await expect(
        unconfigured.invokeTriage({ workspace_id: "ws1", raw_email: "x" }),
      ).rejects.toThrow("AI_SERVICE_URL is not configured");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("validates required boot runtime env vars", () => {
    const keys = [
      "MONGODB_URI",
      "MONGODB_PASSWORD",
      "JWT_SECRET",
      "REDIS_URL",
      "AI_SERVICE_URL",
      "R2_ACCOUNT_ID",
      "R2_ACCESS_KEY_ID",
      "R2_SECRET_ACCESS_KEY",
      "R2_BUCKET_NAME",
    ];
    const snapshot = Object.fromEntries(keys.map((k) => [k, process.env[k]]));

    const setEnv = (overrides = {}) => {
      Object.assign(process.env, {
        MONGODB_URI: "mongodb+srv://user:<db_password>@cluster.mongodb.net/",
        MONGODB_PASSWORD: "secret-db-password",
        JWT_SECRET: "dev-or-prod-secret",
        REDIS_URL: "redis://localhost:6379",
        AI_SERVICE_URL: "http://127.0.0.1:8000",
        R2_ACCOUNT_ID: "acc123",
        R2_ACCESS_KEY_ID: "key123",
        R2_SECRET_ACCESS_KEY: "secret123",
        R2_BUCKET_NAME: "opscopilot-docs",
        ...overrides,
      });
    };

    try {
      setEnv();
      expect(() => config.ensureRuntimeConfig()).not.toThrow();

      setEnv({ AI_SERVICE_URL: "" });
      expect(() => config.ensureRuntimeConfig()).toThrow("AI_SERVICE_URL");

      setEnv({ MONGODB_PASSWORD: "" });
      expect(() => config.ensureRuntimeConfig()).toThrow("MONGODB_PASSWORD");
    } finally {
      for (const k of keys) {
        if (snapshot[k] === undefined) delete process.env[k];
        else process.env[k] = snapshot[k];
      }
    }
  });

  it("rate limits excessive requests with Retry-After header", async () => {
    const limiter = createRateLimiter({
      windowMs: 60_000,
      max: 2,
    });

    const invokeLimiter = () =>
      new Promise((resolve) => {
        const headers = {};
        const req = { ip: "10.0.0.1" };
        const res = {
          statusCode: 200,
          setHeader(k, v) {
            headers[k.toLowerCase()] = v;
          },
          status(code) {
            this.statusCode = code;
            return this;
          },
          json(payload) {
            resolve({ status: this.statusCode, headers, json: payload });
          },
        };
        limiter(req, res, () => resolve({ status: 200, headers, passed: true }));
      });

    const first = await invokeLimiter();
    expect(first.passed).toBe(true);

    const second = await invokeLimiter();
    expect(second.passed).toBe(true);

    const third = await invokeLimiter();
    expect(third.status).toBe(429);
    expect(third.headers["retry-after"]).toBeTruthy();
    expect(third.json.status).toBe("fail");
  });

  it("applies auth rate limiting on Express routes while keeping /health unthrottled", async () => {
    for (let i = 0; i < 30; i += 1) {
      const res = await dispatchExpress(app, {
        method: "POST",
        url: "/api/v1/auth/signin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      });
      expect(res.status).toBe(400);
    }

    const blocked = await dispatchExpress(app, {
      method: "POST",
      url: "/api/v1/auth/signin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({}),
    });
    expect(blocked.status).toBe(429);
    expect(blocked.json.status).toBe("fail");

    const healthRes = await dispatchExpress(app, {
      method: "GET",
      url: "/health",
    });
    expect(healthRes.status).not.toBe(429);
  });
});
