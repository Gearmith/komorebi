import { describe, expect, it } from "vitest";
import { parseFilter } from "./filters";

describe("parseFilter", () => {
  const parse = (query: string) => parseFilter(new URLSearchParams(query));

  it("reads genre and status", () => {
    expect(parse("genre=3&status=finished")).toEqual({ genre: "3", status: "finished" });
    expect(parse("status=ongoing")).toEqual({ status: "ongoing" });
  });

  it("leaves out what the source does not offer", () => {
    expect(parse("genre=999&status=paused")).toEqual({});
    expect(parse("")).toEqual({});
  });
});
