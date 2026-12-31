import type { Gig } from "./gig.ts";
import { matchKey } from "../src/lib/names.ts";
import type { ArtistPage } from "./spotify.ts";
import type { Venue } from "./venues.ts";

/** Runs one statement and gives its rows, whichever Postgres client is used. */
export type Query = (
  statement: string,
  values?: (string | null)[],
) => Promise<readonly unknown[]>;

/**
 * Matches the saved venues to the list. One taken off it goes, with its gigs,
 * unless one of those is marked or was added by hand. Needs to run in a
 * transaction.
 */
export async function saveVenues(query: Query, venues: Venue[]): Promise<void> {
  const ids = JSON.stringify(venues.map(({ id }) => id));
  await query(
    `update lineup.gigs set listed = false
      where venue_id not in (select jsonb_array_elements_text($1::text::jsonb))`,
    [ids],
  );
  await removeUnlistedGigs(query);
  await query(
    `update lineup.venues set listed = false
      where id not in (select jsonb_array_elements_text($1::text::jsonb))`,
    [ids],
  );
  await query(
    `delete from lineup.venues
      where not listed and id not in (select venue_id from lineup.gigs)`,
  );
  await query(
    `insert into lineup.venues (id, name, listings_url)
      select id, name, "listingsUrl"
      from jsonb_to_recordset($1::text::jsonb)
        as venue (id text, name text, "listingsUrl" text)
      on conflict (id) do update set
        name = excluded.name,
        listings_url = excluded.listings_url,
        listed = true`,
    [JSON.stringify(venues)],
  );
}

/**
 * Removes gigs that are no longer listed. The database keeps any marked ones,
 * and never lets the job change those added by hand.
 */
async function removeUnlistedGigs(query: Query): Promise<void> {
  // Waits for a mark being saved right now, which would make the delete fail
  await query("select id from lineup.gigs where not listed for update");
  await query("delete from lineup.gigs where not listed");
}

/**
 * Uses up a venue's one read for the day. False if it had already gone, even
 * if that read failed. Days change at midnight in London.
 */
export async function claimDailyRead(
  query: Query,
  venueId: string,
): Promise<boolean> {
  const claimed = await query(
    `update lineup.venues set last_asked_at = now()
      where id = $1 and (
        last_asked_at is null
        or (last_asked_at at time zone 'Europe/London')::date
          < (now() at time zone 'Europe/London')::date
      )
      returning id`,
    [venueId],
  );
  return claimed.length > 0;
}

/**
 * Replaces a venue's gigs with what its source lists now. A gig listed before
 * stays the same row. Any no longer listed are removed, or kept as they were if
 * they're marked. Those added by hand are left alone. Needs to run in a
 * transaction, so visitors never see a venue half saved.
 */
export async function saveGigs(
  query: Query,
  venueId: string,
  source: string,
  gigs: Gig[],
): Promise<void> {
  const listed = JSON.stringify(gigs);
  await query(
    `update lineup.gigs set listed = false
      where venue_id = $1 and (source, source_id) not in (
        select $2, gig ->> 'sourceId'
        from jsonb_array_elements($3::text::jsonb) as gig
      )`,
    [venueId, source, listed],
  );
  await removeUnlistedGigs(query);
  await query(
    `insert into lineup.gigs as saved
      (venue_id, source, source_id, night, starts_at, title, genre, price_from,
       price_to, status, ticket_url)
      select $1, $2, "sourceId", night, "startsAt", title, genre, "priceFrom",
        "priceTo", status, "ticketUrl"
      from jsonb_to_recordset($3::text::jsonb) as gig (
        "sourceId" text, night date, "startsAt" timestamptz, title text,
        genre text, "priceFrom" integer, "priceTo" integer, status text,
        "ticketUrl" text
      )
      on conflict (source, source_id) do update set
        venue_id = excluded.venue_id,
        night = excluded.night,
        moved_from = case
          when saved.night = excluded.night then saved.moved_from
          else saved.night
        end,
        starts_at = excluded.starts_at,
        title = excluded.title,
        genre = excluded.genre,
        price_from = excluded.price_from,
        price_to = excluded.price_to,
        status = excluded.status,
        ticket_url = excluded.ticket_url,
        listed = true`,
    [venueId, source, listed],
  );
  await saveArtists(query, gigs);
  await saveLineUps(query, venueId, source, gigs);
  await query("update lineup.venues set last_read_at = now() where id = $1", [
    venueId,
  ]);
}

/** Adds new artists, and any links a listing gives for the ones already saved. */
async function saveArtists(query: Query, gigs: Gig[]): Promise<void> {
  const artists = gigs
    .flatMap((gig) => gig.artists)
    .map((artist) => ({ ...artist, matchName: matchKey(artist.name) }));
  await query(
    `insert into lineup.artists as saved
      (name, match_name, spotify_id, youtube_url, instagram_url)
      select (array_agg(name))[1], "matchName", max("spotifyId"),
        max("youtubeUrl"), max("instagramUrl")
      from jsonb_to_recordset($1::text::jsonb) as artist (
        name text, "matchName" text, "spotifyId" text, "youtubeUrl" text,
        "instagramUrl" text
      )
      group by "matchName"
      on conflict (match_name) do update set
        spotify_id = coalesce(excluded.spotify_id, saved.spotify_id),
        spotify_is_guess = saved.spotify_is_guess and excluded.spotify_id is null,
        youtube_url = coalesce(excluded.youtube_url, saved.youtube_url),
        instagram_url = coalesce(excluded.instagram_url, saved.instagram_url)`,
    [JSON.stringify(artists)],
  );
}

async function saveLineUps(
  query: Query,
  venueId: string,
  source: string,
  gigs: Gig[],
): Promise<void> {
  const places = gigs.flatMap(({ sourceId, artists }) =>
    artists.map(({ name }, i) => ({
      sourceId,
      matchName: matchKey(name),
      position: i + 1,
    })),
  );
  // A gig kept for its mark has no new line-up to replace the old one
  await query(
    `delete from lineup.gig_artists
      where gig_id in (
        select id from lineup.gigs where venue_id = $1 and listed
      )`,
    [venueId],
  );
  // An act named twice on a bill keeps its first place
  await query(
    `insert into lineup.gig_artists (gig_id, artist_id, position)
      select gigs.id, artists.id, min(place.position)
      from jsonb_to_recordset($2::text::jsonb) as place (
        "sourceId" text, "matchName" text, position smallint
      )
      join lineup.gigs on gigs.source = $1 and gigs.source_id = place."sourceId"
      join lineup.artists on artists.match_name = place."matchName"
      group by gigs.id, artists.id`,
    [source, JSON.stringify(places)],
  );
}

export interface UncheckedArtist {
  name: string;
  match_name: string;
}

/**
 * Artists playing at these venues with no Spotify page who haven't been looked
 * up, soonest gig first.
 */
export async function uncheckedArtists(
  query: Query,
  venueIds: string[],
  limit: number,
): Promise<UncheckedArtist[]> {
  const artists = await query(
    `select artists.name, match_name
      from lineup.artists
      join lineup.gig_artists on artist_id = artists.id
      join lineup.gigs on gigs.id = gig_id
      where spotify_id is null and spotify_checked_at is null
        and venue_id in (select jsonb_array_elements_text($1::text::jsonb))
      group by artists.id
      order by min(night), artists.id
      limit $2::text::integer`,
    [JSON.stringify(venueIds), String(limit)],
  );
  return artists as UncheckedArtist[];
}

/** Saves an artist's page, or that none was found, so they're looked up once. */
export async function saveArtistPage(
  query: Query,
  matchName: string,
  page: ArtistPage | null,
): Promise<void> {
  await query(
    `update lineup.artists set
        spotify_id = $2,
        spotify_is_guess = $3::text::boolean,
        spotify_checked_at = now()
      where match_name = $1`,
    [matchName, page?.spotifyId ?? null, String(page?.isGuess ?? false)],
  );
}
