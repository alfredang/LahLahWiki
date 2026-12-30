import type { UpdateInfo } from "./appUpdate";
import type { Library } from "./wiki";

export type AgentKind = "claude" | "codex";
export type Appearance = "light" | "dark" | "system";
export interface State { library: Library; version: string; appearance: Appearance }
/** Everything the window can ask the main process to do. */
export interface Bridge {
  state(): Promise<State>;
  read(path: string): Promise<string>;
  write(path: string, text: string): Promise<void>;
  setTags(path: string, tags: string[]): Promise<void>;
  createFolder(parent: string, name: string): Promise<string>;
  createPage(folder: string, title: string): Promise<string>;
  rename(path: string, name: string): Promise<string>;
  trash(path: string): Promise<void>;
  reveal(path: string): Promise<void>;
  openLibrary(): Promise<boolean>;
  openExternal(url: string): Promise<void>;
  setAppearance(value: Appearance): Promise<void>;
  viewing(path: string | null): Promise<void>;
  updateState(): Promise<UpdateInfo>;
  updateCheck(): Promise<UpdateInfo>;
  updateDownload(): Promise<UpdateInfo>;
  /** Quits, installs the version that is ready and starts again. */
  updateInstall(): Promise<void>;
  setAutoUpdate(on: boolean): Promise<UpdateInfo>;
  startAgent(kind: AgentKind, cols: number, rows: number): Promise<string | null>;
  agentInput(kind: AgentKind, data: string): void;
  agentResize(kind: AgentKind, cols: number, rows: number): void;
  onUpdate(fn: (info: UpdateInfo) => void): void;
  onLibrary(fn: (library: Library) => void): void;
  onAgentData(fn: (kind: AgentKind, data: string) => void): void;
  onAgentExit(fn: (kind: AgentKind) => void): void;
}
