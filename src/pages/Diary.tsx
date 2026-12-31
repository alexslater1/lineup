import { LoadError } from "../components/LoadError.tsx";
import { useDiary } from "../data/useDiary.ts";
import { shortDate } from "../lib/dates.ts";
import { billing, groupByYear, type DiaryGig } from "../lib/diary.ts";
import "../styles/diary.css";

/** Every past gig, latest first, under year headings. */
export function Diary() {
  const { gigs, failed, retry } = useDiary();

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
          <span>{gigs.length === 1 ? "1 gig" : `${gigs.length} gigs`}</span>
        </h2>
        <ol>
          {gigs.map((gig) => (
            <PastGig key={gig.id} gig={gig} />
          ))}
        </ol>
      </section>
    ));
  }

  return (
    <div className="diary">
      <h1>Diary</h1>
      {list()}
    </div>
  );
}

function PastGig({ gig }: { gig: DiaryGig }) {
  const { name, others } = billing(gig);
  return (
    <li>
      <time dateTime={gig.night}>{shortDate(gig.night)}</time>
      <div className="details">
        <h3>{name}</h3>
        {others.length > 0 && <p>{others.join(", ")}</p>}
        <p>{[gig.venue, gig.city].filter(Boolean).join(", ")}</p>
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
      </div>
      {gig.rating !== null && <span className="rating">{gig.rating}/10</span>}
    </li>
  );
}
