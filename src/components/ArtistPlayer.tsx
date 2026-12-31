import type { ReactNode } from "react";
import type { Artist } from "../lib/gigs.ts";
import "../styles/artist-player.css";

interface ArtistPlayerProps {
  artist: Artist;
  open: boolean;
  onToggle(): void;
  /** Shown between the player and the links. */
  children?: ReactNode;
}

/**
 * An artist's name and where to hear them. The Spotify player loads only once
 * it's opened.
 */
export function ArtistPlayer({
  artist,
  open,
  onToggle,
  children,
}: ArtistPlayerProps) {
  const { name, spotifyId, spotifyIsGuess, youtubeUrl, instagramUrl } = artist;
  return (
    <li className="artist-player">
      <h3>{name}</h3>
      {spotifyId && (
        <button
          type="button"
          aria-expanded={open}
          aria-label={open ? `Hide ${name}'s player` : `Listen to ${name}`}
          onClick={onToggle}
        >
          {open ? "Hide" : "Listen"}
        </button>
      )}
      {spotifyId && spotifyIsGuess && (
        <p>Matched by name, so this could be a different {name}.</p>
      )}
      {spotifyId && open && (
        <iframe
          src={`https://open.spotify.com/embed/artist/${spotifyId}`}
          title={`${name} on Spotify`}
          height={352}
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
        />
      )}
      {children}
      <div className="links">
        {spotifyId ? (
          <ArtistLink
            href={`https://open.spotify.com/artist/${spotifyId}`}
            text="Open in Spotify"
            label={`Open ${name} in Spotify`}
          />
        ) : (
          <ArtistLink
            href={`https://open.spotify.com/search/${encodeURIComponent(name)}/artists`}
            text="Search Spotify"
            label={`Search Spotify for ${name}`}
          />
        )}
        {youtubeUrl && (
          <ArtistLink
            href={youtubeUrl}
            text="YouTube"
            label={`${name} on YouTube`}
          />
        )}
        {instagramUrl && (
          <ArtistLink
            href={instagramUrl}
            text="Instagram"
            label={`${name} on Instagram`}
          />
        )}
      </div>
    </li>
  );
}

interface ArtistLinkProps {
  href: string;
  text: string;
  /** Names the artist too, for screen readers. */
  label: string;
}

function ArtistLink({ href, text, label }: ArtistLinkProps) {
  return (
    <a href={href} target="_blank" rel="noreferrer" aria-label={label}>
      {text}
    </a>
  );
}
