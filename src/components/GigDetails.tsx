import { useState } from "react";
import {
  changeText,
  linkText,
  priceText,
  whenText,
  type ChosenPage,
  type Gig,
  type Venue,
} from "../lib/gigs.ts";
import type { GigMark, Mark, Marks } from "../lib/marks.ts";
import "../styles/gig-details.css";
import { ArtistPlayer } from "./ArtistPlayer.tsx";
import { MarkButtons } from "./MarkButtons.tsx";

const MARK_TEXT: Record<Mark, string> = {
  tick: "Ticked",
  cross: "Crossed off",
  heard: "Heard",
};

const ARTIST_CHOICES: { mark: Mark; text: string }[] = [
  { mark: "tick", text: "Tick" },
  { mark: "cross", text: "Cross" },
  { mark: "heard", text: "Heard" },
];

const GIG_CHOICES: { mark: GigMark; text: string }[] = [
  { mark: "interested", text: "Interested" },
  { mark: "going", text: "Going" },
];

interface GigDetailsProps {
  gig: Gig;
  venue: Venue;
  marks: Marks;
  gigMark: GigMark | null;
  editable: boolean;
  onMark(artistId: number, mark: Mark | null): Promise<string | null>;
  onMarkGig(mark: GigMark | null): Promise<string | null>;
  onChoosePage(
    artistId: number,
    page: ChosenPage | null,
  ): Promise<string | null>;
  /** Only given for a gig that can be edited. */
  onEdit?(): void;
}

/** Everything known about a gig, and its artists to listen to and mark. */
export function GigDetails({
  gig,
  venue,
  marks,
  gigMark,
  editable,
  onMark,
  onMarkGig,
  onChoosePage,
  onEdit,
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
      {gig.ticketUrl && (
        <a
          className="action"
          href={gig.ticketUrl}
          target="_blank"
          rel="noreferrer"
        >
          {linkText(gig)}
        </a>
      )}
      {onEdit && (
        <button className="action" type="button" onClick={onEdit}>
          Edit gig
        </button>
      )}
      {editable && (
        <MarkButtons
          label="Mark this gig"
          choices={GIG_CHOICES}
          mark={gigMark}
          onChange={onMarkGig}
        />
      )}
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
              onChoosePage={
                editable ? (page) => onChoosePage(artist.id, page) : undefined
              }
            >
              {editable ? (
                <MarkButtons
                  label={`Mark ${artist.name}`}
                  choices={ARTIST_CHOICES}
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
