import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { createAgent, tool } from "langchain";
import { MemorySaver } from "@langchain/langgraph";
import { z } from "zod";

// Model
const model = new ChatGoogleGenerativeAI({
  model: "gemini-3-flash-preview",
  temperature: 0,
});

// Custom tool
const calculatorTool = tool(
  async ({ expression }: { expression: string }) => {
    // WARNING: eval is unsafe for production; use a math library like mathjs instead
    return String(eval(expression));
  },
  {
    name: "calculator",
    description: "Perform math calculations. Input must be a valid math expression.",
    schema: z.object({
      expression: z.string().describe("The math expression to evaluate, e.g. '100 / 5 + 20'"),
    }),
  }
);

// MemorySaver stores conversation history in-memory, keyed by threadId
const memory = new MemorySaver();

// Agent is created once and reused across requests
const agent = createAgent({
  model,
  tools: [calculatorTool],
  systemPrompt: "You are a helpful assistant.",
  checkpointer: memory,
});

export async function askAgent(question: string, threadId: string): Promise<string> {
  const result = await agent.invoke(
    { messages: [{ role: "user", content: question }] },
    { configurable: { thread_id: threadId } }
  );

  const lastMessage = result.messages[result.messages.length - 1];
  const content = lastMessage?.content;

  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .filter((c: any) => c.type === "text")
      .map((c: any) => c.text)
      .join("");
  }
  return String(content);
}
