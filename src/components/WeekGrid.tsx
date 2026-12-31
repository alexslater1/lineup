import { shortDate, weekNights } from "../lib/dates.ts";
import type { VenueWeek } from "../lib/gigs.ts";
import { isCrossedOff, type GigMarks, type Marks } from "../lib/marks.ts";
import "../styles/week-grid.css";
import { GigSummary } from "./GigSummary.tsx";

interface WeekGridProps {
  monday: string;
  /** The night to pick out, if it's in this week. */
  tonight: string;
  rows: VenueWeek[];
  marks: Marks;
  gigMarks: GigMarks;
}

/** A row per venue and a column per night. */
export function WeekGrid({
  monday,
  tonight,
  rows,
  marks,
  gigMarks,
}: WeekGridProps) {
  const nights = weekNights(monday);
  return (
    <div className="week-grid">
      <table>
        <thead>
          <tr>
            <th scope="col">Venue</th>
            {nights.map((night) => (
              <th
                key={night}
                scope="col"
                aria-current={night === tonight ? "date" : undefined}
              >
                {shortDate(night)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ venue, gigs }) => (
            <tr key={venue.id}>
              <th scope="row">
                <a href={venue.listingsUrl} target="_blank" rel="noreferrer">
                  {venue.name}
                </a>
              </th>
              {nights.map((night) => (
                <td key={night}>
                  {gigs
                    .filter((gig) => gig.night === night)
                    .map((gig) => (
                      <GigSummary
                        key={gig.id}
                        gig={gig}
                        mark={gigMarks.get(gig.id) ?? null}
                        crossedOff={isCrossedOff(gig, marks, gigMarks)}
                      />
                    ))}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
