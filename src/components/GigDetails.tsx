import { useState } from "react";
import {
  changeText,
  priceText,
  whenText,
  type Gig,
  type Venue,
} from "../lib/gigs.ts";
import type { Mark, Marks } from "../lib/marks.ts";
import "../styles/gig-details.css";
import { ArtistPlayer } from "./ArtistPlayer.tsx";
import { MarkButtons } from "./MarkButtons.tsx";

const MARK_TEXT: Record<Mark, string> = {
  tick: "Ticked",
  cross: "Crossed off",
  heard: "Heard",
};

interface GigDetailsProps {
  gig: Gig;
  venue: Venue;
  marks: Marks;
  editable: boolean;
  onMark(artistId: number, mark: Mark | null): Promise<string | null>;
}

/** Everything known about a gig, and its artists to listen to and mark. */
export function GigDetails({
  gig,
  venue,
  marks,
  editable,
  onMark,
}: GigDetailsProps) {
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
        {gig.artists.map((artist) => {
          const mark = marks.get(artist.id) ?? null;
          return (
            <ArtistPlayer
              key={artist.id}
              artist={artist}
              open={artist.id === playing}
              onToggle={() =>
                setPlaying(artist.id === playing ? null : artist.id)
              }
            >
              {editable ? (
                <MarkButtons
                  artistName={artist.name}
                  mark={mark}
                  onChange={(next) => onMark(artist.id, next)}
                />
              ) : (
                mark && <p>{MARK_TEXT[mark]}</p>
              )}
            </ArtistPlayer>
          );
        })}
      </ul>
    </div>
  );
}
