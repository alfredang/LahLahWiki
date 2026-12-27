// The AI assistant's terminals: Claude Code and Codex, each in a real pseudo-terminal
// started in the library folder, so Claude Code follows the library's CLAUDE.md.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import * as pty from "node-pty";
import type { AgentKind } from "../shared/bridge";

const windows = process.platform === "win32";
const running = new Map<AgentKind, pty.IPty>();

/** PATH with the places the installers use, which an app started before them doesn't see yet. */
function environment(kind: AgentKind): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    // The agent runs on the person's own Claude login, and as a top-level session.
    if (value === undefined || (kind === "claude" && /^(ANTHROPIC_(API_KEY|AUTH_TOKEN)|CLAUDECODE|CLAUDE_CODE_.*)$/i.test(key))) continue;
    env[key] = value;
  }
  // LAHLAH_WIKI_AGENTS: a folder of stand-in agents, for the tests.
  const extra = [...(process.env.LAHLAH_WIKI_AGENTS ? [process.env.LAHLAH_WIKI_AGENTS] : []), path.join(os.homedir(), ".local", "bin"), ...(windows ? [path.join(env.APPDATA ?? "", "npm")] : ["/opt/homebrew/bin", "/usr/local/bin"])];
  const key = Object.keys(env).find((k) => k.toLowerCase() === "path") ?? "PATH";
  env[key] = [...extra, env[key] ?? ""].join(path.delimiter);
  if (kind === "claude") env.CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS = "1";
  return env;
}

const installed = (command: string, env: Record<string, string>) => {
  try { execFileSync(windows ? "where.exe" : "which", [command], { env, stdio: "ignore", windowsHide: true }); return true; } catch { return false; }
};

/** True when Claude Code has an earlier conversation in this folder to continue. */
function hasSession(folder: string) {
  try { return fs.readdirSync(path.join(os.homedir(), ".claude", "projects", folder.replace(/[^A-Za-z0-9]/g, "-"))).some((f) => f.endsWith(".jsonl")); } catch { return false; }
}

/** Starts an agent, or returns the name of the program that isn't installed. */
export function startAgent(kind: AgentKind, folder: string, cols: number, rows: number, onData: (d: string) => void, onExit: () => void): string | null {
  running.get(kind)?.kill();
  const env = environment(kind);
  if (!installed(kind, env)) return kind;
  // acceptEdits: the agent writes pages without asking, and still asks before running commands.
  const command = kind === "claude" ? `claude --permission-mode acceptEdits --model opus --effort high${hasSession(folder) ? " --continue" : ""}` : "codex";
  // cmd finds both claude.exe and npm's claude.cmd, and no PowerShell execution policy applies.
  const [file, args] = windows
    ? ["cmd.exe", ["/d", "/k", command]]
    : [process.env.SHELL ?? "/bin/zsh", ["-l", "-c", command]];
  const term = pty.spawn(file as string, args as string[], { name: "xterm-256color", cols, rows, cwd: folder, env });
  running.set(kind, term);
  term.onData((d) => { if (running.get(kind) === term) onData(d); });
  term.onExit(() => { if (running.get(kind) === term) { running.delete(kind); onExit(); } });
  return null;
}

export const agentInput = (kind: AgentKind, data: string) => running.get(kind)?.write(data);
export const agentResize = (kind: AgentKind, cols: number, rows: number) => { try { if (cols > 1 && rows > 1) running.get(kind)?.resize(cols, rows); } catch { /* it just exited */ } };
export function stopAgents() {
  for (const term of running.values()) try { term.kill(); } catch { /* already gone */ }
  running.clear();
}
