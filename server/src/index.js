
import express from "express";
import dotenv from "dotenv";
import workspaceRoutes from "./routes/workspace.js";
import cors from "cors";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
app.use(cors("http://localhost:5173"))
app.use(express.json({ limit: "100kb" }));

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    service: "Flux Backend",
  });
});

app.use("/api/workspace", workspaceRoutes);

app.use((req, res) => {
  res.status(404).json({
    error: "Endpoint not found",
  });
});

app.use((error, req, res, next) => {
  console.error(error.message);

  const status =
    error.status === 400 || error.status === 413
      ? error.status
      : 500;

  res.status(status).json({
    error:
      status === 400
        ? "Invalid JSON request"
        : status === 413
          ? "Request is too large"
          : "Internal server error",
  });
});

app.listen(PORT, "127.0.0.1", () => {
  console.log(
    `Flux backend running at http://127.0.0.1:${PORT}`
  );
});
