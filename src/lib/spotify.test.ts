import { describe, expect, it } from "vitest";
import { spotifyIdIn } from "./spotify.ts";

const ID = "0123456789abcdefABCDEF";

describe("spotifyIdIn", () => {
  it("reads links with or without a language", () => {
    expect(
      spotifyIdIn(`https://open.spotify.com/artist/${ID}?si=x`, "artist"),
    ).toBe(ID);
    expect(
      spotifyIdIn(`https://open.spotify.com/intl-de/track/${ID}`, "track"),
    ).toBe(ID);
  });

  it("ignores links to something else", () => {
    expect(
      spotifyIdIn(`https://open.spotify.com/album/${ID}`, "artist"),
    ).toBeNull();
    expect(spotifyIdIn(undefined, "track")).toBeNull();
  });
});
