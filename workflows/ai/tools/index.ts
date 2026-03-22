import type { InferUITools } from "ai";
import { bashTool } from "./bash";
import { readFileTool } from "./read-file";
import { writeFileTool } from "./write-file";
import { sleepTool } from "./other";

export const tools = {
  bashTool,
  readFileTool,
  writeFileTool,
  sleepTool,
};

export type AgentTools = InferUITools<typeof tools>;
