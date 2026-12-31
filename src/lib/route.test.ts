import { describe, expect, it } from "vitest";
import { parseWeek, weekHash } from "./route.ts";

describe("parseWeek", () => {
  it("gets back a week from its link", () => {
    expect(parseWeek(weekHash("2027-03-01"))).toBe("2027-03-01");
  });

  it("shows the whole week for a day in the middle of it", () => {
    expect(parseWeek("#/week/2027-03-04")).toBe("2027-03-01");
  });

  it.each(["", "#", "#/week/", "#/week/2027-13-01", "#/week/soon"])(
    "finds no week in %j",
    (hash) => {
      expect(parseWeek(hash)).toBeNull();
    },
  );
});
