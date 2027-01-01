-- migrate:up

-- The gigs from Soundcheck were imported in the order the acts played, which
-- put the headliner last. Their source_id ends with the headliner's name, or
-- the festival's. Any that already have the headliner first are left alone.
update lineup.diary_artists
  set position = act_count + 1 - position
  from (
    select gig_id, count(*) as act_count
    from lineup.diary_artists
    group by gig_id
  ) as bill
  where bill.gig_id = diary_artists.gig_id
    and diary_artists.gig_id in (
      select id from lineup.diary_gigs where source_id like 'soundcheck:%'
    )
    and not exists (
      select from lineup.diary_gigs
      join lineup.diary_artists as first_act on first_act.gig_id = diary_gigs.id
      join lineup.artists on artists.id = first_act.artist_id
      where diary_gigs.id = bill.gig_id
        and first_act.position = 1
        and artists.match_name = regexp_replace(
          lower(split_part(source_id, '|', 2)), '^the\s+|\W', '', 'g'
        )
    );

-- migrate:down

-- Left empty on purpose: undoing this would put the headliners last again
