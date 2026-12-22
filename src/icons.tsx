"use client";
// Icon wrapper over IconPark (from brand/templates/icons.jsx). Components import
// icons from here, never from the library. Colours map to tokens in promptuary.css.
import { createContext, createElement, useContext, type ComponentType } from "react";
import {
  Check as PCheck, Close, Code as PCode, Computer, Contrast as PContrast, Delete, DividingLine, Down, Download as PDownload, HardDisk, Help as PHelp, HighLight, History, Info as PInfo, LinkOne, ListCheckbox,
  Lock as PLock, MenuFoldOne, MenuUnfoldOne, Moon as PMoon, Notes as PNotes, DownloadComputer, Platte, ListNumbers, ListTwo, Plus as PPlus, Quote as PQuote,
  Redo as PRedo, Search as PSearch, SettingTwo, Shield as PShield, Strikethrough as PStrikethrough, Sun as PSun, Terminal as PTerminal, TextBold,
  TextItalic, TextUnderline, Undo as PUndo, Upload as PUpload,
} from "@icon-park/react";

const SLOTS = ["#0a0b01", "#0a0b02", "#0a0b03", "#0a0b04"]; // outer stroke, outer fill, inner stroke, inner fill
const LARGE_ICON = 16;
type Theme = "two-tone" | "filled" | "multi-color" | "outline";
export const IconStyleContext = createContext<Theme>("two-tone"); // two-tone on light themes, filled on dark

export interface IconProps { size?: number; variant?: Theme; strokeWidth?: number; className?: string }
export type Icon = ComponentType<IconProps>;

function make(ParkIcon: unknown, name: string): Icon {
  function IconView({ size = 18, variant, strokeWidth = 4, className }: IconProps) {
    const small = useContext(IconStyleContext);
    const theme = variant ?? (size >= LARGE_ICON ? "multi-color" : small);
    return createElement(ParkIcon as ComponentType<Record<string, unknown>>, {
      theme, size, fill: SLOTS, strokeWidth,
      className: `ip ip-${theme}${className ? ` ${className}` : ""}`,
      "aria-hidden": true,
    });
  }
  IconView.displayName = name;
  return IconView;
}

export const Bold = make(TextBold, "Bold");
export const App = make(DownloadComputer, "App");
export const Appearance = make(Platte, "Appearance");
export const Check = make(PCheck, "Check");
export const Help = make(PHelp, "Help");
export const Info = make(PInfo, "Info");
export const Shield = make(PShield, "Shield");
export const Storage = make(HardDisk, "Storage");
export const SystemTheme = make(Computer, "SystemTheme");
export const Versions = make(History, "Versions");
export const BulletList = make(ListTwo, "BulletList");
export const ChevronDown = make(Down, "ChevronDown");
export const Code = make(PCode, "Code");
export const Contrast = make(PContrast, "Contrast");
export const Download = make(PDownload, "Download");
export const Highlighter = make(HighLight, "Highlighter");
export const Italic = make(TextItalic, "Italic");
export const Link = make(LinkOne, "Link");
export const Lock = make(PLock, "Lock");
export const Moon = make(PMoon, "Moon");
export const NoteIcon = make(PNotes, "NoteIcon");
export const OrderedList = make(ListNumbers, "OrderedList");
export const PanelClose = make(MenuFoldOne, "PanelClose");
export const PanelOpen = make(MenuUnfoldOne, "PanelOpen");
export const Plus = make(PPlus, "Plus");
export const Quote = make(PQuote, "Quote");
export const Redo = make(PRedo, "Redo");
export const Rule = make(DividingLine, "Rule");
export const Search = make(PSearch, "Search");
export const Settings = make(SettingTwo, "Settings");
export const Strikethrough = make(PStrikethrough, "Strikethrough");
export const Sun = make(PSun, "Sun");
export const TaskList = make(ListCheckbox, "TaskList");
export const Terminal = make(PTerminal, "Terminal");
export const Trash = make(Delete, "Trash");
export const Underline = make(TextUnderline, "Underline");
export const Undo = make(PUndo, "Undo");
export const Upload = make(PUpload, "Upload");
export const X = make(Close, "X");
