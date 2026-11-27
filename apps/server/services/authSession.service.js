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

export const revokeSession = async (sessionId, fallbackUserId = null) => {
  const key = `session:${sessionId}`;
  const [raw, remainingTtl] = await Promise.all([
    redis.get(key),
    redis.ttl(key),
  ]);

  if (!raw && !fallbackUserId) return;

  const existing = raw ? JSON.parse(raw) : null;
  const ttlToKeep = remainingTtl > 0 ? remainingTtl : ttl;

  await redis.setex(
    key,
    ttlToKeep,
    JSON.stringify({
      userId: existing?.userId ?? String(fallbackUserId),
      revoked: true,
      createdAt: existing?.createdAt ?? Date.now(),
    }),
  );
};

export const consumeRefreshToken = async (rawToken) => {
  if (!rawToken || typeof rawToken !== "string") {
    return { valid: false, reason: "NOT_FOUND" };
  }

  const tokenKey = `rt:${hashToken(rawToken)}`;

  // Atomic check and mark used
  const lua = `
    if redis.call("EXISTS", KEYS[1]) == 0 then return nil end
    if redis.call("HGET", KEYS[1], "used") == "1" then
      return {"REUSED", redis.call("HGET", KEYS[1], "sessionId"), redis.call("HGET", KEYS[1], "userId")}
    end
    redis.call("HSET", KEYS[1], "used", "1")
    return redis.call("HGETALL", KEYS[1])
  `;

  const res = await redis.send("EVAL", [lua, "1", tokenKey]);
  if (!res) return { valid: false, reason: "NOT_FOUND" };

  if (res[0] === "REUSED") {
    const [, sessionId, userId] = res;
    await revokeSession(sessionId, userId);
    return { valid: false, reason: "REUSED" };
  }

  
  const value = {};
  for (let i = 0; i < res.length; i += 2) {
    value[res[i]] = res[i + 1];
  }

  const sessionRaw = await redis.get(`session:${value.sessionId}`);
  const session = sessionRaw ? JSON.parse(sessionRaw) : null;

  if (!session || session.revoked) {
    return { valid: false, reason: "REVOKED" };
  }

  if (Date.now() > Number(value.expiresAt)) {
    return { valid: false, reason: "EXPIRED" };
  }

  return {
    valid: true,
    userId: value.userId,
    sessionId: value.sessionId,
    createdAt: Number(value.createdAt),
  };
};

export const revokeSessionwithToken = async (rawToken) => {
  if (!rawToken || typeof rawToken !== "string") return;
  const tokenKey = `rt:${hashToken(rawToken)}`;
  const [sessionId, userId] = await Promise.all([
    redis.hget(tokenKey, "sessionId"),
    redis.hget(tokenKey, "userId"),
  ]);
  if (sessionId) {
    await revokeSession(sessionId, userId);
  }
};