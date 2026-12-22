"use client";
import { useState } from "react";
import { fold } from "@/lib/notes";
import { keys } from "@/lib/platform";
import { Search } from "@/icons";
import type { SectionId } from "./SettingsDialog";
import { Dialog } from "./ui";

export const SHORTCUTS: { title: string; items: [string, string][] }[] = [
  { title: "Anywhere", items: [
    [keys("Alt+N"), "New note"], [keys("Alt+S"), "Search notes"], [keys("Mod+K"), "Find a note or an action"], ["?", "Help and shortcuts"], ["Esc", "Close what’s open"],
  ] },
  { title: "Writing", items: [
    [keys("Mod+Z"), "Undo"], [keys("Mod+Shift+Z"), "Redo"], [keys("Mod+B"), "Bold"], [keys("Mod+I"), "Italic"], [keys("Mod+U"), "Underline"],
    ["# then space", "Heading (## and ### for smaller ones)"], ["- then space", "Bullet list"], ["1. then space", "Numbered list"], ["[ ] then space", "Task"], ["> then space", "Quote"], ["```", "Code block"],
  ] },
];

const TOPICS: { title: string; items: { q: string; a: string; open?: [string, SectionId] }[] }[] = [
  { title: "Getting started", items: [
    { q: "Where is the Save button?", a: "There isn’t one. Notes saves as you type, and the word “Saved” above the note tells you it’s done." },
    { q: "How does a note get its name?", a: "From its first line with text. Change that line and the name changes." },
    { q: "Finding a note", a: "Search in the list looks through names and text. It ignores capitals and accents. You can also find a note from anywhere with the box at the top." },
  ] },
  { title: "Writing", items: [
    { q: "Headings, lists and tasks", a: "Use the buttons above the note, or type a sign and a space: # for a heading, - for a list, [ ] for a task." },
    { q: "Adding a link", a: "Select some words and choose Link above the note. Type an address and press Enter. To remove a link, empty the box." },
    { q: "Undoing a delete", a: "Choose Undo in the message that appears at the bottom. It stays for eight seconds." },
  ] },
  { title: "Your notes and privacy", items: [
    { q: "Where are my notes?", a: "In this browser, on this device. They aren’t uploaded, so they don’t appear in other browsers or on your phone by themselves.", open: ["Open Storage", "storage"] },
    { q: "Moving notes to another device", a: "Back up in Settings → Storage, send yourself the file, and choose Restore on the other device.", open: ["Open Storage", "storage"] },
    { q: "Can I lose my notes?", a: "Clearing this site’s data in the browser removes them. Choose Keep my notes in Settings, and keep a backup of anything you’d miss.", open: ["Open Storage", "storage"] },
    { q: "Working offline", a: "After the first visit Notes opens without a connection. You can also install it.", open: ["Open App", "app"] },
  ] },
  { title: "Settings", items: [
    { q: "Dark theme and high contrast", a: "Use the buttons at the top, or Settings → Appearance. System follows your device.", open: ["Open Appearance", "appearance"] },
    { q: "What changed in the last version?", a: "Every version and its changes are listed in Settings.", open: ["Open Versions", "versions"] },
  ] },
];

export default function HelpDialog({ onOpen, onClose }: { onOpen: (section: SectionId) => void; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const words = fold(query).split(/\s+/).filter(Boolean);
  const match = (text: string) => words.every((w) => fold(text).includes(w));
  const topics = TOPICS.map((t) => ({ ...t, items: t.items.filter((i) => match(`${t.title} ${i.q} ${i.a}`)) })).filter((t) => t.items.length);
  const groups = SHORTCUTS.map((g) => ({ ...g, items: g.items.filter(([k, what]) => match(`${k} ${what} shortcuts keyboard`)) })).filter((g) => g.items.length);
  return (
    <Dialog title="Help" className="help" onClose={onClose}>
      <div className="search" role="search">
        <Search size={14} />
        <input className="input" type="search" data-first-focus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search help" aria-label="Search help" />
      </div>
      <div className="help-body">
        <div>
          {topics.map((t) => (
            <section key={t.title}>
              <h3 className="eyebrow">{t.title}</h3>
              {t.items.map((i) => (
                <div key={i.q} className="topic">
                  <h4>{i.q}</h4>
                  <p>{i.a}</p>
                  {i.open && <button type="button" className="link" onClick={() => onOpen(i.open![1])}>{i.open[0]}</button>}
                </div>
              ))}
            </section>
          ))}
        </div>
        {groups.length > 0 && (
          <section className="keys">
            <h3 className="eyebrow">Shortcuts</h3>
            {groups.map((g) => (
              <dl key={g.title} aria-label={g.title}>
                {g.items.map(([k, what]) => <div key={k}><dt>{what}</dt><dd><kbd>{k}</kbd></dd></div>)}
              </dl>
            ))}
          </section>
        )}
      </div>
      <p role="status" className="muted">{!topics.length && !groups.length && `Nothing in Help matches “${query}”. Try one word.`}</p>
    </Dialog>
  );
}
