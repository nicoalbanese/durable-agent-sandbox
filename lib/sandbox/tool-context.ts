type SandboxToolContext = {
  sandboxId: string;
};

export function getSandboxIdFromContext(context: unknown) {
  if (
    typeof context === "object" &&
    context !== null &&
    "sandboxId" in context &&
    typeof context.sandboxId === "string" &&
    context.sandboxId.length > 0
  ) {
    return context.sandboxId;
  }

  throw new Error("Sandbox context is unavailable for this tool call.");
}

export type { SandboxToolContext };
