import { londonTime } from "../lib/dates.ts";
import { changeText, priceText, type Gig } from "../lib/gigs.ts";
import "../styles/gig-summary.css";

// Festivals can list more than a dozen
const SUPPORTS_SHOWN = 3;

/** Who's playing, with the time, genre and price in brief. */
export function GigSummary({ gig }: { gig: Gig }) {
  const [headliner, ...supports] = gig.artists.map(({ name }) => name);
  const more = supports.length - SUPPORTS_SHOWN;
  const change = changeText(gig);
  const time = gig.startsAt && londonTime(new Date(gig.startsAt)).time;
  return (
    <div className={`gig-summary ${gig.status}`}>
      {change && <span className="change">{change}</span>}
      <strong>{headliner ?? gig.title}</strong>
      {supports.length > 0 && (
        <span>
          {supports.slice(0, SUPPORTS_SHOWN).join(", ")}
          {more > 0 && ` and ${more} more`}
        </span>
      )}
      <span>{[time, gig.genre].filter(Boolean).join(" · ")}</span>
      <a href={gig.ticketUrl} target="_blank" rel="noreferrer">
        {priceText(gig) ?? "See tickets"}
      </a>
    </div>
  );
}
