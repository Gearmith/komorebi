import { describe, expect, it } from "vitest";
import { coverCrop } from "./crop";

describe("coverCrop", () => {
  it("fills a wide box with a tall image and keeps the focus in view", () => {
    // Drawn at 300x450: 250 of its height overflow, and a quarter of that is above the box.
    expect(coverCrop({ x: 0, y: 10, width: 300, height: 200 }, { width: 200, height: 300 }, { x: 0.5, y: 0.25 })).toEqual({
      x: 0,
      y: 10 - 62.5,
      width: 300,
      height: 450,
    });
  });

  it("fills a tall box with a wide image", () => {
    expect(coverCrop({ x: 0, y: 0, width: 100, height: 200 }, { width: 400, height: 200 }, { x: 0.5, y: 0.5 })).toEqual({
      x: -150,
      y: 0,
      width: 400,
      height: 200,
    });
  });
});
