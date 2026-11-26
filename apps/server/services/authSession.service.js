import crypto from "node:crypto";
import redis from "../config/redis";
import config from "../config/config";

const ttl = config.redisTTLSeconds;

const hashToken = (raw) =>
  crypto.createHash("sha256").update(raw).digest("hex");

export const createSession = async (userId) => {
  const sessionId = crypto.randomUUID();

  await redis.setex(
    `session:${sessionId}`,
    ttl,
    JSON.stringify({
      userId: String(userId),
      revoked: false,
      createdAt: Date.now(),
    }),
  );

  return sessionId;
};

export const issueTokenForSession = async (userId, sessionId) => {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const refreshToken = hashToken(rawToken);
  const now = Date.now();
  await redis.hset(`rt:${refreshToken}`, {
    userId: String(userId),
    sessionId,
    used: "0",
    createdAt: String(now),
    expiresAt: String(now + ttl * 1000),
  });
  await redis.expire(`rt:${refreshToken}`, ttl);
  return rawToken;
};
