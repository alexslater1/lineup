import { londonTime } from "../lib/dates.ts";
import { changeText, linkText, priceText, type Gig } from "../lib/gigs.ts";
import type { GigMark } from "../lib/marks.ts";
import { gigHash } from "../lib/route.ts";
import "../styles/gig-summary.css";

// Festivals can list more than a dozen
const SUPPORTS_SHOWN = 3;

const MARK_TEXT: Record<GigMark, string> = {
  interested: "Interested",
  going: "Going",
};

interface GigSummaryProps {
  gig: Gig;
  mark: GigMark | null;
  /** Whether every artist is crossed off, which shades the gig. */
  crossedOff: boolean;
}

/** Who's playing, with the time, genre and price in brief. Opens the gig. */
export function GigSummary({ gig, mark, crossedOff }: GigSummaryProps) {
  const [headliner, ...supports] = gig.artists.map(({ name }) => name);
  const more = supports.length - SUPPORTS_SHOWN;
  const change = changeText(gig);
  const time = gig.startsAt && londonTime(new Date(gig.startsAt)).time;
  return (
    <div
      id={`gig-${gig.id}`}
      className={`gig-summary ${gig.status} ${crossedOff ? "crossed-off" : ""}`}
    >
      {mark && <span className={`mark ${mark}`}>{MARK_TEXT[mark]}</span>}
      {change && <span className="change">{change}</span>}
      {crossedOff && <span>Crossed off</span>}
      <a className="open" href={gigHash(gig.id)}>
        {headliner ?? gig.title}
      </a>
      {supports.length > 0 && (
        <span>
          {supports.slice(0, SUPPORTS_SHOWN).join(", ")}
          {more > 0 && ` and ${more} more`}
        </span>
      )}
      <span>{[time, gig.genre].filter(Boolean).join(" · ")}</span>
      {gig.ticketUrl ? (
        <a
          className="tickets"
          href={gig.ticketUrl}
          target="_blank"
          rel="noreferrer"
        >
          {priceText(gig) ?? linkText(gig)}
        </a>
      ) : (
        <span>{priceText(gig) ?? "No price listed"}</span>
      )}
    </div>
  );
}
