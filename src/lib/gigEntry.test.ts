import { describe, expect, it } from "vitest";
import { artistsWhoLeft, gigFormValues, readGigForm } from "./gigEntry.ts";
import type { Gig } from "./gigs.ts";

function form(
  changes: Record<string, string> = {},
  artists = ["Mara Quill"],
): FormData {
  const data = new FormData();
  const fields = {
    venue: "foundry",
    day: "2027-07-09",
    time: "19:30",
    price: "",
    ticketUrl: "",
    ...changes,
  };
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  for (const artist of artists) data.append("artist", artist);
  return data;
}

describe("readGigForm", () => {
  it("takes an artist from each field, skipping empty ones", () => {
    const artists = ["Mara Quill ", " ", "Oak, Ash & Elm", ""];
    expect(readGigForm(form({}, artists), "a")).toMatchObject({
      title: "Mara Quill, Oak, Ash & Elm",
      artists: ["Mara Quill", "Oak, Ash & Elm"],
    });
  });

  it("puts a start after midnight in the night before", () => {
    expect(readGigForm(form({ time: "00:30" }), "a")).toMatchObject({
      night: "2027-07-08",
      startsAt: "2027-07-09T00:30",
    });
  });

  it("leaves out what isn't known", () => {
    expect(readGigForm(form({ time: "" }), "a")).toMatchObject({
      night: "2027-07-09",
      startsAt: null,
      price: null,
      ticketUrl: null,
    });
  });

  it.each([
    ["0", 0],
    ["11", 1100],
    ["8.20", 820],
    ["19.99", 1999],
  ])("reads a price of %s as %i pence", (price, pence) => {
    expect(readGigForm(form({ price }), "a").price).toBe(pence);
  });
});

describe("artistsWhoLeft", () => {
  it("gives only the artists no longer named, however they're spelled", () => {
    const before = ["The Night Bus", "Nettle"].map((name, id) => ({
      id,
      name,
      spotifyId: null,
      spotifyIsGuess: false,
      chosenPage: null,
      youtubeUrl: null,
      instagramUrl: null,
    }));
    expect(artistsWhoLeft(before, ["Mara Quill", "NIGHT BUS"])).toEqual([1]);
    expect(artistsWhoLeft([], ["Mara Quill"])).toEqual([]);
  });
});

describe("gigFormValues", () => {
  it("fills in the form so that saving it again changes nothing", () => {
    const gig: Gig = {
      id: 1,
      venueId: "foundry",
      source: "by-hand",
      sourceId: "a",
      night: "2027-07-08",
      startsAt: "2027-07-08T23:30:00Z",
      title: "Mara Quill, Nettle",
      genre: null,
      priceFrom: 1250,
      priceTo: 1250,
      status: "scheduled",
      movedFrom: null,
      ticketUrl: null,
      listed: true,
      artists: ["Mara Quill", "Nettle"].map((name, id) => ({
        id,
        name,
        spotifyId: null,
        spotifyIsGuess: false,
        chosenPage: null,
        youtubeUrl: null,
        instagramUrl: null,
      })),
    };
    expect(
      readGigForm(form(gigFormValues(gig), ["Mara Quill", "Nettle"]), "a"),
    ).toEqual({
      sourceId: "a",
      venueId: "foundry",
      night: "2027-07-08",
      startsAt: "2027-07-09T00:30",
      title: "Mara Quill, Nettle",
      price: 1250,
      ticketUrl: null,
      artists: ["Mara Quill", "Nettle"],
    });
  });
});
