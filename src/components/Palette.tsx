"use client";
import { useId, useMemo, useRef, useState } from "react";
import { NoteIcon, Search, type Icon } from "@/icons";
import { fold, searchNotes, type NoteMeta } from "@/lib/notes";
import { useModal } from "./ui";

export interface Command { id: string; label: string; words?: string; keys?: string; icon: Icon; run: () => void }
interface Item extends Command { group: string }

/** Every word must be there; names that start with what was typed come first. */
function rank(commands: Command[], query: string): Command[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  return commands
    .map((c) => ({ c, label: fold(c.label), all: fold(`${c.label} ${c.words ?? ""}`) }))
    .filter(({ all }) => words.every((w) => all.includes(w)))
    .sort((a, b) => Number(b.label.startsWith(words[0] ?? "")) - Number(a.label.startsWith(words[0] ?? "")))
    .map(({ c }) => c);
}

export default function Palette({ notes, commands, onSelect, onClose }: { notes: NoteMeta[]; commands: Command[]; onSelect: (id: string) => void; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [at, setAt] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null), list = useRef<HTMLDivElement>(null);
  const id = useId();
  useModal(dialog);

  const items = useMemo<Item[]>(() => {
    const found = query.trim() ? searchNotes(notes, query).slice(0, 20) : notes.slice(0, 5);
    return [
      ...found.map((n) => ({ id: `note-${n.id}`, label: n.title, icon: NoteIcon, group: query.trim() ? "Notes" : "Recent notes", run: () => onSelect(n.id) })),
      ...rank(commands, query).map((c) => ({ ...c, group: "Actions" })),
    ];
  }, [notes, commands, query, onSelect]);
  const move = (to: number) => {
    const next = (to + items.length) % items.length;
    setAt(next);
    list.current?.querySelectorAll("[role=option]")[next]?.scrollIntoView({ block: "nearest" });
  };
  const run = (item: Item | undefined) => { if (item) { onClose(); item.run(); } };

  return (
    <dialog ref={dialog} className="dialog palette" aria-label="Find a note or an action" onCancel={(e) => { e.preventDefault(); onClose(); }} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="palette-top">
        <Search size={16} />
        <input
          data-first-focus="" value={query} placeholder="Find a note or an action" aria-label="Find a note or an action" role="combobox" aria-expanded="true" aria-controls={id}
          aria-activedescendant={items[at] ? `${id}-${at}` : undefined} autoComplete="off" spellCheck={false}
          onChange={(e) => { setQuery(e.target.value); setAt(0); list.current?.scrollTo(0, 0); }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing || !items.length) return;
            if (e.key === "ArrowDown") { e.preventDefault(); move(at + 1); }
            else if (e.key === "ArrowUp") { e.preventDefault(); move(at - 1); }
            else if (e.key === "Enter") { e.preventDefault(); run(items[at]); }
          }}
        />
        <kbd>Esc</kbd>
      </div>
      <div className="palette-list" ref={list} id={id} role="listbox" aria-label="Results">
        {[...new Set(items.map((i) => i.group))].map((group) => (
          <div key={group} role="group" aria-label={group}>
            <p className="eyebrow" aria-hidden="true">{group}</p>
            {items.map((item, i) => item.group === group && (
              <div key={item.id} id={`${id}-${i}`} role="option" aria-selected={i === at} className="option" onMouseMove={() => { if (i !== at) setAt(i); }} onClick={() => run(item)}>
                <item.icon size={16} /><span>{item.label}</span>{item.keys && <kbd>{item.keys}</kbd>}
              </div>
            ))}
          </div>
        ))}
      </div>
      <p className="none" role="status">{!items.length && `Nothing matches “${query}”. Try fewer words.`}</p>
    </dialog>
  );
}
