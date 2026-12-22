"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Contrast, Download, Help, IconStyleContext, Moon, NoteIcon, PanelClose, PanelOpen, Plus, Search, Settings, Sun, Versions, X } from "@/icons";
import { useLook } from "@/lib/look";
import { createNote, keep, LIST_KEY, loadList, putBack, removeNotes, restoreNotes, saveContent, titleOf, updateList, WELCOME, type DocNode, type FullNote, type Kept, type NoteMeta } from "@/lib/notes";
import { keys } from "@/lib/platform";
import { registerWorker } from "@/lib/pwa";
import { APP_VERSION, RELEASES } from "@/lib/releases";
import Editor from "./Editor";
import HelpDialog from "./HelpDialog";
import Palette, { type Command } from "./Palette";
import SettingsDialog, { SECTIONS, type SectionId } from "./SettingsDialog";
import Sidebar from "./Sidebar";
import { IconButton } from "./ui";

const isPhone = () => matchMedia("(max-width: 760px)").matches;
const NOT_SAVED = "Your changes couldn’t be saved. This browser’s storage is full or blocked. Back up now in Settings, then delete a note you don’t need.";
const SEEN = "notes-last-version";

interface Toast { id: number; message: string; action?: { label: string; run: () => void }; stays?: boolean }
type Open = { what: "settings"; section: SectionId } | { what: "help" } | { what: "palette" } | null;

function firstList(): NoteMeta[] {
  const list = loadList();
  let known = true;
  try { known = localStorage.getItem(LIST_KEY) !== null; } catch { /* storage blocked */ }
  return list.length || known ? list : updateList(() => [createNote(WELCOME)]).list;
}

/** True once after an update. Runs before firstList, so a first visit can be told apart. */
function checkUpdate(): boolean {
  try {
    const seen = localStorage.getItem(SEEN), returning = localStorage.getItem(LIST_KEY) !== null;
    localStorage.setItem(SEEN, APP_VERSION);
    return returning && seen !== APP_VERSION;
  } catch { return false; }
}

// React may start the first render more than once, and only the first check can tell
let updated: boolean | undefined;
const isUpdate = () => (updated ??= checkUpdate());

/** Rendered only in the browser (see page.tsx), so state can start from localStorage. */
export default function NotesApp() {
  const [showNew, setShowNew] = useState(isUpdate);
  const [notes, setNotes] = useState(firstList);
  const [selectedId, setSelectedId] = useState<string | null>(() => notes[0]?.id ?? null);
  const [editorKey, setEditorKey] = useState(0);
  const [listOpen, setListOpen] = useState(() => !isPhone());
  const [focusEditor, setFocusEditor] = useState(false);
  const [open, setOpen] = useState<Open>(null);
  const look = useLook();
  const { dark, contrast, setTheme, setContrast } = look;
  const [toast, setToast] = useState<Toast | null>(null);
  const toastId = useRef(0);
  const flush = useRef(() => {});
  const searchRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((message: string, action?: Toast["action"], stays?: boolean) => setToast({ id: ++toastId.current, message, action, stays }), []);
  useEffect(() => {
    if (!toast || toast.stays) return;
    const t = setTimeout(() => setToast(null), 8000);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => registerWorker(() => showToast("Notes was updated.", { label: "Reload", run: () => location.reload() }, true)), [showToast]);

  const title = notes.find((n) => n.id === selectedId)?.title;
  useEffect(() => {
    const want = title && title !== "Untitled" ? `${title} · Notes` : "Notes";
    const put = () => { if (document.title !== want) document.title = want; };
    put();
    // Next.js writes the page's own title again shortly after loading
    const watch = new MutationObserver(put);
    watch.observe(document.head, { subtree: true, childList: true, characterData: true });
    return () => watch.disconnect();
  }, [title]);

  const change = useCallback((fn: (list: NoteMeta[]) => NoteMeta[]) => {
    const { list, saved } = updateList(fn);
    setNotes(list);
    if (!saved) showToast(NOT_SAVED);
  }, [showToast]);

  const saveNote = useCallback((id: string, doc: DocNode) => {
    // Deleted here or in another tab: don't bring it back
    if (!loadList().some((n) => n.id === id)) return true;
    if (!saveContent(id, doc)) { showToast(NOT_SAVED); return false; }
    change((list) => list.map((n) => (n.id === id ? { ...n, title: titleOf(doc), updatedAt: Date.now() } : n)));
    return true;
  }, [change, showToast]);

  // Another tab changed the list
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== LIST_KEY && e.key !== null) return;
      const list = loadList();
      setNotes(list);
      setSelectedId((id) => (list.some((n) => n.id === id) ? id : list[0]?.id ?? null));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const select = useCallback((id: string) => {
    setFocusEditor(!isPhone());
    setSelectedId(id);
    if (isPhone()) setListOpen(false);
  }, []);

  const newNote = useCallback(() => {
    flush.current();
    const note = createNote();
    change((list) => [note, ...list]);
    setFocusEditor(true);
    setSelectedId(note.id);
    if (isPhone()) setListOpen(false);
  }, [change]);

  // The installed app's "New note" shortcut opens /?new=1
  useEffect(() => {
    if (!new URLSearchParams(location.search).has("new")) return;
    history.replaceState(null, "", "/");
    const t = setTimeout(newNote);
    return () => clearTimeout(t);
  }, [newNote]);

  /** Shows the list as it is now, after notes were added, removed or put back. */
  const reload = useCallback((list: NoteMeta[], id: string | null) => {
    setNotes(list);
    setFocusEditor(false);
    setSelectedId(list.some((n) => n.id === id) ? id : list[0]?.id ?? null);
    setEditorKey((k) => k + 1);
  }, []);

  const undo = (kept: Kept[], id: string | null) => ({ label: "Undo", run: () => {
    flush.current();
    const { list, saved } = putBack(kept);
    reload(list, id);
    if (!saved) showToast(NOT_SAVED);
  } });

  const deleteNotes = (ids: string[]) => {
    flush.current();
    const kept = keep(ids).filter((k) => k.meta);
    if (!kept.length) return;
    const { list, saved } = removeNotes(ids);
    if (!saved) { showToast("The browser wouldn’t change your saved notes, so nothing was deleted."); return; }
    if (selectedId && ids.includes(selectedId)) reload(list, null); else setNotes(list);
    const what = kept.length > 1 ? `${kept.length} notes were` : `“${kept[0].meta?.title}” was`;
    showToast(`${what} deleted.`, undo(kept, ids.length > 1 ? selectedId : ids[0]));
  };
  const deleteNote = (id: string) => { deleteNotes([id]); searchRef.current?.focus({ preventScroll: true }); };

  const restore = (incoming: FullNote[]) => {
    flush.current();
    const before = keep(incoming.map((n) => n.id));
    const { added, updated, saved } = restoreNotes(incoming);
    reload(loadList(), selectedId);
    setOpen(null);
    const parts = [added && `${added} added`, updated && `${updated} updated`].filter(Boolean).join(", ");
    if (!parts) showToast(saved ? "You already have everything in this backup." : "The browser’s storage is full, so nothing was restored.");
    else showToast(saved ? `Restored: ${parts}.` : `The browser’s storage is full. Restored so far: ${parts}.`, undo(before, selectedId));
  };

  const findNotes = useCallback(() => { setListOpen(true); requestAnimationFrame(() => searchRef.current?.focus()); }, []);

  useEffect(() => {
    if (open) return;
    const onKey = (e: KeyboardEvent) => {
      const mod = (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey, alt = e.altKey && !e.metaKey && !e.ctrlKey;
      const typing = (e.target as HTMLElement).closest?.("input, textarea, [contenteditable=true]");
      // Browsers keep Mod+N for themselves in a tab, but the installed app gets it
      if ((mod || alt) && e.code === "KeyN") { e.preventDefault(); newNote(); }
      else if (alt && e.code === "KeyS") { e.preventDefault(); findNotes(); }
      else if (mod && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen({ what: "palette" }); }
      else if (e.key === "?" && !typing) { e.preventDefault(); setOpen({ what: "help" }); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, newNote, findNotes]);

  const close = useCallback(() => setOpen(null), []);
  const themeLabel = dark ? "Switch to light theme" : "Switch to dark theme";
  const commands = useMemo<Command[]>(() => [
    { id: "new", label: "New note", words: "add create write", keys: keys("Alt+N"), icon: Plus, run: newNote },
    { id: "search", label: "Search notes", words: "find list", keys: keys("Alt+S"), icon: Search, run: findNotes },
    { id: "theme", label: themeLabel, words: "appearance colour mode night", icon: dark ? Sun : Moon, run: () => setTheme(dark ? "light" : "dark") },
    { id: "contrast", label: contrast ? "Turn off high contrast" : "Turn on high contrast", words: "appearance accessibility", icon: Contrast, run: () => setContrast(!contrast) },
    { id: "backup", label: "Back up or restore notes", words: "export import download file storage", icon: Download, run: () => setOpen({ what: "settings", section: "storage" }) },
    { id: "help", label: "Help and shortcuts", words: "keyboard how", keys: "?", icon: Help, run: () => setOpen({ what: "help" }) },
    ...SECTIONS.map((s) => ({ id: `set-${s.id}`, label: `Settings: ${s.label}`, words: "options preferences", icon: s.icon, run: () => setOpen({ what: "settings", section: s.id }) })),
  ], [newNote, findNotes, themeLabel, dark, contrast, setTheme, setContrast]);

  return (
    <IconStyleContext.Provider value={dark ? "filled" : "two-tone"}>
      <header className="app-header">
        <div className="header-start">
          <IconButton label={listOpen ? "Hide notes" : "Show notes"} icon={listOpen ? PanelClose : PanelOpen} aria-expanded={listOpen} aria-controls="notes-list" className="tip-start" onClick={() => setListOpen((v) => !v)} />
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- one page: a full load also picks up a new version */}
          <h1><a className="lockup" href="/" aria-label="Promptuary Notes, home">
            {/* eslint-disable-next-line @next/next/no-img-element -- a static SVG in a static export */}
            <img src="/favicon.svg" alt="" width="28" height="28" />
            <span><b>Promptuary </b><span className="lockup-app">Notes</span></span>
          </a></h1>
        </div>
        <button type="button" className="find" aria-keyshortcuts="Meta+K Control+K" onClick={() => setOpen({ what: "palette" })}>
          <Search size={14} /><span>Find a note or an action</span><kbd>{keys("Mod+K")}</kbd>
        </button>
        <div className="header-actions">
          <IconButton label={`New note (${keys("Alt+N")})`} icon={Plus} aria-keyshortcuts="Alt+N" className="phone-only" onClick={newNote} />
          <IconButton label="Find a note or an action" icon={Search} className="phone-only" onClick={() => setOpen({ what: "palette" })} />
          <IconButton label={themeLabel} icon={dark ? Sun : Moon} className="wide-only" onClick={() => setTheme(dark ? "light" : "dark")} />
          <IconButton label="High contrast" aria-pressed={contrast} icon={Contrast} className="wide-only" onClick={() => setContrast(!contrast)} />
          <IconButton label="Settings" icon={Settings} onClick={() => setOpen({ what: "settings", section: "appearance" })} />
          <IconButton label="Help (?)" icon={Help} className="tip-end" onClick={() => setOpen({ what: "help" })} />
        </div>
      </header>
      <main className="app" data-list={listOpen || undefined}>
        {listOpen && <Sidebar notes={notes} selectedId={selectedId} searchRef={searchRef} onSelect={select} onNew={newNote} onDelete={deleteNote} />}
        <section className="editor" aria-label="Editor">
          {selectedId ? (
            <Editor key={`${selectedId}-${editorKey}`} noteId={selectedId} autoFocus={focusEditor} flushRef={flush} onSave={saveNote} />
          ) : (
            <div className="empty">
              <span className="empty-icon"><NoteIcon size={26} /></span>
              <p><b>No notes yet</b></p>
              <p className="muted small">Write something down. It stays on this device.</p>
              <button type="button" className="btn btn-primary" onClick={newNote}><Plus size={14} variant="outline" /> New note</button>
            </div>
          )}
        </section>
      </main>
      <div className="toast-region" role="status">
        {toast && (
          <div className="toast" key={toast.id}>
            <span>{toast.message}</span>
            {toast.action && <button type="button" onClick={() => { setToast(null); toast.action?.run(); }}>{toast.action.label}</button>}
          </div>
        )}
      </div>
      {showNew && !open && (
        <aside className="whats-new" aria-label="What’s new">
          <header><Versions size={16} /><h2>New in Notes {APP_VERSION}</h2><IconButton label="Close" icon={X} size={14} className="tip-end" onClick={() => setShowNew(false)} /></header>
          <ul>{RELEASES[0].notes.map((n) => <li key={n}>{n}</li>)}</ul>
          <button type="button" className="btn" onClick={() => { setShowNew(false); setOpen({ what: "settings", section: "versions" }); }}>See all versions</button>
        </aside>
      )}
      {open?.what === "settings" && <SettingsDialog start={open.section} notes={notes.length} look={look} flush={() => flush.current()} onRestore={restore} onDeleteAll={() => { setOpen(null); deleteNotes(notes.map((n) => n.id)); }} onClose={close} />}
      {open?.what === "help" && <HelpDialog onOpen={(section) => setOpen({ what: "settings", section })} onClose={close} />}
      {open?.what === "palette" && <Palette notes={notes} commands={commands} onSelect={select} onClose={close} />}
    </IconStyleContext.Provider>
  );
}
