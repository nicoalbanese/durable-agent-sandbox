"use client";

import { useChat } from "@ai-sdk/react";
import { WorkflowChatTransport } from "@workflow/ai";
import { isTextUIPart, isToolUIPart } from "ai";
import { useRouter, useSearchParams } from "next/navigation";
import type { FormEvent } from "react";
import { useEffect, useMemo, useState } from "react";
import { useScrollToBottom } from "@/lib/use-scroll-to-bottom";
import type { DurableAgentUIMessage } from "@/workflows/ai/workflow";

type ChatClientProps = {
  initialMessages: DurableAgentUIMessage[];
};

type SandboxResponse = {
  sandboxId: string;
};

const WORKFLOW_RUN_ID_STORAGE_KEY_PREFIX = "active-workflow-run-id";

function getToolName(type: string, dynamicName?: string): string {
  if (type === "dynamic-tool") {
    return dynamicName ?? "tool";
  }

  if (type.startsWith("tool-")) {
    return type.slice(5);
  }

  return type;
}

function formatObject(value: unknown): string {
  const formatted = JSON.stringify(value, null, 2);
  return formatted ?? "null";
}

export function ChatClient({ initialMessages }: ChatClientProps) {
  const [input, setInput] = useState("");
  const [isCreatingSandbox, setIsCreatingSandbox] = useState(false);
  const [activeWorkflowRunId, setActiveWorkflowRunId] = useState<string | null>(
    null,
  );
  const [shouldResumeStream, setShouldResumeStream] = useState(false);
  const [isStoppingWorkflow, setIsStoppingWorkflow] = useState(false);
  const { containerRef } = useScrollToBottom<HTMLElement>();

  const router = useRouter();
  const searchParams = useSearchParams();
  const sandboxId = searchParams.get("sandboxId");

  useEffect(() => {
    if (!sandboxId) {
      setActiveWorkflowRunId(null);
      setShouldResumeStream(false);
      return;
    }

    const storedWorkflowRunId = getStoredWorkflowRunId(sandboxId);
    setActiveWorkflowRunId(storedWorkflowRunId);
    setShouldResumeStream(Boolean(storedWorkflowRunId));
  }, [sandboxId]);

  const transport = useMemo(
    () =>
      new WorkflowChatTransport<DurableAgentUIMessage>({
        api: "/api/chat",
        onChatSendMessage: (response) => {
          if (!sandboxId) {
            return;
          }

          const workflowRunId = response.headers.get("x-workflow-run-id");

          if (workflowRunId) {
            setStoredWorkflowRunId(sandboxId, workflowRunId);
            setActiveWorkflowRunId(workflowRunId);
            setShouldResumeStream(false);
          }
        },
        onChatEnd: () => {
          if (!sandboxId) {
            return;
          }

          clearStoredWorkflowRunId(sandboxId);
          setActiveWorkflowRunId(null);
          setShouldResumeStream(false);
        },
        prepareSendMessagesRequest: ({ messages }) => {
          if (!sandboxId) {
            throw new Error("sandboxId is required");
          }

          return {
            body: {
              messages,
              sandboxId,
            },
          };
        },
        prepareReconnectToStreamRequest: ({ api }) => {
          if (!sandboxId) {
            return { api };
          }

          const workflowRunId = getStoredWorkflowRunId(sandboxId);
          if (!workflowRunId) {
            return { api };
          }

          return {
            api: `/api/chat/${encodeURIComponent(workflowRunId)}/stream`,
          };
        },
      }),
    [sandboxId],
  );

  const stopTargetRunId =
    activeWorkflowRunId ??
    (sandboxId ? getStoredWorkflowRunId(sandboxId) : null);

  const { messages, sendMessage, status, error, stop } =
    useChat<DurableAgentUIMessage>({
      resume: shouldResumeStream,
      transport,
      messages: initialMessages,
    });

  const isBusy = status === "submitted" || status === "streaming";

  useEffect(() => {
    if (status === "ready") {
      setIsStoppingWorkflow(false);
    }
  }, [status]);

  async function createSandbox() {
    setIsCreatingSandbox(true);

    try {
      const response = await fetch("/api/sandbox", {
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error("Failed to create sandbox");
      }

      const payload: unknown = await response.json();
      if (!isSandboxResponse(payload)) {
        throw new Error("Invalid sandbox response");
      }

      const params = new URLSearchParams(searchParams.toString());
      params.set("sandboxId", payload.sandboxId);
      router.replace(`?${params.toString()}`);
    } finally {
      setIsCreatingSandbox(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const value = input.trim();
    if (value.length === 0 || isBusy || !sandboxId) {
      return;
    }

    setInput("");
    await sendMessage({ text: value }, { body: { sandboxId } });
  }

  async function handleStopWorkflow() {
    const workflowRunId = stopTargetRunId;
    const latestAssistantMessage = getLatestAssistantMessage(messages);

    if (!workflowRunId || status === "ready") {
      return;
    }

    setIsStoppingWorkflow(true);
    await stop();
    setShouldResumeStream(false);

    if (sandboxId) {
      clearStoredWorkflowRunId(sandboxId);
    }

    setActiveWorkflowRunId(null);

    try {
      await fetch("/api/chat/stop", {
        method: "POST",
        keepalive: true,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          runId: workflowRunId,
          assistantMessage: latestAssistantMessage,
        }),
      });
    } finally {
      setIsStoppingWorkflow(false);
    }
  }

  if (!sandboxId) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top,_#eff6ff,_#f8fafc_45%,_#f1f5f9)] px-4 py-10">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white/90 p-6 shadow-[0_20px_60px_-30px_rgba(15,23,42,0.45)]">
          <h1 className="text-xl font-semibold text-slate-900">
            Start a sandbox chat
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Create a sandbox session before sending messages.
          </p>

          <button
            type="button"
            onClick={() => void createSandbox()}
            disabled={isCreatingSandbox}
            className="mt-4 h-11 w-full rounded-lg bg-slate-900 px-4 text-sm font-medium text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            {isCreatingSandbox ? "Creating sandbox..." : "Create new sandbox"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_#eff6ff,_#f8fafc_45%,_#f1f5f9)] px-4 py-10">
      <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 rounded-2xl border border-slate-200 bg-white/80 p-6 shadow-[0_20px_60px_-30px_rgba(15,23,42,0.45)] backdrop-blur">
        <header className="space-y-1">
          <p className="text-xs font-semibold tracking-[0.16em] text-slate-500 uppercase">
            Durable Agent Demo
          </p>
          <h1 className="text-2xl font-semibold text-slate-900">
            Sandbox coding assistant
          </h1>
          <p className="text-sm text-slate-600">Sandbox: {sandboxId}</p>
        </header>

        <section
          ref={containerRef}
          className="h-[58vh] overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-4"
        >
          <div className="space-y-4">
            {messages.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-600">
                Try: "List files and explain what this project does".
              </div>
            ) : null}

            {messages.map((message) => (
              <article
                key={message.id}
                className="space-y-2 rounded-lg border border-slate-200 bg-white p-3"
              >
                <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">
                  {message.role}
                </p>

                <div className="space-y-2 text-sm text-slate-800">
                  {message.parts.map((part, index) => {
                    const key = `${message.id}-${index}`;

                    if (isTextUIPart(part)) {
                      return <p key={key}>{part.text}</p>;
                    }

                    if (isToolUIPart(part)) {
                      const toolName = getToolName(
                        part.type,
                        part.type === "dynamic-tool"
                          ? part.toolName
                          : undefined,
                      );

                      return (
                        <div
                          key={key}
                          className="rounded-md border border-blue-200 bg-blue-50/60 p-3"
                        >
                          <p className="text-xs font-semibold tracking-wide text-blue-700 uppercase">
                            tool: {toolName}
                          </p>
                          <p className="mt-1 text-xs text-blue-900">
                            state: {part.state}
                          </p>

                          {part.input !== undefined ? (
                            <pre className="mt-2 overflow-x-auto rounded bg-white p-2 text-xs text-slate-700">
                              {formatObject(part.input)}
                            </pre>
                          ) : null}

                          {part.state === "output-available" ? (
                            <pre className="mt-2 overflow-x-auto rounded bg-white p-2 text-xs text-slate-700">
                              {formatObject(part.output)}
                            </pre>
                          ) : null}

                          {part.state === "output-error" ? (
                            <p className="mt-2 text-xs font-medium text-rose-700">
                              {part.errorText}
                            </p>
                          ) : null}
                        </div>
                      );
                    }

                    return null;
                  })}
                </div>
              </article>
            ))}
          </div>
        </section>

        {error ? (
          <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error.message}
          </p>
        ) : null}

        <form onSubmit={handleSubmit} className="flex gap-3">
          <input
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Ask to inspect files, run commands, or edit code"
            className="h-11 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-slate-500"
          />
          <button
            type="submit"
            disabled={isBusy}
            className="h-11 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            {isBusy ? "Working..." : "Send"}
          </button>
          <button
            type="button"
            onClick={() => void handleStopWorkflow()}
            disabled={
              status === "ready" || !stopTargetRunId || isStoppingWorkflow
            }
            className="h-11 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:text-slate-400"
          >
            {isStoppingWorkflow ? "Stopping..." : "Stop"}
          </button>
        </form>
      </main>
    </div>
  );
}

function isSandboxResponse(value: unknown): value is SandboxResponse {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  if (!("sandboxId" in value) || typeof value.sandboxId !== "string") {
    return false;
  }

  return true;
}

function getStoredWorkflowRunId(sandboxId: string) {
  if (typeof window === "undefined") {
    return null;
  }

  return window.localStorage.getItem(getWorkflowRunIdStorageKey(sandboxId));
}

function setStoredWorkflowRunId(sandboxId: string, runId: string) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(getWorkflowRunIdStorageKey(sandboxId), runId);
}

function clearStoredWorkflowRunId(sandboxId: string) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem(getWorkflowRunIdStorageKey(sandboxId));
}

function getWorkflowRunIdStorageKey(sandboxId: string) {
  return `${WORKFLOW_RUN_ID_STORAGE_KEY_PREFIX}:${sandboxId}`;
}

function getLatestAssistantMessage(messages: DurableAgentUIMessage[]) {
  const latestMessage = messages[messages.length - 1];

  if (!latestMessage || latestMessage.role !== "assistant") {
    return undefined;
  }

  return latestMessage;
}
