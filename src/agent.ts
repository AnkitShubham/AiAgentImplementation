import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { createAgent, tool } from "langchain";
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

// Agent is created once and reused across requests
const agent = createAgent({
  model,
  tools: [calculatorTool],
  systemPrompt: "You are a helpful assistant.",
});

export async function askAgent(question: string): Promise<string> {
  const result = await agent.invoke({
    messages: [{ role: "user", content: question }],
  });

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
