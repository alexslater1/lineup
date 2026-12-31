import { londonTime, nightOf } from "./dates.ts";
import type { Artist, Gig } from "./gigs.ts";
import { matchKey } from "./names.ts";

/** The source of gigs added by hand, which are the only ones to edit. */
export const BY_HAND = "by-hand";

/** A gig as it's typed in, ready to save. */
export interface GigEntry {
  sourceId: string;
  venueId: string;
  night: string;
  startsAt: string | null; // London time, "YYYY-MM-DDTHH:MM"
  title: string;
  price: number | null; // pence
  ticketUrl: string | null;
  artists: string[]; // headliner first
}

/** Reads the form for adding a gig. Artists are one to a line. */
export function readGigForm(form: FormData, sourceId: string): GigEntry {
  const text = (name: string) => String(form.get(name) ?? "").trim();
  const day = text("day");
  const time = text("time");
  const price = text("price");
  const artists = text("artists")
    .split("\n")
    .map((name) => name.trim())
    .filter(Boolean);
  return {
    sourceId,
    venueId: text("venue"),
    night: time ? nightOf(day, time) : day,
    startsAt: time ? `${day}T${time}` : null,
    title: artists.join(", "),
    price: price ? Math.round(Number(price) * 100) : null,
    ticketUrl: text("ticketUrl") || null,
    artists,
  };
}

/** The IDs of artists who were on the bill but aren't among these names. */
export function artistsWhoLeft(before: Artist[], names: string[]): number[] {
  const playing = new Set(names.map(matchKey));
  return before
    .filter(({ name }) => !playing.has(matchKey(name)))
    .map(({ id }) => id);
}

/** What the form starts with when changing a gig. */
export function gigFormValues(gig: Gig) {
  const start = gig.startsAt ? londonTime(new Date(gig.startsAt)) : null;
  return {
    venue: gig.venueId,
    day: start?.day ?? gig.night,
    time: start?.time ?? "",
    price: gig.priceFrom === null ? "" : (gig.priceFrom / 100).toFixed(2),
    ticketUrl: gig.ticketUrl ?? "",
    artists: gig.artists.map(({ name }) => name).join("\n"),
  };
}
