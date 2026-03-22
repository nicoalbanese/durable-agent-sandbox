import type { InferUITools } from "ai";
import { bashTool } from "./bash";
import { readFileTool } from "./read-file";
import { writeFileTool } from "./write-file";
import { sleepTool } from "./sleep";
import { subagentTool } from "./subagent";

export const tools = {
  bashTool,
  readFileTool,
  writeFileTool,
  sleepTool,
  subagentTool
};

export type AgentTools = InferUITools<typeof tools>;
