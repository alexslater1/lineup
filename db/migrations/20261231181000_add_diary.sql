-- migrate:up

-- Gigs the owner has been to. The venue is plain text because these can be
-- anywhere, including places that have since closed or changed name.
create table lineup.diary_gigs (
  id bigint generated always as identity primary key,
  source_id text not null unique, -- stops the same gig being added twice
  night date not null,
  venue text not null check (venue ~ '\S'),
  city text check (city ~ '\S'),
  title text check (title ~ '\S'), -- only for a festival
  rating smallint check (rating between 1 and 10),
  setlist_url text check (setlist_url ~* '^https?://\S')
);

create table lineup.diary_artists (
  gig_id bigint not null references lineup.diary_gigs (id) on delete cascade,
  artist_id bigint not null references lineup.artists (id),
  position smallint not null, -- 1 is the headliner
  primary key (gig_id, artist_id)
);

-- Notes are private, and the rules below can hide a row but not a column, so
-- they have their own table.
create table lineup.diary_notes (
  gig_id bigint primary key references lineup.diary_gigs (id) on delete cascade,
  note text not null check (note ~ '\S')
);

alter table lineup.diary_gigs enable row level security;
alter table lineup.diary_artists enable row level security;
alter table lineup.diary_notes enable row level security;

grant select on lineup.diary_gigs, lineup.diary_artists to anon, authenticated;
grant select on lineup.diary_notes to authenticated;
grant insert, update, delete on
  lineup.diary_gigs, lineup.diary_artists, lineup.diary_notes
  to authenticated;

create policy "Anyone can read the diary" on lineup.diary_gigs
  for select to anon, authenticated using (true);
create policy "Anyone can read the diary's line-ups" on lineup.diary_artists
  for select to anon, authenticated using (true);

create policy "The owner can change the diary" on lineup.diary_gigs
  for all to authenticated using ((select lineup.is_owner()));
create policy "The owner can change the diary's line-ups" on lineup.diary_artists
  for all to authenticated using ((select lineup.is_owner()));
create policy "The owner can read and change notes" on lineup.diary_notes
  for all to authenticated using ((select lineup.is_owner()));

-- Adds a gig to the diary, or corrects the one with the same sourceId. Like
-- save_gig, it runs as whoever calls it, and artists who have left the bill
-- stay on it until the site removes them. A correction leaves the rating and
-- the setlist link as they were.
create function lineup.save_diary_gig(gig jsonb) returns bigint
  language plpgsql set search_path = ''
  as $$
    declare
      saved_id bigint;
    begin
      insert into lineup.diary_gigs
        (source_id, night, venue, city, title, setlist_url)
        values (
          gig ->> 'sourceId', (gig ->> 'night')::date, gig ->> 'venue',
          gig ->> 'city', gig ->> 'title', gig ->> 'setlistUrl'
        )
        on conflict (source_id) do update set
          night = excluded.night,
          venue = excluded.venue,
          city = excluded.city,
          title = excluded.title
        returning id into saved_id;

      insert into lineup.artists (name, match_name)
        select artist ->> 'name', artist ->> 'matchName'
        from jsonb_array_elements(gig -> 'artists') as artist
        on conflict (match_name) do nothing;

      -- An act named twice on a bill keeps its first place
      insert into lineup.diary_artists (gig_id, artist_id, position)
        select saved_id, artists.id, min(place.position)
        from jsonb_array_elements(gig -> 'artists')
          with ordinality as place (artist, position)
        join lineup.artists on match_name = artist ->> 'matchName'
        group by artists.id
        on conflict (gig_id, artist_id) do update set
          position = excluded.position;

      return saved_id;
    end
  $$;

-- migrate:down

-- Left empty on purpose: undoing this would delete the diary
