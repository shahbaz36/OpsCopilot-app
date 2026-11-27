import express from "express";
import errorHandler from "./middleware/errorHandler.js";
import notFound from "./middleware/notFound.js";
import authRouter from "./routes/auth.routes.js";
import wsRouter from "./routes/workspace.routes.js";
import { protect } from "./controllers/auth.controller.js";
import cookieParser from "cookie-parser";
import cors from "cors";

const app = express();

app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));

app.use(express.json());
app.use(cookieParser());

// app.use("/health", (req, res) => res.json({ health: "healthy" }));
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/ws", protect, wsRouter);

app.use(notFound);
app.use(errorHandler);

export default app;
