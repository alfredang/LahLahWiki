// Packs the PNGs from ../scripts/icon/make_icon.swift into resources/icon.ico. The results are
// committed; run it only when the icon changes.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "resources");
const sizes = [16, 24, 32, 48, 64, 128, 256];
const images = sizes.map((s) => fs.readFileSync(path.join(out, "icons", `${s}.png`)));
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
sizes.forEach((s, i) => {
  const at = 6 + 16 * i;
  header.writeUInt8(s % 256, at);
  header.writeUInt8(s % 256, at + 1);
  header.writeUInt16LE(1, at + 4);
  header.writeUInt16LE(32, at + 6);
  header.writeUInt32LE(images[i].length, at + 8);
  header.writeUInt32LE(offset, at + 12);
  offset += images[i].length;
});
fs.writeFileSync(path.join(out, "icon.ico"), Buffer.concat([header, ...images]));
fs.copyFileSync(path.join(out, "icons", "256.png"), path.join(out, "icon-256.png"));
console.log("icon.ico and icon-256.png written");
