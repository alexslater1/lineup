import { useEffect, useState } from "react";
import { GigDetails } from "../components/GigDetails.tsx";
import { GigForm } from "../components/GigForm.tsx";
import { LoadError } from "../components/LoadError.tsx";
import { NightList } from "../components/NightList.tsx";
import { PendingGigs } from "../components/PendingGigs.tsx";
import { SidePanel } from "../components/SidePanel.tsx";
import { StatusFilter } from "../components/StatusFilter.tsx";
import { VenueLink } from "../components/VenueLink.tsx";
import { saveChosenPage } from "../data/artistPages.ts";
import { addToDiary, removeFromDiary } from "../data/diary.ts";
import { useListings, type Listings } from "../data/useListings.ts";
import { useMarks } from "../data/useMarks.ts";
import { monthName, monthStarts, tonight } from "../lib/dates.ts";
import { BY_HAND, type GigEntry } from "../lib/gigEntry.ts";
import {
  gigsByVenue,
  type ChosenPage,
  type Gig,
  type Venue,
  type VenueGigs,
} from "../lib/gigs.ts";
import {
  currentMarks,
  hasStatus,
  isCrossedOff,
  isPending,
  type GigMark,
  type GigMarks,
  type Mark,
  type Marks,
  type Status,
} from "../lib/marks.ts";
import { CALENDAR_HASH, gigHash } from "../lib/route.ts";
import "../styles/calendar.css";

interface CalendarProps {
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

/** Every upcoming gig, with one of them open if the address gives one. */
export function Calendar({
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
  const pending =
    listings && gigMarks
      ? listings.gigs.filter((gig) => isPending(gig, gigMarks, night))
      : [];
  // Replaced, so Back doesn't open the panel again
  const closePanel = () => window.location.replace(CALENDAR_HASH);

  /** Opens a gig that was just saved. */
  async function showSaved(id: number) {
    await loadListings();
    window.location.replace(gigHash(id));
  }

  async function choosePage(artistId: number, page: ChosenPage | null) {
    if (!(await saveChosenPage(artistId, page))) {
      return "Couldn't save that. Check your connection and try again.";
    }
    await loadListings();
    return null;
  }

  // The mark goes last, so a gig stays in the list until the rest is done
  async function confirmWent(gig: Gig, venue: Venue, missed: number[]) {
    if (!(await addToDiary(gig, venue, missed))) {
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
      <h1>Coming up</h1>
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
              <a href="#/add">Add a gig</a>
              {pending.length > 0 && (
                <a href="#/pending">
                  {pending.length === 1
                    ? "1 past gig is waiting for the diary"
                    : `${pending.length} past gigs are waiting for the diary`}
                </a>
              )}
            </p>
          )}
          <Upcoming
            listings={listings}
            marks={marks}
            gigMarks={gigMarks}
            tonight={night}
            gigId={gigId}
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

interface UpcomingProps {
  listings: Listings;
  marks: Marks;
  gigMarks: GigMarks;
  tonight: string;
  gigId: number | null;
  editable: boolean;
}

/** Every gig from tonight on, with buttons to jump to a month. */
function Upcoming({
  listings,
  marks,
  gigMarks,
  tonight,
  gigId,
  editable,
}: UpcomingProps) {
  const [status, setStatus] = useState<Status | null>(null);
  const [hideCrossedOff, setHideCrossedOff] = useState(false);

  useEffect(() => {
    // Does nothing if the gig is already in view, as when it was just pressed
    document
      .getElementById(`gig-${gigId}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [gigId]);

  function goTo(night: string) {
    document.getElementById(`night-${night}`)?.scrollIntoView();
  }

  const rows = gigsByVenue(
    listings.venues,
    listings.gigs.filter(({ night }) => night >= tonight),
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
  const nights = [
    ...new Set(shown.flatMap(({ gigs }) => gigs.map(({ night }) => night))),
  ].sort();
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
        <>
          <nav className="months" aria-label="Months">
            {monthStarts(nights).map((night) => (
              <button key={night} type="button" onClick={() => goTo(night)}>
                {monthName(night)}
              </button>
            ))}
          </nav>
          <NightList
            nights={nights}
            tonight={tonight}
            rows={shown}
            marks={marks}
            gigMarks={gigMarks}
          />
        </>
      ) : (
        <p className="lede">
          {quiet.length < rows.length
            ? "Every gig is hidden by the choices above."
            : "No gigs are listed yet."}
        </p>
      )}
      {!status && collected.length > 0 && (
        <VenueLinks
          title="Nothing found"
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
  venues: VenueGigs[];
}

/** Venues with nothing to show, as links to their own pages. */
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
