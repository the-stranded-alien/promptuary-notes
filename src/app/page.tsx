"use client";
import dynamic from "next/dynamic";

const Loading = () => <main className="boot"><h1 className="sr-only">Promptuary Notes</h1></main>;
const NotesApp = dynamic(() => import("@/components/NotesApp"), { ssr: false, loading: Loading });

export default function Page() {
  return <NotesApp />;
}
