const mac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
/** How a shortcut is written on this computer: "Mod+K" is ⌘K or Ctrl+K, "Alt+N" is ⌥N or Alt+N. */
export const keys = (combo: string) => (mac ? combo.replace("Mod+", "⌘").replace("Shift+", "⇧").replace("Alt+", "⌥") : combo.replace("Mod+", "Ctrl+"));
