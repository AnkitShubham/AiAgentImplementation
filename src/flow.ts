import { ChatGoogleGenerativeAI } from "@langchain/google-genai";

// ─── Types ────────────────────────────────────────────────────────────────────

type Branch = {
  match: string; // intent label, plain-text regex, or "default"
  next: string;  // node id or "END"
};

type FlowNode = {
  id: string;
  question: string;
  collectAs: string;       // key used to store the answer in the summary
  intents?: string[];      // if set, LLM classifies the answer into one of these labels
  branches: Branch[];
};

type FlowSession = {
  currentNodeId: string;
  collected: Record<string, string>;
};

// ─── Flow Definition ─────────────────────────────────────────────────────────
//
// This is a support-intake example. Replace or extend with your own nodes.
//
// Execution order:
//   name → issue_type → (technical_os | billing_invoice | general_description) → END

const flow: FlowNode[] = [
  {
    id: "name",
    question: "Hi! What's your name?",
    collectAs: "name",
    branches: [{ match: "default", next: "issue_type" }],
  },
  {
    id: "issue_type",
    question: "What type of help do you need today? (technical / billing / general)",
    collectAs: "issue_type",
    intents: ["technical", "billing", "general"],
    branches: [
      { match: "technical", next: "technical_os" },
      { match: "billing",   next: "billing_invoice" },
      { match: "general",   next: "general_description" },
      { match: "default",   next: "issue_type" }, // re-ask if the answer is unclear
    ],
  },
  {
    id: "technical_os",
    question: "What operating system are you using?",
    collectAs: "os",
    branches: [{ match: "default", next: "END" }],
  },
  {
    id: "billing_invoice",
    question: "Please provide your invoice number.",
    collectAs: "invoice_number",
    branches: [{ match: "default", next: "END" }],
  },
  {
    id: "general_description",
    question: "Please describe your issue briefly.",
    collectAs: "description",
    branches: [{ match: "default", next: "END" }],
  },
];

// ─── In-memory session store (replace with Redis/DB for production) ───────────

const sessions = new Map<string, FlowSession>();

// ─── LLM for intent classification ───────────────────────────────────────────

const model = new ChatGoogleGenerativeAI({
  model: "gemini-3-flash-preview",
  temperature: 0,
});

async function classifyAnswer(
  question: string,
  answer: string,
  intents: string[]
): Promise<string> {
  const prompt =
    `The user was asked: "${question}"\n` +
    `Their answer was: "${answer}"\n` +
    `Classify their intent as exactly one of: [${intents.join(", ")}].\n` +
    `Reply with ONLY the classification word, nothing else.`;

  const result = await model.invoke(prompt);
  const label = result.content.toString().trim().toLowerCase();
  return intents.includes(label) ? label : "default";
}

// ─── Public API ───────────────────────────────────────────────────────────────

/** Call this when a new /flow session starts (no answer yet). Returns the first question. */
export function startFlow(threadId: string): { reply: string } {
  const firstNode = flow[0];
  sessions.set(threadId, { currentNodeId: firstNode.id, collected: {} });
  return { reply: firstNode.question };
}

/** Call this for every subsequent user answer. Returns the next question, or the final summary. */
export async function runFlowStep(
  userAnswer: string,
  threadId: string
): Promise<{ reply: string; done: boolean; summary?: Record<string, string> }> {
  const session = sessions.get(threadId);
  if (!session) {
    return { reply: "Session expired or not found. Please start a new flow.", done: false };
  }

  const node = flow.find((n) => n.id === session.currentNodeId)!;

  // 1. Persist the user's answer for this node
  session.collected[node.collectAs] = userAnswer;

  // 2. Determine the next branch
  let matchedBranch: Branch | undefined;

  if (node.intents && node.intents.length > 0) {
    // Use LLM to classify the free-text answer into a declared intent label
    const label = await classifyAnswer(node.question, userAnswer, node.intents);
    matchedBranch = node.branches.find((b) => b.match === label);
  }

  // Fall back to simple regex match, then "default"
  if (!matchedBranch) {
    matchedBranch =
      node.branches.find(
        (b) => b.match !== "default" && new RegExp(b.match, "i").test(userAnswer)
      ) ?? node.branches.find((b) => b.match === "default");
  }

  // 3. End of flow → return summary
  if (!matchedBranch || matchedBranch.next === "END") {
    const summary = { ...session.collected };
    sessions.delete(threadId);
    return {
      reply: "Thank you! Here is a summary of your responses.",
      done: true,
      summary,
    };
  }

  // 4. Advance to next node
  const nextNode = flow.find((n) => n.id === matchedBranch!.next)!;
  session.currentNodeId = nextNode.id;
  sessions.set(threadId, session);

  return { reply: nextNode.question, done: false };
}
