# LangChain Agent API

An AI agent built with [LangChain](https://js.langchain.com/) and Google Gemini, exposed as a REST API via Express. It can answer questions and perform math calculations using tools.

## Features

- Powered by Google Gemini via `@langchain/google-genai`
- Tool-calling agent using LangChain's `createAgent`
- Built-in calculator tool for math expressions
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

Send a question to the agent and get an answer.

**Request body:**
```json
{ "question": "What is 100 / 5 + 20?" }
```

**Response:**
```json
{ "answer": "The answer is 40." }
```

**Errors:**
| Status | Reason |
|---|---|
| `400` | Missing or empty `question` field |
| `500` | Internal server error |

---

### `GET /health`

Health check endpoint.

**Response:**
```json
{ "status": "ok" }
```

## Example Requests

**curl (cmd):**
```bash
curl -X POST http://localhost:3000/ask -H "Content-Type: application/json" -d "{\"question\": \"What is mitochondria?\"}"
```

**PowerShell:**
```powershell
Invoke-RestMethod -Uri http://localhost:3000/ask -Method POST -ContentType "application/json" -Body '{"question": "What is mitochondria?"}'
```

**JavaScript (fetch):**
```javascript
const res = await fetch("http://localhost:3000/ask", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ question: "What is mitochondria?" }),
});
const { answer } = await res.json();
```

## Project Structure

```
├── src/
│   ├── agent.ts       # Agent logic and askAgent() export
│   └── server.ts      # Express REST API server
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
| `express` | HTTP server / REST API |
| `zod` | Tool input schema validation |
| `dotenv` | Load environment variables |

## How It Works

1. A `ChatGoogleGenerativeAI` model is initialized with Gemini
2. A `calculator` tool is registered — the agent calls it when math is needed
3. `createAgent` builds a ReAct-style agent that decides when to use tools
4. `agent.invoke()` runs the reasoning loop until a final answer is produced
5. The Express server exposes this as a `POST /ask` endpoint

## Security Note

The calculator tool uses `eval()` for demo purposes only. In production, replace it with a safe math parser such as [mathjs](https://mathjs.org/):

```bash
npm install mathjs
```

```typescript
import { evaluate } from "mathjs";
return String(evaluate(expression));
```
