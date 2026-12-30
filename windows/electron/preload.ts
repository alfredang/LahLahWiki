import { contextBridge, ipcRenderer } from "electron";
import type { Bridge } from "../shared/bridge";

const ask = (channel: string) => (...args: unknown[]) => ipcRenderer.invoke(channel, ...args).catch((e: Error) => {
  // Electron wraps the message: "Error invoking remote method 'x': Error: <message>".
  throw new Error(e.message.replace(/^Error invoking remote method '[^']*': (\w*Error: )?/, ""));
});
const on = (channel: string) => (fn: (...args: any[]) => void) => void ipcRenderer.on(channel, (_e, ...args) => fn(...args));
const calls = ["state", "read", "write", "setTags", "createFolder", "createPage", "rename", "trash", "reveal", "openLibrary", "openExternal", "setAppearance", "viewing", "startAgent",
  "updateState", "updateCheck", "updateDownload", "updateInstall", "setAutoUpdate"];

contextBridge.exposeInMainWorld("wiki", {
  ...Object.fromEntries(calls.map((c) => [c, ask(c)])),
  agentInput: (kind, data) => ipcRenderer.send("agentInput", kind, data),
  agentResize: (kind, cols, rows) => ipcRenderer.send("agentResize", kind, cols, rows),
  onUpdate: on("update"), onLibrary: on("library"), onAgentData: on("agentData"), onAgentExit: on("agentExit"),
} as Bridge);
