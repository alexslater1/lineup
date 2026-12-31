import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Artist } from "../lib/gigs.ts";
import { ArtistPlayer } from "./ArtistPlayer.tsx";

const ARTIST: Artist = {
  id: 1,
  name: "Oak & Ash",
  spotifyId: "0000000000000000000001",
  spotifyIsGuess: false,
  youtubeUrl: null,
  instagramUrl: null,
};

function render(changes: Partial<Artist>, open = false) {
  return renderToString(
    <ArtistPlayer
      artist={{ ...ARTIST, ...changes }}
      open={open}
      onToggle={() => {}}
    />,
  );
}

describe("ArtistPlayer", () => {
  it("loads nothing from Spotify until it's opened", () => {
    expect(render({})).not.toContain("<iframe");
  });

  it("shows the artist's player once opened", () => {
    expect(render({}, true)).toContain(
      'src="https://open.spotify.com/embed/artist/0000000000000000000001"',
    );
  });

  it("says when the page is a guess", () => {
    expect(render({})).not.toContain("Matched by name");
    expect(render({ spotifyIsGuess: true })).toContain("Matched by name");
  });

  it("offers a search and other links for an artist with no Spotify page", () => {
    const html = render({
      spotifyId: null,
      youtubeUrl: "https://www.youtube.com/@oakandash",
    });
    expect(html).not.toContain("Listen");
    expect(html).toContain(
      'href="https://open.spotify.com/search/Oak%20%26%20Ash/artists"',
    );
    expect(html).toContain('href="https://www.youtube.com/@oakandash"');
  });
});
