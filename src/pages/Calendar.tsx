import { useState } from "react";
import { GigDetails } from "../components/GigDetails.tsx";
import { GigForm } from "../components/GigForm.tsx";
import { LoadError } from "../components/LoadError.tsx";
import { PendingGigs } from "../components/PendingGigs.tsx";
import { SidePanel } from "../components/SidePanel.tsx";
import { StatusFilter } from "../components/StatusFilter.tsx";
import { VenueLink } from "../components/VenueLink.tsx";
import { WeekGrid } from "../components/WeekGrid.tsx";
import { WeekList } from "../components/WeekList.tsx";
import { useMedia } from "../components/useMedia.ts";
import { saveChosenPage } from "../data/artistPages.ts";
import { addToDiary, removeFromDiary } from "../data/diary.ts";
import { useListings, type Listings } from "../data/useListings.ts";
import { useMarks } from "../data/useMarks.ts";
import {
  addDays,
  mondayOf,
  tonight,
  weekNights,
  weekText,
} from "../lib/dates.ts";
import { BY_HAND, type GigEntry } from "../lib/gigEntry.ts";
import {
  gigsByVenue,
  type ChosenPage,
  type Gig,
  type Venue,
  type VenueWeek,
} from "../lib/gigs.ts";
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
import { addHash, gigHash, pendingHash, weekHash } from "../lib/route.ts";
import "../styles/calendar.css";

interface CalendarProps {
  week: string | null;
  gigId: number | null;
  /** Whether to open the list of pending gigs, if the owner is logged in. */
  pendingOpen: boolean;
  /** Whether to open the form for adding a gig, if the owner is logged in. */
  adding: boolean;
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
  adding,
  editable,
}: CalendarProps) {
  const { listings, failed, load: loadListings, retry } = useListings();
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

  /** Shows a gig that was just saved, in its own week. */
  async function showSaved(id: number, { night }: GigEntry) {
    await loadListings();
    window.location.replace(gigHash({ id, night }));
  }

  async function choosePage(artistId: number, page: ChosenPage | null) {
    if (!(await saveChosenPage(artistId, page))) {
      return "Couldn't save that. Check your connection and try again.";
    }
    await loadListings();
    return null;
  }

  // The mark goes last, so a gig stays in the list until the rest is done
  async function confirmWent(gig: Gig, venue: Venue) {
    if (!(await addToDiary(gig, venue))) {
      return "Couldn't save that. Check your connection and try again.";
    }
    return changeGigMark(gig.id, null);
  }

  async function confirmMissed({ id }: Gig) {
    // It's in the diary if "I went" was pressed but its mark couldn't be removed
    if (!(await removeFromDiary(id))) {
      return "Couldn't save that. Check your connection and try again.";
    }
    return changeGigMark(id, null);
  }

  function leaveDeleted() {
    closePanel();
    loadListings();
  }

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
          {editable && (
            <p className="owner-links">
              <a href={addHash(monday)}>Add a gig</a>
              {pending.length > 0 && (
                <a href={pendingHash(monday)}>
                  {pending.length === 1
                    ? "1 past gig is waiting for the diary"
                    : `${pending.length} past gigs are waiting for the diary`}
                </a>
              )}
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
              onChoosePage={choosePage}
              onSaved={showSaved}
              onDeleted={leaveDeleted}
              onClose={closePanel}
            />
          )}
          {adding && editable && (
            <SidePanel label="Add a gig" onClose={closePanel}>
              <GigForm
                gig={null}
                venues={listings.venues}
                onSaved={showSaved}
              />
            </SidePanel>
          )}
          {pendingOpen && editable && (
            <SidePanel label="Waiting for the diary" onClose={closePanel}>
              <PendingGigs
                gigs={pending}
                venues={listings.venues}
                onWent={confirmWent}
                onMissed={confirmMissed}
              />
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
  onChoosePage(
    artistId: number,
    page: ChosenPage | null,
  ): Promise<string | null>;
  onSaved(id: number, entry: GigEntry): Promise<void>;
  onDeleted(): void;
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
  onChoosePage,
  onSaved,
  onDeleted,
  onClose,
}: OpenGigProps) {
  const [editing, setEditing] = useState(false);
  const gig = listings.gigs.find(({ id }) => id === gigId);
  const venue = listings.venues.find(({ id }) => id === gig?.venueId);
  return (
    <SidePanel label={gig?.title ?? "Gig"} onClose={onClose}>
      {gig && editing ? (
        <GigForm
          gig={gig}
          venues={listings.venues}
          onSaved={async (id, entry) => {
            await onSaved(id, entry);
            setEditing(false);
          }}
          onDeleted={onDeleted}
        />
      ) : gig && venue ? (
        <GigDetails
          gig={gig}
          venue={venue}
          marks={marks}
          gigMark={gigMark}
          editable={editable}
          onMark={onMark}
          onMarkGig={onMarkGig}
          onChoosePage={onChoosePage}
          onEdit={
            editable && gig.source === BY_HAND
              ? () => setEditing(true)
              : undefined
          }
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
  const collected = quiet.filter(({ venue }) => venue.collected);
  const linked = quiet.filter(({ venue }) => !venue.collected);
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
      {!status && collected.length > 0 && (
        <VenueLinks
          title="Nothing found this week"
          note="Some of these may have gigs that weren't found."
          venues={collected}
        />
      )}
      {!status && linked.length > 0 && (
        <VenueLinks
          title="Not collected here"
          note="See what's on at their own pages."
          venues={linked}
        />
      )}
    </>
  );
}

interface VenueLinksProps {
  title: string;
  note: string;
  venues: VenueWeek[];
}

/** Venues with nothing to show in the week, as links to their own pages. */
function VenueLinks({ title, note, venues }: VenueLinksProps) {
  return (
    <section className="quiet-venues">
      <h2>{title}</h2>
      <p>{note}</p>
      <ul>
        {venues.map(({ venue }) => (
          <li key={venue.id}>
            <VenueLink venue={venue} />
          </li>
        ))}
      </ul>
    </section>
  );
}
