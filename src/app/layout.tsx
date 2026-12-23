import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://notes.promptuary.in"),
  title: "Notes",
  applicationName: "Notes",
  appleWebApp: { title: "Notes" },
  description: "Quick notes with headings, lists, tasks and code. They save on your device as you type. Free, private, no account.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/favicon.svg", apple: "/apple-touch-icon.png" },
  alternates: { canonical: "/" },
  openGraph: { siteName: "Promptuary Notes", title: "Promptuary Notes: quick, private notes in your browser", description: "Quick notes that stay on your device.", url: "/", images: [{ url: "/share.png", width: 1200, height: 630, alt: "Promptuary Notes: logo and address" }] },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFFFFF" },
    { media: "(prefers-color-scheme: dark)", color: "#16142A" },
  ],
};

// Put the saved look on <html> before the first paint. Follows the system until something is chosen. Keep in step with lib/look.ts.
const LOOK = `try{var c=document.documentElement.classList,t=localStorage.getItem("tt-theme");if(t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches)c.add("dark");var h=localStorage.getItem("notes-contrast");if(h?h==="high":matchMedia("(prefers-contrast: more)").matches)c.add("high-contrast")}catch(e){if(matchMedia("(prefers-color-scheme: dark)").matches)document.documentElement.classList.add("dark")}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-facet="amber" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: LOOK }} /></head>
      <body>{children}</body>
    </html>
  );
}
