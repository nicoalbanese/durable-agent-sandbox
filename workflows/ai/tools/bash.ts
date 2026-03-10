import { tool } from "ai";
import { z } from "zod";
import { reconnectSandbox } from "@/lib/sandbox/resolve-sandbox";
import { getSandboxIdFromContext } from "@/lib/sandbox/tool-context";

const SANDBOX_CWD = ".";

const runBashStep = async (
  sandboxId: string,
  command: string,
): Promise<{ exitCode: number; stderr: string; stdout: string }> => {
  "use step";

  const sandbox = await reconnectSandbox(sandboxId);
  const fullCommand = `export PATH="$HOME/.local/bin:$PATH" && cd "${SANDBOX_CWD}" && ${command}`;
  const result = await sandbox.runCommand("bash", ["-c", fullCommand]);
  const [stdout, stderr] = await Promise.all([
    result.stdout(),
    result.stderr(),
  ]);

  return { exitCode: result.exitCode, stderr, stdout };
};

export const bashTool = tool({
  description: [
    "Execute bash commands in the sandbox environment.",
    "",
    `WORKING DIRECTORY: ${SANDBOX_CWD}`,
    "All commands execute from this directory. Use relative paths from here.",
    "",
    "Common operations:",
    "  ls -la              # List files with details",
    "  find . -name '*.ts' # Find files by pattern",
    "  grep -r 'pattern' . # Search file contents",
    "  cat <file>          # View file contents",
  ].join("\n"),
  execute: ({ command }, { experimental_context }) =>
    runBashStep(getSandboxIdFromContext(experimental_context), command),
  inputSchema: z.object({
    command: z.string().describe("The bash command to execute"),
  }),
});
