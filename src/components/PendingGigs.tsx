import { longDate } from "../lib/dates.ts";
import { changeText, type Gig, type Venue } from "../lib/gigs.ts";
import "../styles/pending-gigs.css";

interface PendingGigsProps {
  /** In date order. */
  gigs: Gig[];
  venues: Venue[];
}

/** The gigs marked going that have passed, latest first. */
export function PendingGigs({ gigs, venues }: PendingGigsProps) {
  return (
    <div className="pending-gigs">
      <h2>Waiting for the diary</h2>
      {gigs.length > 0 ? (
        <p>
          You marked these gigs as going, and they've now passed. They're being
          kept for the diary, which isn't here yet.
        </p>
      ) : (
        <p>Nothing is waiting. Gigs marked going appear here once they pass.</p>
      )}
      <ul>
        {gigs.toReversed().map((gig) => {
          const [headliner, ...supports] = gig.artists.map(({ name }) => name);
          const venue = venues.find(({ id }) => id === gig.venueId);
          const change = changeText(gig);
          return (
            <li key={gig.id}>
              {change && <span className="change">{change}</span>}
              <h3>{headliner ?? gig.title}</h3>
              {supports.length > 0 && <p>{supports.join(", ")}</p>}
              <p>
                {longDate(gig.night)}
                {venue && `, ${venue.name}`}
              </p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
