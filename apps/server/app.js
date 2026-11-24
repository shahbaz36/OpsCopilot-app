import express from "express";
import errorHandler from "./middleware/errorHandler.js";
import notFound from "./middleware/notFound.js";
import docRouter from "./routes/document.routes.js";
import ticketRouter from "./routes/ticket.route.js";
import authRouter from "./routes/auth.routes.js";

const app = express();

app.use(express.json());

// app.use("/health", (req, res) => res.json({ health: "healthy" }));
app.use("/api/v1/", docRouter);
app.use("/api/v1/", ticketRouter);
app.use("/api/v1/", authRouter);

app.use(notFound);
app.use(errorHandler);

export default app;
