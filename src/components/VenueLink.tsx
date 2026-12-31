import { staleText, type Venue } from "../lib/gigs.ts";
import "../styles/venue-link.css";

/** A venue's name, with a warning if its gigs are old. Opens its own page. */
export function VenueLink({ venue }: { venue: Venue }) {
  const stale = staleText(venue);
  return (
    <a
      className="venue-link"
      href={venue.listingsUrl}
      target="_blank"
      rel="noreferrer"
    >
      {venue.name}
      {stale && <span className="stale">{stale}. Check their own page.</span>}
    </a>
  );
}
