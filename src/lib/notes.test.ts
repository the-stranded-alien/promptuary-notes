import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { contentKey, createNote, keep, LIST_KEY, loadContent, loadList, makeBackup, putBack, readBackup, removeNotes, restoreNotes, saveContent, searchNotes, titleOf, unreadable, updateList, whyNotABackup, type DocNode } from "./notes";
import { APP_VERSION, RELEASES } from "./releases";

let store: Map<string, string>, full = false;
beforeEach(() => {
  store = new Map(); full = false;
  globalThis.localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { if (full) throw new Error("quota"); store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
    key: (i: number) => [...store.keys()][i] ?? null,
    get length() { return store.size; }, clear: () => store.clear(),
  } as Storage;
});
const doc = (...lines: string[]): DocNode => ({ type: "doc", content: lines.map((l) => ({ type: "paragraph", content: l ? [{ type: "text", text: l }] : [] })) });
const put = (id: string, title: string, updatedAt: number, body = title) => { saveContent(id, doc(body)); updateList((l) => [...l, { id, title, updatedAt }]); };

describe("notes", () => {
  it("names a note after its first line with text", () => {
    expect(titleOf(doc("", "  Shopping ", "milk"))).toBe("Shopping");
    expect(titleOf(doc(""))).toBe("Untitled");
  });
  it("reads notes saved by 0.1.0, newest first", () => {
    store.set(LIST_KEY, JSON.stringify([{ id: "a", title: "Old", updatedAt: 1 }, { id: "b", title: "New", updatedAt: 2 }]));
    expect(loadList().map((n) => n.id)).toEqual(["b", "a"]);
  });
  it("keeps a note that another tab added", () => {
    put("a", "Mine", 1);
    store.set(LIST_KEY, JSON.stringify([...loadList(), { id: "b", title: "Theirs", updatedAt: 5 }]));
    expect(updateList((l) => l.map((n) => (n.id === "a" ? { ...n, updatedAt: 9 } : n))).list.map((n) => n.id)).toEqual(["a", "b"]);
  });
  it("rebuilds an unreadable list from the notes themselves", () => {
    saveContent("a", doc("Still here"));
    store.set(LIST_KEY, "{broken");
    expect(loadList()).toMatchObject([{ id: "a", title: "Still here" }]);
    expect(store.get(`${LIST_KEY}-unreadable`)).toBe("{broken");
  });
  it("says so when the browser can't save", () => {
    full = true;
    expect(saveContent("a", doc("x"))).toBe(false);
    expect(updateList((l) => l).saved).toBe(false);
  });
  it("keeps a note it can't read before anything is typed over it", () => {
    put("a", "A", 1); store.set(contentKey("a"), "{half a no");
    expect(loadContent("a")).toBeNull();
    saveContent("a", doc("typed over it"));
    expect(unreadable("a")).toBe("{half a no");
    expect(loadList().length).toBe(1);
  });
  it("puts deleted notes back exactly, and leaves the others alone", () => {
    put("a", "A", 1); put("b", "B", 2);
    const before = new Map(store), kept = keep(["a", "b"]);
    removeNotes(["a", "b"]);
    expect(store.get(contentKey("a"))).toBeUndefined(); expect(loadList()).toEqual([]);
    put("c", "Written meanwhile", 3);
    putBack(kept);
    expect(loadList().map((n) => n.id)).toEqual(["c", "b", "a"]);
    expect(store.get(contentKey("a"))).toBe(before.get(contentKey("a")));
  });
  it("undoes a restore: new notes go, changed ones go back", () => {
    put("a", "A", 1); put("b", "B", 5);
    const file = readBackup(makeBackup())!;
    removeNotes(["b"]); saveContent("a", doc("older")); updateList((l) => l.map((n) => ({ ...n, title: "older", updatedAt: 0 })));
    const kept = keep(file.map((n) => n.id));
    expect(restoreNotes(file)).toEqual({ added: 1, updated: 1, saved: true });
    putBack(kept);
    expect(loadList()).toEqual([{ id: "a", title: "older", updatedAt: 0 }]);
    expect(loadContent("a")).toEqual(doc("older")); expect(loadContent("b")).toBeNull();
  });
  it("deletes nothing when the browser refuses to save", () => {
    put("a", "A", 1); full = true;
    expect(removeNotes(["a"]).saved).toBe(false);
    full = false;
    expect(loadContent("a")).toEqual(doc("A")); expect(loadList().length).toBe(1);
  });
  it("says which app a wrong backup is from", () => {
    expect(whyNotABackup('{"app":"Promptuary Todos"}', "x.json")).toContain("a backup from Todos");
    expect(whyNotABackup("nope", "x.json")).toContain("isn’t a Notes backup");
  });
  it("searches without minding accents", () => {
    put("a", "Café in Zürich", 1);
    expect(searchNotes(loadList(), "cafe zurich").length).toBe(1);
  });
  it("searches titles and text, all words", () => {
    put("a", "Trip", 1, "Pack the blue tent"); put("b", "Work", 2, "Blue report");
    expect(searchNotes(loadList(), "BLUE").length).toBe(2);
    expect(searchNotes(loadList(), "tent trip").map((n) => n.id)).toEqual(["a"]);
  });
  it("backs up and restores without losing newer edits", () => {
    put("a", "A", 1); put("b", "B", 2);
    const file = readBackup(makeBackup())!;
    store.delete(contentKey("b")); updateList((l) => l.filter((n) => n.id !== "b").map((n) => ({ ...n, title: "A edited", updatedAt: 10 })));
    expect(restoreNotes(file)).toEqual({ added: 1, updated: 0, saved: true });
    expect(loadList().map((n) => n.title)).toEqual(["A edited", "B"]);
    expect(loadContent("b")).toEqual(doc("B"));
  });
  it("reads a copy of the old site's storage, and refuses anything else", () => {
    put("a", "Old site", 3);
    expect(readBackup(JSON.stringify(Object.fromEntries(store)))).toMatchObject([{ id: "a", title: "Old site", content: { type: "doc" } }]);
    for (const bad of ["nope", "[]", "{}", '{"app":"Todos","tasks":[]}']) expect(readBackup(bad)).toBeNull();
  });
  it("creates a note with its text already saved", () => {
    const n = createNote(doc("Hello"));
    expect(n.title).toBe("Hello"); expect(loadContent(n.id)).toEqual(doc("Hello"));
  });
  it("has release notes for this version", () => {
    expect(APP_VERSION).toBe(RELEASES[0].version);
    for (const r of RELEASES) expect(r.notes.length).toBeLessThanOrEqual(4);
    expect(RELEASES[0].version).toBe(JSON.parse(readFileSync("package.json", "utf8")).version);
  });
});
