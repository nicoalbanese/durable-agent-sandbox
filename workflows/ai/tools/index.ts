import type { InferUITools } from "ai";
import { bashTool } from "./bash";
import { readFileTool } from "./read-file";
import { writeFileTool } from "./write-file";

export const tools = {
  bashTool,
  readFileTool,
  writeFileTool,
};

export type AgentTools = InferUITools<typeof tools>;
