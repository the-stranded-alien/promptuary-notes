// Release notes, newest first (Settings → Versions, and once after an update). The first entry is the shipped version.
export const APP_VERSION = "0.3.2";
export const RELEASES = [
  {
    version: "0.3.2",
    date: "2026-12-23",
    title: "A picture for shared links",
    notes: ["A link to Notes now shows a picture when you share it."],
  },
  {
    version: "0.3.1",
    date: "2026-12-23",
    title: "A small fix",
    notes: ["This card now always appears after an update. Sometimes it was skipped."],
  },
  {
    version: "0.3.0",
    date: "2026-12-23",
    title: "Works offline, and easier to find things",
    notes: [
      "Notes opens without a connection, and you can install it as an app.",
      "Press ⌘K or Ctrl+K to find a note or do anything in Notes. Press ? for help and shortcuts.",
      "Settings has a new look, a theme that follows your device, and shows how much space your notes use.",
      "Undo works after a restore too, and the first letter you type in a new note is never lost.",
    ],
  },
  {
    version: "0.2.0",
    date: "2026-12-22",
    title: "The Promptuary look",
    notes: [
      "Notes now shares its logo, colours and type with the other Promptuary apps. Its colour is amber.",
      "Search your notes, undo a delete, and back up or restore everything from Settings.",
      "Your last words are saved even if you switch notes or close the tab straight away.",
      "High contrast, a layout made for phones, and full keyboard and screen reader support.",
    ],
  },
  { version: "0.1.0", date: "", title: "First version", notes: ["A small rich text editor that saves in your browser."] },
];
