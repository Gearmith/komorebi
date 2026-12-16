import type { Cheerio } from "cheerio";
import type { AnyNode } from "domhandler";

const IMAGE_ATTRIBUTES = ["data-src", "data-lazy-src", "data-cfsrc", "data-original", "src"];
const CHAPTER_NUMBER = /(?:ch(?:apter|ap|\.)?|cap(?:[ií]tulo|\.)?|ep(?:isode|isodio|\.)?|#)\s*(\d+(?:[.,]\d+)?)/i;

/** Collapses whitespace and trims. */
export function cleanText(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/** Site origin of a source, without the path some base URLs carry. */
export function originOf(baseUrl: string): string {
  return new URL(baseUrl).origin;
}

/** Base URL without a trailing slash, ready to append a path. */
export function trimBase(baseUrl: string): string {
  return baseUrl.replace(/\/+$/, "");
}

/** Resolves a link found in a page to an absolute URL, or `""` when unusable. */
export function absoluteUrl(href: string | undefined, baseUrl: string): string {
  const value = href?.trim();
  if (!value || value.startsWith("data:") || value.startsWith("javascript:") || value === "#") return "";
  try {
    return new URL(value, originOf(baseUrl) + "/").href;
  } catch {
    return "";
  }
}

/**
 * Turns a link into the engine id of a manga or chapter: the path and query
 * relative to the site, or the full URL when it lives on another host.
 */
export function toSiteId(href: string | undefined, baseUrl: string): string {
  const absolute = absoluteUrl(href, baseUrl);
  if (!absolute) return "";
  const url = new URL(absolute);
  return url.origin === originOf(baseUrl) ? url.pathname + url.search : url.href;
}

/** Inverse of {@link toSiteId}. */
export function fromSiteId(id: string, baseUrl: string): string {
  return new URL(id, originOf(baseUrl) + "/").href;
}

/** Best real image address of an `<img>`, skipping lazy-load placeholders. */
export function imageUrl(image: Cheerio<AnyNode>, baseUrl: string): string {
  for (const attribute of IMAGE_ATTRIBUTES) {
    const url = absoluteUrl(image.attr(attribute), baseUrl);
    if (url) return url;
  }
  const firstInSet = image.attr("srcset")?.split(",")[0]?.trim().split(/\s+/)[0];
  return absoluteUrl(firstInSet, baseUrl);
}

/** Extracts the chapter number from a chapter name, when it has one. */
export function chapterNumber(name: string): number | null {
  const match = name.match(CHAPTER_NUMBER) ?? name.match(/(\d+(?:[.,]\d+)?)/);
  if (!match) return null;
  const value = Number.parseFloat(match[1].replace(",", "."));
  return Number.isFinite(value) ? value : null;
}
