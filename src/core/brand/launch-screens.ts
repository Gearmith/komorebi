/** Colors of the screen shown while the app starts. They match `--bg` in `globals.css`. */
export const LAUNCH_BACKGROUND = { light: "#faf6f0", dark: "#1b1714" } as const;
export type LaunchTheme = keyof typeof LAUNCH_BACKGROUND;

/** Side of the mark on the launch screen, in CSS pixels. The in-app splash uses the same size. */
export const LAUNCH_MARK_SIZE = 112;

/**
 * iPhone screens as [width, height, pixel ratio], in CSS pixels. iOS shows a
 * launch image only when one matches its screen exactly; otherwise the screen
 * stays white.
 */
const IPHONE_SCREENS = [
  [320, 568, 2],
  [375, 667, 2],
  [414, 736, 3],
  [375, 812, 3],
  [414, 896, 2],
  [414, 896, 3],
  [390, 844, 3],
  [428, 926, 3],
  [393, 852, 3],
  [430, 932, 3],
  [402, 874, 3],
  [420, 912, 3],
  [440, 956, 3],
] as const;

export interface LaunchScreen {
  /** File name, unique per screen and theme. */
  name: string;
  theme: LaunchTheme;
  /** Size in device pixels. */
  width: number;
  height: number;
  ratio: number;
  /** Media query that selects the screen. */
  media: string;
}

export const LAUNCH_SCREENS: LaunchScreen[] = IPHONE_SCREENS.flatMap(([width, height, ratio]) =>
  (["light", "dark"] as const).map((theme) => ({
    name: `${width * ratio}x${height * ratio}-${theme}.png`,
    theme,
    width: width * ratio,
    height: height * ratio,
    ratio,
    media: `(device-width: ${width}px) and (device-height: ${height}px) and (-webkit-device-pixel-ratio: ${ratio}) and (orientation: portrait) and (prefers-color-scheme: ${theme})`,
  })),
);

/**
 * Inline script that keeps the mark still when the app takes over from the
 * launch image. iOS centers the image on the whole screen, but the page starts
 * below the status bar, so its own center is lower. Both end at the bottom of
 * the screen: the mark is placed from there, with the height of the screen,
 * because the height of the page is not reliable this early.
 */
export const LAUNCH_BOOT_SCRIPT = `if(navigator.standalone)document.documentElement.style.setProperty("--launch-center",screen.height/2+"px")`;

/** Icons for the Android home screen and launch screen. `maskable` ones fill the square: Android cuts the shape. */
export const APP_ICONS = [
  { name: "192.png", size: 192, purpose: "any" },
  { name: "512.png", size: 512, purpose: "any" },
  { name: "maskable-512.png", size: 512, purpose: "maskable" },
] as const;

/** Drawing of the mark, on a 64-unit square. The same as `app/icon.svg`. */
export function markSvg(cornerRadius: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="${cornerRadius}" fill="#b4532a"/><circle cx="43" cy="21" r="8" fill="#faf6f0"/><path d="M14 46c7-14 15-21 25-23-6 5-9 12-9 23z" fill="#faf6f0" opacity=".92"/><path d="M27 46c2-8 6-13 13-16-3 5-4 10-4 16z" fill="#f4e2d6"/></svg>`;
}
