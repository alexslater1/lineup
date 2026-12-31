import { useState } from "react";
import { GigDetails } from "../components/GigDetails.tsx";
import { LoadError } from "../components/LoadError.tsx";
import { SidePanel } from "../components/SidePanel.tsx";
import { WeekGrid } from "../components/WeekGrid.tsx";
import { WeekList } from "../components/WeekList.tsx";
import { useMedia } from "../components/useMedia.ts";
import { useListings, type Listings } from "../data/useListings.ts";
import { useMarks } from "../data/useMarks.ts";
import { addDays, mondayOf, tonight, weekText } from "../lib/dates.ts";
import { gigsByVenue } from "../lib/gigs.ts";
import {
  currentMarks,
  hasUnjudged,
  isCrossedOff,
  type Mark,
  type Marks,
} from "../lib/marks.ts";
import { weekHash } from "../lib/route.ts";
import "../styles/calendar.css";

interface CalendarProps {
  week: string | null;
  gigId: number | null;
  /** Whether artists can be marked, which only the owner can do. */
  editable: boolean;
}

/**
 * One week of gigs, with one of them open if the address gives one. Opens on
 * this week if the address doesn't say which.
 */
export function Calendar({ week, gigId, editable }: CalendarProps) {
  const { listings, failed, retry } = useListings();
  const {
    marks: savedMarks,
    failed: marksFailed,
    load: loadMarks,
    changeMark,
  } = useMarks();
  const marks = savedMarks && currentMarks(savedMarks);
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
      {failed && (
        <LoadError message="Couldn't load the gigs." onRetry={retry} />
      )}
      {marksFailed && (
        <LoadError
          message="Couldn't load the artist marks."
          onRetry={loadMarks}
        />
      )}
      {listings && marks ? (
        <>
          <Week
            listings={listings}
            marks={marks}
            monday={monday}
            tonight={night}
          />
          {gigId !== null && (
            <OpenGig
              key={gigId}
              listings={listings}
              gigId={gigId}
              marks={marks}
              editable={editable}
              onMark={changeMark}
              // Replaced, so Back doesn't open the gig again
              onClose={() => window.location.replace(weekHash(monday))}
            />
          )}
        </>
      ) : (
        !failed && !marksFailed && <p className="lede">Loading…</p>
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
  marks: Marks;
  editable: boolean;
  onMark(artistId: number, mark: Mark | null): Promise<string | null>;
  onClose(): void;
}

function OpenGig({
  listings,
  gigId,
  marks,
  editable,
  onMark,
  onClose,
}: OpenGigProps) {
  const gig = listings.gigs.find(({ id }) => id === gigId);
  const venue = listings.venues.find(({ id }) => id === gig?.venueId);
  return (
    <SidePanel label={gig?.title ?? "Gig"} onClose={onClose}>
      {gig && venue ? (
        <GigDetails
          gig={gig}
          venue={venue}
          marks={marks}
          editable={editable}
          onMark={onMark}
        />
      ) : (
        <p>This gig isn't listed any more.</p>
      )}
    </SidePanel>
  );
}

interface WeekProps {
  listings: Listings;
  marks: Marks;
  monday: string;
  tonight: string;
}

function Week({ listings, marks, monday, tonight }: WeekProps) {
  const [unjudgedOnly, setUnjudgedOnly] = useState(false);
  const [hideCrossedOff, setHideCrossedOff] = useState(false);
  // Seven columns are too narrow to read below this
  const narrow = useMedia("(max-width: 860px)");
  const WeekView = narrow ? WeekList : WeekGrid;
  const rows = gigsByVenue(
    listings.venues,
    listings.gigs,
    monday,
    addDays(monday, 6),
  );
  const shown = rows
    .map(({ venue, gigs }) => ({
      venue,
      gigs: gigs.filter(
        (gig) =>
          (!unjudgedOnly || hasUnjudged(gig, marks)) &&
          (!hideCrossedOff || !isCrossedOff(gig, marks)),
      ),
    }))
    .filter(({ gigs }) => gigs.length > 0);
  const quiet = rows.filter(({ gigs }) => gigs.length === 0);
  return (
    <>
      <div className="filters">
        <label>
          <input
            type="checkbox"
            checked={unjudgedOnly}
            onChange={(e) => setUnjudgedOnly(e.target.checked)}
          />
          Only gigs with someone not judged yet
        </label>
        <label>
          <input
            type="checkbox"
            checked={hideCrossedOff}
            onChange={(e) => setHideCrossedOff(e.target.checked)}
          />
          Hide crossed-off gigs
        </label>
      </div>
      {shown.length > 0 ? (
        <WeekView
          monday={monday}
          tonight={tonight}
          rows={shown}
          marks={marks}
        />
      ) : (
        <p className="lede">
          {quiet.length < rows.length
            ? "Every gig this week is hidden by the choices above."
            : "No gigs are listed for this week."}
        </p>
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
