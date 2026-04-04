import "dotenv/config";
import express, { Request, Response, NextFunction } from "express";
import { randomUUID } from "crypto";
import { askAgent } from "./agent.js";
import { startFlow, runFlowStep } from "./flow.js";

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// POST /ask
// Body: { "question": "string", "threadId": "string" (optional) }
// Response: { "answer": "string", "threadId": "string" }
app.post("/ask", async (req: Request, res: Response, next: NextFunction) => {
  const { question, threadId } = req.body;

  if (!question || typeof question !== "string" || question.trim() === "") {
    res.status(400).json({ error: "question is required and must be a non-empty string" });
    return;
  }

  // Use provided threadId to continue a conversation, or generate a new one
  const resolvedThreadId: string = typeof threadId === "string" && threadId.trim() !== ""
    ? threadId.trim()
    : randomUUID();

  try {
    const answer = await askAgent(question.trim(), resolvedThreadId);
    res.json({ answer, threadId: resolvedThreadId });
  } catch (err) {
    next(err);
  }
});

// Health check
app.get("/health", (_req: Request, res: Response) => {
  res.json({ status: "ok" });
});

// POST /flow
// Start a new flow:    POST /flow  {}
//                      ← { reply: "<first question>", threadId: "<id>", done: false }
//
// Continue the flow:   POST /flow  { "answer": "John", "threadId": "<id>" }
//                      ← { reply: "<next question>", threadId: "<id>", done: false }
//
// Final step:          POST /flow  { "answer": "INV-001", "threadId": "<id>" }
//                      ← { reply: "Thank you! ...", threadId: "<id>", done: true, summary: { ... } }
app.post("/flow", async (req: Request, res: Response, next: NextFunction) => {
  const { answer, threadId } = req.body;

  const resolvedThreadId: string =
    typeof threadId === "string" && threadId.trim() !== ""
      ? threadId.trim()
      : randomUUID();

  try {
    if (!answer || typeof answer !== "string" || answer.trim() === "") {
      // No answer supplied → start a new flow and return the first question
      const result = startFlow(resolvedThreadId);
      res.json({ ...result, threadId: resolvedThreadId, done: false });
      return;
    }

    const result = await runFlowStep(answer.trim(), resolvedThreadId);
    res.json({ ...result, threadId: resolvedThreadId });
  } catch (err) {
    next(err);
  }
});

// Global error handler
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

app.listen(PORT, () => {
  console.log(`Agent API running on http://localhost:${PORT}`);
});
