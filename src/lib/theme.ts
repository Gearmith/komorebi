import type { ThemePreference } from "@/core/library/types";

export const STORAGE_KEY = "komorebi:library:v1";
/** What the device and the copy in the cloud last agreed on. See `cloud-copy`. */
export const COPY_KEY = "komorebi:copy:v1";

/** Applies a theme preference to the document, resolving `system`. */
export function applyTheme(preference: ThemePreference): void {
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const theme = preference === "system" ? (prefersDark ? "dark" : "light") : preference;
  document.documentElement.dataset.theme = theme;
}

/**
 * Inline script that sets the theme before the first paint, so a dark-theme
 * reader never sees a light flash. It mirrors {@link applyTheme}.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{var p=(JSON.parse(localStorage.getItem(${JSON.stringify(
  STORAGE_KEY,
)})||"{}").settings||{}).theme||"system";var d=window.matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.dataset.theme=p==="system"?(d?"dark":"light"):p}catch(e){document.documentElement.dataset.theme="light"}})()`;
