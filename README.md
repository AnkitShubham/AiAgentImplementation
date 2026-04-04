# LangChain Agent API

An AI agent built with [LangChain](https://js.langchain.com/) and Google Gemini, exposed as a REST API via Express. It supports two modes:

- **Free-form chat** (`/ask`) — answer any question, with multi-turn memory and a calculator tool
- **Guided flow** (`/flow`) — walk a user through a branching question flow, collect structured data, and return a summary at the end

## Features

- Powered by Google Gemini via `@langchain/google-genai`
- Tool-calling agent using LangChain's `createAgent`
- Built-in calculator tool for math expressions
- **Multi-turn conversation memory** — context is preserved across messages within a session
- **Branching question flows** — define a graph of questions; the agent routes to the correct branch using LLM intent classification
- **Structured data collection** — all answers are accumulated and returned as a summary object when the flow ends
- REST API via Express — integrates with any system over HTTP
- Written in TypeScript

## Prerequisites

- Node.js 18+
- A [Google AI API key](https://aistudio.google.com/app/apikey)

## Setup

1. **Clone the repo and install dependencies**

   ```bash
   npm install
   ```

2. **Create a `.env` file** in the project root

   ```env
   GOOGLE_API_KEY=your_google_api_key_here
   PORT=3000
   ```

## Running the Server

```bash
npm run dev    # development — auto-restarts on file changes
npm start      # production
```

The server starts at `http://localhost:3000` by default.

## API Reference

### `POST /ask`

Send a question to the agent and get an answer. Pass `threadId` to continue an existing conversation — omit it to start a new one.

**Request body:**
```json
{
  "question": "What is 100 / 5 + 20?",
  "threadId": "optional-session-id"
}
```

**Response:**
```json
{
  "answer": "The answer is 40.",
  "threadId": "abc-123-..."
}
```

The `threadId` in the response is the same one you passed in, or a newly generated UUID if you didn't provide one. Save it to continue the conversation.

**Errors:**
| Status | Reason |
|---|---|
| `400` | Missing or empty `question` field |
| `500` | Internal server error |

---

### `POST /flow`

Drive a user through a branching question flow. Each call returns the next question. When the last node is reached, `done` is `true` and the full `summary` object is returned.

**Start a new flow** (no body, or empty body — returns the first question):
```json
{}
```

**Response:**
```json
{
  "reply": "Hi! What's your name?",
  "threadId": "abc-123-...",
  "done": false
}
```

**Continue the flow** (send the answer + the same `threadId`):
```json
{
  "answer": "John",
  "threadId": "abc-123-..."
}
```

**Response:**
```json
{
  "reply": "What type of help do you need today? (technical / billing / general)",
  "threadId": "abc-123-...",
  "done": false
}
```

**Final step** — when the flow ends, `done` is `true` and `summary` contains all collected answers:
```json
{
  "reply": "Thank you! Here is a summary of your responses.",
  "threadId": "abc-123-...",
  "done": true,
  "summary": {
    "name": "John",
    "issue_type": "billing",
    "invoice_number": "INV-001"
  }
}
```

**Notes:**
- If no `threadId` is provided on the first call, a new UUID is generated and returned — save it for the next call.
- The Gemini model is used to classify free-text answers into the correct branch when a node declares `intents`. Plain-text answers that match a branch regex are routed without LLM involvement.
- Re-asking a node (e.g. when the answer is unclear) is handled by a `"default"` branch that points back to the same node.

---

### `GET /health`

Health check endpoint.

**Response:**
```json
{ "status": "ok" }
```

## Example Requests

### `/ask` — Single question

**curl (cmd):**
```bash
curl -X POST http://localhost:3000/ask -H "Content-Type: application/json" -d "{\"question\": \"What is mitochondria?\"}"
```

**PowerShell:**
```powershell
Invoke-RestMethod -Uri http://localhost:3000/ask -Method POST -ContentType "application/json" -Body '{"question": "What is mitochondria?"}'
```

### `/ask` — Multi-turn conversation

**JavaScript (fetch):**
```javascript
// Turn 1 — start a new conversation
const res1 = await fetch("http://localhost:3000/ask", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ question: "My name is Alex." }),
});
const { answer: answer1, threadId } = await res1.json();
console.log(answer1); // "Nice to meet you, Alex!"

// Turn 2 — continue the same conversation
const res2 = await fetch("http://localhost:3000/ask", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ question: "What is my name?", threadId }),
});
const { answer: answer2 } = await res2.json();
console.log(answer2); // "Your name is Alex."
```

### `/flow` — Guided question flow

**curl (cmd):**
```bash
# Step 1 — start the flow
curl -X POST http://localhost:3000/flow -H "Content-Type: application/json" -d "{}"

# Step 2 — answer each question, carrying the same threadId forward
curl -X POST http://localhost:3000/flow -H "Content-Type: application/json" -d "{\"answer\": \"John\", \"threadId\": \"<id>\"}"

curl -X POST http://localhost:3000/flow -H "Content-Type: application/json" -d "{\"answer\": \"I have a problem with my invoice\", \"threadId\": \"<id>\"}"

curl -X POST http://localhost:3000/flow -H "Content-Type: application/json" -d "{\"answer\": \"INV-001\", \"threadId\": \"<id>\"}"
# ← done: true, summary: { name, issue_type, invoice_number }
```

**JavaScript (fetch):**
```javascript
async function runFlow() {
  // Start the flow
  const start = await fetch("http://localhost:3000/flow", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  }).then((r) => r.json());

  const threadId = start.threadId;
  console.log(start.reply); // "Hi! What's your name?"

  const answers = ["John", "I have a billing issue", "INV-001"];

  let result = start;
  for (const answer of answers) {
    result = await fetch("http://localhost:3000/flow", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answer, threadId }),
    }).then((r) => r.json());

    console.log(result.reply);
    if (result.done) {
      console.log("Summary:", result.summary);
      break;
    }
  }
}
```

## Project Structure

```
├── src/
│   ├── agent.ts       # Free-form agent logic and askAgent() export
│   ├── flow.ts        # Flow definition, session store, and runFlowStep() engine
│   └── server.ts      # Express REST API server (/ask and /flow endpoints)
├── .env               # API keys (not committed)
├── .gitignore
├── package.json
└── README.md
```

## Dependencies

| Package | Purpose |
|---|---|
| `langchain` | Agent framework and tool utilities |
| `@langchain/google-genai` | Google Gemini model integration |
| `@langchain/langgraph` | Conversation memory via `MemorySaver` |
| `express` | HTTP server / REST API |
| `zod` | Tool input schema validation |
| `dotenv` | Load environment variables |

## How It Works

### Free-form chat (`/ask`)

1. A `ChatGoogleGenerativeAI` model is initialized with Gemini
2. A `calculator` tool is registered — the agent calls it when math is needed
3. `MemorySaver` is created as an in-memory checkpointer
4. `createAgent` builds a ReAct-style agent with the checkpointer attached
5. Each `agent.invoke()` call passes a `thread_id` — LangGraph loads the history for that thread, runs the reasoning loop, then saves the updated state back
6. The Express server exposes this as a `POST /ask` endpoint, generating or forwarding the `threadId`

### Guided flow (`/flow`)

1. The flow is defined as an array of `FlowNode` objects in `src/flow.ts` — each node has a question, a key to store the answer under, optional LLM intent labels, and branches to other nodes
2. When a session starts (`POST /flow` with no answer), the first node's question is returned and a session is stored in memory keyed by `threadId`
3. On each subsequent call, the user's answer is saved and the routing logic runs:
   - If the node declares `intents`, Gemini classifies the free-text answer into one of the labels
   - Otherwise a regex match is attempted against the `match` field of each branch
   - A `"default"` branch acts as a fallback (re-ask the same question if nothing matched)
4. When a branch resolves to `"END"`, the session is cleared and the full `summary` object is returned

> **Note:** Sessions are stored in RAM. They are lost on server restart. For persistence, replace the `sessions` Map in `flow.ts` with a Redis or database-backed store.

## Security Note

The calculator tool uses `eval()` for demo purposes only. In production, replace it with a safe math parser such as [mathjs](https://mathjs.org/):

```bash
npm install mathjs
```

```typescript
import { evaluate } from "mathjs";
return String(evaluate(expression));
```
