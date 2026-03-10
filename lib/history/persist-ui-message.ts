import { appendFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { UIMessage } from "ai";

const messageHistoryPath = join(
  process.cwd(),
  ".workflow-data",
  "assistant-responses.jsonl",
);

let writeQueue: Promise<void> = Promise.resolve();
const persistedAssistantMessages = new Map<string, string>();

function enqueueWrite(serializedMessage: string) {
  const operation = async () => {
    await mkdir(dirname(messageHistoryPath), { recursive: true });
    await appendFile(messageHistoryPath, `${serializedMessage}\n`, "utf8");
  };

  writeQueue = writeQueue.then(operation, operation);
  return writeQueue;
}

export async function persistAssistantMessage(message: UIMessage) {
  if (message.role !== "assistant") {
    return;
  }

  const serializedMessage = JSON.stringify(message);
  const previousSerializedMessage = persistedAssistantMessages.get(message.id);

  if (previousSerializedMessage === serializedMessage) {
    return;
  }

  persistedAssistantMessages.set(message.id, serializedMessage);
  return enqueueWrite(serializedMessage);
}

export async function persistUserMessage(message: UIMessage) {
  if (message.role !== "user") {
    return;
  }

  return enqueueWrite(JSON.stringify(message));
}
