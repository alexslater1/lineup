import { describe, expect, it } from "vitest";
import { actsInSupport, paragraphsIn, supportIn } from "./support.ts";

const supportFrom = (html: string) => supportIn(paragraphsIn(html));

describe("supportIn", () => {
  it.each([
    [
      "Owls presents PALE KITES plus support from NIGHT BUS live at The Hall",
      ["NIGHT BUS"],
    ],
    [
      "PALE KITES plus special guests: NIGHT BUS + TIN LARK live at The Hall",
      ["NIGHT BUS", "TIN LARK"],
    ],
    [
      "PALE KITES with special guests NIGHT BUS | TIN LARK",
      ["NIGHT BUS", "TIN LARK"],
    ],
    [
      "PALE KITES Plus Supports NIGHT BUS, MOTH AND TIN LARK plus supports live",
      ["NIGHT BUS", "MOTH", "TIN LARK"],
    ],
    [
      "They play their new single. Support from Night Bus and Tin Lark.",
      ["Night Bus", "Tin Lark"],
    ],
  ])("reads %s", (text, names) => {
    expect(supportFrom(`<p>${text}</p>`)).toEqual(names);
  });

  it.each([
    "PALE KITES plus supports live at The Hall",
    "PALE KITES plus supports plus supports live at The Hall",
    "PALE KITES plus supports TBC live at The Hall",
    "PALE KITES with support.",
    "Both singles have received support from BBC Introducing",
  ])("finds nobody in %s", (text) => {
    expect(supportFrom(`<p>${text}</p>`)).toEqual([]);
  });

  it("reads names listed under a heading", () => {
    const names = "<p>NIGHT\nBUS<br>TIN LARK</p><p>Pale Kites are new.</p>";
    expect(
      supportFrom(`<h3>PALE KITES</h3><p>Plus guests…</p>${names}`),
    ).toEqual(["NIGHT BUS", "TIN LARK"]);
  });

  it("doesn't take what's written about a band for names", () => {
    const about = "Pale Kites have spent the last ten years writing songs.";
    expect(supportFrom(`<p>Plus guests</p><p>${about}</p>`)).toEqual([]);
  });
});

describe("actsInSupport", () => {
  it.each([
    ["Support: Night Bus +Moth", ["Night Bus", "Moth"]],
    ["Plus Night Bus", ["Night Bus"]],
    ["Night Bus, Moth, and Tin Lark", ["Night Bus", "Moth", "Tin Lark"]],
    ["Plus Special Guests", []],
    ["", []],
  ])("reads %j", (line, names) => {
    expect(actsInSupport(line)).toEqual(names);
  });
});
