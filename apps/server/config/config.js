import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const moduleDirec = dirname(fileURLToPath(import.meta.url));

dotenv.config({ path: join(moduleDirec, "..", "config.env") });

const requiredInRuntime = [
  "MONGODB_URI",
  "JWT_SECRET",
  "REDIS_URL",
  "AI_SERVICE_URL",
  "R2_ACCOUNT_ID",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "R2_BUCKET_NAME",
];

const ensureRuntimeConfig = () => {
  const missing = requiredInRuntime.filter((key) => !process.env[key]);

  if (
    process.env.MONGODB_URI?.includes("<db_password>") &&
    !process.env.MONGODB_PASSWORD
  ) {
    missing.push("MONGODB_PASSWORD");
  }

  if (missing.length > 0) {
    throw new Error(`Missing required runtime variables ${missing.join(",")}`);
  }
};

export default {
  env: process.env.NODE_ENV || "development",
  port: process.env.PORT || 3000,
  mongoUri: process.env.MONGODB_URI,
  dbName: process.env.MONGODB_DATABASE || "opscopilot_core",
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "15m",
  dbPass: process.env.MONGODB_PASSWORD,
  aiServiceUrl: process.env.AI_SERVICE_URL?.replace(/\/+$/, ""),
  internalAiSecret: process.env.INTERNAL_API_SECRET || "",
  aiTimeoutMs: Number(process.env.AI_REQUEST_TIMEOUT_MS || 45000),
  aiIngestTimeoutMs: Number(process.env.AI_INGEST_TIMEOUT_MS || 60000),
  aiResumeTimeoutMs: Number(process.env.AI_RESUME_TIMEOUT_MS || 30000),
  clientUrl: process.env.CLIENT_URL || "",
  trustProxy: process.env.NODE_ENV === "production" ? 2 : 0,
  redisUrl: process.env.REDIS_URL,
  redisTTLSeconds: Number(process.env.REDIS_TOKEN_TTL || 60 * 60 * 24 * 7),
  r2: {
    accountId: process.env.R2_ACCOUNT_ID,
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
    bucketName: process.env.R2_BUCKET_NAME,
  },
  ensureRuntimeConfig,
};
