import mongoose from "mongoose";
import app from "./app.js";
import connectDb from "./config/db.js";
import config from "./config/config.js";
import redis, { connectRedis } from "./config/redis.js";

process.on("uncaughtException", (error) => {
  console.error("UNCAUGHT EXCEPTION. Shutting down.", error);
  process.exit(1);
});

const start = async () => {
  await Promise.all([connectDb(), connectRedis()]);
  const server = app.listen(config.port, "0.0.0.0", () => {
    console.log(`Server is listening at port ${config.port}`);
  });

  let isShuttingDown = false;

  const shutdown = (signal, exitCode = 0) => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    console.log(`${signal} received. Closing HTTP server...`);

    const forceTimer = setTimeout(() => {
      console.error("Graceful shutdown timed out. Forcing exit.");
      process.exit(1);
    }, 8000);

    server.close(async (closeErr) => {
      clearTimeout(forceTimer);

      try {
        if (mongoose.connection.readyState !== 0) {
          await mongoose.connection.close();
        }
      } catch (err) {
        console.error("Error closing MongoDB connection:", err);
        exitCode = 1;
      }

      try {
        if (redis.connected) {
          redis.close();
        }
      } catch (err) {
        console.error("Error closing Redis connection:", err);
        exitCode = 1;
      }

      process.exit(closeErr ? 1 : exitCode);
    });
  };

  process.on("SIGTERM", () => shutdown("SIGTERM", 0));
  process.on("SIGINT", () => shutdown("SIGINT", 0));

  process.on("unhandledRejection", (err) => {
    console.error("Unhandled Rejection. Closing server", err);
    server.close(() => process.exit(1));
  });
};

start().catch((err) => {
  console.error("Unable to start server.", err);
  process.exit(1);
});
