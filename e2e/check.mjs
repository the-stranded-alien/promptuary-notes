// Real-Chrome check of the production build: npm run build && npm run check
// Serves out/ itself. Covers behaviour, saved data, axe, icons and overflow.
import { chromium } from "playwright-core";
import { createServer } from "node:http";
import { readFileSync, existsSync, mkdirSync } from "node:fs";
import { extname, join, resolve } from "node:path";

const OUT = resolve(process.argv[2] || "e2e/out");
mkdirSync(OUT, { recursive: true });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
const server = createServer((req, res) => {
  let p = join("out", decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (p.endsWith("/")) p += "index.html";
  if (!existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": TYPES[extname(p)] ?? "text/plain" }); res.end(readFileSync(p));
}).listen(0);
await new Promise((r) => server.on("listening", r));
const BASE = `http://localhost:${server.address().port}/`;
const AXE = readFileSync("node_modules/axe-core/axe.min.js", "utf8");
const browser = await chromium.launch({ channel: "chrome" });
const problems = [];
const ok = (cond, name) => { console.log(`${cond ? "✔" : "✘"} ${name}`); if (!cond) problems.push(name); };

async function open({ width = 1280, height = 820, storage = {} } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce" });
  await ctx.addInitScript((s) => { if (!sessionStorage.seeded) { sessionStorage.seeded = 1; for (const k in s) localStorage.setItem(k, s[k]); } }, storage);
  const page = await ctx.newPage();
  page.setDefaultTimeout(6000);
  page.on("pageerror", (e) => problems.push(`page error: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") problems.push(`console: ${m.text()}`); });
  page.on("request", (r) => { if (!r.url().startsWith(BASE) && !/^(data|blob):/.test(r.url())) problems.push(`outside request: ${r.url()}`); });
  await page.goto(BASE);
  await page.getByRole("button", { name: "Settings" }).waitFor();
  return page;
}

const now = Date.now();
const p = (text, marks) => ({ type: "paragraph", content: [{ type: "text", text, ...(marks && { marks }) }] });
const RICH = { type: "doc", content: [
  { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Trip to the coast" }] },
  p("Leave early and take the slow road."),
  { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "To pack" }] },
  { type: "taskList", content: [true, false].map((checked, i) => ({ type: "taskItem", attrs: { checked }, content: [p(["Blue tent", "Torch"][i])] })) },
  { type: "bulletList", content: [{ type: "listItem", content: [p("Bread")] }] },
  { type: "blockquote", content: [p("Quiet roads, long lunches.")] },
  { type: "paragraph", content: [{ type: "text", text: "Marked", marks: [{ type: "highlight" }] }, { type: "text", text: " and " }, { type: "text", text: "code", marks: [{ type: "code" }] }, { type: "text", text: " and " }, { type: "text", text: "a link", marks: [{ type: "link", attrs: { href: "https://example.com" } }] }] },
  { type: "horizontalRule" },
  { type: "codeBlock", attrs: { language: "javascript" }, content: [{ type: "text", text: "// miles to go\nconst miles = 120;\nfunction go() { return \"now\"; }" }] },
] };
// Exactly what version 0.1.0 saved
const OLD = {
  "notes-list": JSON.stringify([
    { id: "a", title: "Trip to the coast", updatedAt: now - 1000 },
    { id: "b", title: "A much longer note title that has to be cut off somewhere sensible", updatedAt: now - 864e5 },
    { id: "c", title: "Untitled", updatedAt: now - 9e9 },
  ]),
  "notes-content-a": JSON.stringify(RICH),
  "notes-content-b": JSON.stringify({ type: "doc", content: [p("Second note body")] }),
};
const text = (page) => page.getByRole("textbox", { name: "Note", exact: true });
const row = (page, name) => page.getByRole("navigation", { name: "Notes" }).getByRole("button", { name });
const stored = (page, id) => page.evaluate((k) => localStorage.getItem(k), `notes-content-${id}`);

async function looks(width, height, theme, contrast) {
  const tag = `${width}-${theme}${contrast ? "-hc" : ""}`;
  const page = await open({ width, height, storage: { ...OLD, "tt-theme": theme, ...(contrast && { "notes-contrast": "high" }) } });
  const audit = async (state) => {
    await page.waitForTimeout(80);
    await page.addScriptTag({ content: AXE });
    const found = await page.evaluate(async () => (await window.axe.run(document)).violations.map((v) => `${v.id} ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3)}`));
    for (const v of found) problems.push(`${tag} ${state}: axe ${v}`);
    const other = await page.evaluate(() => {
      const out = [];
      if (document.documentElement.scrollWidth > innerWidth) out.push("horizontal scroll from " + [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.className).slice(0, 4));
      for (const el of document.querySelectorAll(".ip svg *")) { const c = getComputedStyle(el); if (/rgb\(10, 11, [1-4]\)/.test(c.fill + c.stroke)) out.push(`unmapped icon ${el.closest(".ip").className}`); }
      return [...new Set(out)];
    });
    for (const v of other) problems.push(`${tag} ${state}: ${v}`);
    await page.screenshot({ path: `${OUT}/${tag}-${state}.png`, fullPage: true });
  };
  await text(page).waitFor();
  await audit("editor");
  await page.getByRole("button", { name: "Link", exact: true }).click();
  await audit("link");
  await page.keyboard.press("Escape");
  if (width <= 760) { await page.getByRole("button", { name: "Show notes" }).click(); await audit("list"); }
  await page.getByRole("button", { name: /^Delete “Untitled”/ }).click();
  await audit("toast");
  await page.getByRole("button", { name: "Settings" }).click();
  await audit("settings");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /^Delete “Trip/ }).click();
  await page.getByRole("button", { name: /^Delete “A much/ }).click();
  if (width <= 760) await page.getByRole("button", { name: "Hide notes" }).click();
  await audit("empty");
  await page.context().close();
}

async function data() {
  const page = await open({ storage: OLD });
  ok(await text(page).getByRole("heading", { name: "Trip to the coast" }).count() === 1 && await row(page, /^Trip/).getAttribute("aria-current") === "true", "notes from 0.1.0 open, newest first");
  ok(await text(page).getByRole("checkbox").first().isChecked(), "their checked tasks are still checked");
  await page.waitForTimeout(600);
  ok(await stored(page, "a") === OLD["notes-content-a"], "opening a note doesn't rewrite it");
  await row(page, /^A much/).click();
  await page.waitForTimeout(600);
  ok(await stored(page, "b") === OLD["notes-content-b"], "nor does switching to one");

  await text(page).click(); await page.keyboard.press("End"); await page.keyboard.type(" plus last words");
  await row(page, /^Trip/).click();
  ok((await stored(page, "b")).includes("plus last words"), "typing is saved when you switch notes straight away");
  await page.keyboard.press("ControlOrMeta+z");
  ok(await text(page).getByRole("heading", { name: "Trip to the coast" }).count() === 1, "Undo can't bring in another note's text");
  await row(page, /^Second/).click();
  await text(page).click(); await page.keyboard.press("ControlOrMeta+a"); await page.keyboard.press("ArrowRight"); await page.keyboard.type(" and more");
  await page.reload();
  await text(page).waitFor();
  ok((await stored(page, "b")).includes("and more"), "and when you leave the page straight away");

  await page.getByRole("searchbox", { name: "Search notes" }).fill("torch");
  ok(await page.locator(".note").count() === 1 && await row(page, /^Trip/).count() === 1, "search finds text inside a note");
  await page.keyboard.press("Escape");
  const before = await stored(page, "a");
  await page.getByRole("button", { name: "Delete “Trip to the coast”" }).click();
  ok(await page.locator(".note").count() === 2 && await stored(page, "a") === null, "delete removes the note");
  await page.getByRole("button", { name: "Undo", exact: true }).last().click();
  ok(await page.locator(".note").count() === 3 && await stored(page, "a") === before, "Undo brings it back whole");

  await page.getByRole("button", { name: "Settings" }).click();
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Back up" }).click()]);
  const path = await file.path();
  const fresh = await open({ storage: { "notes-list": "[]" } });
  ok(await fresh.getByText("No notes yet", { exact: true }).count() === 1, "an emptied list stays empty");
  await fresh.getByRole("button", { name: "Settings" }).click();
  await fresh.locator("input[type=file]").setInputFiles(path);
  await fresh.getByText("Restored: 3 added.").waitFor();
  ok(await stored(fresh, "a") === before, "a backup restores in another browser");
  await fresh.locator("input[type=file]").setInputFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from("{}") });
  ok(await fresh.getByText(/isn’t a Notes backup/).count() === 1, "a file that isn't a backup changes nothing");
  await fresh.context().close();
  await page.keyboard.press("Escape");
  ok(await page.getByRole("dialog").count() === 0 && await page.evaluate(() => document.activeElement?.getAttribute("aria-label")) === "Settings", "Escape closes Settings and focus returns");
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await page.getByRole("button", { name: "High contrast" }).click();

  // A second tab on the same notes
  const other = await page.context().newPage();
  await other.goto(BASE);
  await other.getByRole("button", { name: "New note" }).first().click();
  await other.keyboard.type("From the other tab");
  await row(page, /^From the other tab/).waitFor();
  ok(await page.locator(".note").count() === 4, "a note from another tab shows up here");
  await page.reload(); await text(page).waitFor();
  ok(await page.evaluate(() => document.documentElement.className) === "dark high-contrast", "dark and high contrast survive a reload");
  await page.context().close();

  const bad = await open({ storage: { ...OLD, "notes-list": "{broken" } });
  ok(await bad.locator(".note").count() === 2 && await bad.evaluate(() => localStorage.getItem("notes-list-unreadable")) === "{broken", "an unreadable list is rebuilt from the notes, and kept aside");
  await bad.context().close();
}

async function writing() {
  const page = await open();
  ok(await text(page).getByRole("heading", { name: "Welcome to Notes" }).count() === 1, "a first visit gets a welcome note");
  await page.keyboard.press("Alt+n");
  await page.keyboard.type("# Shopping");
  await page.keyboard.press("Enter");
  await page.keyboard.type("[ ] milk");
  await row(page, /^Shopping/).waitFor();
  ok(await text(page).getByRole("heading", { name: "Shopping" }).count() === 1 && await text(page).getByRole("checkbox", { name: "To do: milk" }).count() === 1, "Alt+N, # and [ ] work, and the first line names the note");
  await page.keyboard.press("Enter"); await page.keyboard.press("Enter");
  await page.getByRole("button", { name: /^Bold/ }).click();
  await page.keyboard.type("strong");
  ok(await text(page).locator("strong").textContent() === "strong" && await page.getByRole("button", { name: /^Bold/ }).getAttribute("aria-pressed") === "true", "Bold works and shows as on");
  await page.getByRole("button", { name: /^Bold/ }).click();
  const link = async (url) => { await page.getByRole("button", { name: "Link", exact: true }).click(); await page.getByRole("textbox", { name: "Link address" }).fill(url); await page.keyboard.press("Enter"); };
  await link("promptuary.in");
  ok(await text(page).locator('a[href="https://promptuary.in"]').count() === 1, "a link without https:// gets it");
  await page.keyboard.press("End"); await page.keyboard.press("Enter"); await page.keyboard.type("x");
  await link("javascript:alert(1)");
  ok(await text(page).locator('a[href^="javascript"]').count() === 0, "an unsafe link is refused");
  await page.getByRole("button", { name: "H1 heading" }).focus();
  await page.keyboard.press("ArrowRight");
  ok(await page.evaluate(() => document.activeElement.getAttribute("aria-label")) === "H2 heading", "arrow keys move along the toolbar");
  await page.keyboard.press("Alt+s");
  await page.waitForTimeout(100);
  ok(await page.evaluate(() => document.activeElement.getAttribute("aria-label")) === "Search notes", "Alt+S goes to search");
  await page.context().close();

  const phone = await open({ width: 390, height: 844, storage: OLD });
  await phone.getByRole("button", { name: "Show notes" }).click();
  await row(phone, /^A much/).click();
  ok(await text(phone).getByText("Second note body").isVisible() && await phone.locator(".sidebar").count() === 0, "on a phone, choosing a note opens it full width");
  await phone.context().close();
}

const jobs = [["data", data], ["writing", writing]];
for (const [w, h] of [[1280, 820], [390, 844], [900, 700], [320, 640]])
  for (const theme of ["light", "dark"]) for (const hc of [false, true]) if (w === 1280 || w === 390 || !hc) jobs.push([`${w}-${theme}${hc ? "-hc" : ""}`, () => looks(w, h, theme, hc)]);
// Five at a time: more than that starves the pages and waits time out
await Promise.all(Array.from({ length: 5 }, async () => {
  for (let job; (job = jobs.shift());) await job[1]().catch((e) => problems.push(`${job[0]}: ${e.stack.slice(0, 700)}`));
}));
await browser.close(); server.close();
console.log(problems.length ? `\n${[...new Set(problems)].join("\n")}\n\n${problems.length} problem(s)` : "\nALL CHECKS PASSED");
process.exitCode = problems.length ? 1 : 0;
