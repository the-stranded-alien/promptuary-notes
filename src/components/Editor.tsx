"use client";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import Typography from "@tiptap/extension-typography";
import Highlight from "@tiptap/extension-highlight";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import CharacterCount from "@tiptap/extension-character-count";
import Underline from "@tiptap/extension-underline";
import { createLowlight } from "lowlight";
import javascript from "highlight.js/lib/languages/javascript";
import typescript from "highlight.js/lib/languages/typescript";
import python from "highlight.js/lib/languages/python";
import css from "highlight.js/lib/languages/css";
import xml from "highlight.js/lib/languages/xml";
import bash from "highlight.js/lib/languages/bash";
import json from "highlight.js/lib/languages/json";
import { useEffect, useRef, type RefObject } from "react";
import { contentKey, loadContent, type DocNode } from "@/lib/notes";
import Toolbar from "./Toolbar";

const lowlight = createLowlight({ javascript, typescript, python, css, html: xml, bash, json });

const EXTENSIONS = [
  StarterKit.configure({ codeBlock: false, link: false, underline: false }),
  Placeholder.configure({ placeholder: "Start writing…" }),
  Typography,
  Highlight,
  TaskList,
  TaskItem.configure({ nested: true, a11y: { checkboxLabel: (node, checked) => `${checked ? "Done" : "To do"}: ${node.textContent || "empty task"}` } }),
  CodeBlockLowlight.configure({ lowlight }),
  Link.configure({ openOnClick: false }),
  Image,
  CharacterCount,
  Underline,
];

interface Props {
  noteId: string;
  autoFocus: boolean;
  /** Set to a function that saves anything still waiting. */
  flushRef: RefObject<() => void>;
  onSave: (id: string, doc: DocNode) => void;
}

/** One editor per note: the parent gives it `key={noteId}`. */
export default function Editor({ noteId, autoFocus, flushRef, onSave }: Props) {
  const save = useRef(onSave);
  useEffect(() => { save.current = onSave; });
  const pending = useRef<{ doc: DocNode; timer: ReturnType<typeof setTimeout> } | null>(null);

  const editor = useEditor({
    extensions: EXTENSIONS,
    content: loadContent(noteId) ?? "",
    autofocus: autoFocus ? "end" : false,
    editorProps: { attributes: { role: "textbox", "aria-multiline": "true", "aria-label": "Note" } },
    onUpdate({ editor: e }) {
      if (pending.current) clearTimeout(pending.current.timer);
      pending.current = { doc: e.getJSON() as DocNode, timer: setTimeout(() => flushRef.current(), 400) };
    },
  });

  useEffect(() => {
    const flush = () => {
      const waiting = pending.current;
      if (!waiting) return;
      clearTimeout(waiting.timer);
      pending.current = null;
      save.current(noteId, waiting.doc);
    };
    const onHide = () => { if (document.visibilityState === "hidden") flush(); };
    flushRef.current = flush;
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      flush(); // switching notes saves the last words of this one
      flushRef.current = () => {};
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [noteId, flushRef]);

  // The same note was changed in another tab: show it, unless there is typing here that isn't saved yet
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== contentKey(noteId) || !e.newValue || pending.current) return;
      const doc = loadContent(noteId);
      if (doc) editor?.commands.setContent(doc, { emitUpdate: false });
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [noteId, editor]);

  if (!editor) return null;
  return (
    <>
      <Toolbar editor={editor} />
      <div className="editor-scroll" onMouseDown={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); editor.commands.focus("end"); } }}>
        <EditorContent editor={editor} />
      </div>
    </>
  );
}
