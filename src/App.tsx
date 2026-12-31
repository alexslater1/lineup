import { useState } from "react";
import { ArtistPlayer } from "./components/ArtistPlayer.tsx";
import { TopBar } from "./components/TopBar.tsx";

const ARTISTS = [
  { name: "Radiohead", spotifyId: "4Z8W4fKeB5YxbusRsdQVPb" },
  { name: "Wolf Alice", spotifyId: "3btzEQD6sugImIHPMRgkwV" },
  { name: "Oasis", spotifyId: "2DaxqgrOhkeH0fpeiQq2f4" },
  { name: "Nirvana", spotifyId: "6olE6TJLqED3rqDCT0FyPh" },
];

export default function App() {
  const [playing, setPlaying] = useState<string | null>(null);

  return (
    <>
      <TopBar />
      <main>
        <h1>Gigs in London</h1>
        <p className="lede">
          There are no gigs here yet, only a few artists to try the player with.
          Full songs need a Spotify login in this browser.
        </p>
        {ARTISTS.map(({ name, spotifyId }) => (
          <ArtistPlayer
            key={spotifyId}
            name={name}
            spotifyId={spotifyId}
            open={playing === spotifyId}
            onToggle={() =>
              setPlaying(playing === spotifyId ? null : spotifyId)
            }
          />
        ))}
      </main>
    </>
  );
}
