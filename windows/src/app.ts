// The window: topics on the left, the page in the middle, the AI assistant on the right.
import { DOWNLOAD_PAGE, updateText, type UpdateInfo } from "../shared/appUpdate";
import { FitAddon } from "@xterm/addon-fit";
import { Terminal } from "@xterm/xterm";
import "@xterm/xterm/css/xterm.css";
import type { AgentKind, Appearance, Bridge } from "../shared/bridge";
import { INDEX, SECTIONS, graph, isImage, isMarkdown, isPage, isSource, label, natural, nodePath, prettyFolder, search, section, type Library, type Node } from "../shared/wiki";
import "./styles.css";

const wiki = (window as unknown as { wiki: Bridge }).wiki;
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
type Child = globalThis.Node | string | null | false;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v as EventListener);
    else if (k === "class") el.className = v as string;
    else if (v !== false && v !== undefined) el.setAttribute(k, v === true ? "" : String(v));
  }
  el.append(...children.filter((c): c is globalThis.Node | string => c !== null && c !== false));
  return el;
}

let lib: Library;
let version = "", appearance: Appearance = "light";
let current: string | null = null;      // the page on screen
let anchor = "";
let showing: "home" | "page" | "graph" = "home";
let saved: string | null = null;        // the text on disk while editing, null while reading
let history: string[] = [];
const expanded = new Set<string>();
const frame = $<HTMLIFrameElement>("page"), editor = $<HTMLTextAreaElement>("editor");

// MARK: small dialogs

let toastTimer = 0;
function toast(text: string) {
  $("toast").textContent = text;
  $("toast").classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => $("toast").classList.remove("on"), 4000);
}
/** Runs an action and says what went wrong, instead of failing silently. */
async function attempt<T>(work: () => Promise<T>): Promise<T | undefined> {
  try { return await work(); } catch (e) { toast((e as Error).message); return undefined; }
}
function ask(title: string, body: Child[], ok: string | null, danger = false): Promise<boolean> {
  const dialog = $<HTMLDialogElement>("dialog");
  return new Promise((resolve) => {
    const form = h("form", { method: "dialog", onsubmit: () => { dialog.returnValue = "ok"; } }, h("h2", {}, title), ...body,
      h("div", { class: "buttons" }, h("button", { type: "button", onclick: () => dialog.close("") }, ok ? "Cancel" : "Close"), ok ? h("button", { class: danger ? "danger" : "primary", value: "ok" }, ok) : null));
    dialog.replaceChildren(form);
    dialog.returnValue = "";
    dialog.onclose = () => resolve(dialog.returnValue === "ok");
    dialog.showModal();
    form.querySelector("input")?.select();
  });
}
async function askText(title: string, hint: string, value: string, ok: string, allowEmpty = false): Promise<string | null> {
  const input = h("input", { value, "aria-label": hint, placeholder: hint, required: !allowEmpty });
  return (await ask(title, [input], ok)) ? input.value : null;
}
function menu(x: number, y: number, items: ([string, () => void] | null)[]) {
  const el = $("menu");
  el.replaceChildren(...items.map((item) => (item ? h("button", { role: "menuitem", onclick: () => { el.hidden = true; item[1](); } }, item[0]) : h("hr"))));
  el.hidden = false;
  el.style.left = `${Math.min(x, innerWidth - el.offsetWidth - 8)}px`;
  el.style.top = `${Math.min(y, innerHeight - el.offsetHeight - 8)}px`;
  el.querySelector("button")?.focus();
}
addEventListener("pointerdown", (e) => { if (!$("menu").contains(e.target as globalThis.Node)) $("menu").hidden = true; });
addEventListener("blur", () => { $("menu").hidden = true; });
addEventListener("keydown", (e) => { if (e.key === "Escape") $("menu").hidden = true; });

// MARK: opening pages

async function leaveEditor(): Promise<boolean> {
  if (saved !== null && editor.value !== saved && !(await ask("Discard your changes?", ["The page keeps its last saved version."], "Discard", true))) return false;
  saved = null;
  return true;
}
async function open(path: string, options: { remember?: boolean; anchor?: string } = {}) {
  const target = path in lib.pages ? path : `${path}/${INDEX}` in lib.pages ? `${path}/${INDEX}` : isMarkdown(path) || isImage(path) ? path : null;
  if (!target) return void toast("There is no page at this link yet.");
  if (!(await leaveEditor())) return;
  if (options.remember !== false && current && current !== target) history.push(current);
  current = target;
  anchor = options.anchor ?? "";
  showing = "page";
  const parts = target.split("/").slice(0, -1);
  parts.forEach((_, i) => expanded.add(parts.slice(0, i + 1).join("/")));
  void wiki.viewing(target);
  render();
  load();
  document.querySelector(".row.selected")?.scrollIntoView({ block: "nearest" });
}
let loadedStamp = "";
function load() {
  if (!current) return;
  frame.src = `wiki://library/${current.split("/").map(encodeURIComponent).join("/")}${anchor ? "#" + anchor : ""}`;
}
async function go(view: "home" | "graph") {
  if (!(await leaveEditor())) return;
  showing = view;
  if (view === "graph") frame.src = "wiki://app/Graph/graph.html";
  if (view === "home") { current = null; void wiki.viewing(null); }
  render();
}
async function back() {
  const last = history.pop();
  if (last) await open(last, { remember: false }); else await go("home");
}

addEventListener("message", (e) => {
  if (e.source !== frame.contentWindow || !e.origin.startsWith("wiki://")) return;
  const data = e.data as { open?: unknown; graph?: { ready?: boolean; open?: unknown } };
  if (showing === "graph" && data.graph?.ready) frame.contentWindow!.postMessage({ setGraph: graph(lib) }, "*");
  const target = showing === "graph" ? data.graph?.open : data.open;
  // Only a real click opens something, so a page's script can't start a browser by itself.
  if (typeof target !== "string" || !navigator.userActivation.isActive) return;
  if (showing === "graph") return void open(target);
  let url: URL;
  try { url = new URL(target); } catch { return; }
  if (url.protocol === "wiki:" && url.host === "library") void open(decodeURIComponent(url.pathname.slice(1)).replace(/\/$/, ""), { anchor: url.hash.slice(1) });
  else void wiki.openExternal(target);
});

// MARK: changing things

const newTopic = async () => { const name = await askText("New topic", "Name", "", "Create"); if (name) await made(() => wiki.createFolder("", name)); };
const newSubtopic = async (folder: string) => { const name = await askText("New subtopic", `Name, in ${prettyFolder(folder.split("/").pop()!)}`, "", "Create"); if (name) await made(() => wiki.createFolder(folder, name)); };
const newPage = async (folder: string) => { const name = await askText("New page", `Title, in ${prettyFolder(folder.split("/").pop()!)}`, "", "Create"); if (name) await made(() => wiki.createPage(folder, name)); };
async function made(work: () => Promise<string>) {
  const path = await attempt(work);
  if (path) { lib = (await wiki.state()).library; await open(path); }
}
async function rename(path: string) {
  const old = path.split("/").pop()!, name = await askText("Rename", "Name", old, "Rename");
  if (!name || name === old || !(await leaveEditor())) return;
  const next = await attempt(() => wiki.rename(path, name));
  if (!next) return;
  lib = (await wiki.state()).library;
  const moved = (p: string) => (p === path || p.startsWith(path + "/") ? next + p.slice(path.length) : p);
  history = history.map(moved);
  if (current && moved(current) !== current) await open(moved(current), { remember: false }); else render();
}
async function remove(path: string, name: string) {
  if (!(await ask(`Delete “${name}”?`, ["It moves to the Recycle Bin."], "Delete", true))) return;
  await attempt(() => wiki.trash(path));
  const gone = (p: string) => p === path || p.startsWith(path + "/");
  history = history.filter((p) => !gone(p));
  if (current && gone(current)) { saved = null; await go("home"); }
}
async function editTags() {
  if (!current) return;
  const path = current, value = await askText("Tags", "Separated by commas", lib.pages[path].tags.join(", "), "Save", true);
  if (value !== null) await attempt(() => wiki.setTags(path, value.split(",")));
}
async function edit() {
  if (!current) return;
  const text = await attempt(() => wiki.read(current!));
  if (text === undefined) return;
  // A textarea always uses \n, so compare against what it holds.
  editor.value = text;
  saved = editor.value;
  render();
  editor.focus();
  editor.setSelectionRange(0, 0);
  editor.scrollTop = 0;
}
async function saveEdit() {
  if (!current || saved === null) return;
  const text = editor.value;
  const ok = await attempt(async () => { await wiki.write(current!, text); return true; });
  if (ok) { saved = null; render(); load(); }
}
editor.addEventListener("input", () => renderHeader());
addEventListener("keydown", (e) => {
  if (!(e.ctrlKey || e.metaKey)) return;
  if (e.key === "s" && saved !== null) { e.preventDefault(); void saveEdit(); }
  if (e.key === "f" && document.activeElement !== editor && !$("agents").contains(document.activeElement)) { e.preventDefault(); $("search").focus(); }
});

// MARK: drawing

function render() {
  renderTree();
  renderHeader();
  const editing = saved !== null, page = showing === "page" && current ? lib.pages[current] : undefined;
  $("home").hidden = showing !== "home";
  frame.hidden = showing === "home" || editing;
  editor.hidden = !editing;
  $("tags").replaceChildren(...(page && !editing ? [...page.tags.map((t) => h("button", { class: "tag", onclick: () => find(`@${t}`) }, t)),
    isSource(page.path) ? null : h("button", { class: "tag add", onclick: editTags }, page.tags.length ? "Edit tags" : "Add tags")].filter((c) => c !== null) : []));
  if (showing === "home") renderHome();
  $("related").hidden = !page || editing;
  if (page) {
    const row = (title: string, paths: string[] = []) => h("div", {}, h("b", {}, `${title} (${paths.length})`),
      ...paths.map((p) => h("button", { class: "link", onclick: () => open(p) }, lib.pages[p].title.split(" · ")[0])));
    $("related").replaceChildren(row("Links here", lib.back[page.path]), row("Links to", lib.out[page.path]));
  }
}
function renderHeader() {
  const page = current ? lib.pages[current] : undefined, editing = saved !== null, dirty = editing && editor.value !== saved;
  $("title").textContent = showing === "home" ? "Topics" : showing === "graph" ? "Graph" : page?.title ?? current?.split("/").pop() ?? "";
  const button = (text: string, onclick: (e: MouseEvent) => void, extra: Record<string, unknown> = {}) => h("button", { onclick, ...extra }, text);
  const folder = current?.split("/").slice(0, -1).join("/");
  $("actions").replaceChildren(...(editing
    ? [button("Cancel", async () => { if (await leaveEditor()) render(); }), button("Save", saveEdit, { class: "primary", disabled: !dirty })]
    : [
        showing !== "home" ? button("Back", back) : null,
        showing === "page" && current && !isSource(current) && (isPage(current) || isMarkdown(current)) ? button("Edit", edit) : null,
        button("New", (e) => {
          const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
          menu(r.left, r.bottom + 4, [["New topic", newTopic], ...(showing === "page" && folder ? ([["New subtopic here", () => newSubtopic(folder)], ["New page here", () => newPage(folder)]] as [string, () => void][]) : [])]);
        }, { "aria-haspopup": "menu" }),
        button("AI assistant", () => togglePanel(), { "aria-pressed": !document.body.classList.contains("no-agents") }),
      ]).filter((b): b is HTMLButtonElement => b !== null));
}
function renderHome() {
  $("home").replaceChildren(
    h("p", { class: "lede" }, "Each topic is a folder of linked HTML pages. Write them yourself, or ask Claude Code in the AI assistant."),
    h("div", { class: "grid" }, ...lib.tree.map((t) => {
      const page = lib.pages[`${t.path}/${INDEX}`];
      return h("button", { class: "card", onclick: () => open(t.path) }, h("strong", {}, t.name), h("span", {}, page?.summary ?? ""), h("small", {}, t.pages === 1 ? "1 page" : `${t.pages} pages`));
    }), h("button", { class: "card new", onclick: newTopic }, h("strong", {}, "New topic"), h("span", {}, "Start a folder of pages about a subject."))));
}
function find(query: string) { $<HTMLInputElement>("search").value = query; renderTree(); $("search").focus(); }

function renderTree() {
  const query = $<HTMLInputElement>("search").value, tree = $("tree"), rows: HTMLElement[] = [];
  const last = query.split(" ").pop()!;
  const counts = new Map<string, number>();
  if (last.startsWith("@")) for (const p of Object.values(lib.pages)) for (const t of p.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  $("chips").replaceChildren(...[...counts].filter(([t]) => t.includes(last.slice(1).toLowerCase()) && t !== last.slice(1)).sort((a, b) => natural(a[0], b[0]))
    .map(([t, n]) => h("button", { class: "tag", onclick: () => find([...query.split(" ").slice(0, -1), `@${t}`].join(" ")) }, `${t} ${n}`)));
  if (query.trim()) {
    const found = search(lib.pages, query);
    rows.push(h("h3", {}, found.length === 1 ? "1 result" : `${found.length} results`));
    for (const p of found) rows.push(h("button", { class: `row result${p.path === current ? " selected" : ""}`, onclick: () => open(p.path) }, h("span", {}, p.title), h("small", {}, nodePath(p.path).split("/").map(prettyFolder).join(" › "))));
    tree.replaceChildren(...rows);
    return;
  }
  const draw = (node: Node, depth: number) => {
    const name = label(node, lib.pages), isOpen = expanded.has(node.path), selected = showing === "page" && current !== null && nodePath(current) === node.path;
    const toggle = () => { if (isOpen) expanded.delete(node.path); else expanded.add(node.path); renderTree(); };
    const row = h("div", { class: `row${selected ? " selected" : ""}${depth ? "" : " topic"}`, role: "treeitem", "aria-level": depth + 1, "aria-selected": selected, ...(node.folder ? { "aria-expanded": isOpen } : {}), style: `padding-left:${depth * 16 + 4}px`,
      oncontextmenu: (e: MouseEvent) => {
        e.preventDefault();
        menu(e.clientX, e.clientY, [...(node.folder ? ([["New page here", () => newPage(node.path)], ["New subtopic here", () => newSubtopic(node.path)], null] as ([string, () => void] | null)[]) : []),
          ["Rename", () => rename(node.path)], ["Show in folder", () => wiki.reveal(node.path)], null, ["Delete", () => remove(node.path, name)]]);
      } },
      node.folder ? h("button", { class: `twist${isOpen ? " open" : ""}`, "aria-label": `${isOpen ? "Collapse" : "Expand"} ${name}`, onclick: toggle }) : h("i", { class: "twist none" }),
      h("button", { class: "name", title: name, onclick: () => (node.folder && !(`${node.path}/${INDEX}` in lib.pages) ? toggle() : open(node.path)) }, name),
      node.folder && node.pages ? h("small", {}, String(node.pages)) : null);
    rows.push(row);
    if (node.folder && isOpen) [...node.children].sort((a, b) => Number(late(a)) - Number(late(b)) || natural(a.folder ? a.name : label(a, lib.pages), b.folder ? b.name : label(b, lib.pages))).forEach((c) => draw(c, depth + 1));
  };
  const late = (n: Node) => n.name === "raw" || n.name === "log.md";
  const topicTags = (t: Node) => lib.pages[`${t.path}/${INDEX}`]?.tags ?? [];
  for (const s of SECTIONS) {
    const topics = lib.tree.filter((t) => section(topicTags(t)) === s);
    if (topics.length) { rows.push(h("h3", {}, s)); topics.forEach((t) => draw(t, 0)); }
  }
  if (!lib.tree.length) rows.push(h("p", { class: "empty" }, "No topics yet."), h("button", { class: "primary", onclick: newTopic }, "New topic"));
  tree.replaceChildren(...rows);
}
$("search").addEventListener("input", renderTree);

// MARK: about and feedback

const external = (text: string, url: string) => h("button", { type: "button", class: "link", onclick: () => wiki.openExternal(url) }, text);
let update: UpdateInfo;
/** The restart button under the sidebar, and the Updates part of About while it is open. */
function drawUpdate() {
  $("restartPart").hidden = update.status !== "ready";
  $("newVersion").textContent = `New version ${update.version} is available.`;
  const box = document.getElementById("updates");
  if (!box) return;
  const { status } = update, button = (text: string, work: () => Promise<unknown>, off = false) => h("button", { type: "button", disabled: off, onclick: () => void work() }, text);
  box.replaceChildren(
    h("label", {}, h("input", { type: "checkbox", checked: update.auto, onchange: async (e: Event) => { update = await wiki.setAutoUpdate((e.target as HTMLInputElement).checked); drawUpdate(); } }), "Update LahLah Wiki automatically"),
    h("p", { role: "status" }, updateText(update) || "LahLah Wiki checks for a newer version when it starts and every 4 hours."),
    ...(status === "ready" ? [button("Restart to update", wiki.updateInstall)]
      : status === "available" ? [button("Download and install", wiki.updateDownload)]
      : status === "unsupported" ? []
      : [button("Check for updates", wiki.updateCheck, status === "checking" || status === "downloading")]),
    ...(status === "error" ? [external("Open the download page", DOWNLOAD_PAGE)] : []));
}
$("restart").onclick = async () => { if (await leaveEditor()) await wiki.updateInstall(); };
wiki.onUpdate((info) => { update = info; drawUpdate(); });
$("aboutButton").onclick = () => {
  const choice = h("select", { "aria-label": "Appearance", onchange: (e: Event) => { appearance = (e.target as HTMLSelectElement).value as Appearance; void wiki.setAppearance(appearance); } },
    ...(["light", "dark", "system"] as const).map((a) => h("option", { value: a, selected: a === appearance }, a[0].toUpperCase() + a.slice(1))));
  void ask("LahLah Wiki", [
    h("img", { src: "icon.png", alt: "", width: 72, height: 72 }),
    h("p", {}, `Version ${version}. A wiki of linked HTML pages in a folder you own, with Claude Code beside it to research, write and maintain them.`),
    h("label", {}, "Appearance ", choice),
    h("div", { id: "updates" }),
    h("p", {}, "Developed by Tertiary Infotech Academy Pte Ltd"),
    h("p", { class: "row-links" }, external("Website", "https://www.tertiaryinfotech.com"), external("Privacy Policy", "https://www.tertiaryinfotech.com/privacy"), external("Terms of Use", "https://www.tertiaryinfotech.com/terms"), external("Source and other versions", "https://github.com/alfredang/lahlahwikiapp")),
  ], null);
  drawUpdate();
};
$("feedbackButton").onclick = async () => {
  const title = h("input", { placeholder: "Title", "aria-label": "Title" }), message = h("textarea", { placeholder: "Your message", "aria-label": "Message", rows: 6 });
  if (!(await ask("Feedback", ["Tell us what you love or what could be better. This opens WhatsApp.", title, message], "Open WhatsApp"))) return;
  const text = [title.value.trim() && `*${title.value.trim()}*`, message.value.trim()].filter(Boolean).join("\n");
  if (text) await wiki.openExternal(`https://wa.me/6588666375?text=${encodeURIComponent(text)}`);
};
$("graphButton").onclick = () => go("graph");
$("libraryButton").onclick = async () => {
  if (!(await leaveEditor())) return;
  if (await attempt(() => wiki.openLibrary())) { history = []; expanded.clear(); terms.forEach((t) => t.stopped()); await go("home"); }
};

// MARK: AI assistant

const AGENTS: Record<AgentKind, { title: string; start: string; note: string; url: string }> = {
  claude: { title: "Claude Code", start: "Start Claude Code", note: "Claude Code runs in your library folder, on your own Claude login. It can write pages without asking, and asks before it runs commands.", url: "https://code.claude.com/docs/en/setup" },
  codex: { title: "Codex", start: "Start Codex", note: "Codex runs in your library folder, on your own OpenAI login.", url: "https://developers.openai.com/codex/cli" },
};
class AgentTab {
  readonly tab: HTMLButtonElement;
  readonly view = h("div", { class: "term", role: "tabpanel", hidden: true });
  private term: Terminal | null = null;
  private fit = new FitAddon();
  constructor(readonly kind: AgentKind) {
    this.tab = h("button", { role: "tab", onclick: () => selectAgent(kind) }, AGENTS[kind].title);
    document.querySelector(".tabs")!.append(this.tab);
    $("terms").append(this.view);
    this.stopped();
  }
  stopped(text?: string) {
    this.term?.dispose();
    this.term = null;
    this.tab.classList.remove("on");
    const a = AGENTS[this.kind];
    this.view.replaceChildren(h("div", { class: "start" }, h("p", {}, text ?? a.note), h("button", { class: "primary", onclick: () => this.start() }, a.start),
      text ? external("How to install it", a.url) : null));
  }
  async start() {
    this.fit = new FitAddon();
    const term = new Terminal({ fontFamily: '"Cascadia Mono", Consolas, Menlo, monospace', fontSize: 13, cursorBlink: true, scrollback: 8000, theme: { background: "#1c1b19", foreground: "#f3f1eb", cursor: "#f2935f" } });
    this.term = term;
    term.loadAddon(this.fit);
    const box = h("div", { class: "xterm-box" });
    this.view.replaceChildren(box);
    term.open(box);
    this.fit.fit();
    term.onData((d) => wiki.agentInput(this.kind, d));
    term.onResize(({ cols, rows }) => wiki.agentResize(this.kind, cols, rows));
    // Ctrl+C copies a selection and otherwise interrupts; Ctrl+V pastes, as in Windows Terminal.
    term.attachCustomKeyEventHandler((e) => {
      if (e.type === "keydown" && e.ctrlKey && !e.altKey && e.key === "c" && term.hasSelection()) { void navigator.clipboard.writeText(term.getSelection()); term.clearSelection(); return false; }
      return !(e.ctrlKey && !e.altKey && e.key === "v");
    });
    const missing = await attempt(() => wiki.startAgent(this.kind, term.cols, term.rows));
    if (missing === undefined) return this.stopped();
    if (missing) return this.stopped(`${AGENTS[this.kind].title} isn't installed on this PC. Install it, then start it here.`);
    this.tab.classList.add("on");
    term.focus();
  }
  write(data: string) { this.term?.write(data); }
  resize() { if (this.term && !this.view.hidden && this.view.offsetWidth > 0) this.fit.fit(); }
}
const terms = new Map<AgentKind, AgentTab>((["codex", "claude"] as const).map((k) => [k, new AgentTab(k)]));
function selectAgent(kind: AgentKind) {
  for (const t of terms.values()) { t.view.hidden = t.kind !== kind; t.tab.setAttribute("aria-selected", String(t.kind === kind)); }
  terms.get(kind)!.resize();
}
selectAgent("claude");
wiki.onAgentData((kind, data) => terms.get(kind)?.write(data));
wiki.onAgentExit((kind) => terms.get(kind)?.stopped(`${AGENTS[kind].title} has ended.`));
new ResizeObserver(() => terms.forEach((t) => t.resize())).observe($("terms"));

const remember = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* only a convenience */ } };
function togglePanel(hide = !document.body.classList.contains("no-agents")) {
  document.body.classList.toggle("no-agents", hide);
  remember("agents", hide ? "hidden" : "shown");
  renderHeader();
}
$("collapse").onclick = () => togglePanel(true);
$("divider").onpointerdown = (e) => {
  const d = $("divider");
  d.setPointerCapture(e.pointerId);
  document.body.classList.add("dragging");   // the page's frame would swallow the pointer
  d.onpointermove = (m) => { document.body.style.setProperty("--agents", `${Math.round(Math.min(Math.max(innerWidth - m.clientX, 300), innerWidth * 0.6))}px`); };
  d.onlostpointercapture = () => { d.onpointermove = null; document.body.classList.remove("dragging"); remember("agentsWidth", document.body.style.getPropertyValue("--agents")); };
};

// MARK: start

async function exists(path: string) {
  for (let i = 0; i < 3; i++) {
    if (await wiki.read(path).then(() => true, () => false)) return true;
    await new Promise((r) => setTimeout(r, 150));
  }
  return false;
}
wiki.onLibrary(async (next) => {
  const moved = next.root !== lib.root;
  lib = next;
  $("libraryButton").textContent = lib.root;
  // Leave a page that was deleted, but not one that is only locked for a moment while being saved.
  if (current && !(current in lib.pages) && isPage(current) && saved === null && !(await exists(current))) { showing = "home"; current = null; }
  // Someone rewrote the page on screen (the agent, another program): show the new version.
  if (showing === "page" && current && saved === null && !moved) {
    const text = await wiki.read(current).catch(() => null);
    if (text !== null && text !== loadedStamp) { loadedStamp = text; load(); }
  }
  if (showing === "graph") frame.contentWindow?.postMessage({ setGraph: graph(lib) }, "*");
  render();
});

frame.addEventListener("load", async () => { if (showing === "page" && current) loadedStamp = await wiki.read(current).catch(() => ""); });

void (async () => {
  const state = await wiki.state();
  ({ library: lib, version, appearance } = state);
  try {
    if (localStorage.getItem("agents") === "hidden") document.body.classList.add("no-agents");
    document.body.style.setProperty("--agents", localStorage.getItem("agentsWidth") || "440px");
  } catch { /* defaults */ }
  $("libraryButton").textContent = lib.root;
  $("version").textContent = `Version ${version}`;
  update = await wiki.updateState();
  drawUpdate();
  render();
  document.body.dataset.ready = "true";
})();
