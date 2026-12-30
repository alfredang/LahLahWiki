// LahLah Wiki for Windows (Electron main process).
//
// Two worlds are kept apart. The window's own code is served from app://lahlah/ and reaches this
// process only through preload.ts. Wiki pages are served from wiki://library/ into a sandboxed
// frame: they can run their diagrams and maths, but have no bridge, no network and no access to
// anything outside the library folder.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BrowserWindow, Menu, app, dialog, ipcMain, nativeTheme, protocol, session, shell, type IpcMainInvokeEvent } from "electron";
import { marked } from "marked";
import type { AgentKind, Appearance } from "../shared/bridge";
import { isListed, isMarkdown, isPage, type Library } from "../shared/wiki";
import { agentInput, agentResize, startAgent, stopAgents } from "./agents";
import { LibraryStore } from "./library";
import { createUpdates } from "./updates";

const NAME = "LahLah Wiki";
const ORIGIN = "app://lahlah/";
const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(here, "..", "dist");
const web = app.isPackaged ? path.join(process.resourcesPath, "web") : path.resolve(here, "..", "resources", "web");

app.setName(NAME);
if (process.env.LAHLAH_WIKI_USER_DATA) app.setPath("userData", process.env.LAHLAH_WIKI_USER_DATA);   // tests only
if (process.platform === "win32") app.setAppUserModelId("com.tertiaryinfotech.lahlahwiki.windows");
if (!app.requestSingleInstanceLock()) app.exit();

protocol.registerSchemesAsPrivileged([
  { scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true } },
  { scheme: "wiki", privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

let win: BrowserWindow | null = null;
let store: LibraryStore;
let library: Library;
let watcher: fs.FSWatcher | null = null;
let timer: NodeJS.Timeout | undefined;

// MARK: settings

interface Settings { library?: string; appearance?: Appearance; autoUpdate?: boolean; bounds?: Electron.Rectangle }
const settingsFile = () => path.join(app.getPath("userData"), "settings.json");
function settings(): Settings { try { return JSON.parse(fs.readFileSync(settingsFile(), "utf8")); } catch { return {}; } }
function save(change: Settings) {
  fs.mkdirSync(app.getPath("userData"), { recursive: true });
  fs.writeFileSync(settingsFile(), JSON.stringify({ ...settings(), ...change }, null, 2));
}

const { updates, info: updateInfo } = createUpdates({
  auto: () => settings().autoUpdate !== false,
  changed: (info) => { if (win && !win.isDestroyed()) win.webContents.send("update", info); },
});

// MARK: the library

function openLibrary(folder: string, welcome: boolean) {
  const next = new LibraryStore(folder);
  next.seed(path.join(web, "LibraryTemplate"), welcome);
  library = next.load();
  store = next;
  stopAgents();
  watcher?.close();
  // The agent, the person's editor and a sync service all write here: show what they change.
  watcher = fs.watch(folder, { recursive: true }, (_event, name) => {
    if (name && name.toString().split(path.sep).some((part) => !isListed(part))) return;
    clearTimeout(timer);
    timer = setTimeout(reload, 250);
  });
  watcher.on("error", () => { /* the folder went away; the next action says so */ });
}

function reload() {
  try { library = store.load(); win?.webContents.send("library", library); } catch { store.incomplete = true; }
  if (store.incomplete) { clearTimeout(timer); timer = setTimeout(reload, 1000); }
}

// MARK: serving

const TYPES: Record<string, string> = {
  ".html": "text/html", ".htm": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp",
  ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf", ".mp4": "video/mp4", ".mp3": "audio/mpeg", ".pdf": "application/pdf", ".md": "text/plain", ".txt": "text/plain",
};
const reply = (body: string | Uint8Array, type: string, status = 200) => new Response(body as BodyInit, {
  status, headers: { "content-type": /^text|json|javascript|svg/.test(type) ? `${type}; charset=utf-8` : type, "cache-control": "no-store" },
});
const missing = () => reply("Not found", "text/plain", 404);
const json = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c");
const address = (rel: string) => "wiki://library/" + rel.split("/").map(encodeURIComponent).join("/");

/** Runs in every page: links and paste-free navigation go through the app, then the shared page scripts. */
const pageBridge = () => {
  addEventListener("click", (e) => {
    const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
    if (!a || e.defaultPrevented) return;
    const here = location.href.split("#")[0], target = a.href.split("#")[0];
    if (target === here) return;   // the same page, another #anchor
    e.preventDefault();
    parent.postMessage({ open: a.href }, "app://lahlah");
  });
};

function pageScripts() {
  const list = Object.values(library.pages), position = new Map(list.map((p, i) => [p.path, i]));
  const data = {
    pages: list.map((p) => ({ u: address(p.path), t: p.title, d: p.summary })),
    names: Object.fromEntries(Object.entries(library.names).map(([name, rel]) => [name, position.get(rel)])),
  };
  return `<script src="wiki://app/page.js"></script><script>(${pageBridge})();__lahlahLinks(${json(data)});__lahlahMath("wiki://library/_assets/katex/");</script><script src="wiki://app/zoom.js"></script>`;
}

const NOTE_STYLE = `:root{color-scheme:light dark}body{margin:0;font:16px/1.65 "Segoe UI",system-ui,sans-serif;color:light-dark(#1f1f26,#ececf1);background:light-dark(#fff,#17171c)}
main{max-width:780px;margin:0 auto;padding:28px 24px 60px}h1,h2,h3{line-height:1.25}a{color:light-dark(#6d4aff,#a996ff)}img{max-width:100%}
pre{padding:12px;border-radius:10px;overflow:auto;background:light-dark(#f4f4f8,#22222a)}td,th{border:1px solid light-dark(#e3e3ea,#34343e);padding:6px 10px}table{border-collapse:collapse}
blockquote{margin:0;padding-left:14px;border-left:3px solid light-dark(#e3e3ea,#34343e)}`;

function serveWiki(request: Request): Response {
  const url = new URL(request.url), rel = decodeURIComponent(url.pathname.slice(1));
  if (url.host === "app") {
    const file = path.resolve(web, rel);
    if (!file.startsWith(web + path.sep) || !fs.existsSync(file)) return missing();
    if (rel !== "Graph/graph.html") return reply(fs.readFileSync(file), TYPES[path.extname(file)] ?? "application/octet-stream");
    // The Mac's graph page, with this window in place of its WebKit bridge.
    const shim = `<script>window.webkit={messageHandlers:{graph:{postMessage:m=>parent.postMessage({graph:m},"app://lahlah")}}};
addEventListener("message",e=>{if(e.origin==="app://lahlah"&&e.data.setGraph)window.setGraph(e.data.setGraph)});</script>`;
    return reply(fs.readFileSync(file, "utf8").replace("<head>", () => "<head>" + shim), "text/html");
  }
  try {
    const file = store.resolve(rel);
    if (isPage(rel)) return reply(fs.readFileSync(file, "utf8") + pageScripts(), "text/html");
    if (isMarkdown(rel) && request.headers.get("accept")?.includes("text/html")) {
      const title = path.basename(rel).replace(/[<&]/g, "");
      return reply(`<!doctype html><meta charset="utf-8"><title>${title}</title><style>${NOTE_STYLE}</style><main>${marked.parse(fs.readFileSync(file, "utf8"))}</main>${pageScripts()}`, "text/html");
    }
    return reply(fs.readFileSync(file), TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream");
  } catch { return missing(); }
}

function serveApp(request: Request): Response {
  const file = path.resolve(dist, decodeURIComponent(new URL(request.url).pathname.slice(1)));
  return file.startsWith(dist + path.sep) && fs.existsSync(file) ? reply(fs.readFileSync(file), TYPES[path.extname(file)] ?? "application/octet-stream") : missing();
}

// MARK: the window

const isWeb = (u: unknown): u is string => { try { return typeof u === "string" && ["https:", "http:", "mailto:"].includes(new URL(u).protocol); } catch { return false; } };

function createWindow() {
  win = new BrowserWindow({
    width: 1360, height: 860, ...settings().bounds, minWidth: 820, minHeight: 520, title: NAME, show: false,
    backgroundColor: nativeTheme.shouldUseDarkColors ? "#17171c" : "#f6f6f9",
    icon: process.platform === "win32" ? path.join(here, "icon.ico") : undefined,
    webPreferences: { preload: path.join(here, "preload.cjs"), contextIsolation: true, nodeIntegration: false, sandbox: true, webviewTag: false, devTools: !app.isPackaged },
  });
  win.once("ready-to-show", () => win?.show());
  win.on("close", () => { if (win && !win.isMinimized() && !win.isMaximized()) save({ bounds: win.getBounds() }); });
  win.on("closed", () => { win = null; });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (e) => e.preventDefault());
  // A page may move only within the library, whatever its scripts try.
  win.webContents.on("will-frame-navigate", (e) => { if (!e.url.startsWith("wiki://")) e.preventDefault(); });
  void win.loadURL(`${ORIGIN}index.html`);
}

/** A call is answered only for the app's own page. Wiki pages run in a frame and are refused. */
function handle(channel: string, fn: (...args: any[]) => unknown) {
  ipcMain.handle(channel, (e: IpcMainInvokeEvent, ...args: unknown[]) => {
    if (e.sender !== win?.webContents || e.senderFrame !== win.webContents.mainFrame) throw new Error("Not allowed.");
    return fn(...args);
  });
}
const changed = <T>(result: T) => { reload(); return result; };

handle("state", () => ({ library, version: app.getVersion(), appearance: settings().appearance ?? "light" }));
handle("read", (rel: string) => store.read(rel));
handle("write", (rel: string, text: string) => changed(store.write(rel, text)));
handle("setTags", (rel: string, tags: string[]) => changed(store.setTags(rel, tags)));
handle("createFolder", (parent: string, name: string) => changed(store.createFolder(parent, name)));
handle("createPage", (folder: string, title: string) => changed(store.createPage(folder, title)));
handle("rename", (rel: string, name: string) => changed(store.rename(rel, name)));
handle("trash", async (rel: string) => { await shell.trashItem(store.resolve(rel)); reload(); });
handle("reveal", (rel: string) => shell.showItemInFolder(rel ? store.resolve(rel) : store.root));
handle("openExternal", (url: string) => { if (isWeb(url)) return shell.openExternal(url); });
handle("setAppearance", (value: Appearance) => { if (["light", "dark", "system"].includes(value)) { nativeTheme.themeSource = value; save({ appearance: value }); } });
handle("viewing", (rel: string | null) => {
  // The library's `discussion` skill reads this, so "this page" means the page on screen.
  try { fs.writeFileSync(path.join(store.root, ".claude", "viewing.nosync"), (rel ?? "") + "\n"); } catch { /* only a hint */ }
});
handle("openLibrary", async () => {
  const pick = await dialog.showOpenDialog(win!, { title: "Open a library folder", defaultPath: store.root, properties: ["openDirectory", "createDirectory"] });
  if (pick.canceled) return false;
  openLibrary(pick.filePaths[0], false);
  save({ library: pick.filePaths[0] });
  win?.webContents.send("library", library);
  return true;
});
handle("startAgent", (kind: AgentKind, cols: number, rows: number) => startAgent(kind, store.root, cols, rows,
  (data) => win?.webContents.send("agentData", kind, data), () => win?.webContents.send("agentExit", kind)));
ipcMain.on("agentInput", (e, kind: AgentKind, data: string) => { if (e.senderFrame === win?.webContents.mainFrame) agentInput(kind, data); });
ipcMain.on("agentResize", (e, kind: AgentKind, cols: number, rows: number) => { if (e.senderFrame === win?.webContents.mainFrame) agentResize(kind, cols, rows); });

handle("updateState", () => updateInfo());
handle("updateCheck", () => updates.check().then(updateInfo));
handle("updateDownload", () => updates.download().then(updateInfo));
handle("updateInstall", () => updates.install());
handle("setAutoUpdate", (on: boolean) => { save({ autoUpdate: on === true }); updates.autoChanged(); return updateInfo(); });

app.on("second-instance", () => { if (win?.isMinimized()) win.restore(); win?.focus(); });
app.on("window-all-closed", () => { stopAgents(); app.quit(); });
app.on("before-quit", stopAgents);

void app.whenReady().then(() => {
  nativeTheme.themeSource = settings().appearance ?? "light";
  Menu.setApplicationMenu(process.platform === "darwin" ? Menu.buildFromTemplate([{ role: "appMenu" }, { role: "editMenu" }]) : null);
  protocol.handle("wiki", serveWiki);
  protocol.handle("app", serveApp);
  // Neither the window nor a page has any reason to use the network.
  session.defaultSession.webRequest.onBeforeRequest((details, done) => done({ cancel: !/^(app|wiki|data|blob|devtools):/.test(details.url) }));
  session.defaultSession.setPermissionRequestHandler((_w, permission, done) => done(permission === "clipboard-sanitized-write" || permission === "fullscreen"));

  const chosen = process.env.LAHLAH_WIKI_LIBRARY ?? settings().library, fallback = path.join(app.getPath("documents"), NAME);
  try {
    if (chosen && fs.existsSync(chosen)) openLibrary(chosen, chosen === process.env.LAHLAH_WIKI_LIBRARY);
    else openLibrary(fallback, true);
  } catch (e) {
    dialog.showErrorBox(NAME, `The library folder couldn't be opened.\n\n${(e as Error).message}`);
    app.exit(1);
    return;
  }
  createWindow();
  updates.start();
});
