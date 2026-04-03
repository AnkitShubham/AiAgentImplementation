import "dotenv/config";
import express, { Request, Response, NextFunction } from "express";
import { askAgent } from "./agent.js";

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// POST /ask
// Body: { "question": "string" }
// Response: { "answer": "string" }
app.post("/ask", async (req: Request, res: Response, next: NextFunction) => {
  const { question } = req.body;

  if (!question || typeof question !== "string" || question.trim() === "") {
    res.status(400).json({ error: "question is required and must be a non-empty string" });
    return;
  }

  try {
    const answer = await askAgent(question.trim());
    res.json({ answer });
  } catch (err) {
    next(err);
  }
});

// Health check
app.get("/health", (_req: Request, res: Response) => {
  res.json({ status: "ok" });
});

// Global error handler
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

app.listen(PORT, () => {
  console.log(`Agent API running on http://localhost:${PORT}`);
});
