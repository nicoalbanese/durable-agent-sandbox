import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { DurableAgentUIMessage } from "@/workflows/ai/workflow";
import { ChatClient } from "./chat-client";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function Home() {
  const initialMessages = await loadInitialMessages();

  return <ChatClient initialMessages={initialMessages} />;
}

async function loadInitialMessages() {
  const messageHistoryPath = join(
    process.cwd(),
    ".workflow-data",
    "assistant-responses.jsonl",
  );

  try {
    const fileContents = await readFile(messageHistoryPath, "utf8");
    const messagesById = new Map<string, DurableAgentUIMessage>();
    const messageIdsInOrder: string[] = [];

    for (const line of fileContents.split("\n")) {
      const trimmedLine = line.trim();
      if (!trimmedLine) {
        continue;
      }

      const message = parseDurableAgentUIMessage(trimmedLine);
      if (!message) {
        continue;
      }

      if (!messagesById.has(message.id)) {
        messageIdsInOrder.push(message.id);
      }

      messagesById.set(message.id, message);
    }

    const orderedMessages: DurableAgentUIMessage[] = [];

    for (const messageId of messageIdsInOrder) {
      const message = messagesById.get(messageId);
      if (message) {
        orderedMessages.push(message);
      }
    }

    return orderedMessages;
  } catch (error) {
    if (isMissingFileError(error)) {
      return [];
    }

    throw error;
  }
}

function parseDurableAgentUIMessage(line: string) {
  try {
    const parsedValue: unknown = JSON.parse(line);

    if (!isDurableAgentUIMessage(parsedValue)) {
      return null;
    }

    return parsedValue;
  } catch {
    return null;
  }
}

function isDurableAgentUIMessage(
  value: unknown,
): value is DurableAgentUIMessage {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  if (!("id" in value) || typeof value.id !== "string") {
    return false;
  }

  if (
    !("role" in value) ||
    (value.role !== "assistant" &&
      value.role !== "system" &&
      value.role !== "user")
  ) {
    return false;
  }

  if (!("parts" in value) || !Array.isArray(value.parts)) {
    return false;
  }

  return true;
}

function isMissingFileError(error: unknown) {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}
