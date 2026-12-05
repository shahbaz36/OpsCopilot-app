import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const moduleDirec = dirname(fileURLToPath(import.meta.url));

dotenv.config({ path: join(moduleDirec, "..", "config.env") });

const requiredInRuntime = ["MONGODB_URI", "JWT_SECRET", "REDIS_URL"];

const ensureRuntimeConfig = () => {
  const missing = requiredInRuntime.filter((key) => !process.env[key]);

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
  jwtExpiresIn: process.env.JWT_EXPIRES_IN,
  dbPass: process.env.MONGODB_PASSWORD,
  aiServiceUrl: process.env.AI_SERVICE_URL,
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
