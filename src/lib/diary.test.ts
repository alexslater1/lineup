import { describe, expect, it } from "vitest";
import {
  billing,
  diaryEntry,
  groupByYear,
  readDiaryForm,
  readReview,
  venueSuggestions,
  type DiaryGig,
} from "./diary.ts";
import type { Gig, Venue } from "./gigs.ts";

function gig(change: Partial<DiaryGig>): DiaryGig {
  return {
    id: 1,
    sourceId: "made-up:1",
    night: "2025-06-14",
    venue: "The Old Granary",
    city: "Leeds",
    title: null,
    rating: null,
    setlistUrl: null,
    artists: [
      { id: 1, name: "Mara Quill", seen: true },
      { id: 2, name: "Nettle", seen: true },
    ],
    ...change,
  };
}

describe("diaryEntry", () => {
  it("keeps only the night, venue, artists and who was missed", () => {
    const venue: Venue = {
      id: "foundry",
      name: "The Foundry",
      listingsUrl: "https://example.com/foundry",
      listed: true,
      collected: true,
      lastReadAt: null,
    };
    const listing: Gig = {
      id: 12,
      venueId: "foundry",
      source: "ticketmaster",
      sourceId: "a1",
      night: "2027-03-05",
      startsAt: "2027-03-05T19:00:00Z",
      title: "Mara Quill: The Long Way Home Tour",
      genre: "Folk",
      priceFrom: 1200,
      priceTo: 1500,
      status: "rescheduled",
      movedFrom: "2027-03-04",
      ticketUrl: "https://example.com/tickets/a1",
      listed: false,
      artists: ["Mara Quill", "The Tin Harbour"].map((name, id) => ({
        id,
        name,
        spotifyId: null,
        spotifyIsGuess: false,
        chosenPage: null,
        youtubeUrl: null,
        instagramUrl: null,
      })),
    };
    expect(diaryEntry(listing, venue, [1])).toEqual({
      sourceId: "lineup:12",
      night: "2027-03-05",
      venue: "The Foundry",
      city: null,
      title: null,
      artists: [
        { name: "Mara Quill", seen: true },
        { name: "The Tin Harbour", seen: false },
      ],
    });
  });
});

describe("readDiaryForm", () => {
  function form(fields: Record<string, string>, artists: string[]): FormData {
    const data = new FormData();
    for (const [name, value] of Object.entries(fields)) data.set(name, value);
    for (const artist of artists) data.append("artist", artist);
    return data;
  }

  it("reads a festival, trimming what was typed", () => {
    const fields = {
      night: "2024-08-24",
      venue: " Saltmarsh Farm ",
      city: "Whitstable ",
      title: " Saltmarsh Weekender",
    };
    const artists = ["Mara Quill", "", " Oak, Ash & Elm "];
    expect(readDiaryForm(form(fields, artists), "a")).toEqual({
      sourceId: "a",
      night: "2024-08-24",
      venue: "Saltmarsh Farm",
      city: "Whitstable",
      title: "Saltmarsh Weekender",
      artists: [
        { name: "Mara Quill", seen: true },
        { name: "Oak, Ash & Elm", seen: true },
      ],
    });
  });

  it("knows who was missed when there's an empty field above them", () => {
    const data = form({}, ["Mara Quill", "", "Nettle", "Élan"]);
    data.append("missed", "2");
    expect(readDiaryForm(data, "a").artists).toEqual([
      { name: "Mara Quill", seen: true },
      { name: "Nettle", seen: false },
      { name: "Élan", seen: true },
    ]);
  });

  it("leaves out a city or festival that's blank", () => {
    const fields = {
      night: "2024-08-24",
      venue: "The Foundry",
      city: " ",
      title: "",
    };
    expect(readDiaryForm(form(fields, ["Nettle"]), "a")).toMatchObject({
      city: null,
      title: null,
    });
  });
});

describe("readReview", () => {
  function review(rating: string, note: string) {
    const form = new FormData();
    form.set("rating", rating);
    form.set("note", note);
    return readReview(form);
  }

  it("reads the rating as a number and tidies the note", () => {
    expect(review("10", "  Lost my hat.\nWorth it. ")).toEqual({
      rating: 10,
      note: "Lost my hat.\nWorth it.",
    });
  });

  it("leaves out what wasn't filled in", () => {
    expect(review("", " \n ")).toEqual({ rating: null, note: null });
  });
});

describe("venueSuggestions", () => {
  it("sorts venues and gives each one once, as first spelled", () => {
    expect(
      venueSuggestions(["The Foundry", "Boiler Room", "FOUNDRY", "Élan Hall"]),
    ).toEqual(["Boiler Room", "Élan Hall", "The Foundry"]);
  });
});

describe("groupByYear", () => {
  it("splits gigs at the new year and keeps their order", () => {
    const gigs = [
      gig({ id: 4, night: "2026-01-01" }),
      gig({ id: 3, night: "2025-12-31" }),
      gig({ id: 2, night: "2025-02-01" }),
      gig({ id: 1, night: "2023-07-08" }),
    ];
    expect(
      groupByYear(gigs).map(({ year, gigs }) => [
        year,
        gigs.map(({ id }) => id),
      ]),
    ).toEqual([
      ["2026", [4]],
      ["2025", [3, 2]],
      ["2023", [1]],
    ]);
  });
});

describe("billing", () => {
  it("puts the headliner first and the support after", () => {
    expect(billing(gig({}))).toEqual({
      name: "Mara Quill",
      others: ["Nettle"],
      missed: [],
    });
  });

  it("lists anyone missed apart, and keeps a missed headliner's name", () => {
    const artists = ["Mara Quill", "Nettle", "Élan"].map((name, id) => ({
      id,
      name,
      seen: name === "Nettle",
    }));
    expect(billing(gig({ artists }))).toEqual({
      name: "Mara Quill",
      others: ["Nettle"],
      missed: ["Mara Quill", "Élan"],
    });
    expect(billing(gig({ artists, title: "Saltmarsh Weekender" }))).toEqual({
      name: "Saltmarsh Weekender",
      others: ["Nettle"],
      missed: ["Mara Quill", "Élan"],
    });
  });

  it("uses a festival's name and lists everyone", () => {
    expect(billing(gig({ title: "Saltmarsh Weekender" }))).toEqual({
      name: "Saltmarsh Weekender",
      others: ["Mara Quill", "Nettle"],
      missed: [],
    });
  });

  it("falls back to the venue when nobody is on the bill", () => {
    expect(billing(gig({ artists: [] }))).toEqual({
      name: "The Old Granary",
      others: [],
      missed: [],
    });
  });
});
