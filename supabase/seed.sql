-- Made-up gigs for trying the app on this computer. Dates count from this
-- week's Monday, so running this again moves the gigs to the current week.
-- It's one block because `supabase db query` runs one statement at a time.
do $$
begin

insert into lineup.venues (id, name, listings_url, collected, last_read_at)
select
  id, name, 'https://example.com/' || id, id <> 'paper-mill',
  -- one that hasn't been read for over a week
  case id
    when 'lantern-rooms' then now() - interval '8 days'
    when 'paper-mill' then null
    else now()
  end
from (values
  ('boiler-room', 'The Boiler Room'),
  ('corn-hall', 'Peckham Corn Hall'),
  ('foundry', 'The Foundry'),
  ('lantern-rooms', 'The Lantern Rooms'),
  ('nine-bells', 'The Nine Bells'),
  ('paper-mill', 'The Paper Mill'), -- only a link, as nothing reads it
  ('railway-arch', 'Railway Arch 61'),
  ('st-aldhelms', 'St Aldhelm''s Church and Community Hall'),
  ('tramshed', 'Tramshed Arena')
) as venue (id, name)
on conflict (id) do update set
  collected = excluded.collected,
  last_read_at = excluded.last_read_at,
  listed = true;

insert into lineup.artists
  (name, match_name, spotify_id, spotify_is_guess, spotify_checked_at,
   youtube_url, instagram_url)
select
  name, regexp_replace(regexp_replace(lower(name), '^the ', ''), '[^a-z0-9]', '', 'g'),
  spotify_id, is_guess, now(), youtube_url, instagram_url
from (values
  ('The Tin Harbour', '0000000000000000000001', false, null, null),
  ('Mara Quill', '0000000000000000000002', true, null, null),
  ('Static Orchard', '0000000000000000000003', false, null, null),
  ('Ines Calder', null, false, 'https://www.youtube.com/@inescalder', 'https://www.instagram.com/inescalder'),
  ('Benedict Farrow and the Northern Lights Ensemble', '0000000000000000000004', false, null, null),
  ('Gutter Saints', '0000000000000000000005', true, null, null),
  ('Low Tide Committee', null, false, null, 'https://www.instagram.com/lowtidecommittee'),
  ('Velvet Ditch', '0000000000000000000006', false, null, null),
  ('Oh Wonderful Machine', null, false, null, null),
  ('Pale Kestrel', '0000000000000000000007', true, null, null),
  ('Nettle', null, false, null, null),
  ('Hollow Pines', '0000000000000000000008', false, null, null)
) as artist (name, spotify_id, is_guess, youtube_url, instagram_url)
on conflict (match_name) do nothing;

create temporary table made_up_gigs as
select *, date_trunc('week', now() at time zone 'Europe/London')::date + day as night
from (values
  ('g01', 'boiler-room', 0, '19:30', null, null, 1100, 1100, 'scheduled', array['Mara Quill', 'Nettle']),
  ('g02', 'tramshed', 0, '18:30', null, 'Rock', null, null, 'scheduled', array['The Tin Harbour', 'Static Orchard', 'Velvet Ditch']),
  ('g03', 'nine-bells', 1, '20:00', null, null, 0, 0, 'scheduled', array['Low Tide Committee']),
  ('g04', 'foundry', 1, '19:00', null, 'Metal', null, null, 'scheduled', array['Gutter Saints', 'Hollow Pines']),
  ('g05', 'corn-hall', 2, '19:00', null, 'Folk', null, null, 'scheduled', array['Ines Calder']),
  ('g06', 'st-aldhelms', 2, '19:30', null, 'Classical', null, null, 'scheduled', array['Benedict Farrow and the Northern Lights Ensemble']),
  ('g07', 'railway-arch', 3, '19:30', null, null, 850, 1275, 'scheduled', array['Pale Kestrel', 'Oh Wonderful Machine', 'Nettle', 'Low Tide Committee']),
  ('g08', 'boiler-room', 3, '20:00', null, null, 1320, 1320, 'cancelled', array['Velvet Ditch']),
  ('g09', 'lantern-rooms', 3, '19:00', null, 'Alternative', null, null, 'scheduled', array['Static Orchard']),
  -- all crossed off
  ('g10', 'foundry', 4, '19:00', null, 'Metal', null, null, 'scheduled', array['Gutter Saints']),
  -- moved here from another day
  ('g11', 'corn-hall', 4, '19:30', 1, 'Pop', null, null, 'rescheduled', array['Oh Wonderful Machine', 'Mara Quill']),
  -- starts after midnight
  ('g12', 'railway-arch', 4, '00:30', null, null, 600, 1000, 'scheduled', array['Hollow Pines']),
  -- two gigs in one night
  ('g13', 'nine-bells', 5, '14:00', null, null, 500, 500, 'scheduled', array['Nettle']),
  ('g14', 'nine-bells', 5, '20:00', null, null, 900, 900, 'scheduled', array['Pale Kestrel', 'Low Tide Committee']),
  ('g15', 'tramshed', 5, '18:30', null, 'Rock', null, null, 'postponed', array['The Tin Harbour']),
  -- only the date is known
  ('g16', 'st-aldhelms', 6, null, null, null, null, null, 'scheduled', array['Ines Calder', 'Nettle']),
  ('g17', 'boiler-room', 8, '19:30', null, null, 1400, 1400, 'scheduled', array['Hollow Pines', 'Gutter Saints']),
  ('g18', 'lantern-rooms', 10, '19:00', null, 'Folk', null, null, 'scheduled', array['Mara Quill']),
  ('g19', 'tramshed', 12, '18:30', null, 'Rock', null, null, 'scheduled', array['Velvet Ditch', 'Pale Kestrel']),
  ('g20', 'foundry', 18, '19:00', null, null, null, null, 'scheduled', array['Static Orchard', 'Oh Wonderful Machine']),
  ('g21', 'corn-hall', 40, '19:30', null, 'Folk', null, null, 'scheduled', array['Ines Calder', 'Mara Quill']),
  ('g22', 'railway-arch', 94, '19:30', null, null, 1100, 1650, 'scheduled', array['Low Tide Committee', 'Nettle']),
  -- past, so only the owner sees them, and only the ones marked going
  ('g23', 'lantern-rooms', -4, '19:30', null, 'Folk', null, null, 'scheduled', array['Mara Quill', 'Ines Calder', 'Pale Kestrel']),
  ('g24', 'st-aldhelms', -16, '19:00', null, 'Classical', null, null, 'scheduled', array['Benedict Farrow and the Northern Lights Ensemble']),
  ('g25', 'nine-bells', -9, '20:00', null, null, 700, 700, 'scheduled', array['Nettle']),
  -- gone from its source, but kept because it's marked
  ('g26', 'corn-hall', 6, '19:00', null, 'Pop', null, null, 'scheduled', array['Oh Wonderful Machine'])
) as gig
  (id, venue_id, day, starts, moved_days, genre, price_from, price_to, status, acts);

insert into lineup.gigs
  (venue_id, source, source_id, night, starts_at, title, genre, price_from,
   price_to, status, moved_from, ticket_url)
select
  venue_id, 'made-up', id, night,
  (night + starts::time + case when starts < '06:00' then interval '1 day' else interval '0' end)
    at time zone 'Europe/London',
  array_to_string(acts, ' + '), genre, price_from, price_to, status,
  night - moved_days, 'https://example.com/tickets/' || id
from made_up_gigs
on conflict (source, source_id) do update set
  night = excluded.night,
  starts_at = excluded.starts_at,
  moved_from = excluded.moved_from,
  listed = true;

insert into lineup.gig_artists (gig_id, artist_id, position)
select gigs.id, artists.id, act.position
from made_up_gigs
cross join unnest(acts) with ordinality as act (name, position)
join lineup.gigs on gigs.source = 'made-up' and gigs.source_id = made_up_gigs.id
join lineup.artists on artists.name = act.name
on conflict do nothing;

insert into lineup.artist_marks (artist_id, mark, marked_at)
select artists.id, artist_mark.mark, now() - artist_mark.age::interval
from (values
  ('The Tin Harbour', 'tick', '3 weeks'),
  ('Static Orchard', 'heard', '2 days'),
  ('Gutter Saints', 'cross', '1 month'),
  ('Velvet Ditch', 'cross', '2 months'),
  -- old enough to have run out
  ('Hollow Pines', 'cross', '7 months')
) as artist_mark (name, mark, age)
join lineup.artists using (name)
on conflict do nothing;

insert into lineup.artist_pages (artist_id, spotify_id)
select artists.id, page.spotify_id
from (values
  ('Pale Kestrel', '0000000000000000000009'),
  ('Low Tide Committee', null)
) as page (name, spotify_id)
join lineup.artists using (name)
on conflict do nothing;

insert into lineup.gig_marks (gig_id, mark)
select gigs.id, gig_mark.mark
from (values
  ('g02', 'going'),
  ('g07', 'going'),
  ('g09', 'interested'),
  -- everyone playing is crossed off, but it's still not shaded
  ('g08', 'going'),
  ('g23', 'going'),
  ('g24', 'going'),
  ('g25', 'interested'),
  ('g26', 'going')
) as gig_mark (source_id, mark)
join lineup.gigs using (source_id)
where gigs.source = 'made-up'
on conflict do nothing;

update lineup.gigs set listed = false
where source = 'made-up' and source_id in ('g23', 'g24', 'g25', 'g26');

drop table made_up_gigs;

create temporary table made_up_diary as
select * from (values
  ('d01', date '2026-11-20', 'The Boiler Room', 'London', null, 9, 'https://example.com/setlists/d01', array['The Tin Harbour', 'Nettle']),
  ('d02', date '2026-08-29', 'Saltmarsh Farm', 'Whitstable', 'Saltmarsh Weekender', 8, null, array['Velvet Ditch', 'Mara Quill', 'Static Orchard', 'Gutter Saints', 'Low Tide Committee', 'Oh Wonderful Machine', 'Pale Kestrel', 'Hollow Pines']),
  ('d03', date '2026-03-06', 'Tramshed Arena', 'London', null, null, 'https://example.com/setlists/d03', array['Static Orchard']),
  -- two gigs on one date
  ('d04', date '2025-10-11', 'The Nine Bells', 'London', null, 6, null, array['Pale Kestrel']),
  ('d05', date '2025-10-11', 'The Foundry', 'London', null, 10, 'https://example.com/setlists/d05', array['Gutter Saints', 'Hollow Pines', 'Velvet Ditch']),
  ('d06', date '2025-02-01', 'St Aldhelm''s Church and Community Hall', 'London', null, 7, null, array['Benedict Farrow and the Northern Lights Ensemble', 'Ines Calder']),
  -- a venue spelled another way, with no city
  ('d08', date '2025-01-17', 'Foundry', null, null, null, null, array['Nettle', 'The Tin Harbour']),
  ('d09', date '2023-11-04', 'The Boiler Room', 'London', null, 8, null, array['Nettle']),
  -- no city, rating or link
  ('d07', date '2023-05-19', 'The Old Granary', null, null, null, null, array['The Tin Harbour', 'Mara Quill'])
) as gig (id, night, venue, city, title, rating, setlist_url, acts);

insert into lineup.diary_gigs
  (source_id, night, venue, city, title, rating, setlist_url)
select 'made-up:' || id, night, venue, city, title, rating, setlist_url
from made_up_diary
on conflict (source_id) do nothing;

insert into lineup.diary_artists (gig_id, artist_id, position)
select diary_gigs.id, artists.id, act.position
from made_up_diary
cross join unnest(acts) with ordinality as act (name, position)
join lineup.diary_gigs on diary_gigs.source_id = 'made-up:' || made_up_diary.id
join lineup.artists on artists.name = act.name
on conflict do nothing;

insert into lineup.diary_notes (gig_id, note)
select diary_gigs.id, made_up_notes.note
from (values
  ('d01', E'Stood right at the front.\nThey played the new album in order.'),
  ('d07', 'My first gig here.')
) as made_up_notes (id, note)
join lineup.diary_gigs on diary_gigs.source_id = 'made-up:' || made_up_notes.id
on conflict (gig_id) do nothing;

drop table made_up_diary;

end
$$;
