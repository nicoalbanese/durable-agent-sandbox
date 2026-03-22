import { DurableAgent } from "@workflow/ai/agent";
import { tool } from "ai";
import z from "zod";
import { bashTool } from "./bash";
import { getWritable } from "workflow";

const subagent = new DurableAgent({
  tools: { bashTool },
  model: "anthropic/claude-haiku-4.5",
});

export const subagentTool = tool({
  description: "Spawn a subagent.",
  inputSchema: z.object({
    task: z.string().describe("task for the subagent"),
  }),
  execute: async ({ task }, { toolCallId, experimental_context }) => {
    const namespace = "subagent:" + toolCallId;
    const writable = getWritable({ namespace });
    await subagent.stream({
      writable,
      messages: [{ role: "user", content: [{ type: "text", text: task }] }],
      experimental_context,
    });
    return { namespace };
  },
});
