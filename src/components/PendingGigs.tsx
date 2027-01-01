import { useState } from "react";
import { longDate } from "../lib/dates.ts";
import { changeText, type Gig, type Venue } from "../lib/gigs.ts";
import "../styles/pending-gigs.css";

interface PendingGigsProps {
  /** In date order. */
  gigs: Gig[];
  venues: Venue[];
  /**
   * Moves a gig to the diary, or returns a message saying why it couldn't.
   * `missed` has the IDs of artists the owner didn't see.
   */
  onWent(gig: Gig, venue: Venue, missed: number[]): Promise<string | null>;
  /** Takes a gig off the list, or returns a message saying why it couldn't. */
  onMissed(gig: Gig): Promise<string | null>;
}

/** The gigs marked going that have passed, latest first. */
export function PendingGigs({
  gigs,
  venues,
  onWent,
  onMissed,
}: PendingGigsProps) {
  return (
    <div className="pending-gigs">
      <h2>Waiting for the diary</h2>
      {gigs.length > 0 ? (
        <p>
          You marked these gigs as going, and they've now passed. Say you went
          to one and it moves to <a href="#/diary">the diary</a>.
        </p>
      ) : (
        <p>
          Nothing is waiting. Gigs marked going appear here once they pass, and
          the ones you went to are in <a href="#/diary">the diary</a>.
        </p>
      )}
      <ul>
        {gigs.toReversed().map((gig) => {
          const venue = venues.find(({ id }) => id === gig.venueId);
          return (
            venue && (
              <PendingGig
                key={gig.id}
                gig={gig}
                venue={venue}
                onWent={(missed) => onWent(gig, venue, missed)}
                onMissed={() => onMissed(gig)}
              />
            )
          );
        })}
      </ul>
    </div>
  );
}

interface PendingGigProps {
  gig: Gig;
  venue: Venue;
  onWent(missed: number[]): Promise<string | null>;
  onMissed(): Promise<string | null>;
}

function PendingGig({ gig, venue, onWent, onMissed }: PendingGigProps) {
  const [problem, setProblem] = useState<string | null>(null);
  const [missed, setMissed] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);
  const [headliner, ...supports] = gig.artists.map(({ name }) => name);
  const name = headliner ?? gig.title;
  const change = changeText(gig);

  async function save(answer: () => Promise<string | null>) {
    setSaving(true);
    setProblem(null);
    setProblem(await answer());
    setSaving(false);
  }

  function confirmMissed() {
    if (
      window.confirm(`Take ${name} off this list? It won't be in the diary.`)
    ) {
      save(onMissed);
    }
  }

  return (
    <li>
      {change && <span className="change">{change}</span>}
      <h3>{name}</h3>
      {supports.length > 0 && <p>{supports.join(", ")}</p>}
      <p>
        {longDate(gig.night)}, {venue.name}
      </p>
      {supports.length > 0 && (
        <details>
          <summary>Didn't see everyone?</summary>
          <p>Tick anyone you missed, then say you went.</p>
          {gig.artists.map((artist) => (
            <label key={artist.id}>
              <input
                type="checkbox"
                disabled={saving}
                checked={missed.includes(artist.id)}
                onChange={(event) =>
                  setMissed(
                    event.target.checked
                      ? [...missed, artist.id]
                      : missed.filter((id) => id !== artist.id),
                  )
                }
              />
              {artist.name}
            </label>
          ))}
        </details>
      )}
      <div
        className="answers"
        role="group"
        aria-label={`Did you go to ${name}?`}
      >
        <button
          type="button"
          disabled={saving}
          onClick={(event) => {
            // The next gig moves up once this one is saved, so the second
            // press of a double one would land on that
            if (event.detail <= 1) save(() => onWent(missed));
          }}
        >
          I went
        </button>
        <button type="button" disabled={saving} onClick={confirmMissed}>
          I didn't go
        </button>
      </div>
      {problem && <p role="alert">{problem}</p>}
    </li>
  );
}
