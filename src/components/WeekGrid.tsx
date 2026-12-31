import { addDays, shortDate } from "../lib/dates.ts";
import type { VenueWeek } from "../lib/gigs.ts";
import "../styles/week-grid.css";
import { GigSummary } from "./GigSummary.tsx";

interface WeekGridProps {
  monday: string;
  /** The night to pick out, if it's in this week. */
  tonight: string;
  rows: VenueWeek[];
}

/** A row per venue and a column per night. */
export function WeekGrid({ monday, tonight, rows }: WeekGridProps) {
  const nights = [0, 1, 2, 3, 4, 5, 6].map((n) => addDays(monday, n));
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
                      <GigSummary key={gig.id} gig={gig} />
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
