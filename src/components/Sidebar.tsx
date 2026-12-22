"use client";
import { useEffect, useMemo, useState, type RefObject } from "react";
import { Lock, Plus, Search, Trash, X } from "@/icons";
import { searchNotes, type NoteMeta } from "@/lib/notes";
import { IconButton } from "./ui";

function relativeTime(ts: number, now: number): string {
  const mins = Math.floor((now - ts) / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return days === 1 ? "Yesterday" : `${days} days ago`;
  return new Date(ts).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

interface Props {
  notes: NoteMeta[];
  selectedId: string | null;
  searchRef: RefObject<HTMLInputElement | null>;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
}

export default function Sidebar({ notes, selectedId, searchRef, onSelect, onNew, onDelete }: Props) {
  const [query, setQuery] = useState("");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 60_000); return () => clearInterval(t); }, []);
  const shown = useMemo(() => searchNotes(notes, query), [notes, query]);

  return (
    <nav className="sidebar" id="notes-list" aria-label="Notes">
      <div className="sidebar-top">
        <button type="button" className="btn btn-primary" onClick={() => { setQuery(""); onNew(); }}><Plus size={14} variant="outline" /> New note</button>
        <div className="search" role="search">
          <Search size={14} />
          <input ref={searchRef} className="input" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search notes" aria-label="Search notes" onKeyDown={(e) => { if (e.key === "Escape") setQuery(""); }} />
          {query && <IconButton label="Clear search" icon={X} size={12} className="tip-end" onClick={() => { setQuery(""); searchRef.current?.focus(); }} />}
        </div>
      </div>
      <div className="note-scroll">
        {shown.length > 0 && (
          <ul>
            {shown.map((n) => (
              <li key={n.id} className="note" data-selected={n.id === selectedId || undefined}>
                <button type="button" className="note-main" aria-current={n.id === selectedId ? "true" : undefined} onClick={() => onSelect(n.id)}>
                  <span className="note-title">{n.title}</span>
                  <span className="note-time">{relativeTime(n.updatedAt, now)}</span>
                </button>
                <IconButton label={`Delete “${n.title}”`} data-tooltip="Delete" icon={Trash} size={15} danger className="note-delete tip-end" onClick={() => onDelete(n.id)} />
              </li>
            ))}
          </ul>
        )}
        <p className="muted small none" role="status">
          {query && (shown.length ? `${shown.length} of ${notes.length} notes` : `No notes match “${query}”. Try fewer words.`)}
          {!query && notes.length === 0 && "No notes yet."}
        </p>
      </div>
      <div className="sidebar-foot">
        <p><Lock size={12} /> Runs on your device. Nothing is uploaded.</p>
        <a href="https://promptuary.in" target="_blank" rel="noopener">More Promptuary apps</a>
      </div>
    </nav>
  );
}
