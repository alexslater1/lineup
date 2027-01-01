import { londonTime } from "./dates.ts";

/** A gig with a plain list of its artists' names, headliner first. */
export function withNames<T extends { artists: { name: string }[] }>(gig: T) {
  return { ...gig, artists: gig.artists.map(({ name }) => name) };
}

/** A past gig with its artists' names, and the names of any the owner missed. */
export function withMissed<
  T extends { artists: { name: string; seen: boolean }[] },
>(gig: T) {
  const missed = gig.artists.filter(({ seen }) => !seen);
  return { ...withNames(gig), didntSee: missed.map(({ name }) => name) };
}

/** A chosen page with its address, or null if the artist isn't on Spotify. */
export function withAddress<T extends { spotifyId: string | null }>({
  spotifyId,
  ...page
}: T) {
  return {
    ...page,
    spotifyUrl: spotifyId && `https://open.spotify.com/artist/${spotifyId}`,
  };
}

/** A file name with the date in London, such as "lineup-2027-01-05.json". */
export function exportName(now: Date): string {
  return `lineup-${londonTime(now).day}.json`;
}
