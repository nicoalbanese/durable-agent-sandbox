import { writeFileTool } from "./write-file";
import { readFileTool } from "./read-file";
import { bashTool } from "./bash";
import { InferUITools } from "ai";

export const tools = {
  bashTool,
  readFileTool,
  writeFileTool,
};

export type AgentTools = InferUITools<typeof tools>;
