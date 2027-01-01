-- migrate:up

-- Whether the owner saw this act, as they may have missed some of the bill
alter table lineup.diary_artists
  add column seen boolean not null default true;

-- The same as before, but an artist can have "seen": false. Anyone without it
-- was seen.
create or replace function lineup.save_diary_gig(gig jsonb) returns bigint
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

      -- An act named twice on a bill keeps its first place, and was seen if
      -- either of them was
      insert into lineup.diary_artists (gig_id, artist_id, position, seen)
        select saved_id, artists.id, min(place.position),
          bool_or(coalesce((artist ->> 'seen')::boolean, true))
        from jsonb_array_elements(gig -> 'artists')
          with ordinality as place (artist, position)
        join lineup.artists on match_name = artist ->> 'matchName'
        group by artists.id
        on conflict (gig_id, artist_id) do update set
          position = excluded.position,
          seen = excluded.seen;

      return saved_id;
    end
  $$;

-- migrate:down

-- Left empty on purpose: undoing this would lose which acts were missed
