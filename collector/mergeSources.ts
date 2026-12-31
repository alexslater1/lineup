import type { LeftOut, Listings } from "./gig.ts";
import { isSameGig } from "./sameGig.ts";
import { actsInBill } from "./title.ts";

/**
 * The gigs on a venue's own site that Ticketmaster doesn't have. One that it
 * left out is left out here too, as only its listing may say that an act is a
 * tribute.
 */
export function gigsMissingFrom(
  ticketmaster: Listings,
  site: Listings,
): Listings["gigs"] {
  const listed = [
    ...ticketmaster.gigs,
    ...ticketmaster.leftOut.flatMap(asShow),
  ];
  return site.gigs.filter(
    (gig) => !listed.some((other) => isSameGig(gig, other)),
  );
}

function asShow({ night, title }: LeftOut) {
  if (!night) return [];
  const artists = actsInBill(title).map((name) => ({ name }));
  return [{ night, startsAt: null, title, artists }];
}
