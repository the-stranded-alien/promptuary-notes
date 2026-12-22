"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { App, Appearance, Check, Download, Info, Lock, Moon, Shield, Storage, Sun, SystemTheme, Trash, Upload, Versions, type Icon } from "@/icons";
import { download } from "@/lib/download";
import type { Theme, useLook } from "@/lib/look";
import { makeBackup, readBackup, spaceUsed, whyNotABackup, type FullNote } from "@/lib/notes";
import { install, useInstall } from "@/lib/pwa";
import { APP_VERSION, RELEASES } from "@/lib/releases";
import { Confirm, Dialog } from "./ui";

export const SECTIONS = [
  { id: "appearance", label: "Appearance", icon: Appearance },
  { id: "storage", label: "Storage", icon: Storage },
  { id: "app", label: "App", icon: App },
  { id: "versions", label: "Versions", icon: Versions },
  { id: "about", label: "About", icon: Info },
] as const satisfies readonly { id: string; label: string; icon: Icon }[];
export type SectionId = (typeof SECTIONS)[number]["id"];

const LAST_BACKUP = "notes-last-backup";
const LIMIT = 5_000_000; // what browsers allow a site in localStorage, in characters
const count = (n: number) => `${n} ${n === 1 ? "note" : "notes"}`;
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
const size = (n: number) => (n < 1000 ? "less than 1 KB" : n < 1_000_000 ? `${Math.round(n / 1000)} KB` : `${(n / 1_000_000).toFixed(1)} MB`);

function Row({ label, hint, children }: { label: string; hint: ReactNode; children: ReactNode }) {
  return <div className="set-row"><div><b>{label}</b><p>{hint}</p></div><div className="set-control">{children}</div></div>;
}

interface Props {
  start: SectionId;
  notes: number;
  look: ReturnType<typeof useLook>;
  /** Saves anything still being typed. */
  flush: () => void;
  onRestore: (notes: FullNote[]) => void;
  onDeleteAll: () => void;
  onClose: () => void;
}

export default function SettingsDialog({ start, onClose, ...rest }: Props) {
  const [section, setSection] = useState<SectionId>(start);
  const title = useId();
  const panel = useRef<HTMLDivElement>(null);
  const go = (id: SectionId) => { setSection(id); panel.current?.scrollTo(0, 0); };
  return (
    <Dialog title="Settings" note="Saved in this browser." className="settings" bare onClose={onClose}>
      <div className="settings-body">
        <nav aria-label="Settings sections">
          {SECTIONS.map(({ id, label, icon: Ic }) => (
            <button key={id} type="button" aria-current={section === id ? "true" : undefined} onClick={() => go(id)}><Ic size={16} />{label}</button>
          ))}
        </nav>
        <div className="settings-panel" ref={panel} role="region" aria-labelledby={title} tabIndex={0}>
          <h3 id={title}>{SECTIONS.find((s) => s.id === section)?.label}</h3>
          {section === "appearance" && <AppearancePanel look={rest.look} />}
          {section === "storage" && <StoragePanel {...rest} />}
          {section === "app" && <AppPanel />}
          {section === "versions" && RELEASES.map((r) => (
            <div key={r.version} className="release">
              <h4>{r.version} · {r.title}</h4>
              {r.date && <time dateTime={r.date}>{day(r.date)}</time>}
              <ul>{r.notes.map((n) => <li key={n}>{n}</li>)}</ul>
            </div>
          ))}
          {section === "about" && (
            <div className="about">
              {/* eslint-disable-next-line @next/next/no-img-element -- a static SVG in a static export */}
              <img src="/favicon.svg" alt="" width="48" height="48" />
              <h4>Promptuary Notes <span className="chip">Version {APP_VERSION}</span></h4>
              <p>Quick notes with headings, lists, tasks and code. They save in your browser as you type, and there is no account.</p>
              <p className="private"><Lock size={14} /> Runs on your device. Nothing is uploaded.</p>
              <div className="row">
                <a className="btn" href="https://promptuary.in" target="_blank" rel="noopener">More Promptuary apps</a>
                <a className="btn" href="https://github.com/the-stranded-alien/promptuary-notes" target="_blank" rel="noopener">Source on GitHub</a>
              </div>
            </div>
          )}
        </div>
      </div>
    </Dialog>
  );
}

const THEMES: { id: Theme; label: string; icon: Icon }[] = [
  { id: "system", label: "System", icon: SystemTheme }, { id: "light", label: "Light", icon: Sun }, { id: "dark", label: "Dark", icon: Moon },
];

function AppearancePanel({ look }: { look: Props["look"] }) {
  return (
    <>
      <fieldset className="themes">
        <legend>Theme</legend>
        {THEMES.map(({ id, label, icon: Ic }) => (
          <label key={id} className="theme-card">
            <input type="radio" name="theme" value={id} checked={look.theme === id} onChange={() => look.setTheme(id)} />
            <span className={`theme-mini mini-${id}`} aria-hidden="true"><i /><i /><i /></span>
            <span className="theme-name"><Ic size={14} />{label}</span>
          </label>
        ))}
      </fieldset>
      <p className="hint">System follows your device, and changes when it does.</p>
      <label className="set-row">
        <div><b>High contrast</b><p>Stronger text and borders. Works with light and dark.</p></div>
        <input type="checkbox" role="switch" className="switch" checked={look.contrast} onChange={(e) => look.setContrast(e.target.checked)} />
      </label>
    </>
  );
}

function StoragePanel({ notes, flush, onRestore, onDeleteAll }: Pick<Props, "notes" | "flush" | "onRestore" | "onDeleteAll">) {
  const file = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");
  const [found, setFound] = useState<{ notes: FullNote[]; date: string } | null>(null);
  const [asking, setAsking] = useState(false);
  const [kept, setKept] = useState<boolean | null>(null);
  const [last, setLast] = useState(() => { try { return localStorage.getItem(LAST_BACKUP); } catch { return null; } });
  const used = spaceUsed();
  const canKeep = !!navigator.storage?.persist;
  useEffect(() => { navigator.storage?.persisted?.().then(setKept).catch(() => {}); }, []);

  const backUp = () => {
    flush();
    download(`promptuary-notes-backup-${new Date().toLocaleDateString("en-CA")}.json`, makeBackup(), "application/json");
    const now = new Date().toISOString();
    try { localStorage.setItem(LAST_BACKUP, now); } catch { /* only the date is lost */ }
    setLast(now);
    setMessage(`Backup of ${count(notes)} downloaded.`);
  };
  const open = async (f: File | undefined) => {
    if (!f) return;
    const raw = await f.text().catch(() => "");
    const list = readBackup(raw);
    if (file.current) file.current.value = "";
    if (!list) { setFound(null); setMessage(whyNotABackup(raw, f.name)); return; }
    if (!list.length) { setFound(null); setMessage("This backup has no notes in it."); return; }
    const date = (JSON.parse(raw) as { exportedAt?: string }).exportedAt;
    setMessage("");
    setFound({ notes: list, date: date && !Number.isNaN(Date.parse(date)) ? ` from ${day(date)}` : "" });
  };
  const keep = async () => {
    const yes = await navigator.storage.persist().catch(() => false);
    setKept(yes);
    setMessage(yes ? "Protected. The browser won’t clear your notes by itself." : "The browser said no for now. Browsers often agree once you install Notes or use it more. Until then, keep a backup.");
  };

  return (
    <>
      <div className="space">
        <p><span>Space used</span><span><b>{size(used)}</b> of about 5 MB</span></p>
        <div role="progressbar" aria-label="Space used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round((used / LIMIT) * 100))}><i style={{ width: `${Math.min(100, Math.max(1, (used / LIMIT) * 100))}%` }} /></div>
      </div>
      <Row label="Keep my notes" hint={kept ? "Protected. The browser won’t clear them by itself." : canKeep ? "Browsers may clear site data when the disk is nearly full. Ask this one not to." : "This browser can’t promise to keep site data, so keep a backup."}>
        {kept ? <span className="done"><Check size={14} />Protected</span> : canKeep && <button type="button" className="btn" onClick={keep}><Shield size={14} />Keep my notes</button>}
      </Row>
      <Row label="Back up" hint={last ? `Last backup: ${day(last)}.` : "Saves every note to one file on your device."}>
        <button type="button" className="btn" onClick={backUp}><Download size={14} />Back up</button>
      </Row>
      <Row label="Restore" hint="Adds the notes from a backup to what’s here. Nothing is removed, and the newer copy of a note is kept.">
        <button type="button" className="btn" onClick={() => file.current?.click()}><Upload size={14} />Restore…</button>
        <input ref={file} type="file" accept=".json,application/json" hidden aria-label="Backup file" onChange={(e) => open(e.target.files?.[0])} />
      </Row>
      <div role="status">
        {found && (
          <div className="found">
            <p>This backup has <b>{count(found.notes.length)}</b>{found.date}.</p>
            <button type="button" className="btn" onClick={() => setFound(null)}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={() => onRestore(found.notes)}>Add to my notes</button>
          </div>
        )}
        {message && <p className="result">{message}</p>}
      </div>
      <Row label="Delete all notes" hint="Removes every note from this browser. Your settings stay.">
        <button type="button" className="btn btn-danger-quiet" disabled={!notes} onClick={() => { flush(); setAsking(true); }}><Trash size={14} />Delete all…</button>
      </Row>
      {asking && (
        <Confirm title={`Delete ${count(notes)}?`} action={`Delete ${count(notes)}`} onClose={() => setAsking(false)} onConfirm={onDeleteAll}
          extra={<button type="button" className="btn push" onClick={backUp}><Download size={14} />Back up first</button>}>
          <p>This removes every note from this browser. You can undo it for a few seconds afterwards. After that, only a backup brings them back.</p>
        </Confirm>
      )}
    </>
  );
}

function AppPanel() {
  const state = useInstall();
  return (
    <>
      <p className="hint">Installed, Notes opens in its own window and from your dock or home screen. It works offline either way.</p>
      <div className="install">
        {/* eslint-disable-next-line @next/next/no-img-element -- a static icon in a static export */}
        <img src="/icon-192.png" alt="" width="42" height="42" />
        <div><b>Notes</b><p>Version {APP_VERSION}</p></div>
        {state === "installed" && <span className="done"><Check size={14} />Installed</span>}
        {state === "available" && <button type="button" className="btn btn-primary" onClick={install}>Install</button>}
      </div>
      {state === "unavailable" && <p className="hint">This browser doesn’t offer installing from here. In Chrome or Edge, use the install icon in the address bar. In Safari, choose File → Add to Dock on a Mac, or Share → Add to Home Screen on iPhone and iPad.</p>}
    </>
  );
}
