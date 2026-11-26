import { RedisClient } from "bun";
import config from "./config";

const redis = new RedisClient(config.redisUrl);

export const connectRedis = async () => {
  await redis.connect();
  const pong = await redis.ping();
  console.log(`Redis connection successful: ${pong}`);
};

export default redis;
