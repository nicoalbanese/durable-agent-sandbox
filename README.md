# Durable Agent Test

This project is a Next.js chat app wired to a durable AI agent using Workflow DevKit.

## What it includes

- `DurableAgent` loop in `workflows/chat/workflow.ts`
- Tool calls implemented as retryable workflow steps in `workflows/chat/steps/tools.ts`
- API route that starts workflow runs and streams durable output in `app/api/chat/route.ts`
- UI chat client in `app/page.tsx`

## Environment

Create `.env.local`:

```bash
cp .env.example .env.local
```

Then set:

```bash
GATEWAY_API_KEY=your_key_here
```

## Install and run

```bash
bun install
bun dev
```

Open `http://localhost:3000`.

## Observability

To inspect workflow runs and step traces:

```bash
bunx workflow web
```
