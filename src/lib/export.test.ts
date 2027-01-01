import { describe, expect, it } from "vitest";
import { exportName, withAddress, withMissed, withNames } from "./export.ts";

describe("withNames", () => {
  it("names the artists in order and keeps the rest of the gig", () => {
    const gig = {
      night: "2025-06-14",
      note: "Lost my hat.",
      artists: [
        { id: 2, name: "Nettle" },
        { id: 1, name: "Mara Quill" },
      ],
    };
    expect(withNames(gig)).toEqual({
      night: "2025-06-14",
      note: "Lost my hat.",
      artists: ["Nettle", "Mara Quill"],
    });
  });
});

describe("withMissed", () => {
  it("keeps the whole line-up and says who was missed", () => {
    const artists = [
      { name: "Nettle", seen: true },
      { name: "Mara Quill", seen: false },
    ];
    expect(withMissed({ night: "2025-06-14", artists })).toEqual({
      night: "2025-06-14",
      artists: ["Nettle", "Mara Quill"],
      didntSee: ["Mara Quill"],
    });
  });
});

describe("withAddress", () => {
  it("gives the page's address", () => {
    const page = { artist: "Nettle", spotifyId: "0000000000000000000001" };
    expect(withAddress(page)).toEqual({
      artist: "Nettle",
      spotifyUrl: "https://open.spotify.com/artist/0000000000000000000001",
    });
  });

  it("keeps an artist who isn't on Spotify", () => {
    expect(withAddress({ artist: "Nettle", spotifyId: null })).toEqual({
      artist: "Nettle",
      spotifyUrl: null,
    });
  });
});

describe("exportName", () => {
  it("has the date in London", () => {
    expect(exportName(new Date("2027-07-04T23:30:00Z"))).toBe(
      "lineup-2027-07-05.json",
    );
  });
});
