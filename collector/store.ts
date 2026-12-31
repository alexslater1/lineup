import type { Gig, SourcedGig } from "./gig.ts";
import { BY_HAND } from "../src/lib/gigEntry.ts";
import { matchKey } from "../src/lib/names.ts";
import { pairGigs } from "./sameGig.ts";
import type { ArtistPage } from "./spotify.ts";
import type { Venue, VenueDetails } from "./venues.ts";

/** Runs one statement and gives its rows, whichever Postgres client is used. */
export type Query = (
  statement: string,
  values?: (string | null)[],
) => Promise<readonly unknown[]>;

/**
 * Matches the saved venues to the lists of those to read and those only linked
 * to. One taken off both goes, with its gigs, unless one of those is marked or
 * was added by hand. One that's now only linked to loses its gigs the same way,
 * as nothing would update them. Needs to run in a transaction.
 */
export async function saveVenues(
  query: Query,
  venues: Venue[],
  linked: VenueDetails[] = [],
): Promise<void> {
  const readIds = JSON.stringify(venues.map(({ id }) => id));
  const listed = [
    ...venues.map((venue) => ({ ...venue, collected: true })),
    ...linked.map((venue) => ({ ...venue, collected: false })),
  ];
  const ids = JSON.stringify(listed.map(({ id }) => id));
  await query(
    `update lineup.gigs set listed = false
      where venue_id not in (select jsonb_array_elements_text($1::text::jsonb))`,
    [readIds],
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
    `insert into lineup.venues (id, name, listings_url, collected)
      select id, name, "listingsUrl", collected
      from jsonb_to_recordset($1::text::jsonb)
        as venue (id text, name text, "listingsUrl" text, collected boolean)
      on conflict (id) do update set
        name = excluded.name,
        listings_url = excluded.listings_url,
        collected = excluded.collected,
        listed = true`,
    [JSON.stringify(listed)],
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
 * Replaces a venue's gigs with what its sources list now. A gig listed before
 * stays the same row, even if its listing is a new one. Any no longer listed
 * are removed, or kept as they were if they're marked. Those added by hand are
 * left alone, and a listing for one of them isn't saved. A gig's source is the
 * venue's ID when it's the venue's own site, which gives the time doors open.
 * Needs to run in a transaction, so visitors never see a venue half saved.
 */
export async function saveGigs(
  query: Query,
  venueId: string,
  listings: SourcedGig[],
): Promise<void> {
  const gigs = await matchToSaved(query, venueId, listings);
  const listed = JSON.stringify(gigs);
  await query(
    `update lineup.gigs set listed = false
      where venue_id = $1 and (source, source_id) not in (
        select gig ->> 'source', gig ->> 'sourceId'
        from jsonb_array_elements($2::text::jsonb) as gig
      )`,
    [venueId, listed],
  );
  await removeUnlistedGigs(query);
  await query(
    `insert into lineup.gigs as saved
      (venue_id, source, source_id, night, starts_at, title, genre, price_from,
       price_to, status, ticket_url)
      select $1, source, "sourceId", night, "startsAt", title, genre, "priceFrom",
        "priceTo", status, "ticketUrl"
      from jsonb_to_recordset($2::text::jsonb) as gig (
        source text, "sourceId" text, night date, "startsAt" timestamptz, title text,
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
    [venueId, listed],
  );
  await saveArtists(query, gigs);
  await saveLineUps(query, venueId, gigs);
  await query("update lineup.venues set last_read_at = now() where id = $1", [
    venueId,
  ]);
}

interface SavedGig {
  id: string;
  source: string;
  sourceId: string;
  night: string;
  startsAt: Date | null;
  isDoorsTime: boolean;
  title: string;
  isMarked: boolean;
  artists: { name: string }[];
}

/**
 * Gives a new listing the row of the gig it's for, if that gig's own listing
 * has gone, so its mark and address stay with it. Returns the listings to save,
 * without those for a gig that was added by hand.
 */
async function matchToSaved(
  query: Query,
  venueId: string,
  listings: SourcedGig[],
): Promise<SourcedGig[]> {
  const saved = await savedGigs(query, venueId, listings);
  const rows = new Map<SourcedGig, SavedGig>();
  for (const listing of listings) {
    const row = saved.find(
      (gig) =>
        gig.source === listing.source && gig.sourceId === listing.sourceId,
    );
    if (row) rows.set(listing, row);
  }

  const stillListed = new Set(rows.values());
  const takenOver = pairGigs(
    listings.filter((listing) => !rows.has(listing)),
    saved.filter((gig) => gig.source !== BY_HAND && !stillListed.has(gig)),
  );
  for (const [listing, row] of takenOver) {
    await query(
      "update lineup.gigs set source = $2, source_id = $3 where id = $1",
      [row.id, listing.source, listing.sourceId],
    );
    rows.set(listing, row);
  }

  const byHand = pairGigs(
    listings,
    saved.filter((gig) => gig.source === BY_HAND),
  );
  // Leaving out a marked one would make it look as if it had been taken down
  return listings.filter(
    (listing) => !byHand.has(listing) || rows.get(listing)?.isMarked,
  );
}

/**
 * The venue's saved gigs, and any these listings had at another venue. Marked
 * ones come first, so they're first to be matched when two fit equally well.
 */
async function savedGigs(
  query: Query,
  venueId: string,
  listings: SourcedGig[],
): Promise<SavedGig[]> {
  const gigs = await query(
    `select gigs.id::text, source, source_id as "sourceId", night::text,
        starts_at as "startsAt", source = venue_id as "isDoorsTime", title,
        lineup.is_marked(gigs.id) as "isMarked",
        coalesce(
          (
            select jsonb_agg(jsonb_build_object('name', name) order by position)
            from lineup.gig_artists
            join lineup.artists on artists.id = artist_id
            where gig_id = gigs.id
          ),
          '[]'
        ) as artists
      from lineup.gigs
      where venue_id = $1 or (source, source_id) in (
        select listing ->> 'source', listing ->> 'sourceId'
        from jsonb_array_elements($2::text::jsonb) as listing
      )
      order by "isMarked" desc, gigs.id`,
    [venueId, JSON.stringify(listings)],
  );
  return gigs as SavedGig[];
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
  gigs: SourcedGig[],
): Promise<void> {
  const places = gigs.flatMap(({ source, sourceId, artists }) =>
    artists.map(({ name }, i) => ({
      source,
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
      from jsonb_to_recordset($1::text::jsonb) as place (
        source text, "sourceId" text, "matchName" text, position smallint
      )
      join lineup.gigs
        on gigs.source = place.source and gigs.source_id = place."sourceId"
      join lineup.artists on artists.match_name = place."matchName"
      group by gigs.id, artists.id`,
    [JSON.stringify(places)],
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
