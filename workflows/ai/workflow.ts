import { DurableAgent } from "@workflow/ai/agent";
import type {
  GatewayModelId,
  ModelMessage,
  UIMessage,
  UIMessageChunk,
} from "ai";
import { getWritable } from "workflow";
import { AgentTools, tools } from "./tools";

const systemPrompt = `You are an expert software engineering assistant working inside a sandbox with a git repository checked out on a PR branch.

You have the following tools:

- **bash / readFile / writeFile** — run commands, read and write files inside the sandbox`;

export async function chatWorkflow(messages: ModelMessage[]) {
  "use workflow";

  const writable = getWritable<UIMessageChunk>();

  const agent = new DurableAgent({
    model: "anthropic/claude-haiku-4.5" as GatewayModelId,
    system: systemPrompt,
    tools,
  });

  await agent.stream({
    messages,
    writable,
  });
}

export type DurableAgentUIMessage = UIMessage<any, AgentTools, any>;
