import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { LibraryStore } from "../electron/library";
import { graph, label, linkIndex, pageHtml, prettyFolder, readTags, resolveHref, safeName, search, section, slug, writeTags } from "../shared/wiki";

const page = (title: string, body = "", tags = "", keywords = "") =>
  `<html><head><title>${title}</title><meta name="tags" content="${tags}"><meta name="keywords" content="${keywords}"></head><body>${body}</body></html>`;

describe("names", () => {
  it("makes file names", () => {
    expect(slug("Agent Loop & Tools!")).toBe("agent-loop-tools");
    expect(prettyFolder("01 Getting Started")).toBe("Getting Started");
    expect(safeName("../a/b")).toBe("a b");
    expect(safeName(" .. ")).toBeNull();
    expect(safeName("What is it?.")).toBe("What is it");
    expect(safeName("con")).toBe("con page");   // Windows reserves these names
    expect(safeName("Contents")).toBe("Contents");
  });
});

describe("tags", () => {
  it("reads and writes the head's meta tag only", () => {
    const html = "<!doctype html><html><head><title>T</title></head><body>x</body></html>";
    const tagged = writeTags(html, ["Claude Code", "math", "math"]);
    expect(readTags(tagged)).toEqual(["claude-code", "math"]);
    expect(readTags(writeTags(tagged, ["physics"]))).toEqual(["physics"]);
    expect(readTags(writeTags(tagged, []))).toEqual([]);
    expect(readTags('<head></head><body><meta name="tags" content="x"></body>')).toEqual([]);
    expect(section(["exams", "math"])).toBe("Math");
    expect(section(["exams"])).toBe("Certifications");
  });
});

describe("links", () => {
  const index = linkIndex(new Map([
    ["Algebra/index.html", page("Algebra", `<a href="01%20Groups/index.html">G</a> [[Lagrange's theorem]]`, "math")],
    ["Algebra/01 Groups/index.html", page("Groups · Algebra")],
    ["Algebra/01 Groups/lagrange.html", page("Lagrange's theorem · Groups · Algebra", String.raw`\[[a, b]\] <a href="../index.html#x">up</a> <a href="https://example.com">w</a>`, "", "coset")],
  ]));
  it("resolves links both ways", () => {
    expect(index.out["Algebra/index.html"]).toEqual(["Algebra/01 Groups/index.html", "Algebra/01 Groups/lagrange.html"]);
    expect(index.back["Algebra/01 Groups/lagrange.html"]).toEqual(["Algebra/index.html"]);
    expect(index.out["Algebra/01 Groups/lagrange.html"]).toEqual(["Algebra/index.html"]);
    expect(resolveHref("../../../x.html", "A/b.html", () => true)).toBeNull();
    expect(graph(index).links).toHaveLength(3);
  });
  it("searches words and tags", () => {
    expect(search(index.pages, "coset").map((p) => p.path)).toEqual(["Algebra/01 Groups/lagrange.html"]);
    expect(search(index.pages, "@mat").map((p) => p.path)).toEqual(["Algebra/index.html"]);
    expect(search(index.pages, "@mat coset")).toEqual([]);
  });
  it("shortens sidebar labels", () => {
    expect(label({ path: "Algebra/01 Groups/lagrange.html", name: "lagrange.html", folder: false }, index.pages)).toBe("Lagrange's theorem");
  });
  it("escapes titles in new pages", () => {
    const html = pageHtml("<head><title>x</title></head>", ["Algebra", "01 Groups"], "Cost $& <b>", false, "2026-12-25");
    expect(html).toContain("<title>Cost $&amp; &lt;b&gt;</title>");
    expect(html).toContain('<a href="../index.html">Algebra</a><span>›</span><a href="index.html">Groups</a>');
  });
});

describe("the library on disk", () => {
  let dir: string, store: LibraryStore;
  beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), "wiki-")); store = new LibraryStore(path.join(dir, "library")); fs.mkdirSync(store.root); });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  it("creates, lists and renames", () => {
    expect(store.createFolder("", "Set Theory")).toBe("Set Theory");
    expect(store.createFolder("Set Theory", "Cardinals")).toBe("Set Theory/01 Cardinals");
    expect(store.createFolder("Set Theory", "Ordinals")).toBe("Set Theory/02 Ordinals");
    expect(store.createPage("Set Theory/01 Cardinals", "Cantor's theorem")).toBe("Set Theory/01 Cardinals/cantor-s-theorem.html");
    expect(store.createPage("Set Theory/01 Cardinals", "Cantor's theorem")).toBe("Set Theory/01 Cardinals/cantor-s-theorem-2.html");
    expect(() => store.createFolder("", "Set Theory")).toThrow(/already/);
    const lib = store.load();
    expect(lib.tree.map((n) => n.name)).toEqual(["Set Theory"]);
    expect(lib.tree[0].pages).toBe(5);
    expect(store.rename("Set Theory/01 Cardinals/cantor-s-theorem-2.html", "diagonal")).toBe("Set Theory/01 Cardinals/diagonal.html");
  });
  it("stays inside the library", () => {
    fs.writeFileSync(path.join(dir, "secret.txt"), "x");
    for (const bad of ["../secret.txt", "a/../../secret.txt", "", path.join(dir, "secret.txt")]) expect(() => store.read(bad)).toThrow();
    fs.symlinkSync(dir, path.join(store.root, "out"), "junction");
    expect(() => store.read("out/secret.txt")).toThrow();
  });
});
