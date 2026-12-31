import { describe, expect, it } from "vitest";
import { actsInTitle } from "./title.ts";

describe("actsInTitle", () => {
  it.each([
    ["Pale Kites", ["Pale Kites"]],
    [
      "PALE KITES + NIGHT BUS + TIN LARK",
      ["PALE KITES", "NIGHT BUS", "TIN LARK"],
    ],
    ["Pale Kites w/ Night Bus", ["Pale Kites", "Night Bus"]],
    ["Pale Kites feat. Night Bus", ["Pale Kites", "Night Bus"]],
    ["Pale Kites - Live in Concert", ["Pale Kites"]],
    ["Pale Kites: The Autumn Tour", ["Pale Kites"]],
    ["Pale Kites live in London", ["Pale Kites"]],
  ])("reads %s", (title, acts) => {
    expect(actsInTitle(title)).toEqual(acts);
  });

  it.each([
    "SUPPORTS TBC",
    "Special Guests",
    "very special guest TBA",
    "more TBA",
  ])("ignores %s", (placeholder) => {
    expect(actsInTitle(`Pale Kites + ${placeholder}`)).toEqual(["Pale Kites"]);
  });

  it("doesn't split names with an ampersand or a hyphen", () => {
    expect(actsInTitle("Tin-Lark & the Moths")).toEqual([
      "Tin-Lark & the Moths",
    ]);
  });

  it("falls back to the whole title", () => {
    expect(actsInTitle("Special Guests")).toEqual(["Special Guests"]);
  });
});
