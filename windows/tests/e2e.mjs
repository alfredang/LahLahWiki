// Drives the real app: `node tests/e2e.mjs` runs the build in this folder, and
// `node tests/e2e.mjs "<path to LahLah Wiki.exe>"` the installed one.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { _electron } from "playwright-core";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "lahlah-wiki-"));
const library = path.join(tmp, "Library"), shots = process.env.SHOTS ?? path.join(root, "shots");
fs.mkdirSync(shots, { recursive: true });
fs.mkdirSync(library);
// Stands in for Claude Code: writes the first line it is given to a file in the folder it runs in.
const agents = path.join(tmp, "agents");
fs.mkdirSync(agents);
fs.writeFileSync(path.join(agents, "claude.cmd"), "@echo off\r\necho Ready\r\nset /p line=\r\n>agent.txt echo %line%\r\n");
fs.writeFileSync(path.join(agents, "claude"), '#!/bin/sh\necho Ready\nread -r line\necho "$line" > agent.txt\n', { mode: 0o755 });

const exe = process.argv[2];
const { default: electronPath } = exe ? { default: exe } : await import("electron");
const app = await _electron.launch({
  executablePath: electronPath, args: exe ? [] : [root], timeout: 90_000,
  env: { ...process.env, LAHLAH_WIKI_USER_DATA: path.join(tmp, "data"), LAHLAH_WIKI_LIBRARY: library, LAHLAH_WIKI_AGENTS: agents, ZDOTDIR: tmp },
});
const win = await app.firstWindow();
win.setDefaultTimeout(30_000);
const problems = [];
win.on("pageerror", (e) => problems.push(String(e)));
const step = async (name, work) => { await work(); console.log("ok", name); };
const shot = (name) => win.screenshot({ path: path.join(shots, `${name}.png`) });
const until = async (what, check) => { for (let i = 0; i < 100; i++) { if (await check()) return; await new Promise((r) => setTimeout(r, 200)); } throw new Error(`Timed out: ${what}`); };
const page = win.frameLocator("#page");
const inPage = async (fn, arg) => (await (await win.$("#page")).contentFrame()).evaluate(fn, arg);

try {
  await step("seeds a new library", async () => {
    await win.waitForSelector("body[data-ready]");
    for (const f of ["CLAUDE.md", "_template.html", "_assets/katex/katex.min.js", ".claude/agents", ".claude/skills/new-page/SKILL.md", "Welcome to LahLah Wiki/index.html"])
      assert.ok(fs.existsSync(path.join(library, f)), f);
    await shot("1-home");
  });
  await step("opens a topic and follows its links", async () => {
    await win.locator("#tree .name", { hasText: "Welcome to LahLah Wiki" }).click();
    await page.locator("h1", { hasText: "Welcome to LahLah Wiki" }).waitFor();
    await page.locator("a", { hasText: "What is an LLM wiki?" }).click();
    await page.locator("h1", { hasText: "What is an LLM wiki?" }).waitFor();
    await win.locator("#title", { hasText: "What is an LLM wiki?" }).waitFor();
    await shot("2-page");
    await win.getByRole("button", { name: "Back", exact: true }).click();
    await page.locator("h1", { hasText: "Welcome to LahLah Wiki" }).waitFor();
  });
  await step("creates a topic and a page", async () => {
    for (const [item, name] of [["New topic", "Group Theory"], ["New page here", "Lagrange's theorem"]]) {
      await win.getByRole("button", { name: "New", exact: true }).click();
      await win.getByRole("menuitem", { name: item }).click();
      await win.locator("dialog input").fill(name);
      await win.getByRole("button", { name: "Create" }).click();
      await page.locator("h1", { hasText: name }).waitFor();
    }
    assert.ok(fs.existsSync(path.join(library, "Group Theory", "lagrange-s-theorem.html")));
  });
  await step("edits a page: maths, wikilinks and tags", async () => {
    await win.getByRole("button", { name: "Edit", exact: true }).click();
    const source = win.locator("#editor"), text = await source.inputValue();
    await source.fill(text.replace("<li>…</li>", String.raw`<li id="maths">\(|G| = [G:H]\,|H|\)</li><li>See [[Welcome to LahLah Wiki|the welcome topic]] and [[Nowhere]].</li>`));
    await win.getByRole("button", { name: "Save" }).click();
    await page.locator("#maths .katex").first().waitFor();
    assert.equal(await page.locator("a.wikilink", { hasText: "the welcome topic" }).count(), 1);
    assert.equal(await page.locator(".unresolved", { hasText: "Nowhere" }).count(), 1);
    await win.getByRole("button", { name: "Add tags" }).click();
    await win.locator("dialog input").fill("Math, group theory");
    await win.locator("dialog").getByRole("button", { name: "Save" }).click();
    await win.locator("#tags .tag", { hasText: "group-theory" }).waitFor();
    await win.locator("#related", { hasText: "Welcome to LahLah Wiki" }).waitFor();
    await shot("3-maths");
  });
  await step("shows a page another program rewrote", async () => {
    const file = path.join(library, "Group Theory", "lagrange-s-theorem.html");
    fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace("This page is a stub.", "Written by the agent."));
    await page.locator("text=Written by the agent.").waitFor();
  });
  await step("keeps an unsaved draft when the file changes", async () => {
    await win.getByRole("button", { name: "Edit", exact: true }).click();
    await win.locator("#editor").pressSequentially("DRAFT");
    fs.writeFileSync(path.join(library, "Group Theory", "note.md"), "# A note\n\nSee **this**.\n");
    await win.waitForTimeout(1200);
    assert.match(await win.locator("#editor").inputValue(), /^DRAFT/);
    await win.getByRole("button", { name: "Cancel" }).click();
    await win.getByRole("button", { name: "Discard" }).click();
    await page.locator("text=Written by the agent.").waitFor();
  });
  await step("shows Markdown", async () => {
    await win.locator("#tree .name", { hasText: "note.md" }).click();
    await page.locator("strong", { hasText: "this" }).waitFor();
  });
  await step("searches words and tags", async () => {
    await win.locator("#search").fill("@group");
    await win.locator(".row.result", { hasText: "Lagrange" }).waitFor();
    await win.locator("#search").fill("");
  });
  await step("draws the graph", async () => {
    await win.getByRole("button", { name: "Graph" }).click();
    await page.locator("canvas").first().waitFor();
    await win.waitForTimeout(3000);
    await shot("4-graph");
    await win.getByRole("button", { name: "Back", exact: true }).click();
  });
  await step("keeps pages in their sandbox", async () => {
    fs.writeFileSync(path.join(library, "Group Theory", "hostile.html"), "<title>Hostile</title><h1>Hostile</h1>");
    fs.writeFileSync(path.join(tmp, "secret.txt"), "secret");
    await win.locator("#tree .name", { hasText: "Hostile" }).click();
    await page.locator("h1", { hasText: "Hostile" }).waitFor();
    await win.waitForTimeout(1500);   // the app reloads the page once for the write above
    const result = await inPage(async () => {
      const tries = {};
      const attempt = async (name, fn) => { try { tries[name] = await fn(); } catch { tries[name] = "blocked"; } };
      await attempt("bridge", () => typeof window.wiki);
      await attempt("parent", () => String(parent.document.title));
      await attempt("network", async () => (await fetch("https://example.com", { mode: "no-cors" })).type);
      await attempt("outside", async () => (await fetch("/..%2f..%2fsecret.txt")).status);
      return tries;
    });
    assert.deepEqual(result, { bridge: "undefined", parent: "blocked", network: "blocked", outside: 404});
    // A page that tries to leave the library, as a location change and as a form.
    for (const leave of [() => { location.href = "https://example.com/"; }, () => { const f = document.createElement("form"); f.action = "https://example.com/"; document.body.append(f); f.submit(); }]) {
      await inPage(leave).catch(() => {});
      await win.waitForTimeout(1000);
      // Blocked: the page stays, or Chromium's own "blocked" page takes its place. Never the site.
      assert.match(await inPage(() => location.host), /^(library|chromewebdata)$/);
      await win.locator("#tree .name", { hasText: "Lagrange" }).click();   // the app carries on
      await page.locator("h1", { hasText: "Lagrange" }).waitFor();
      await win.locator("#tree .name", { hasText: "Hostile" }).click();
      await page.locator("h1", { hasText: "Hostile" }).waitFor();
    }
  });
  await step("runs Claude Code in a real terminal in the library", async () => {
    assert.deepEqual(await win.getByRole("tab").allTextContents(), ["Codex", "Claude Code"]);
    await win.getByRole("button", { name: "Start Claude Code" }).click();
    await win.locator(".xterm-helper-textarea").waitFor({ state: "attached" });
    await win.waitForTimeout(3000);
    await win.locator(".xterm-helper-textarea").pressSequentially("made");
    await win.keyboard.press("Enter");
    await until("the agent writes a file in the library", () => fs.existsSync(path.join(library, "agent.txt")) && fs.readFileSync(path.join(library, "agent.txt"), "utf8").trim() === "made");
    await shot("5-assistant");
    await win.getByRole("button", { name: "Collapse the AI assistant" }).click();
    assert.equal(await win.locator("#agents").isVisible(), false);
    await win.getByRole("button", { name: "AI assistant", exact: true }).click();
    await win.locator("#agents").waitFor();
  });
  await step("has Privacy and Terms", async () => {
    await win.getByRole("button", { name: "About" }).click();
    for (const name of ["Privacy Policy", "Terms of Use"]) await win.getByRole("button", { name }).waitFor();
    await shot("6-about");
    await win.getByRole("button", { name: "Close" }).click();
  });
  await step("shows a page every time editing ends", async () => {
    await win.locator("#tree .name", { hasText: "Lagrange" }).click();
    for (let i = 0; i < 6; i++) {
      await win.getByRole("button", { name: "Edit", exact: true }).click();
      await win.locator("#editor").press("End");
      await win.locator("#editor").pressSequentially(" ");
      await win.getByRole("button", { name: "Save" }).click();
      await page.locator("h1", { hasText: "Lagrange" }).waitFor();
    }
  });
  assert.deepEqual(problems, []);
  console.log("all passed");
} catch (e) {
  await shot("failure").catch(() => {});
  console.error(e);
  process.exitCode = 1;
} finally {
  await app.close().catch(() => {});
  fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
}
