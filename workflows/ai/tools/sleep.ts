import { tool } from "ai";
import { sleep } from "workflow";
import z from "zod";

export const sleepTool = tool({
  description: "use to sleep",
  inputSchema: z.object({
    seconds: z.number(),
  }),
  execute: async ({ seconds }) => {
    await sleep(`${seconds}s`); // Only available at workflow level
    return `Slept for ${seconds} seconds.`;
  },
});
