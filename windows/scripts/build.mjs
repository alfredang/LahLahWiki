// Bundles the window (dist/), the Electron main process and the preload bridge (app-dist/).
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const at = (...p) => path.join(root, ...p);
for (const dir of ["dist", "app-dist"]) fs.rmSync(at(dir), { recursive: true, force: true });

// The page scripts, the graph and the library template come from the Swift app's sources.
execFileSync(process.platform === "win32" ? "python" : "python3", [at("..", "scripts", "export_web.py")], { stdio: "inherit" });

const common = { bundle: true, legalComments: "none", logLevel: "info", minify: false };
await build({ ...common, entryPoints: [at("src", "app.ts")], outfile: at("dist", "app.js"), format: "iife", platform: "browser", target: "chrome140", loader: { ".ttf": "file" } });
fs.copyFileSync(at("src", "index.html"), at("dist", "index.html"));
fs.copyFileSync(at("resources", "icon-256.png"), at("dist", "icon.png"));

const node = { ...common, platform: "node", target: "node22", external: ["electron", "node-pty"] };
// electron-updater still calls require(); an ESM file gets one made for it.
const banner = { js: 'import { createRequire as __createRequire } from "node:module"; const require = __createRequire(import.meta.url);' };
await build({ ...node, banner, entryPoints: [at("electron", "main.ts")], outfile: at("app-dist", "main.mjs"), format: "esm" });
await build({ ...node, entryPoints: [at("electron", "preload.ts")], outfile: at("app-dist", "preload.cjs"), format: "cjs" });
fs.copyFileSync(at("resources", "icon.ico"), at("app-dist", "icon.ico"));
