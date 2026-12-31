import { useState } from "react";
import { GigDetails } from "../components/GigDetails.tsx";
import { LoadError } from "../components/LoadError.tsx";
import { PendingGigs } from "../components/PendingGigs.tsx";
import { SidePanel } from "../components/SidePanel.tsx";
import { StatusFilter } from "../components/StatusFilter.tsx";
import { WeekGrid } from "../components/WeekGrid.tsx";
import { WeekList } from "../components/WeekList.tsx";
import { useMedia } from "../components/useMedia.ts";
import { useListings, type Listings } from "../data/useListings.ts";
import { useMarks } from "../data/useMarks.ts";
import {
  addDays,
  mondayOf,
  tonight,
  weekNights,
  weekText,
} from "../lib/dates.ts";
import { gigsByVenue } from "../lib/gigs.ts";
import {
  currentMarks,
  hasStatus,
  isCrossedOff,
  isCurrent,
  isPending,
  type GigMark,
  type GigMarks,
  type Mark,
  type Marks,
  type Status,
} from "../lib/marks.ts";
import { pendingHash, weekHash } from "../lib/route.ts";
import "../styles/calendar.css";

interface CalendarProps {
  week: string | null;
  gigId: number | null;
  /** Whether to open the list of pending gigs, if the owner is logged in. */
  pendingOpen: boolean;
  /**
   * Whether artists and gigs can be marked, which only the owner can do. Give
   * the calendar a new key when this changes, as the owner sees more gigs.
   */
  editable: boolean;
}

/**
 * One week of gigs, with one of them open if the address gives one. Opens on
 * this week if the address doesn't say which.
 */
export function Calendar({
  week,
  gigId,
  pendingOpen,
  editable,
}: CalendarProps) {
  const { listings, failed, retry } = useListings();
  const {
    marks: savedMarks,
    failed: marksFailed,
    load: loadMarks,
    changeMark,
  } = useMarks("artist_marks");
  const {
    marks: savedGigMarks,
    failed: gigMarksFailed,
    load: loadGigMarks,
    changeMark: changeGigMark,
  } = useMarks("gig_marks", editable);
  const marks = savedMarks && currentMarks(savedMarks);
  const gigMarks =
    savedGigMarks && new Map(savedGigMarks.map(({ id, mark }) => [id, mark]));
  const night = tonight();
  const thisWeek = mondayOf(night);
  // Past gigs are removed or wait in the pending list, so there's nothing
  // before this week
  const monday = week && week > thisWeek ? week : thisWeek;
  const lastNight = listings?.gigs.at(-1)?.night ?? thisWeek;
  const pending =
    listings && gigMarks
      ? listings.gigs.filter((gig) => isPending(gig, gigMarks, night))
      : [];
  // Replaced, so Back doesn't open the panel again
  const closePanel = () => window.location.replace(weekHash(monday));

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
      {gigMarksFailed && (
        <LoadError
          message="Couldn't load your marked gigs."
          onRetry={loadGigMarks}
        />
      )}
      {listings && marks && gigMarks ? (
        <>
          {pending.length > 0 && (
            <p className="pending-link">
              <a href={pendingHash(monday)}>
                {pending.length === 1
                  ? "1 past gig is waiting for the diary"
                  : `${pending.length} past gigs are waiting for the diary`}
              </a>
            </p>
          )}
          <Week
            listings={listings}
            marks={marks}
            gigMarks={gigMarks}
            monday={monday}
            tonight={night}
            editable={editable}
          />
          {gigId !== null && (
            <OpenGig
              key={gigId}
              listings={listings}
              gigId={gigId}
              marks={marks}
              gigMark={gigMarks.get(gigId) ?? null}
              editable={editable}
              onMark={changeMark}
              onMarkGig={(mark) => changeGigMark(gigId, mark)}
              onClose={closePanel}
            />
          )}
          {pendingOpen && editable && (
            <SidePanel label="Waiting for the diary" onClose={closePanel}>
              <PendingGigs gigs={pending} venues={listings.venues} />
            </SidePanel>
          )}
        </>
      ) : (
        !failed &&
        !marksFailed &&
        !gigMarksFailed && <p className="lede">Loading…</p>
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
  gigMark: GigMark | null;
  editable: boolean;
  onMark(artistId: number, mark: Mark | null): Promise<string | null>;
  onMarkGig(mark: GigMark | null): Promise<string | null>;
  onClose(): void;
}

function OpenGig({
  listings,
  gigId,
  marks,
  gigMark,
  editable,
  onMark,
  onMarkGig,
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
          gigMark={gigMark}
          editable={editable}
          onMark={onMark}
          onMarkGig={onMarkGig}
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
  gigMarks: GigMarks;
  monday: string;
  tonight: string;
  editable: boolean;
}

function Week({
  listings,
  marks,
  gigMarks,
  monday,
  tonight,
  editable,
}: WeekProps) {
  const [status, setStatus] = useState<Status | null>(null);
  const [hideCrossedOff, setHideCrossedOff] = useState(false);
  // Seven columns are too narrow to read below this
  const narrow = useMedia("(max-width: 860px)");
  const WeekView = narrow ? WeekList : WeekGrid;
  const rows = gigsByVenue(
    listings.venues,
    listings.gigs.filter((gig) => isCurrent(gig, gigMarks, tonight)),
    monday,
    addDays(monday, 6),
  );
  const shown = rows
    .map(({ venue, gigs }) => ({
      venue,
      gigs: gigs.filter(
        (gig) =>
          (!status || hasStatus(gig, status, marks, gigMarks)) &&
          (!hideCrossedOff || !isCrossedOff(gig, marks, gigMarks)),
      ),
    }))
    .filter(({ gigs }) => gigs.length > 0);
  const quiet = rows.filter(({ gigs }) => gigs.length === 0);
  const nights = weekNights(monday).filter(
    (night) =>
      !status || shown.some(({ gigs }) => gigs.some((g) => g.night === night)),
  );
  return (
    <>
      <div className="filters">
        <StatusFilter
          status={status}
          withGigMarks={editable}
          onChange={setStatus}
        />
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
          nights={nights}
          tonight={tonight}
          rows={shown}
          marks={marks}
          gigMarks={gigMarks}
        />
      ) : (
        <p className="lede">
          {quiet.length < rows.length
            ? "Every gig this week is hidden by the choices above."
            : "No gigs are listed for this week."}
        </p>
      )}
      {!status && quiet.length > 0 && (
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
