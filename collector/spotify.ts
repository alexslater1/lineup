import { matchKey } from "../src/lib/names.ts";

const API_URL = "https://api.spotify.com/v1";
const TOKEN_URL = "https://accounts.spotify.com/api/token";
const REQUEST_GAP = 500; // milliseconds, as Spotify doesn't publish its limit

interface SpotifyArtist {
  id: string;
  name: string;
}

export interface ArtistPage {
  spotifyId: string;
  isGuess: boolean;
}

/** The ID in a Spotify link, or null if it goes to something else. */
export function spotifyIdIn(
  url: string | undefined,
  kind: "artist" | "track",
): string | null {
  const match = url?.match(
    /^https?:\/\/open\.spotify\.com\/(?:intl-\w+\/)?(\w+)\/(\w{22})\b/,
  );
  return match?.[1] === kind ? match[2] : null;
}

/** A login for the app itself, which lasts an hour. */
export async function logIn(
  clientId: string,
  clientSecret: string,
): Promise<string> {
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      "User-Agent": "gigs-finder/0.1",
      Authorization: `Basic ${btoa(`${clientId}:${clientSecret}`)}`,
    },
    body: new URLSearchParams({ grant_type: "client_credentials" }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) {
    throw new Error(`Spotify's login answered ${response.status}`);
  }
  const body = (await response.json()) as { access_token: string };
  return body.access_token;
}

/**
 * An artist's page, from a track listed with their gig if it's by them.
 * Otherwise it's a guess, made only when one artist in the results has the name.
 */
export async function findArtist(
  token: string,
  name: string,
  trackId: string | undefined,
): Promise<ArtistPage | null> {
  if (trackId) {
    const track = await get<{ artists: SpotifyArtist[] }>(
      token,
      `/tracks/${trackId}`,
    );
    const [artist] = namesakes(track?.artists ?? [], name);
    if (artist) return { spotifyId: artist.id, isGuess: false };
  }

  const query = new URLSearchParams({ q: name, type: "artist", limit: "10" });
  const results = await get<{ artists: { items: SpotifyArtist[] } }>(
    token,
    `/search?${query}`,
  );
  const matches = namesakes(results?.artists.items ?? [], name);
  return matches.length === 1
    ? { spotifyId: matches[0].id, isGuess: true }
    : null;
}

function namesakes(artists: SpotifyArtist[], name: string): SpotifyArtist[] {
  return artists.filter((artist) => matchKey(artist.name) === matchKey(name));
}

async function get<T>(token: string, path: string): Promise<T | null> {
  await new Promise((resolve) => setTimeout(resolve, REQUEST_GAP));
  const response = await fetch(`${API_URL}${path}`, {
    headers: {
      "User-Agent": "gigs-finder/0.1",
      Authorization: `Bearer ${token}`,
    },
    signal: AbortSignal.timeout(30_000),
  });
  // A name too long to search for, or a track that has gone. Asking again
  // wouldn't help
  if (response.status === 400 || response.status === 404) return null;
  if (!response.ok) throw new Error(`Spotify answered ${response.status}`);
  return (await response.json()) as T;
}
