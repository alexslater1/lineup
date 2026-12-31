import "../styles/artist-player.css";

interface ArtistPlayerProps {
  name: string;
  spotifyId: string;
  open: boolean;
  onToggle(): void;
}

/** An artist's name, with a Spotify player that loads only once it's opened. */
export function ArtistPlayer({
  name,
  spotifyId,
  open,
  onToggle,
}: ArtistPlayerProps) {
  return (
    <div className="artist-player">
      <h2>{name}</h2>
      <button
        type="button"
        aria-expanded={open}
        aria-label={open ? `Close ${name}'s player` : `Listen to ${name}`}
        onClick={onToggle}
      >
        {open ? "Close" : "Listen"}
      </button>
      <a
        href={`https://open.spotify.com/artist/${spotifyId}`}
        target="_blank"
        rel="noreferrer"
        aria-label={`Open ${name} in Spotify`}
      >
        Open in Spotify
      </a>
      {open && (
        <iframe
          src={`https://open.spotify.com/embed/artist/${spotifyId}`}
          title={`${name} on Spotify`}
          height={352}
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
        />
      )}
    </div>
  );
}
