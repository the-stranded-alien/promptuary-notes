"use client";
import { useRef, useState } from "react";
import { makeBackup, readBackup, type FullNote } from "@/lib/notes";
import { RELEASES } from "@/lib/releases";
import { Download, Lock, Upload } from "@/icons";
import { Dialog } from "./ui";

/** `onRestore` returns the sentence to show. `beforeBackup` saves anything still being typed. */
export default function SettingsModal({ count, beforeBackup, onRestore, onClose }: { count: number; beforeBackup: () => void; onRestore: (notes: FullNote[]) => string; onClose: () => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");

  const download = () => {
    beforeBackup();
    const url = URL.createObjectURL(new Blob([makeBackup()], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `promptuary-notes-${new Date().toLocaleDateString("en-CA")}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setMessage(`Backup of ${count} ${count === 1 ? "note" : "notes"} downloaded.`);
  };

  const restore = async (f: File | undefined) => {
    if (!f) return;
    const notes = readBackup(await f.text().catch(() => ""));
    setMessage(notes ? onRestore(notes) : `“${f.name}” isn’t a Notes backup. Nothing was changed.`);
    if (file.current) file.current.value = "";
  };

  return (
    <Dialog title="Settings" onClose={onClose}>
      <section>
        <h3 className="eyebrow">Your notes</h3>
        <p>Notes are saved in this browser only. Clearing its site data removes them, so keep a backup of anything you’d miss.</p>
        <div className="row">
          <button type="button" className="btn" onClick={download}><Download size={14} /> Back up</button>
          <button type="button" className="btn" onClick={() => file.current?.click()}><Upload size={14} /> Restore…</button>
          <input ref={file} type="file" accept=".json,application/json" hidden aria-label="Backup file" onChange={(e) => restore(e.target.files?.[0])} />
        </div>
        <p className="muted small">Restoring adds notes from a backup. It never removes any, and the newer copy of a note is kept.</p>
        <p role="status" className="result">{message}</p>
      </section>
      <section>
        <h3 className="eyebrow">Shortcuts</h3>
        <dl className="keys">
          <div><dt>New note</dt><dd><kbd>Alt</kbd> <kbd>N</kbd></dd></div>
          <div><dt>Search notes</dt><dd><kbd>Alt</kbd> <kbd>S</kbd></dd></div>
          <div><dt>Heading, list, task</dt><dd>type <kbd>#</kbd> <kbd>-</kbd> or <kbd>[ ]</kbd> then a space</dd></div>
        </dl>
      </section>
      <section className="about">
        <h3 className="eyebrow">What’s new</h3>
        {RELEASES.map((r) => (
          <div key={r.version}>
            <h4>{r.version} · {r.title}</h4>
            <ul>{r.notes.map((n) => <li key={n}>{n}</li>)}</ul>
          </div>
        ))}
        <p className="private"><Lock size={12} /> Runs on your device. Nothing is uploaded.</p>
      </section>
    </Dialog>
  );
}
