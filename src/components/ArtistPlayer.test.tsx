import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ArtistPlayer } from "./ArtistPlayer.tsx";

function render(open: boolean) {
  return renderToString(
    <ArtistPlayer
      name="Radiohead"
      spotifyId="4Z8W4fKeB5YxbusRsdQVPb"
      open={open}
      onToggle={() => {}}
    />,
  );
}

describe("ArtistPlayer", () => {
  it("loads nothing from Spotify until it's opened", () => {
    expect(render(false)).not.toContain("<iframe");
  });

  it("shows the artist's player once opened", () => {
    expect(render(true)).toContain(
      'src="https://open.spotify.com/embed/artist/4Z8W4fKeB5YxbusRsdQVPb"',
    );
  });
});
