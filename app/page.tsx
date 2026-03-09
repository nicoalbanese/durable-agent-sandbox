"use client";

import { useChat } from "@ai-sdk/react";
import { isTextUIPart, isToolUIPart } from "ai";
import type { FormEvent } from "react";
import { useState } from "react";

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

export default function Home() {
  const { messages, sendMessage, status, error } = useChat();
  const [input, setInput] = useState("");

  const isBusy = status === "submitted" || status === "streaming";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const value = input.trim();
    if (value.length === 0 || isBusy) {
      return;
    }

    setInput("");
    await sendMessage({ text: value });
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_#eff6ff,_#f8fafc_45%,_#f1f5f9)] px-4 py-10">
      <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 rounded-2xl border border-slate-200 bg-white/80 p-6 shadow-[0_20px_60px_-30px_rgba(15,23,42,0.45)] backdrop-blur">
        <header className="space-y-1">
          <p className="text-xs font-semibold tracking-[0.16em] text-slate-500 uppercase">
            Durable Agent Demo
          </p>
          <h1 className="text-2xl font-semibold text-slate-900">
            Flight assistant with Workflow DevKit
          </h1>
          <p className="text-sm text-slate-600">
            This chat runs through a durable workflow, and each tool call is
            executed as a retryable step.
          </p>
        </header>

        <section className="h-[58vh] space-y-4 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-4">
          {messages.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-600">
              Try: "Find me a flight from SFO to JFK on 2026-07-14".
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
                      part.type === "dynamic-tool" ? part.toolName : undefined,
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
            placeholder="Ask about flights, availability, or booking"
            className="h-11 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-slate-500"
          />
          <button
            type="submit"
            disabled={isBusy}
            className="h-11 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            {isBusy ? "Working..." : "Send"}
          </button>
        </form>
      </main>
    </div>
  );
}
