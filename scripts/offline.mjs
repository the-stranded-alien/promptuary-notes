// Runs after `next build`: writes out/sw.js with the list of files to keep offline.
// The cache name holds a hash of every file, so each deploy gets a new cache.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const files = readdirSync("out", { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile()).map((f) => `${f.parentPath}/${f.name}`.replace(/^out\//, "/"))
  .filter((f) => /^\/(index\.html|manifest\.webmanifest|favicon\.svg|icon-192\.png|_next\/static\/.+)$/.test(f)).sort();
if (!files.includes("/index.html")) throw new Error("out/index.html is missing. Run next build first.");
const hash = createHash("sha256");
for (const f of files) hash.update(f).update(readFileSync(`out${f}`));
const id = hash.digest("hex").slice(0, 12);
const worker = readFileSync("src/sw.js", "utf8").replace("__BUILD_ID__", id).replace('["__FILES__"]', JSON.stringify(files.map((f) => (f === "/index.html" ? "/" : f))));
if (/__BUILD_ID__|__FILES__/.test(worker)) throw new Error("src/sw.js has changed: its placeholders weren't filled in.");
writeFileSync("out/sw.js", worker);
const kb = files.reduce((n, f) => n + readFileSync(`out${f}`).length, 0) / 1024;
console.log(`Offline copy ${id}: ${files.length} files, ${Math.round(kb)} KB`);
