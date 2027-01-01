import { ExportButton } from "../components/ExportButton.tsx";
import { LoadError } from "../components/LoadError.tsx";
import { PastGigForm } from "../components/PastGigForm.tsx";
import { SidePanel } from "../components/SidePanel.tsx";
import { useDiary } from "../data/useDiary.ts";
import { shortDate } from "../lib/dates.ts";
import { billing, countOf, groupByYear, type DiaryGig } from "../lib/diary.ts";
import { pastGigHash } from "../lib/route.ts";
import "../styles/diary.css";

interface DiaryProps {
  /** The gig to open for editing, if the owner is logged in. */
  gigId: number | null;
  /** Whether to open the form for adding a gig, if the owner is logged in. */
  adding: boolean;
  /** Whether gigs can be added and edited, which only the owner can do. */
  editable: boolean;
}

/** Every past gig, latest first, under year headings. */
export function Diary({ gigId, adding, editable }: DiaryProps) {
  const { gigs, failed, load, retry } = useDiary(editable);
  const editing = gigs?.find(({ id }) => id === gigId) ?? null;
  // Replaced, so Back doesn't open the panel again
  const closePanel = () => window.location.replace("#/diary");

  async function showSaved() {
    await load();
    closePanel();
  }

  function leaveDeleted() {
    closePanel();
    load();
  }

  function list() {
    if (failed) {
      return <LoadError message="Couldn't load the diary." onRetry={retry} />;
    }
    if (!gigs) return <p className="lede">Loading…</p>;
    if (gigs.length === 0) {
      return <p className="lede">No past gigs have been added yet.</p>;
    }
    return groupByYear(gigs).map(({ year, gigs }) => (
      <section key={year}>
        <h2>
          {year}
          <span>{countOf(gigs.length, "gig")}</span>
        </h2>
        <ol>
          {gigs.map((gig) => (
            <PastGig key={gig.id} gig={gig} editable={editable} />
          ))}
        </ol>
      </section>
    ));
  }

  return (
    <>
      <div className="diary">
        <h1>Diary</h1>
        <p className="links">
          <a href="#/stats">Stats</a>
          {gigs && editable && <a href="#/diary/add">Add a past gig</a>}
        </p>
        {list()}
        {gigs && editable && <ExportButton />}
      </div>
      {gigs && editable && (adding || gigId !== null) && (
        <SidePanel
          label={adding ? "Add a past gig" : "Edit past gig"}
          onClose={closePanel}
        >
          {adding || editing ? (
            <PastGigForm
              key={gigId}
              gig={editing}
              gigs={gigs}
              onSaved={showSaved}
              onDeleted={leaveDeleted}
            />
          ) : (
            <p>This gig isn't in the diary.</p>
          )}
        </SidePanel>
      )}
    </>
  );
}

function PastGig({ gig, editable }: { gig: DiaryGig; editable: boolean }) {
  const { name, others, missed } = billing(gig);
  return (
    <li>
      <time dateTime={gig.night}>{shortDate(gig.night)}</time>
      <div className="details">
        <h3>{name}</h3>
        {others.length > 0 && <p>{others.join(", ")}</p>}
        {missed.length > 0 && <p>Didn't see {missed.join(", ")}</p>}
        <p>{[gig.venue, gig.city].filter(Boolean).join(", ")}</p>
        {gig.note && <p className="note">{gig.note}</p>}
        {gig.setlistUrl && (
          <a
            href={gig.setlistUrl}
            target="_blank"
            rel="noreferrer"
            aria-label={`${name} on setlist.fm`}
          >
            setlist.fm
          </a>
        )}
        {editable && (
          <a href={pastGigHash(gig.id)} aria-label={`Rate or edit ${name}`}>
            Rate or edit
          </a>
        )}
      </div>
      {gig.rating !== null && <span className="rating">{gig.rating}/10</span>}
    </li>
  );
}
