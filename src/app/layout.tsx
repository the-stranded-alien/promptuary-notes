import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://notes.promptuary.in"),
  title: "Promptuary Notes",
  description: "Quick notes with headings, lists, tasks and code. They save on your device as you type. Free, private, no account.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/favicon.svg", apple: "/icons/apple-touch-icon.png" },
  openGraph: { title: "Promptuary Notes", description: "Quick notes that stay on your device.", url: "/", images: ["/icons/icon-512.png"] },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F4F3FA" },
    { media: "(prefers-color-scheme: dark)", color: "#0E0C1A" },
  ],
};

// Put the saved look on <html> before the first paint. Follows the system until a theme is chosen.
const LOOK = `try{var c=document.documentElement.classList,t=localStorage.getItem("tt-theme");if(t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches)c.add("dark");if(localStorage.getItem("notes-contrast")==="high")c.add("high-contrast")}catch(e){if(matchMedia("(prefers-color-scheme: dark)").matches)document.documentElement.classList.add("dark")}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-facet="amber" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: LOOK }} /></head>
      <body>{children}</body>
    </html>
  );
}
