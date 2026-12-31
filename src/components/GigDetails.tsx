import { useState } from "react";
import {
  changeText,
  priceText,
  whenText,
  type Gig,
  type Venue,
} from "../lib/gigs.ts";
import "../styles/gig-details.css";
import { ArtistPlayer } from "./ArtistPlayer.tsx";

/** Everything known about a gig, and its artists to listen to. */
export function GigDetails({ gig, venue }: { gig: Gig; venue: Venue }) {
  // One player at a time, so two artists can't play over each other
  const [playing, setPlaying] = useState<number | null>(null);
  const change = changeText(gig);
  return (
    <div className="gig-details">
      {change && <span className="change">{change}</span>}
      <h2>{gig.title}</h2>
      <dl>
        <dt>When</dt>
        <dd>{whenText(gig)}</dd>
        <dt>Where</dt>
        <dd>
          <a href={venue.listingsUrl} target="_blank" rel="noreferrer">
            {venue.name}
          </a>
        </dd>
        <dt>Genre</dt>
        <dd>{gig.genre ?? "Not listed"}</dd>
        <dt>Price</dt>
        <dd>{priceText(gig) ?? "Not listed"}</dd>
      </dl>
      <a
        className="tickets"
        href={gig.ticketUrl}
        target="_blank"
        rel="noreferrer"
      >
        See tickets
      </a>
      <ul>
        {gig.artists.map((artist) => (
          <ArtistPlayer
            key={artist.id}
            artist={artist}
            open={artist.id === playing}
            onToggle={() =>
              setPlaying(artist.id === playing ? null : artist.id)
            }
          />
        ))}
      </ul>
    </div>
  );
}
