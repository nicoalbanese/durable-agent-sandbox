import { DurableAgent, InferDurableAgentUIMessage } from "@workflow/ai/agent";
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

const modelId: GatewayModelId = "anthropic/claude-haiku-4.5";

const agent = new DurableAgent({
  model: modelId,
  instructions: systemPrompt,
  tools,
});

export async function chatWorkflow(
  messages: ModelMessage[],
  sandboxId: string,
) {
  "use workflow";

  const writable = getWritable<UIMessageChunk>();

  await agent.stream({
    messages,
    writable,
    experimental_context: {
      sandboxId,
    },
  });
}

export type DurableAgentUIMessage = InferDurableAgentUIMessage<typeof agent>;
