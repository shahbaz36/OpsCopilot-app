import express from "express";
import errorHandler from "./middleware/errorHandler.js";
import notFound from "./middleware/notFound.js";
import docRouter from "./routes/document.routes.js";

const app = express();

// app.use("/health", (req, res) => res.json({ health: "healthy" }));
app.use("/api/v1/", docRouter);

app.use(notFound);
app.use(errorHandler);

export default app;
