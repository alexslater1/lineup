import { describe, expect, it } from "vitest";
import { isSameGig, pairGigs } from "./sameGig.ts";

function show(time: string | null, title: string, artists: string[] = [title]) {
  return {
    night: "2027-03-05",
    startsAt: time && `2027-03-05T${time}:00Z`,
    title,
    artists: artists.map((name) => ({ name })),
  };
}

describe("isSameGig", () => {
  it("matches any shared artist, not only the headliner", () => {
    const support = show("20:00", "Night Bus");
    const bill = show("19:30", "Pale Kites", ["Pale Kites", "The Night Bus"]);
    expect(isSameGig(support, bill)).toBe(true);
    expect(isSameGig(show("19:30", "Zoe Lark"), bill)).toBe(false);
  });

  it("keeps the same artist on two nights apart", () => {
    const friday = show(null, "Pale Kites");
    const saturday = { ...friday, night: "2027-03-06" };
    expect(isSameGig(friday, saturday)).toBe(false);
  });

  it("keeps starts more than three hours apart as two gigs", () => {
    const early = show("16:00", "Pale Kites");
    expect(isSameGig(early, show("19:00", "Pale Kites"))).toBe(true);
    expect(isSameGig(early, show("19:01", "Pale Kites"))).toBe(false);
  });

  it("allows four hours between doors and a start", () => {
    const doors = { ...show("16:00", "Pale Kites"), isDoorsTime: true };
    expect(isSameGig(doors, show("20:00", "Pale Kites"))).toBe(true);
    expect(isSameGig(show("20:01", "Pale Kites"), doors)).toBe(false);
    const alsoDoors = { ...show("20:00", "Pale Kites"), isDoorsTime: true };
    expect(isSameGig(doors, alsoDoors)).toBe(false);
  });

  it("fits a gig with no time anywhere in the night", () => {
    const untimed = show(null, "Pale Kites");
    expect(isSameGig(untimed, show("14:00", "Pale Kites"))).toBe(true);
  });

  it("looks for an artist in a title that names none clearly", () => {
    const presented = show("19:00", "Sold out: Night Owls presents Zoë Lark!", [
      "Sold out",
    ]);
    expect(isSameGig(presented, show("20:00", "Zoe Lark"))).toBe(true);
    expect(isSameGig(show("20:00", "Zoe Lark"), presented)).toBe(true);
  });

  it("does the same when no artists are given at all", () => {
    const unnamed = show("19:00", "An Evening with Zoe Lark", []);
    expect(isSameGig(unnamed, show("19:00", "Zoe Lark"))).toBe(true);
    expect(isSameGig(unnamed, show("19:00", "Pale Kites"))).toBe(false);
  });

  it("matches an act that one side cuts short", () => {
    const short = show("19:00", "Zoe Lark & The Moths + Tin Lark", [
      "Zoe Lark",
    ]);
    const full = show("19:00", "Zoe Lark & The Moths", [
      "Zoe Lark & The Moths",
      "Tin Lark",
    ]);
    expect(isSameGig(short, full)).toBe(true);
    expect(isSameGig(full, short)).toBe(true);
  });

  it("matches the same title when only the support is named", () => {
    const support = show("19:00", "Pale Kites", ["Night Bus", "Moth"]);
    expect(isSameGig(support, show("19:00", "PALE KITES"))).toBe(true);
    expect(isSameGig(support, show("23:00", "Pale Kites"))).toBe(false);
  });

  it("keeps artists with nearly the same name apart", () => {
    const kites = show("19:00", "Pale Kites");
    expect(isSameGig(kites, show("19:00", "Pale Kite"))).toBe(false);
  });

  it("goes by the artists when both sides name them", () => {
    const aftershow = show("21:00", "Pale Kites Aftershow", ["Zoe Lark"]);
    expect(isSameGig(aftershow, show("19:00", "Pale Kites"))).toBe(false);
  });
});

describe("pairGigs", () => {
  it("pairs two shows in one night by their closest starts", () => {
    const early = show("17:00", "Pale Kites");
    const late = show("19:30", "Pale Kites");
    const savedLate = show("19:00", "Pale Kites");
    const savedEarly = show("17:30", "Pale Kites");
    const pairs = pairGigs([early, late], [savedLate, savedEarly]);
    expect(pairs.get(early)).toBe(savedEarly);
    expect(pairs.get(late)).toBe(savedLate);
  });

  it("uses each saved gig once", () => {
    const [first, second] = [
      show("19:00", "Zoe Lark"),
      show("20:00", "Zoe Lark"),
    ];
    const pairs = pairGigs([second, first], [show("19:00", "Zoe Lark")]);
    expect([...pairs.keys()]).toEqual([first]);
  });

  it("pairs a gig with no time only when nothing else fits", () => {
    const untimed = show(null, "Pale Kites");
    const early = show("14:00", "Pale Kites");
    const late = show("20:00", "Pale Kites");
    expect(pairGigs([early], [untimed]).get(early)).toBe(untimed);
    expect(pairGigs([early, late], [untimed]).size).toBe(0);
    expect(pairGigs([untimed], [early, late]).size).toBe(0);
  });
});
