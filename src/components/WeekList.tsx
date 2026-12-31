import { shortDate } from "../lib/dates.ts";
import type { VenueWeek } from "../lib/gigs.ts";
import { isCrossedOff, type GigMarks, type Marks } from "../lib/marks.ts";
import "../styles/week-list.css";
import { GigSummary } from "./GigSummary.tsx";

interface WeekListProps {
  nights: string[];
  /** The night to pick out, if it's one of these. */
  tonight: string;
  rows: VenueWeek[];
  marks: Marks;
  gigMarks: GigMarks;
}

/** The nights that have gigs, each with its gigs in venue order. */
export function WeekList({
  nights,
  tonight,
  rows,
  marks,
  gigMarks,
}: WeekListProps) {
  const nightsWithGigs = nights
    .map((night) => ({
      night,
      gigs: rows.flatMap(({ venue, gigs }) =>
        gigs
          .filter((gig) => gig.night === night)
          .map((gig) => ({ venue, gig })),
      ),
    }))
    .filter(({ gigs }) => gigs.length > 0);
  return (
    <div className="week-list">
      {nightsWithGigs.map(({ night, gigs }) => (
        <section key={night}>
          <h2 aria-current={night === tonight ? "date" : undefined}>
            {shortDate(night)}
          </h2>
          <ul>
            {gigs.map(({ venue, gig }) => (
              <li key={gig.id}>
                <a
                  className="venue"
                  href={venue.listingsUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  {venue.name}
                </a>
                <GigSummary
                  gig={gig}
                  mark={gigMarks.get(gig.id) ?? null}
                  crossedOff={isCrossedOff(gig, marks, gigMarks)}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
