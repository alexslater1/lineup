-- migrate:up

-- Spotify pages the owner has chosen, which win over the ones in artists. They
-- have their own table because the daily job writes to artists every night.
create table lineup.artist_pages (
  artist_id bigint primary key references lineup.artists (id),
  -- Empty when the artist isn't on Spotify
  spotify_id text check (spotify_id ~ '^[0-9A-Za-z]{22}$')
);

alter table lineup.artist_pages enable row level security;
grant select on lineup.artist_pages to anon, authenticated;
grant insert, update, delete on lineup.artist_pages to authenticated;

create policy "Anyone can read chosen pages" on lineup.artist_pages
  for select to anon, authenticated using (true);
create policy "The owner can change chosen pages" on lineup.artist_pages
  for all to authenticated using ((select lineup.is_owner()));

-- migrate:down

-- Left empty on purpose: undoing this would delete every chosen page
