import { describe, expect, it } from "vitest";
import { matchKey } from "./names.ts";

describe("matchKey", () => {
  it.each([
    ["Pale Kites", "PALE KITES"],
    ["Zoë & the Larks", "Zoe and The Larks"],
    ["Night-Bus!", "Night Bus"],
    ["The Night Bus", "Night Bus"],
  ])("matches %s and %s", (a, b) => {
    expect(matchKey(a)).toBe(matchKey(b));
  });

  it("keeps names in other scripts, or with no letters, apart", () => {
    expect(matchKey("Мята")).not.toBe(matchKey("Роса"));
    expect(matchKey("!!!")).not.toBe(matchKey("???"));
  });
});
