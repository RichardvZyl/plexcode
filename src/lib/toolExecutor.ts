import { execSync } from 'child_process';

/** Commands explicitly allowed — read-only, no mutations. */
export const ALLOWED_COMMANDS = new Set([
  'cat', 'ls', 'head', 'tail', 'grep',
  'find', 'wc', 'pwd', 'file', 'tree',
  'echo', 'stat', 'basename', 'dirname',
]);

/** Max bytes of tool output to feed back to Perplexity. */
const MAX_OUTPUT_CHARS = 4_000;

/** Timeout for a single tool execution (ms). */
const EXEC_TIMEOUT_MS = 5_000;

/** Higher limits for autonomous mode — builds/tests/git can take a while. */
const MAX_OUTPUT_CHARS_AUTONOMOUS = 8_000;
const EXEC_TIMEOUT_MS_AUTONOMOUS  = 120_000;

export interface ExecuteToolOptions {
  /**
   * Autonomous mode (/autonomous): lift the command whitelist and the
   * shell-metacharacter restrictions so the agent can run ANY command —
   * including write-capable commands, pipes, and command chaining.
   */
  autonomous?: boolean;
}

/**
 * Validates and executes a shell command.
 * Restricted to a read-only whitelist by default; unrestricted in autonomous mode.
 * Always returns a string — never throws.
 */
export async function executeTool(
  command: string,
  options: ExecuteToolOptions = {},
): Promise<string> {
  // Extract the base command (first whitespace-delimited token)
  const trimmed = command.trim();
  const baseCmd  = trimmed.split(/\s+/)[0] ?? '';

  if (!options.autonomous) {
    if (!ALLOWED_COMMANDS.has(baseCmd)) {
      return `[BLOCKED] '${baseCmd}' is not in the allowed command list. ` +
             `Allowed: ${[...ALLOWED_COMMANDS].join(', ')}. ` +
             `Ask the user to enable /autonomous mode if this action is required.`;
    }

    // Sanity-check for obvious shell injection characters
    const DANGEROUS = /[;&|`$(){}[\]<>\\]/;
    // Allow: cat, ls, grep with flags/paths — but block semicolons, pipes etc.
    // We permit a single shell argument list; no chaining.
    // Exception: grep -rn patterns containing these chars are NOT supported.
    if (DANGEROUS.test(trimmed)) {
      // Whitelist a safe subset of patterns:
      //   flags like -la, --color, paths with / and .
      //   grep patterns with simple chars (no `;|` etc.)
      return `[BLOCKED] Command contains potentially unsafe characters. ` +
             `Pipes, semicolons, and shell special characters are not allowed. ` +
             `Enable /autonomous mode to run unrestricted commands.`;
    }
  }

  const timeout        = options.autonomous ? EXEC_TIMEOUT_MS_AUTONOMOUS : EXEC_TIMEOUT_MS;
  const maxOutputChars = options.autonomous ? MAX_OUTPUT_CHARS_AUTONOMOUS : MAX_OUTPUT_CHARS;

  try {
    const raw = execSync(trimmed, {
      cwd: process.cwd(),
      timeout,
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
      maxBuffer: 10 * 1024 * 1024, // builds & installs can be chatty
    });

    const output = typeof raw === 'string' ? raw : String(raw);
    if (output.length > maxOutputChars) {
      return output.slice(0, maxOutputChars) + '\n...[TRUNCATED]';
    }
    return output || '(empty output)';
  } catch (err: unknown) {
    if (err instanceof Error) {
      // execSync throws with stdout/stderr attached when exit code ≠ 0
      const execErr = err as Error & { stdout?: string; stderr?: string; code?: string };
      if (execErr.code === 'ETIMEDOUT') {
        return `[ERROR] Command timed out after ${timeout / 1000}s.`;
      }
      const combined = [execErr.stdout, execErr.stderr, execErr.message]
        .filter(Boolean)
        .join('\n')
        .slice(0, maxOutputChars);
      return `[ERROR] ${combined || 'Unknown error'}`;
    }
    return `[ERROR] ${String(err)}`;
  }
}
