import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { findArtist, spotifyIdIn } from "./spotify.ts";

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

describe("findArtist", () => {
  const fetchPage = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", fetchPage);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    fetchPage.mockReset();
  });

  const artistsNamed = (...names: string[]) =>
    names.map((name, i) => ({ id: `artist-${i + 1}`, name }));

  const track = (...names: string[]) =>
    Response.json({ artists: artistsNamed(...names) });

  const results = (...names: string[]) =>
    Response.json({ artists: { items: artistsNamed(...names) } });

  async function find(name: string, trackId?: string) {
    const page = findArtist("token", name, trackId);
    page.catch(() => {}); // the timers run before the test looks at it
    await vi.runAllTimersAsync();
    return page;
  }

  it("guesses when one artist has the name", async () => {
    fetchPage.mockResolvedValueOnce(results("Pale Kates", "PALE KITES"));
    expect(await find("Pale Kites")).toEqual({
      spotifyId: "artist-2",
      isGuess: true,
    });
  });

  it("finds nobody when several artists have the name, or none", async () => {
    fetchPage.mockResolvedValueOnce(results("Pale Kites", "The Pale Kites"));
    expect(await find("Pale Kites")).toBeNull();
    fetchPage.mockResolvedValueOnce(results("Pale Kates"));
    expect(await find("Pale Kites")).toBeNull();
  });

  it("is sure of the artist on a track from the listing", async () => {
    fetchPage.mockResolvedValueOnce(track("Night Bus", "Pale Kites"));
    expect(await find("Pale Kites", ID)).toEqual({
      spotifyId: "artist-2",
      isGuess: false,
    });
    expect(fetchPage).toHaveBeenCalledOnce();
  });

  it("searches when the track is by someone else or has gone", async () => {
    const guess = { spotifyId: "artist-1", isGuess: true };
    fetchPage
      .mockResolvedValueOnce(track("Night Bus"))
      .mockResolvedValueOnce(results("Pale Kites"));
    expect(await find("Pale Kites", ID)).toEqual(guess);
    fetchPage
      .mockResolvedValueOnce(new Response("", { status: 404 }))
      .mockResolvedValueOnce(results("Pale Kites"));
    expect(await find("Pale Kites", ID)).toEqual(guess);
  });

  it("fails when Spotify asks it to slow down", async () => {
    fetchPage.mockResolvedValueOnce(new Response("", { status: 429 }));
    await expect(find("Pale Kites")).rejects.toThrow("429");
  });
});
