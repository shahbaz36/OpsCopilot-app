import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import mongoose from "mongoose";
import config from "./config/config.js";
import redis from "./config/redis.js";
import errorHandler from "./middleware/errorHandler.js";
import notFound from "./middleware/notFound.js";
import {
  apiRateLimiter,
  authRateLimiter,
} from "./middleware/rateLimit.js";
import { securityHeaders } from "./middleware/securityHeaders.js";
import authRouter from "./routes/auth.routes.js";
import wsRouter from "./routes/workspace.routes.js";
import { protect } from "./controllers/auth.controller.js";

const app = express();

app.disable("x-powered-by");
if (config.trustProxy) {
  app.set("trust proxy", config.trustProxy);
}

app.use(securityHeaders);

const configuredOrigins = String(config.clientUrl || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const corsOrigin =
  configuredOrigins.length > 0
    ? (origin, callback) => {
        if (!origin || configuredOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(null, false);
      }
    : config.env === "production"
      ? false
      : ["http://localhost:5173", "http://127.0.0.1:5173"];

app.use(cors({ origin: corsOrigin, credentials: true }));

app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

const checkRedisHealth = async () => {
  if (!redis.connected) {
    return "disconnected";
  }

  let timerId;
  try {
    const pong = await Promise.race([
      redis.ping(),
      new Promise((_, reject) => {
        timerId = setTimeout(
          () => reject(new Error("Redis ping timeout")),
          1000,
        );
      }),
    ]);
    return pong === "PONG" ? "connected" : `unexpected:${String(pong)}`;
  } catch (err) {
    return `unhealthy:${err?.message || "error"}`;
  } finally {
    if (timerId) clearTimeout(timerId);
  }
};

app.get("/health", async (_req, res) => {
  const mongoReady = mongoose.connection.readyState === 1;
  const redisStatus = await checkRedisHealth();
  const healthy = mongoReady && redisStatus === "connected";

  res.status(healthy ? 200 : 503).json({
    success: healthy,
    status: healthy ? "healthy" : "degraded",
    service: "opscopilot-server",
    environment: config.env,
    uptimeSeconds: Math.round(process.uptime()),
    dependencies: {
      mongodb: mongoReady ? "connected" : "disconnected",
      redis: redisStatus,
    },
  });
});

app.use("/api/v1/auth/signin", authRateLimiter);
app.use("/api/v1/auth/signup", authRateLimiter);
app.use("/api/v1/auth/refresh", authRateLimiter);
app.use("/api/v1", apiRateLimiter);

app.use("/api/v1/auth", authRouter);
app.use("/api/v1/ws", protect, wsRouter);

app.use(notFound);
app.use(errorHandler);

export default app;
