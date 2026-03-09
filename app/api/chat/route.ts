import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  safeValidateUIMessages,
} from "ai";
import { start } from "workflow/api";
import { chatWorkflow } from "@/workflows/ai/workflow";

function hasMessages(value: unknown): value is { messages: unknown } {
  return (
    typeof value === "object" &&
    value !== null &&
    Object.hasOwn(value, "messages")
  );
}

export async function POST(request: Request) {
  const body: unknown = await request.json();
  const messages = hasMessages(body) ? body.messages : undefined;

  const validationResult = await safeValidateUIMessages({ messages });

  if (!validationResult.success) {
    return Response.json(
      {
        error: "Invalid chat messages",
        detail: validationResult.error.message,
      },
      { status: 400 },
    );
  }

  const modelMessages = await convertToModelMessages(validationResult.data, {
    ignoreIncompleteToolCalls: true,
  });

  const run = await start(chatWorkflow, [modelMessages]);

  return createUIMessageStreamResponse({
    stream: run.getReadable(),
  });
}
