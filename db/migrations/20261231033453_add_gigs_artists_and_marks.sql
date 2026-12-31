-- migrate:up

create schema if not exists lineup;

create table lineup.venues (
  id text primary key, -- from collector/venues.ts
  name text not null check (name ~ '\S'),
  listings_url text not null check (listings_url ~* '^https?://\S'),
  last_read_at timestamptz
);

create table lineup.gigs (
  id bigint generated always as identity primary key,
  venue_id text not null references lineup.venues (id),
  source text not null,
  source_id text not null,
  night date not null, -- 6am to 6am, so a 00:30 start is the evening before
  starts_at timestamptz, -- empty when only the date is known
  title text not null check (title ~ '\S'),
  genre text,
  price_from integer check (price_from >= 0), -- pence, with fees
  price_to integer check (price_to >= price_from),
  status text not null default 'scheduled'
    check (status in ('scheduled', 'rescheduled', 'postponed', 'cancelled')),
  moved_from date,
  ticket_url text not null check (ticket_url ~* '^https?://\S'),
  -- Keeps a gig the same row when its date or line-up changes
  unique (source, source_id)
);

create table lineup.artists (
  id bigint generated always as identity primary key,
  name text not null check (name ~ '\S'),
  match_name text not null unique, -- from matchKey in collector/names.ts
  spotify_id text check (spotify_id ~ '^[0-9A-Za-z]{22}$'),
  spotify_is_guess boolean not null default false,
  spotify_checked_at timestamptz,
  youtube_url text check (youtube_url ~* '^https?://\S'),
  instagram_url text check (instagram_url ~* '^https?://\S')
);

create table lineup.gig_artists (
  gig_id bigint not null references lineup.gigs (id) on delete cascade,
  artist_id bigint not null references lineup.artists (id),
  position smallint not null, -- 1 is the headliner
  primary key (gig_id, artist_id)
);

-- A cross lasts six months from marked_at. Nothing deletes it after that.
create table lineup.artist_marks (
  artist_id bigint primary key references lineup.artists (id),
  mark text not null check (mark in ('tick', 'cross', 'heard')),
  marked_at timestamptz not null default now()
);

alter table lineup.venues enable row level security;
alter table lineup.gigs enable row level security;
alter table lineup.artists enable row level security;
alter table lineup.gig_artists enable row level security;
alter table lineup.artist_marks enable row level security;

grant usage on schema lineup to anon, authenticated;
grant select on
  lineup.venues, lineup.gigs, lineup.artists, lineup.gig_artists,
  lineup.artist_marks
  to anon, authenticated;
grant insert, update, delete on lineup.artist_marks to authenticated;

create policy "Anyone can read venues" on lineup.venues
  for select to anon, authenticated using (true);
create policy "Anyone can read gigs" on lineup.gigs
  for select to anon, authenticated using (true);
create policy "Anyone can read artists" on lineup.artists
  for select to anon, authenticated using (true);
create policy "Anyone can read line-ups" on lineup.gig_artists
  for select to anon, authenticated using (true);
create policy "Anyone can read artist marks" on lineup.artist_marks
  for select to anon, authenticated using (true);

-- Other apps share these accounts, so being logged in isn't enough. Users can
-- change their user_metadata but not their app_metadata, where the mark is.
create policy "The owner can change artist marks" on lineup.artist_marks
  for all to authenticated
  using ((select auth.jwt()) -> 'app_metadata' -> 'owner' = 'true'::jsonb);

-- The daily job has its own login, so its password can't reach the marks or
-- the other apps. It can't log in until it's given a password, outside this file.
do $$
begin
  if not exists (select from pg_roles where rolname = 'lineup_job') then
    create role lineup_job;
  end if;
end
$$;

grant usage on schema lineup to lineup_job;
grant select, insert, update, delete on
  lineup.venues, lineup.gigs, lineup.gig_artists
  to lineup_job;
-- Artists are never deleted, so a mark always has one to belong to
grant select, insert, update on lineup.artists to lineup_job;

create policy "The daily job can change venues" on lineup.venues
  for all to lineup_job using (true);
create policy "The daily job can change gigs" on lineup.gigs
  for all to lineup_job using (true);
create policy "The daily job can change line-ups" on lineup.gig_artists
  for all to lineup_job using (true);
create policy "The daily job can change artists" on lineup.artists
  for all to lineup_job using (true);

-- migrate:down

-- Left empty on purpose: undoing this would delete every artist mark
