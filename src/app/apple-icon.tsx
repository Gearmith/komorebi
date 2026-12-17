import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Home-screen icon for iOS, which does not accept SVG icons. */
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#b4532a", position: "relative" }}>
        <div style={{ position: "absolute", top: 36, left: 98, width: 46, height: 46, borderRadius: 46, background: "#faf6f0" }} />
        <div
          style={{ position: "absolute", left: 38, bottom: 46, width: 74, height: 64, borderRadius: "64px 8px 8px 8px", background: "#faf6f0" }}
        />
      </div>
    ),
    size,
  );
}
