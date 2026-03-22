import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  safeValidateUIMessages,
} from "ai";
import { start } from "workflow/api";
import {
  persistAssistantMessage,
  persistUserMessage,
} from "@/lib/history/persist-ui-message";
import type { DurableAgentUIMessage } from "@/workflows/ai/workflow";
import { chatWorkflow } from "@/workflows/ai/workflow";

type ChatRequestBody = {
  messages: DurableAgentUIMessage[];
  sandboxId: string;
};

export async function POST(request: Request) {
  let requestBody: unknown;

  try {
    requestBody = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body" }, { status: 400 });
  }

  if (!isChatRequestBody(requestBody)) {
    return Response.json(
      { error: "messages and sandboxId are required" },
      { status: 400 },
    );
  }

  const validationResult = await safeValidateUIMessages<DurableAgentUIMessage>({
    messages: requestBody.messages,
  });

  if (!validationResult.success) {
    return Response.json(
      {
        error: "Invalid chat messages",
        detail: validationResult.error.message,
      },
      { status: 400 },
    );
  }

  await persistLatestUserMessage(validationResult.data);

  const modelMessages = await convertToModelMessages(validationResult.data, {
    ignoreIncompleteToolCalls: true,
  });

  const run = await start(chatWorkflow, [modelMessages, requestBody.sandboxId]);

  const stream = createUIMessageStream<DurableAgentUIMessage>({
    originalMessages: validationResult.data,
    generateId: () => run.runId,
    execute: ({ writer }) => {
      writer.merge(run.getReadable());
    },
    onFinish: async ({ responseMessage }) => {
      await persistAssistantMessage(responseMessage);
    },
  });

  return createUIMessageStreamResponse({
    stream,
    headers: {
      "x-workflow-run-id": run.runId,
    },
  });
}

function isChatRequestBody(value: unknown): value is ChatRequestBody {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  if (!("sandboxId" in value) || typeof value.sandboxId !== "string") {
    return false;
  }

  if (!("messages" in value) || !Array.isArray(value.messages)) {
    return false;
  }

  return true;
}

async function persistLatestUserMessage(messages: DurableAgentUIMessage[]) {
  const latestMessage = messages[messages.length - 1];

  if (!latestMessage || latestMessage.role !== "user") {
    return;
  }

  await persistUserMessage(latestMessage);
}
