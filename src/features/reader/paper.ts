import type { Paper } from "@/core/library/types";

export type ShownPaper = Exclude<Paper, "auto">;

export const PAPER_OPTIONS: { value: ShownPaper; label: string }[] = [
  { value: "white", label: "Blanco" },
  { value: "warm", label: "Cálido" },
  { value: "night", label: "Noche" },
];

/** The paper on screen: the automatic one follows the theme. Only for the browser. */
export function shownPaper(paper: Paper): ShownPaper {
  if (paper !== "auto") return paper;
  return document.documentElement.dataset.theme === "dark" ? "night" : "white";
}

/** Attributes that put a part of the page on a paper. See `globals.css`. */
export function paperAttributes(paper: Paper): { "data-theme"?: string; "data-paper"?: string } {
  if (paper === "auto") return {};
  return { "data-theme": paper === "night" ? "dark" : "light", "data-paper": paper };
}
