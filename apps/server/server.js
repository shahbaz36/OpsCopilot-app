import app from "./app.js";
import connectDb from "./config/db.js";
import config from "./config/config.js";
import { connectRedis } from "./config/redis.js";

process.on("uncaughtException", (error) => {
  console.error("UNCAUGHT EXCEPTION. Shutting down.", error);
  process.exit(1);
});

const start = async () => {
  await connectDb();
  await connectRedis();
  const server = app.listen(config.port, () => {
    console.log(`Server is listening at port ${config.port}`);
  });

  process.on("unhandledRejection", (err) => {
    console.error("Unhandled Rejection. Closing server", err);
    server.close(() => process.exit(1));
  });
};

start().catch((err) => {
  console.error("Unable to start server.", err);
  process.exit(1);
});
