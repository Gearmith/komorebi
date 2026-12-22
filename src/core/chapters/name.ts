import type { Chapter } from "../engines/types";

export interface ChapterName {
  /** The part that says which chapter it is. */
  label: string;
  /** The part that may tell what happens in it; empty when there is none. */
  title: string;
}

/** Everything up to the first number, then a separator, then the title. */
const NUMBERED_NAME = /^(.*?\d+(?:[.,]\d+)?(?:\s+(?:ch|cap|chapter|capítulo)\.?\s*\d+(?:[.,]\d+)?)?)\s*(?:[—–:-]\s*)(.+)$/i;

export function splitChapterName(name: string): ChapterName {
  const match = NUMBERED_NAME.exec(name.trim());
  return match ? { label: match[1], title: match[2] } : { label: name.trim(), title: "" };
}

/** The chapter inside a sentence, as in "Continuar capítulo 7". */
export function chapterLabel({ name, number }: Pick<Chapter, "name" | "number">): string {
  return number === null ? splitChapterName(name).label : `capítulo ${number}`;
}

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** Local midnight of a date written as YYYY-MM-DD, or `null` for any other text. */
export function parseChapterDate(date: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])).getTime() : null;
}

/** A publication date for reading. Sources that write it their own way keep their text. */
export function formatChapterDate(date: string, now: number): string {
  const time = parseChapterDate(date);
  if (time === null) return date;
  const day = new Date(time);
  const today = new Date(now);
  const daysAgo = Math.round((new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime() - time) / 86_400_000);
  if (daysAgo === 0) return "Hoy";
  if (daysAgo === 1) return "Ayer";
  return `${day.getDate()} ${MONTHS[day.getMonth()]} ${day.getFullYear()}`;
}

export function keepLastWordsTogether(text: string): string {
  return text.replace(/\s+(\S+)$/, "\u00a0$1");
}
