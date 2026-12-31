import { describe, expect, it } from "vitest";
import { actsInBill, actsInTitle, tidyTitle } from "./title.ts";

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

describe("actsInBill", () => {
  it.each([
    [
      "Pale Kites, Night Bus, Tin Lark",
      ["Pale Kites", "Night Bus", "Tin Lark"],
    ],
    ["Pale Kites/Night Bus/Tin Lark", ["Pale Kites", "Night Bus", "Tin Lark"]],
    ["Pale Kites // Night Bus", ["Pale Kites", "Night Bus"]],
    ["Pale Kites / Night Bus", ["Pale Kites", "Night Bus"]],
    ["Pale Kites plus Night Bus", ["Pale Kites", "Night Bus"]],
    ["Night Owls Presents... Pale Kites", ["Pale Kites"]],
    ["Loud Fridays #12. Pale Kites,Night Bus", ["Pale Kites", "Night Bus"]],
    ["Loud Fridays: Pale Kites + friends", ["Pale Kites"]],
    ["Pale Kites: The Autumn Tour", ["Pale Kites"]],
    ["Pale Kites (Album Launch) + Night Bus", ["Pale Kites", "Night Bus"]],
    ["Pale Kites Live:", ["Pale Kites"]],
    ["Pale Kites x Night Bus", ["Pale Kites", "Night Bus"]],
    [
      "Pale Kites, Night Bus & Tin Lark",
      ["Pale Kites", "Night Bus", "Tin Lark"],
    ],
    [
      "Night Bus, Tin Lark and the Moths",
      ["Night Bus", "Tin Lark and the Moths"],
    ],
    ["Tin Lark & Moth", ["Tin Lark & Moth"]],
    [
      "Pale Kites – Night Bus – Tin Lark – Moth",
      ["Pale Kites", "Night Bus", "Tin Lark", "Moth"],
    ],
    ["Pale Kites – UK – Autumn Tour", ["Pale Kites"]],
    ["Loud Week - Day Two - Pale Kites, Moth", ["Pale Kites", "Moth"]],
    ["Pale Kites, Moth - Loud Week Day Two", ["Pale Kites", "Moth"]],
    ["Fun20 x IVW: Pale Kites", ["Pale Kites"]],
    ["Pale Kites + special guest Moth", ["Pale Kites", "Moth"]],
    ["Pale Kites – w/ Moth", ["Pale Kites", "Moth"]],
    ["Pale Kites + Guest In A Hat", ["Pale Kites", "Guest In A Hat"]],
    [
      "Pale Kites single launch with support from Moth and Tin Lark",
      ["Pale Kites", "Moth", "Tin Lark"],
    ],
    ["New Music #21", ["New Music #21"]],
    ["Pale Kites “Feathers” – Live in London", ["Pale Kites"]],
    ["Pale Kites Album Launch", ["Pale Kites"]],
    ["T(i)n Lark (solo)", ["T(i)n Lark"]],
    ["Independent Venue Week: Pale Kites", ["Pale Kites"]],
    ["Night Owls Presents: Pale Kites UK Tour (London)", ["Pale Kites"]],
    ["Pale Kites Farewell Show", ["Pale Kites"]],
    ["AC/DC UK", ["AC/DC UK"]],
    ["Special Guests", ["Special Guests"]],
  ])("reads %s", (title, acts) => {
    expect(actsInBill(title)).toEqual(acts);
  });
});

describe("tidyTitle", () => {
  it.each([
    "Pale Kites at Hope & Anchor",
    "Pale Kites Live at The Hope and Anchor, Islington, 5 March 2027",
    "Pale Kites @ HOPE AND ANCHOR",
    "Pale Kites – Live at Hope & Anchor",
    "Pale Kites - Hope & Anchor - London",
    "**SOLD OUT** Pale Kites",
    "SOLD OUT: Pale Kites",
    "Pale Kites (SOLD OUT)",
  ])("tidies %s", (title) => {
    expect(tidyTitle(title, "Hope & Anchor")).toBe("Pale Kites");
  });

  it("leaves a title that's only the venue's name", () => {
    expect(tidyTitle("The Hall", "The Hall")).toBe("The Hall");
  });
});
