import { shortDate } from "../lib/dates.ts";
import type { VenueGigs } from "../lib/gigs.ts";
import { isCrossedOff, type GigMarks, type Marks } from "../lib/marks.ts";
import "../styles/night-list.css";
import { GigSummary } from "./GigSummary.tsx";
import { VenueLink } from "./VenueLink.tsx";

interface NightListProps {
  nights: string[];
  /** The night to pick out, if it's one of these. */
  tonight: string;
  rows: VenueGigs[];
  marks: Marks;
  gigMarks: GigMarks;
}

/** One night after another, each with its gigs in venue order. */
export function NightList({
  nights,
  tonight,
  rows,
  marks,
  gigMarks,
}: NightListProps) {
  const gigsByNight = nights.map((night) => ({
    night,
    gigs: rows.flatMap(({ venue, gigs }) =>
      gigs.filter((gig) => gig.night === night).map((gig) => ({ venue, gig })),
    ),
  }));
  return (
    <div className="night-list">
      {gigsByNight.map(({ night, gigs }) => (
        <section key={night} id={`night-${night}`}>
          <h2 aria-current={night === tonight ? "date" : undefined}>
            {shortDate(night)}
          </h2>
          <ul>
            {gigs.map(({ venue, gig }) => (
              <li key={gig.id}>
                <VenueLink venue={venue} />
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
