import "dotenv/config";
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

async function run({question}: {question: string}) {
  const agent = createAgent({
    model,
    tools: [calculatorTool],
    systemPrompt: "You are a helpful assistant.",
  });

  console.log("Invoking agent...");
  const result = await agent.invoke({
    messages: [{ role: "user", content: question }],
    // messages: [{ role: "user", content: "What is 100 / 5 + 20?" }],
  });
  console.log("Agent done. Messages:", result.messages.length);

  const lastMessage = result.messages[result.messages.length - 1];
  console.log("TYPE:", typeof lastMessage?.content);
  console.log("CONTENT:", JSON.stringify(lastMessage?.content));
  console.log("MESSAGES COUNT:", result.messages.length);
}

run({ question: "What is mitochondria?" }).catch(console.error);
