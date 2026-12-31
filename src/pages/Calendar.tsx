import { GigDetails } from "../components/GigDetails.tsx";
import { LoadError } from "../components/LoadError.tsx";
import { SidePanel } from "../components/SidePanel.tsx";
import { WeekGrid } from "../components/WeekGrid.tsx";
import { WeekList } from "../components/WeekList.tsx";
import { useMedia } from "../components/useMedia.ts";
import { useListings, type Listings } from "../data/useListings.ts";
import { addDays, mondayOf, tonight, weekText } from "../lib/dates.ts";
import { gigsByVenue } from "../lib/gigs.ts";
import { weekHash } from "../lib/route.ts";
import "../styles/calendar.css";

interface CalendarProps {
  week: string | null;
  gigId: number | null;
}

/**
 * One week of gigs, with one of them open if the address gives one. Opens on
 * this week if the address doesn't say which.
 */
export function Calendar({ week, gigId }: CalendarProps) {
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
        <>
          <Week listings={listings} monday={monday} tonight={night} />
          {gigId !== null && (
            <OpenGig
              key={gigId}
              listings={listings}
              gigId={gigId}
              // Replaced, so Back doesn't open the gig again
              onClose={() => window.location.replace(weekHash(monday))}
            />
          )}
        </>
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

interface OpenGigProps {
  listings: Listings;
  gigId: number;
  onClose(): void;
}

function OpenGig({ listings, gigId, onClose }: OpenGigProps) {
  const gig = listings.gigs.find(({ id }) => id === gigId);
  const venue = listings.venues.find(({ id }) => id === gig?.venueId);
  return (
    <SidePanel label={gig?.title ?? "Gig"} onClose={onClose}>
      {gig && venue ? (
        <GigDetails gig={gig} venue={venue} />
      ) : (
        <p>This gig isn't listed any more.</p>
      )}
    </SidePanel>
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
