import { LoadError } from "../components/LoadError.tsx";
import { WeekGrid } from "../components/WeekGrid.tsx";
import { WeekList } from "../components/WeekList.tsx";
import { useMedia } from "../components/useMedia.ts";
import { useListings, type Listings } from "../data/useListings.ts";
import { addDays, mondayOf, tonight, weekText } from "../lib/dates.ts";
import { gigsByVenue } from "../lib/gigs.ts";
import { weekHash } from "../lib/route.ts";
import "../styles/calendar.css";

/** One week of gigs. Opens on this week if the address doesn't give one. */
export function Calendar({ week }: { week: string | null }) {
  const { listings, failed, retry } = useListings();
  const night = tonight();
  const thisWeek = mondayOf(night);
  // Gigs are removed once they've passed, so there's nothing before this week
  const monday = week && week > thisWeek ? week : thisWeek;
  const lastNight = listings?.gigs.at(-1)?.night ?? thisWeek;

  return (
    <>
      <div className="week-head">
        <h1>{weekText(monday)}</h1>
        <nav aria-label="Week">
          <WeekLink
            label="Previous"
            to={monday > thisWeek ? addDays(monday, -7) : null}
          />
          <WeekLink
            label="This week"
            to={monday > thisWeek ? thisWeek : null}
          />
          <WeekLink
            label="Next"
            to={addDays(monday, 7) <= lastNight ? addDays(monday, 7) : null}
          />
        </nav>
      </div>
      {failed ? (
        <LoadError message="Couldn't load the gigs." onRetry={retry} />
      ) : listings ? (
        <Week listings={listings} monday={monday} tonight={night} />
      ) : (
        <p className="lede">Loading…</p>
      )}
    </>
  );
}

/** A link to another week, greyed out when there isn't one to go to. */
function WeekLink({ label, to }: { label: string; to: string | null }) {
  return to ? (
    <a href={weekHash(to)}>{label}</a>
  ) : (
    <a aria-disabled="true">{label}</a>
  );
}

interface WeekProps {
  listings: Listings;
  monday: string;
  tonight: string;
}

function Week({ listings, monday, tonight }: WeekProps) {
  // Seven columns are too narrow to read below this
  const narrow = useMedia("(max-width: 860px)");
  const WeekView = narrow ? WeekList : WeekGrid;
  const rows = gigsByVenue(
    listings.venues,
    listings.gigs,
    monday,
    addDays(monday, 6),
  );
  const busy = rows.filter(({ gigs }) => gigs.length > 0);
  const quiet = rows.filter(({ gigs }) => gigs.length === 0);
  return (
    <>
      {busy.length > 0 ? (
        <WeekView monday={monday} tonight={tonight} rows={busy} />
      ) : (
        <p className="lede">No gigs are listed for this week.</p>
      )}
      {quiet.length > 0 && (
        <section className="quiet-venues">
          <h2>Nothing found this week</h2>
          <p>Some venues have gigs that aren't collected here yet.</p>
          <ul>
            {quiet.map(({ venue }) => (
              <li key={venue.id}>
                <a href={venue.listingsUrl} target="_blank" rel="noreferrer">
                  {venue.name}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
