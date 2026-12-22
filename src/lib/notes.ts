// Where notes live: localStorage, on this device only. Key names are the ones
// version 0.1.0 used, so notes written then keep working.
import { nanoid } from "nanoid";

export interface NoteMeta { id: string; title: string; updatedAt: number }
export interface DocNode { type: string; text?: string; content?: DocNode[]; [key: string]: unknown }
export interface FullNote extends NoteMeta { content: DocNode | null }

export const LIST_KEY = "notes-list";
export const contentKey = (id: string) => `notes-content-${id}`;
const CONTENT_PREFIX = "notes-content-";
export const APP = "Promptuary Notes";

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isDoc = (v: unknown): v is DocNode => isObject(v) && v.type === "doc" && (v.content === undefined || Array.isArray(v.content));
const isMeta = (v: unknown): v is NoteMeta => isObject(v) && typeof v.id === "string" && v.id !== "";
const cleanMeta = (m: NoteMeta): NoteMeta => ({
  id: m.id,
  title: typeof m.title === "string" && m.title ? m.title.slice(0, 200) : "Untitled",
  updatedAt: Number.isFinite(m.updatedAt) ? m.updatedAt : 0,
});
const byNewest = (a: NoteMeta, b: NoteMeta) => b.updatedAt - a.updatedAt;

/** All the text in a document, one line per block. */
export function plainText(node: DocNode | null): string {
  if (!node) return "";
  if (node.type === "text") return node.text ?? "";
  if (node.type === "hardBreak") return "\n";
  const inner = (node.content ?? []).map(plainText);
  const blocks = (node.content ?? []).some((c) => c.type !== "text" && c.type !== "hardBreak");
  return inner.join(blocks ? "\n" : "");
}

/** The first line with something on it. */
export function titleOf(doc: DocNode | null): string {
  return plainText(doc).split("\n").map((l) => l.trim()).find(Boolean)?.slice(0, 80) ?? "Untitled";
}

export function loadContent(id: string): DocNode | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(contentKey(id)) ?? "null");
    return isDoc(value) ? value : null;
  } catch { return null; }
}

/** False when the browser refused (storage full or blocked). */
export function saveContent(id: string, doc: DocNode): boolean {
  try { localStorage.setItem(contentKey(id), JSON.stringify(doc)); return true; } catch { return false; }
}

const contentIds = () => {
  const ids: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith(CONTENT_PREFIX)) ids.push(key.slice(CONTENT_PREFIX.length));
  }
  return ids;
};

/** The list of notes, newest first. If the list itself is unreadable, it is kept aside and rebuilt from the notes. */
export function loadList(): NoteMeta[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(LIST_KEY);
    if (raw === null) return [];
    const value: unknown = JSON.parse(raw);
    if (Array.isArray(value)) return value.filter(isMeta).map(cleanMeta).sort(byNewest);
  } catch { /* fall through */ }
  if (raw === null) return [];
  try {
    localStorage.setItem(`${LIST_KEY}-unreadable`, raw);
    const list = contentIds().map((id) => ({ id, title: titleOf(loadContent(id)), updatedAt: Date.now() }));
    localStorage.setItem(LIST_KEY, JSON.stringify(list));
    return list;
  } catch { return []; }
}

/** Change the saved list. Always starts from what is stored, so another tab's notes are never dropped. */
export function updateList(change: (list: NoteMeta[]) => NoteMeta[]): { list: NoteMeta[]; saved: boolean } {
  const list = change(loadList()).sort(byNewest);
  try { localStorage.setItem(LIST_KEY, JSON.stringify(list)); return { list, saved: true }; } catch { return { list, saved: false }; }
}

const text = (t: string): DocNode => ({ type: "text", text: t });
export const WELCOME: DocNode = {
  type: "doc",
  content: [
    { type: "heading", attrs: { level: 1 }, content: [text("Welcome to Notes")] },
    { type: "paragraph", content: [text("Start typing. Everything saves on this device as you go, and the first line becomes the note’s name.")] },
    { type: "taskList", content: [
      { type: "taskItem", attrs: { checked: true }, content: [{ type: "paragraph", content: [text("Open Notes")] }] },
      { type: "taskItem", attrs: { checked: false }, content: [{ type: "paragraph", content: [text("Write your first note")] }] },
      { type: "taskItem", attrs: { checked: false }, content: [{ type: "paragraph", content: [text("Back up your notes in Settings")] }] },
    ] },
  ],
};

export function createNote(doc?: DocNode): NoteMeta {
  const note = { id: nanoid(), title: titleOf(doc ?? null), updatedAt: Date.now() };
  if (doc) saveContent(note.id, doc);
  return note;
}

export function searchNotes(list: NoteMeta[], query: string): NoteMeta[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return list;
  return list.filter((n) => {
    const hay = `${n.title}\n${plainText(loadContent(n.id))}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

/* ---- Backup ---- */

export function makeBackup(now = new Date()): string {
  const notes: FullNote[] = loadList().map((n) => ({ ...n, content: loadContent(n.id) }));
  return JSON.stringify({ app: APP, version: 1, exportedAt: now.toISOString(), notes }, null, 2);
}

/** Notes from a backup file, or from a copy of the browser storage of the old notes.guptasahil.in site. */
export function readBackup(raw: string): FullNote[] | null {
  let data: unknown;
  try { data = JSON.parse(raw); } catch { return null; }
  if (!isObject(data)) return null;
  if (data.app === APP && Array.isArray(data.notes))
    return data.notes.filter(isMeta).map((n) => ({ ...cleanMeta(n), content: isDoc((n as FullNote).content) ? (n as FullNote).content : null }));
  if (typeof data[LIST_KEY] === "string") {
    try {
      const list: unknown = JSON.parse(data[LIST_KEY]);
      if (!Array.isArray(list)) return null;
      const stored = data;
      return list.filter(isMeta).map((n) => {
        const doc: unknown = JSON.parse(typeof stored[contentKey(n.id)] === "string" ? (stored[contentKey(n.id)] as string) : "null");
        return { ...cleanMeta(n), content: isDoc(doc) ? doc : null };
      });
    } catch { return null; }
  }
  return null;
}

/** Add notes from a backup. Nothing is removed; a note that exists in both is kept in its newer form. */
export function restoreNotes(notes: FullNote[]): { added: number; updated: number; saved: boolean } {
  const current = new Map(loadList().map((n) => [n.id, n]));
  const take: NoteMeta[] = [];
  let added = 0, updated = 0;
  for (const { content, ...meta } of notes) {
    const mine = current.get(meta.id);
    if (mine && mine.updatedAt >= meta.updatedAt) continue;
    if (content && !saveContent(meta.id, content)) return { added, updated, saved: false };
    take.push(meta);
    if (mine) updated++; else added++;
    // Save the list as we go, so a full disk part-way never leaves a note without its entry
    if (!updateList((l) => [...l.filter((n) => n.id !== meta.id), meta]).saved) return { added, updated, saved: false };
  }
  return { added, updated, saved: true };
}
