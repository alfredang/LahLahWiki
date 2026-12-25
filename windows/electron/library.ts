// The library folder on disk: listing, reading and changing it. No Electron here, so it is unit-tested.
import fs from "node:fs";
import path from "node:path";
import { INDEX, isListed, isPage, linkIndex, natural, pageHtml, prettyFolder, safeName, slug, writeTags, type Library, type Node } from "../shared/wiki";

export class LibraryStore {
  private cache = new Map<string, { stamp: string; text: string }>();
  /** True when the last `load` met a page it couldn't read just then. */
  incomplete = false;
  constructor(readonly root: string) {}

  /** The file at a library path. Anything outside the library, also through a link, is refused. */
  resolve(rel: string): string {
    const full = path.resolve(this.root, rel);
    const inside = (base: string, p: string) => p.startsWith(base.endsWith(path.sep) ? base : base + path.sep);
    if (!rel || path.isAbsolute(rel) || !inside(path.resolve(this.root), full)) throw new Error("That is outside the library.");
    let existing = full;
    while (!fs.existsSync(existing)) existing = path.dirname(existing);
    const real = fs.realpathSync(existing), realRoot = fs.realpathSync(this.root);
    if (real !== realRoot && !inside(realRoot, real)) throw new Error("That is outside the library.");
    return full;
  }

  load(): Library {
    this.incomplete = false;
    const texts = new Map<string, string>(), cache = new Map<string, { stamp: string; text: string }>();
    const list = (folder: string, rel: string): Node[] => {
      const nodes: Node[] = [];
      for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
        if (!isListed(entry.name)) continue;
        const childRel = rel ? `${rel}/${entry.name}` : entry.name, full = path.join(folder, entry.name);
        if (entry.isDirectory()) {
          const children = list(full, childRel);
          const own = texts.has(`${childRel}/${INDEX}`) ? 1 : 0;
          nodes.push({ path: childRel, name: entry.name, folder: true, children, pages: own + children.reduce((n, c) => n + c.pages, 0) });
        } else if (entry.isFile() && rel) {
          if (isPage(entry.name)) {
            try {
              const { mtimeMs, size } = fs.statSync(full), stamp = `${mtimeMs}/${size}`, known = this.cache.get(childRel);
              const text = known?.stamp === stamp ? known.text : fs.readFileSync(full, "utf8");
              cache.set(childRel, { stamp, text });
              texts.set(childRel, text);
            } catch {
              // Locked while another program saves it: keep what was read last, and look again.
              this.incomplete = true;
              const known = this.cache.get(childRel);
              if (!known) continue;
              cache.set(childRel, { ...known, stamp: "" });
              texts.set(childRel, known.text);
            }
          }
          if (entry.name.toLowerCase() !== INDEX) nodes.push({ path: childRel, name: entry.name, folder: false, children: [], pages: isPage(entry.name) ? 1 : 0 });
        }
      }
      return nodes.sort((a, b) => natural(a.name, b.name));
    };
    const tree = list(this.root, "");
    this.cache = cache;
    return { root: this.root, name: path.basename(this.root), tree, ...linkIndex(texts) };
  }

  read(rel: string): string { return fs.readFileSync(this.resolve(rel), "utf8"); }

  /** Writes beside the page first, so an interrupted save never leaves half a page. */
  write(rel: string, text: string) {
    const file = this.resolve(rel), part = path.join(path.dirname(file), `.${path.basename(file)}.part`);
    fs.writeFileSync(part, text);
    fs.renameSync(part, file);
  }

  setTags(rel: string, tags: string[]) { this.write(rel, writeTags(this.read(rel), tags)); }

  private html(folder: string, title: string, home: boolean) {
    let template = "";
    try { template = fs.readFileSync(path.join(this.root, "_template.html"), "utf8"); } catch { /* a plain page then */ }
    return pageHtml(template, folder.split("/"), title, home, today());
  }

  /** A new topic (`parent` empty) or numbered subtopic. Returns its path. */
  createFolder(parent: string, raw: string): string {
    let name = safeName(raw);
    if (!name) throw new Error("Please enter a name.");
    const title = prettyFolder(name);
    if (parent && name === title) {
      const last = fs.readdirSync(this.resolve(parent)).reduce((n, f) => Math.max(n, Number(/^(\d+) /.exec(f)?.[1] ?? 0)), 0);
      name = `${String(last + 1).padStart(2, "0")} ${name}`;
    }
    const rel = parent ? `${parent}/${name}` : name, folder = this.resolve(rel);
    if (fs.existsSync(folder)) throw new Error(`There is already something named “${name}” here.`);
    fs.mkdirSync(folder);
    this.write(`${rel}/${INDEX}`, this.html(rel, title, true));
    if (!parent) this.write(`${rel}/log.md`, `# Log: ${title}\n\nAppend-only. One line per operation.\n\n## [${today()}] create | topic created\n`);
    return rel;
  }

  createPage(folder: string, raw: string): string {
    const title = raw.trim();
    if (!title) throw new Error("Please enter a title.");
    const stem = slug(title);
    let rel = `${folder}/${stem}.html`;
    for (let n = 2; fs.existsSync(this.resolve(rel)); n++) rel = `${folder}/${stem}-${n}.html`;
    this.write(rel, this.html(folder, title, false));
    return rel;
  }

  rename(rel: string, raw: string): string {
    const old = this.resolve(rel);
    let name = safeName(raw);
    if (!name) throw new Error("Please enter a name.");
    if (fs.statSync(old).isFile() && !path.extname(name)) name += path.extname(old);
    const target = [...rel.split("/").slice(0, -1), name].join("/"), file = this.resolve(target);
    if (file === old) return rel;
    if (fs.existsSync(file) && file.toLowerCase() !== old.toLowerCase()) throw new Error(`There is already something named “${name}” here.`);
    fs.renameSync(old, file);
    return target;
  }

  /** Adds the bundled template, page libraries, agents and skills where missing. Never overwrites. */
  seed(bundled: string, welcome: boolean) {
    fs.mkdirSync(this.root, { recursive: true });
    const hasTopics = fs.readdirSync(this.root, { withFileTypes: true }).some((e) => e.isDirectory() && isListed(e.name));
    const copy = (from: string, to: string) => {
      if (fs.existsSync(to)) return;
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.cpSync(from, to, { recursive: true });
    };
    const copyEach = (from: string, to: string) => { for (const item of fs.readdirSync(from)) copy(path.join(from, item), path.join(to, item)); };
    for (const file of ["CLAUDE.md", "_template.html"]) copy(path.join(bundled, file), path.join(this.root, file));
    copyEach(path.join(bundled, "_assets"), path.join(this.root, "_assets"));
    for (const kind of ["agents", "skills"]) copyEach(path.join(bundled, kind), path.join(this.root, ".claude", kind));
    if (welcome && !hasTopics) for (const item of fs.readdirSync(bundled)) if (item.startsWith("Welcome")) copy(path.join(bundled, item), path.join(this.root, item));
  }
}

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
