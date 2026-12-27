// The rules of a Topics library, the same as in the Mac, iPhone, iPad and Android apps.
// Paths are relative to the library, with "/" between folders on every platform.

export interface Page { path: string; title: string; summary: string; tags: string[]; keywords: string[] }
export interface Node { path: string; name: string; folder: boolean; children: Node[]; pages: number }
export interface Library {
  root: string; name: string; tree: Node[]; pages: Record<string, Page>; names: Record<string, string>;
  out: Record<string, string[]>; back: Record<string, string[]>;
}

export const INDEX = "index.html";
export const isPage = (name: string) => /\.html?$/i.test(name);
export const isMarkdown = (name: string) => /\.(md|markdown)$/i.test(name);
export const isImage = (name: string) => /\.(png|jpe?g|gif|webp|svg)$/i.test(name);
/** Hidden files, `_template.html`, `_assets` and the agent's own files are not content. */
export const isListed = (name: string) => !/^[._]/.test(name) && name !== "CLAUDE.md" && name !== "AGENTS.md";
export const isSource = (path: string) => path.split("/").slice(1).includes("raw");

/** "Agent Loop & Tools!" → "agent-loop-tools" */
export const slug = (title: string) => title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "") || "untitled";
/** "01 Getting Started" → "Getting Started" */
export const prettyFolder = (name: string) => name.replace(/^\d+ (?=.)/, "");
export const prettyPage = (file: string) => {
  const base = file.replace(/\.[^.]*$/, "").replace(/[-_]/g, " ");
  return base.charAt(0).toUpperCase() + base.slice(1);
};
/** The same rule as the page script, which looks names up in `names`. */
export const normalize = (name: string) => name.toLowerCase().replace(/\.html$/, "").replace(/[^a-z0-9]+/g, " ").trim();
export const natural = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });

/** A typed name as a file name Windows accepts, or null when nothing usable is left. */
export function safeName(raw: string): string | null {
  const name = raw.replace(/[/\\:*?"<>|\x00-\x1f]/g, " ").replace(/\s+/g, " ").trim().replace(/^[._ ]+|[. ]+$/g, "").slice(0, 120).trim();
  if (!name) return null;
  return /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(name) ? `${name.split(".")[0]} page${name.slice(name.split(".")[0].length)}` : name;
}

export const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const decodeHtml = (s: string) => s.replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/&ndash;/g, "–").replace(/&mdash;/g, "—").replace(/&middot;/g, "·").replace(/&amp;/g, "&");

// MARK: tags

export const normalizeTag = (raw: string) => raw.trim().toLowerCase().replace(/^#+/, "").replace(/[\s-]+/g, "-")
  .replace(/[^\p{L}\p{N}_/+.#-]/gu, "").replace(/^-+|-+$/g, "");
const cleanTags = (tags: string[]) => [...new Set(tags.map(normalizeTag).filter(Boolean))];
const TAG_META = /<meta\b[^>]*?\sname\s*=\s*(?:"tags"|'tags'|tags(?=[\s/>]))[^>]*>/i;
const headEnd = (html: string) => { const i = html.search(/<\/head\s*>|<body\b/i); return i < 0 ? html.length : i; };

/** The tags of a page. Only its <head> counts, so a code sample never registers one. */
export function readTags(html: string): string[] {
  const meta = TAG_META.exec(html.slice(0, headEnd(html)));
  const list = meta && /\scontent\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(meta[0]);
  return list ? cleanTags(decodeHtml(list[1] ?? list[2] ?? "").split(",")) : [];
}

/** `html` with its tags set. An empty list removes the meta tag. */
export function writeTags(html: string, tags: string[]): string {
  const clean = cleanTags(tags);
  const meta = `<meta name="tags" content="${escapeHtml(clean.join(", "))}">`;
  const end = headEnd(html), head = html.slice(0, end), rest = html.slice(end);
  const old = TAG_META.exec(head);
  if (old) return head.slice(0, old.index) + (clean.length ? meta : "") + head.slice(old.index + old[0].length) + rest;
  if (!clean.length) return html;
  for (const place of [/<meta\b[^>]*?\sname\s*=\s*["']?description["']?[^>]*>/i, /<\/title\s*>/i, /<head\b[^>]*>/i, /<html\b[^>]*>/i, /<!doctype\b[^>]*>/i]) {
    const m = place.exec(head);
    if (m) { const at = m.index + m[0].length; return head.slice(0, at) + "\n" + meta + head.slice(at) + rest; }
  }
  return meta + "\n" + html;
}

export const SECTIONS = ["Certifications", "Math", "Physics", "SWDA", "Topics"] as const;
/** The sidebar section a topic is filed under, from the tags of its index.html. */
export function section(tags: string[]): (typeof SECTIONS)[number] {
  const has = (...names: string[]) => names.some((n) => tags.includes(n));
  if (has("certification", "certifications")) return "Certifications";
  if (has("math", "mathematics")) return "Math";
  if (has("physics")) return "Physics";
  if (has("swda")) return "SWDA";
  return has("exams", "exam-prep") ? "Certifications" : "Topics";
}

// MARK: links

const first = (rx: RegExp, text: string) => { const m = rx.exec(text); return m ? decodeHtml(m[1].trim()) : ""; };
export function readPage(path: string, text: string): Page {
  return {
    path,
    title: first(/<title[^>]*>([\s\S]*?)<\/title>/i, text) || prettyPage(path.split("/").pop()!),
    summary: first(/<meta\s+name="description"\s+content="([^"]*)"/i, text),
    tags: isSource(path) ? [] : readTags(text),
    keywords: first(/<meta\s+name="keywords"\s+content="([^"]*)"/i, text).toLowerCase().split(",").map((k) => k.trim()).filter(Boolean),
  };
}

/** The page a link in `from` points to, or null when it leaves the library or leads nowhere. */
export function resolveHref(raw: string, from: string, exists: (path: string) => boolean): string | null {
  const link = raw.split("#")[0].split("?")[0];
  if (!link || /^[a-z][a-z0-9+.-]*:/i.test(link)) return null;
  let decoded = link;
  try { decoded = decodeURIComponent(link); } catch { /* a stray % is part of the name */ }
  const parts = from.split("/").slice(0, -1);
  for (const part of decoded.split("/")) {
    if (part === "" || part === ".") continue;
    if (part === "..") { if (!parts.length) return null; parts.pop(); } else parts.push(part);
  }
  const target = parts.join("/");
  if (exists(target)) return target;
  return exists(`${target}/${INDEX}`) ? `${target}/${INDEX}` : null;
}

export function linkIndex(texts: Map<string, string>): Pick<Library, "pages" | "names" | "out" | "back"> {
  const pages: Record<string, Page> = Object.create(null), names: Record<string, string> = Object.create(null);
  const out: Record<string, string[]> = Object.create(null), back: Record<string, string[]> = Object.create(null);
  for (const [path, text] of texts) pages[path] = readPage(path, text);
  const register = (name: string, path: string, overwrite: boolean) => {
    const key = normalize(name);
    if (key && (overwrite || !(key in names))) names[key] = path;
  };
  for (const path of Object.keys(pages).sort()) {
    const parts = path.split("/"), stem = parts.pop()!.replace(/\.[^.]*$/, "");
    if (stem.toLowerCase() === "index") {
      const folder = parts.pop() ?? "";
      register(folder, path, true);
      register(prettyFolder(folder), path, true);
    } else register(stem, path, true);
  }
  // Titles only where a file name hasn't taken the name already.
  for (const page of Object.values(pages).sort((a, b) => (a.path < b.path ? -1 : 1))) {
    register(page.title, page.path, false);
    for (const part of page.title.split(" · ")) if (part.length > 3) register(part, page.path, false);
  }
  for (const [path, text] of texts) {
    const targets = new Set<string>();
    for (const m of text.matchAll(/<a\b[^>]*\bhref="([^"]+)"/gi)) { const t = resolveHref(m[1], path, (p) => p in pages); if (t) targets.add(t); }
    // `\[[` opens display maths (LaTeX), not a wikilink.
    for (const m of text.matchAll(/(?<!\\)\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]/g)) { const t = names[normalize(m[1])]; if (t) targets.add(t); }
    targets.delete(path);
    out[path] = [...targets].sort();
    for (const t of out[path]) (back[t] ??= []).push(path);
  }
  return { pages, names, out, back };
}

/** What a page's row stands for: a folder for its index.html. */
export const nodePath = (path: string) => (path.toLowerCase().endsWith(`/${INDEX}`) ? path.slice(0, -INDEX.length - 1) : path);

/** Plain words match titles, summaries, keywords, folders and tags; `@word` matches tags only. */
export function search(pages: Record<string, Page>, query: string): Page[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const tags = terms.filter((t) => t.startsWith("@")).map((t) => t.slice(1)).filter(Boolean), words = terms.filter((t) => !t.startsWith("@"));
  if (!tags.length && !words.length) return [];
  const inTitle = (p: Page) => words.length > 0 && words.every((w) => p.title.toLowerCase().includes(w));
  return Object.values(pages).filter((p) => {
    const text = [p.title, p.summary, p.path, ...p.keywords, ...p.tags].join(" ").toLowerCase();
    return tags.every((t) => p.tags.some((tag) => tag.includes(t))) && words.every((w) => text.includes(w));
  }).sort((a, b) => Number(inTitle(b)) - Number(inTitle(a)) || natural(nodePath(a.path), nodePath(b.path)));
}

/** Sidebar name. "Scenario 1 · Topic" inside Topic shows as "Scenario 1". */
export function label(node: Pick<Node, "path" | "name" | "folder">, pages: Record<string, Page>): string {
  if (node.folder) return node.name === "raw" ? "Sources" : node.name;
  const title = pages[node.path]?.title;
  if (!title) return isPage(node.name) ? prettyPage(node.name) : node.name;
  const places = new Set(node.path.split("/").slice(0, -1).flatMap((f) => [normalize(f), normalize(prettyFolder(f))]));
  const parts = title.split(" · ");
  while (parts.length > 1 && places.has(normalize(parts[parts.length - 1]))) parts.pop();
  return parts.join(" · ");
}

export function graph(lib: Pick<Library, "pages" | "out">) {
  const shown = (path: string) => path.includes("/") && !path.split("/").some((p) => /^[._]/.test(p) || p === "raw");
  const nodes = Object.values(lib.pages).filter((p) => shown(p.path))
    .map((p) => ({ id: p.path, title: p.title.split(" · ")[0] || p.path, topic: p.path.split("/")[0], summary: p.summary }));
  const links = Object.entries(lib.out).filter(([s]) => shown(s)).flatMap(([source, ts]) => ts.filter(shown).map((target) => ({ source, target })));
  return { nodes, links };
}

// MARK: new pages

/** A page for a folder (its names from the library root), styled by the library's template. */
export function pageHtml(template: string, folders: string[], title: string, home: boolean, date: string): string {
  const topic = home && folders.length <= 1;
  const lede = topic ? `Overview of ${title}: what it covers and how its subtopics fit together.` : home ? `Overview of ${title}.` : `A short summary of ${title}.`;
  const crumbs = (home ? folders.slice(0, -1) : folders)
    .map((f, i) => `<a href="${"../".repeat(folders.length - 1 - i)}${INDEX}">${escapeHtml(i ? prettyFolder(f) : f)}</a>`);
  const eyebrow = topic ? "Topic" : home || folders.length === 1 ? folders[0] : prettyFolder(folders[folders.length - 1]);
  const end = template.search(/<\/head>/i);
  const head = (end < 0 ? '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>Page</title>\n</head>' : template.slice(0, end + 7))
    .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escapeHtml(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, () => `<meta name="description" content="${escapeHtml(lede)}">`);
  const body = home
    ? `  <h2>${topic ? "Subtopics" : "Pages"}</h2>\n  <div class="callout tip"><strong>Empty so far</strong>Ask the AI assistant to outline this, or add pages with the + button.</div>`
    : `  <div class="callout warn"><strong>Draft</strong>This page is a stub. Ask the AI assistant to write it, or choose Edit.</div>\n\n  <h2>Key ideas</h2>\n  <ul><li>…</li></ul>`;
  return `${head}\n<body>\n<main>\n  <nav class="crumbs">${[...crumbs, `<span>${escapeHtml(title)}</span>`].join("<span>›</span>")}</nav>\n
  <div class="eyebrow">${escapeHtml(eyebrow)}</div>\n  <h1>${escapeHtml(title)}</h1>\n  <p class="lede">${escapeHtml(lede)}</p>\n\n${body}\n
  <footer>Created ${date}</footer>\n</main>\n</body>\n</html>\n`;
}
