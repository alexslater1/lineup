import { LoadError } from "../components/LoadError.tsx";
import { useDiary } from "../data/useDiary.ts";
import { longDate, tonight } from "../lib/dates.ts";
import { billing, countOf, type DiaryGig } from "../lib/diary.ts";
import {
  artistTallies,
  gigsPerYear,
  topRated,
  topTallies,
  venueTallies,
  type RatedGig,
  type Tally,
} from "../lib/stats.ts";
import "../styles/stats.css";

/** What the diary adds up to, the same for the owner as for anyone else. */
export function Stats() {
  const { gigs, failed, retry } = useDiary(false); // notes aren't needed here

  function content() {
    if (failed) {
      return <LoadError message="Couldn't load the diary." onRetry={retry} />;
    }
    if (!gigs) return <p className="lede">Loading…</p>;
    if (gigs.length === 0) {
      return <p className="lede">No past gigs have been added yet.</p>;
    }
    return <Counts gigs={gigs} />;
  }

  return (
    <div className="stats">
      <h1>Stats</h1>
      {content()}
    </div>
  );
}

function Counts({ gigs }: { gigs: DiaryGig[] }) {
  const artists = artistTallies(gigs);
  const venues = venueTallies(gigs);
  const rated = topRated(gigs);
  const seenAgain = artists.filter(({ gigs }) => gigs > 1);
  return (
    <>
      <p className="lede">
        {countOf(gigs.length, "gig")}, {countOf(artists.length, "artist")} and{" "}
        {countOf(venues.length, "venue")}, from the <a href="#/diary">diary</a>.
      </p>
      <div className="sections">
        <section>
          <h2>Most-seen artists</h2>
          {seenAgain.length > 0 ? (
            <TopList
              tallies={seenAgain}
              moreText={(more) =>
                `And ${countOf(more, "more artist")} seen more than once.`
              }
            />
          ) : (
            <p>Nobody has been seen more than once yet.</p>
          )}
        </section>
        <section>
          <h2>Most-visited venues</h2>
          <TopList
            tallies={venues}
            moreText={(more) => `And ${countOf(more, "more venue")}.`}
          />
        </section>
        <section>
          <h2>Gigs per year</h2>
          <YearChart gigs={gigs} />
        </section>
        <section>
          <h2>Top-rated gigs</h2>
          {rated.length > 0 ? (
            <ol>
              {rated.map((gig) => (
                <TopGig key={gig.id} gig={gig} />
              ))}
            </ol>
          ) : (
            <p>No gigs have been rated yet.</p>
          )}
        </section>
      </div>
    </>
  );
}

interface TopListProps {
  tallies: Tally[];
  /** Says how many are left out, when any are. */
  moreText: (more: number) => string;
}

function TopList({ tallies, moreText }: TopListProps) {
  const { top, more } = topTallies(tallies);
  return (
    <>
      <ol>
        {top.map(({ name, city, gigs }, i) => (
          <li key={i}>
            <span className="name">
              {name}
              {city && <span className="city">, {city}</span>}
            </span>
            <span className="count">{countOf(gigs, "gig")}</span>
          </li>
        ))}
      </ol>
      {more > 0 && <p>{moreText(more)}</p>}
    </>
  );
}

function TopGig({ gig }: { gig: RatedGig }) {
  const { name, others } = billing(gig);
  return (
    <li>
      <div className="gig">
        <h3>{name}</h3>
        {others.length > 0 && <p>{others.join(", ")}</p>}
        <p>{[gig.venue, gig.city].filter(Boolean).join(", ")}</p>
        <time dateTime={gig.night}>{longDate(gig.night)}</time>
      </div>
      <span className="rating">{gig.rating}/10</span>
    </li>
  );
}

/** A bar for each year, earliest first. */
function YearChart({ gigs }: { gigs: DiaryGig[] }) {
  const years = gigsPerYear(gigs);
  const most = Math.max(...years.map(({ gigs }) => gigs));
  const thisYear = Number(tonight().slice(0, 4));
  return (
    <ol className="years">
      {years.map(({ year, gigs }) => (
        <li key={year}>
          <span className="year">{year}</span>
          <span className="bar" style={{ width: `${(gigs / most) * 100}%` }} />
          <span className="count">
            {countOf(gigs, "gig")}
            {year === thisYear && " so far"}
          </span>
        </li>
      ))}
    </ol>
  );
}
