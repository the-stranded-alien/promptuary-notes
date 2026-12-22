"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Contrast, IconStyleContext, Moon, NoteIcon, PanelClose, PanelOpen, Plus, Settings, Sun } from "@/icons";
import { contentKey, createNote, LIST_KEY, loadList, restoreNotes, saveContent, titleOf, updateList, WELCOME, type DocNode, type FullNote, type NoteMeta } from "@/lib/notes";
import Editor from "./Editor";
import SettingsModal from "./SettingsModal";
import Sidebar from "./Sidebar";
import { IconButton } from "./ui";

const store = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* the choice lasts for this visit */ } };
const isPhone = () => matchMedia("(max-width: 760px)").matches;
const NOT_SAVED = "Your changes couldn’t be saved. This browser’s storage is full or blocked.";

interface Toast { id: number; message: string; undo?: () => void }

function firstList(): NoteMeta[] {
  const list = loadList();
  let known = true;
  try { known = localStorage.getItem(LIST_KEY) !== null; } catch { /* storage blocked */ }
  return list.length || known ? list : updateList(() => [createNote(WELCOME)]).list;
}

/** Rendered only in the browser (see page.tsx), so state can start from localStorage. */
export default function NotesApp() {
  const [notes, setNotes] = useState(firstList);
  const [selectedId, setSelectedId] = useState<string | null>(() => notes[0]?.id ?? null);
  const [editorKey, setEditorKey] = useState(0);
  const [listOpen, setListOpen] = useState(() => !isPhone());
  const [focusEditor, setFocusEditor] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  // The script in layout.tsx has already put the saved look on <html>
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  const [contrast, setContrast] = useState(() => document.documentElement.classList.contains("high-contrast"));
  const [toast, setToast] = useState<Toast | null>(null);
  const toastId = useRef(0);
  const flush = useRef(() => {});
  const searchRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((message: string, undo?: () => void) => setToast({ id: ++toastId.current, message, undo }), []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 8000);
    return () => clearTimeout(t);
  }, [toast]);

  const change = useCallback((fn: (list: NoteMeta[]) => NoteMeta[]) => {
    const { list, saved } = updateList(fn);
    setNotes(list);
    if (!saved) showToast(NOT_SAVED);
  }, [showToast]);

  const saveNote = useCallback((id: string, doc: DocNode) => {
    // Deleted here or in another tab: don't bring it back
    if (!loadList().some((n) => n.id === id)) return;
    if (!saveContent(id, doc)) { showToast(NOT_SAVED); return; }
    change((list) => list.map((n) => (n.id === id ? { ...n, title: titleOf(doc), updatedAt: Date.now() } : n)));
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

  const select = (id: string) => {
    setFocusEditor(!isPhone());
    setSelectedId(id);
    if (isPhone()) setListOpen(false);
  };

  const newNote = useCallback(() => {
    flush.current();
    const note = createNote();
    change((list) => [note, ...list]);
    setFocusEditor(true);
    setSelectedId(note.id);
    if (isPhone()) setListOpen(false);
  }, [change]);

  const deleteNote = (id: string) => {
    flush.current();
    const list = loadList();
    const note = list.find((n) => n.id === id);
    if (!note) return;
    let raw: string | null = null;
    try { raw = localStorage.getItem(contentKey(id)); localStorage.removeItem(contentKey(id)); } catch { /* storage blocked */ }
    change((l) => l.filter((n) => n.id !== id));
    if (selectedId === id) {
      const shown = list.filter((n) => n.id !== id);
      setFocusEditor(false);
      setSelectedId(shown[0]?.id ?? null);
    }
    searchRef.current?.focus({ preventScroll: true });
    showToast(`“${note.title}” was deleted.`, () => {
      try { if (raw !== null) localStorage.setItem(contentKey(id), raw); } catch { showToast(NOT_SAVED); return; }
      change((l) => [note, ...l.filter((n) => n.id !== id)]);
      setSelectedId(id);
    });
  };

  const restore = (incoming: FullNote[]): string => {
    flush.current();
    const { added, updated, saved } = restoreNotes(incoming);
    const list = loadList();
    setNotes(list);
    if (!selectedId || !list.some((n) => n.id === selectedId)) setSelectedId(list[0]?.id ?? null);
    setEditorKey((k) => k + 1); // the open note may have a newer copy
    const parts = [added && `${added} added`, updated && `${updated} updated`].filter(Boolean).join(", ");
    if (!saved) return `The browser’s storage is full. ${parts || "Nothing"} restored so far.`;
    return parts ? `Restored: ${parts}.` : "You already have everything in this backup.";
  };

  useEffect(() => {
    if (showSettings) return;
    const onKey = (e: KeyboardEvent) => {
      const installed = (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.code === "KeyN"; // browsers keep this one for themselves in a tab
      if (installed || (e.altKey && !e.metaKey && !e.ctrlKey && e.code === "KeyN")) { e.preventDefault(); newNote(); }
      else if (e.altKey && !e.metaKey && !e.ctrlKey && e.code === "KeyS") { e.preventDefault(); setListOpen(true); requestAnimationFrame(() => searchRef.current?.focus()); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showSettings, newNote]);

  const setLook = (apply: () => void) => {
    if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) apply();
    else document.startViewTransition(() => flushSync(apply));
  };
  const toggleDark = () => setLook(() => {
    document.documentElement.classList.toggle("dark", !dark);
    store("tt-theme", dark ? "light" : "dark");
    setDark(!dark);
  });
  const toggleContrast = () => setLook(() => {
    document.documentElement.classList.toggle("high-contrast", !contrast);
    store("notes-contrast", contrast ? "normal" : "high");
    setContrast(!contrast);
  });

  return (
    <IconStyleContext.Provider value={dark ? "filled" : "two-tone"}>
      <header className="app-header">
        <div className="header-start">
          <IconButton label={listOpen ? "Hide notes" : "Show notes"} icon={listOpen ? PanelClose : PanelOpen} aria-expanded={listOpen} aria-controls="notes-list" className="tip-start" onClick={() => setListOpen((v) => !v)} />
          <h1 className="lockup">
            {/* eslint-disable-next-line @next/next/no-img-element -- a static SVG in a static export */}
            <img src="/promptuary-mark.svg" alt="" width="28" height="28" />
            <span><b>Promptuary</b> <span className="lockup-app">Notes</span></span>
          </h1>
        </div>
        <div className="header-actions">
          <IconButton label="New note (Alt+N)" icon={Plus} aria-keyshortcuts="Alt+N" className="phone-only" onClick={newNote} />
          <IconButton label={dark ? "Switch to light theme" : "Switch to dark theme"} icon={dark ? Sun : Moon} onClick={toggleDark} />
          <IconButton label="High contrast" aria-pressed={contrast} icon={Contrast} onClick={toggleContrast} />
          <IconButton label="Settings" icon={Settings} className="tip-end" onClick={() => setShowSettings(true)} />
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
            {toast.undo && <button type="button" onClick={() => { toast.undo?.(); setToast(null); }}>Undo</button>}
          </div>
        )}
      </div>
      {showSettings && <SettingsModal count={notes.length} beforeBackup={() => flush.current()} onRestore={restore} onClose={() => setShowSettings(false)} />}
    </IconStyleContext.Provider>
  );
}
