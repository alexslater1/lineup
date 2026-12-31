import type { ReactNode } from "react";
import type { Artist, ChosenPage } from "../lib/gigs.ts";
import "../styles/artist-player.css";
import { PageChooser } from "./PageChooser.tsx";

interface ArtistPlayerProps {
  artist: Artist;
  open: boolean;
  onToggle(): void;
  /** Only given to the owner. Returns a message if it couldn't save. */
  onChoosePage?(page: ChosenPage | null): Promise<string | null>;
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
  onChoosePage,
  children,
}: ArtistPlayerProps) {
  const { name, chosenPage, youtubeUrl, instagramUrl } = artist;
  const { spotifyId } = chosenPage ?? artist;
  const isGuess = !chosenPage && artist.spotifyIsGuess;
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
      {spotifyId && isGuess && (
        <p>Matched by name, so this could be a different {name}.</p>
      )}
      {chosenPage && !spotifyId && <p>Not on Spotify.</p>}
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
          !chosenPage && (
            <ArtistLink
              href={`https://open.spotify.com/search/${encodeURIComponent(name)}/artists`}
              text="Search Spotify"
              label={`Search Spotify for ${name}`}
            />
          )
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
        {onChoosePage && (
          <PageChooser artist={artist} onChoose={onChoosePage} />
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
