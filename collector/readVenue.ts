import type { Gig, SourcedGig, VenueListings } from "./gig.ts";
import { gigsMissingFrom } from "./mergeSources.ts";
import * as dice from "./sources/dice.ts";
import * as ticketmaster from "./sources/ticketmaster.ts";
import type { Venue } from "./venues.ts";

/**
 * Reads a venue from wherever it's listed. If that's two places and one fails,
 * so does this, or half of its gigs would seem to have gone.
 */
export async function readVenue(
  venue: Venue,
  ticketmasterKey: string,
): Promise<VenueListings> {
  if ("diceName" in venue) {
    const events = await dice.fetchEvents(venue.listingsUrl);
    const { gigs, leftOut } = dice.readEvents(events, venue.diceName);
    return { gigs: from("dice", gigs), leftOut };
  }
  if (!("ticketmasterIds" in venue)) {
    const { gigs, leftOut } = await venue.readSite();
    return { gigs: from(venue.source ?? venue.id, gigs), leftOut };
  }

  const [listed, site] = await Promise.all([
    ticketmaster.readVenue(venue.ticketmasterIds, ticketmasterKey),
    venue.readSite?.(),
  ]);
  const gigs = from("ticketmaster", listed.gigs);
  if (!site) return { gigs, leftOut: listed.leftOut };
  return {
    gigs: [...gigs, ...from(venue.id, gigsMissingFrom(listed, site))].sort(
      (a, b) => a.night.localeCompare(b.night),
    ),
    leftOut: [...listed.leftOut, ...site.leftOut],
  };
}

function from(source: string, gigs: Gig[]): SourcedGig[] {
  return gigs.map((gig) => ({ ...gig, source }));
}
