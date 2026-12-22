"use client";
import { useEditorState, type Editor } from "@tiptap/react";
import { useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { keys } from "@/lib/platform";
import { Bold, BulletList, Code, Highlighter, Italic, Link, OrderedList, Quote, Redo, Rule, Strikethrough, TaskList, Terminal, Underline, Undo, type Icon } from "@/icons";

type Chain = ReturnType<Editor["chain"]>;
interface Tool { id: string; label: string; icon?: Icon; text?: string; active?: [string, object?]; run: (c: Chain) => Chain }

const GROUPS: Tool[][] = [
  [
    { id: "undo", label: `Undo (${keys("Mod+Z")})`, icon: Undo, run: (c) => c.undo() },
    { id: "redo", label: `Redo (${keys("Mod+Shift+Z")})`, icon: Redo, run: (c) => c.redo() },
  ],
  ([1, 2, 3] as const).map((level) => ({ id: `h${level}`, label: `H${level} heading`, text: `H${level}`, active: ["heading", { level }] as [string, object], run: (c: Chain) => c.toggleHeading({ level }) })),
  [
    { id: "bold", label: `Bold (${keys("Mod+B")})`, icon: Bold, active: ["bold"], run: (c) => c.toggleBold() },
    { id: "italic", label: `Italic (${keys("Mod+I")})`, icon: Italic, active: ["italic"], run: (c) => c.toggleItalic() },
    { id: "underline", label: `Underline (${keys("Mod+U")})`, icon: Underline, active: ["underline"], run: (c) => c.toggleUnderline() },
    { id: "strike", label: "Strikethrough", icon: Strikethrough, active: ["strike"], run: (c) => c.toggleStrike() },
    { id: "highlight", label: "Highlight", icon: Highlighter, active: ["highlight"], run: (c) => c.toggleHighlight() },
    { id: "code", label: "Inline code", icon: Code, active: ["code"], run: (c) => c.toggleCode() },
  ],
  [
    { id: "bullets", label: "Bullet list", icon: BulletList, active: ["bulletList"], run: (c) => c.toggleBulletList() },
    { id: "numbers", label: "Numbered list", icon: OrderedList, active: ["orderedList"], run: (c) => c.toggleOrderedList() },
    { id: "tasks", label: "Task list", icon: TaskList, active: ["taskList"], run: (c) => c.toggleTaskList() },
    { id: "quote", label: "Quote", icon: Quote, active: ["blockquote"], run: (c) => c.toggleBlockquote() },
    { id: "block", label: "Code block", icon: Terminal, active: ["codeBlock"], run: (c) => c.toggleCodeBlock() },
    { id: "rule", label: "Dividing line", icon: Rule, run: (c) => c.setHorizontalRule() },
  ],
];
const TOOLS = GROUPS.flat();

export default function Toolbar({ editor, status }: { editor: Editor; status: string }) {
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      on: Object.fromEntries(TOOLS.map((t) => [t.id, t.active ? e.isActive(...t.active) : false])),
      link: e.isActive("link"),
      undo: e.can().undo(),
      redo: e.can().redo(),
      words: e.storage.characterCount.words() as number,
    }),
  });
  // One Tab stop for the whole bar; arrow keys move inside it
  const [current, setCurrent] = useState("h1");
  const [linkUrl, setLinkUrl] = useState<string | null>(null);
  const linkButton = useRef<HTMLButtonElement>(null);

  const onArrow = (e: KeyboardEvent<HTMLDivElement>) => {
    const buttons = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("[data-tool]")];
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: buttons.length - 1 }[e.key];
    if (i < 0 || next === undefined) return;
    e.preventDefault();
    buttons[(next + buttons.length) % buttons.length].focus();
  };

  const button = (id: string, label: string, content: ReactNode, pressed: boolean | undefined, disabled: boolean, onClick: () => void) => (
    <button
      key={id} type="button" data-tool={id} aria-label={label} data-tooltip={label} aria-pressed={pressed} aria-disabled={disabled || undefined}
      ref={id === "link" ? linkButton : undefined} aria-expanded={id === "link" ? linkUrl !== null : undefined}
      className="tool pr-icon-btn tip" tabIndex={current === id ? 0 : -1} onFocus={() => setCurrent(id)}
      onMouseDown={(e) => e.preventDefault()} onClick={() => { if (!disabled) onClick(); }}
    >{content}</button>
  );

  const applyLink = (e: FormEvent) => {
    e.preventDefault();
    const raw = (linkUrl ?? "").trim();
    const href = !raw || /^[a-z][a-z\d+.-]*:|^[/#]/i.test(raw) ? raw : /^[^\s/@]+@[^\s/@]+$/.test(raw) ? `mailto:${raw}` : `https://${raw}`;
    const chain = editor.chain().focus().extendMarkRange("link");
    if (!href) chain.unsetLink().run();
    else if (editor.state.selection.empty && !state.link) chain.insertContent({ type: "text", text: raw, marks: [{ type: "link", attrs: { href } }] }).run();
    else chain.setLink({ href }).run();
    setLinkUrl(null);
  };

  return (
    <div className="toolbar">
      <div className="tools" role="toolbar" aria-label="Formatting" onKeyDown={onArrow}>
        {GROUPS.map((group, i) => (
          <div className="tool-group" key={i}>
            {group.map((t) => button(
              t.id, t.label, t.icon ? <t.icon size={16} variant="outline" /> : <span className="tool-text">{t.text}</span>,
              t.active ? state.on[t.id] : undefined,
              (t.id === "undo" && !state.undo) || (t.id === "redo" && !state.redo),
              () => t.run(editor.chain().focus()).run(),
            ))}
            {i === GROUPS.length - 1 && button("link", "Link", <Link size={16} variant="outline" />, state.link, false, () => setLinkUrl(linkUrl === null ? editor.getAttributes("link").href ?? "" : null))}
          </div>
        ))}
      </div>
      <span className="words"><span className="saved" data-bad={status === "Not saved" || undefined}>{status}</span><span className="mono">{state.words} {state.words === 1 ? "word" : "words"}</span></span>
      {linkUrl !== null && (
        <form className="link-form" onSubmit={applyLink} onKeyDown={(e) => { if (e.key === "Escape") { setLinkUrl(null); linkButton.current?.focus(); } }}>
          <input className="input" autoFocus value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} placeholder="example.com" aria-label="Link address" inputMode="url" />
          <button type="submit" className="btn btn-primary">{linkUrl.trim() || !state.link ? "Apply" : "Remove"}</button>
        </form>
      )}
    </div>
  );
}
