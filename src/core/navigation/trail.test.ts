import { describe, expect, it } from "vitest";
import { canStepBackTo, isBrowsingPage, pushed, replaced, startTrail, traversed } from "./trail";

const MANGA = "/manga?s=a&m=1";
const READER = "/read?s=a&m=1&c=9";

describe("trail", () => {
  it("has nothing to step back to on the first page", () => {
    expect(canStepBackTo(startTrail("/"), () => true)).toBe(false);
  });

  it("steps back from the reader to the manga it was opened from", () => {
    const trail = pushed(pushed(startTrail("/"), MANGA), READER);
    expect(canStepBackTo(trail, (page) => page === MANGA)).toBe(true);
  });

  it("does not take the library for the manga when a chapter was opened from it", () => {
    const trail = pushed(startTrail("/"), READER);
    expect(canStepBackTo(trail, (page) => page === MANGA)).toBe(false);
  });

  it("returns to the library once the manga takes the place of the reader", () => {
    const trail = replaced(pushed(startTrail("/"), READER), MANGA);
    expect(trail).toEqual({ pages: ["/", MANGA], index: 1 });
    expect(canStepBackTo(trail, isBrowsingPage)).toBe(true);
  });

  it("never steps back from a manga into the reader or the sign-in page", () => {
    expect(canStepBackTo(pushed(startTrail(READER), MANGA), isBrowsingPage)).toBe(false);
    expect(canStepBackTo(pushed(startTrail("/login?next=%2F"), MANGA), isBrowsingPage)).toBe(false);
    expect(canStepBackTo(pushed(startTrail("/discover?q=one"), MANGA), isBrowsingPage)).toBe(true);
  });

  it("follows the browser back and drops the pages ahead on a new visit", () => {
    const back = traversed(pushed(pushed(startTrail("/"), "/discover"), MANGA), 0, "/");
    expect(back.index).toBe(0);
    expect(pushed(back, "/settings")).toEqual({ pages: ["/", "/settings"], index: 1 });
  });
});
