-- migrate:up

-- Gigs added by hand have the source 'by-hand'. They can't be collected again,
-- so only the owner can change or delete them.
alter table lineup.gigs alter column ticket_url drop not null;

grant insert, update, delete on lineup.gigs to authenticated;
grant insert, update, delete on lineup.gig_artists to authenticated;
-- Only the names, as the daily job finds the links
grant insert (name, match_name) on lineup.artists to authenticated;

create policy "The owner can change gigs added by hand" on lineup.gigs
  for all to authenticated
  using ((select lineup.is_owner()) and source = 'by-hand');
create policy "The owner can change line-ups added by hand" on lineup.gig_artists
  for all to authenticated
  using (
    (select lineup.is_owner())
    and gig_id in (select id from lineup.gigs where source = 'by-hand')
  );
create policy "The owner can add artists" on lineup.artists
  for insert to authenticated with check ((select lineup.is_owner()));

-- The job replaces everything at a venue, and these make it skip gigs added by
-- hand. It can still see them, as it has to keep their venue.
create policy "The daily job can't change gigs added by hand" on lineup.gigs
  as restrictive for update to lineup_job using (source <> 'by-hand');
create policy "The daily job can't delete gigs added by hand" on lineup.gigs
  as restrictive for delete to lineup_job using (source <> 'by-hand');
create policy "The daily job can't clear line-ups added by hand" on lineup.gig_artists
  as restrictive for delete to lineup_job
  using (gig_id in (select id from lineup.gigs where source <> 'by-hand'));

-- Adds a gig, or updates the one with the same sourceId. It's a function so
-- that a gig is never saved without its line-up. Artists who have left the bill
-- stay on it until the site removes them. It runs as whoever calls it, so the
-- rules above still apply.
create function lineup.save_gig(gig jsonb) returns bigint
  language plpgsql set search_path = ''
  as $$
    declare
      saved_id bigint;
    begin
      insert into lineup.gigs
        (venue_id, source, source_id, night, starts_at, title, price_from,
         price_to, ticket_url)
        values (
          gig ->> 'venueId', 'by-hand', gig ->> 'sourceId',
          (gig ->> 'night')::date,
          (gig ->> 'startsAt')::timestamp at time zone 'Europe/London',
          gig ->> 'title', (gig ->> 'price')::integer,
          (gig ->> 'price')::integer, gig ->> 'ticketUrl'
        )
        on conflict (source, source_id) do update set
          venue_id = excluded.venue_id,
          night = excluded.night,
          starts_at = excluded.starts_at,
          title = excluded.title,
          price_from = excluded.price_from,
          price_to = excluded.price_to,
          ticket_url = excluded.ticket_url
        returning id into saved_id;

      insert into lineup.artists (name, match_name)
        select artist ->> 'name', artist ->> 'matchName'
        from jsonb_array_elements(gig -> 'artists') as artist
        on conflict (match_name) do nothing;

      -- An act named twice on a bill keeps its first place
      insert into lineup.gig_artists (gig_id, artist_id, position)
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

-- Left empty on purpose: undoing this would delete every gig added by hand
