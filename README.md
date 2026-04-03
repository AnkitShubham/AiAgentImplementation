# LangChain Agent

A simple AI agent built with [LangChain](https://js.langchain.com/) and Google Gemini that can answer questions and perform math calculations using tools.

## Features

- Powered by Google Gemini via `@langchain/google-genai`
- Tool-calling agent using LangChain's `createAgent`
- Built-in calculator tool for math expressions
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
   ```

## Usage

Run the agent:

```bash
npx ts-node src/agent.ts
```

To change the question, edit the `run()` call at the bottom of `src/agent.ts`:

```typescript
run({ question: "Your question here" }).catch(console.error);
```

## Project Structure

```
├── src/
│   └── agent.ts       # Main agent logic
├── .env               # API keys (not committed)
├── .gitignore
├── package.json
└── tsconfig.json
```

## Dependencies

| Package | Purpose |
|---|---|
| `langchain` | Agent framework and tool utilities |
| `@langchain/google-genai` | Google Gemini model integration |
| `zod` | Tool input schema validation |
| `dotenv` | Load environment variables |

## How It Works

1. A `ChatGoogleGenerativeAI` model is initialized with Gemini
2. A `calculator` tool is registered — the agent calls it when math is needed
3. `createAgent` builds a ReAct-style agent that decides when to use tools
4. `agent.invoke()` runs the reasoning loop until a final answer is produced

## Security Note

The calculator tool uses `eval()` for demo purposes only. In production, replace it with a safe math parser such as [mathjs](https://mathjs.org/):

```bash
npm install mathjs
```

```typescript
import { evaluate } from "mathjs";
return String(evaluate(expression));
```
