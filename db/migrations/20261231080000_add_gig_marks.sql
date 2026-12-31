-- migrate:up

-- False once a gig has gone from its source, or a venue from
-- collector/venues.ts. They're only kept for the sake of a mark.
alter table lineup.gigs add column listed boolean not null default true;
alter table lineup.venues add column listed boolean not null default true;

-- Nothing here cascades, so a marked gig can't be deleted by mistake
create table lineup.gig_marks (
  gig_id bigint primary key references lineup.gigs (id),
  mark text not null check (mark in ('interested', 'going')),
  marked_at timestamptz not null default now()
);

create function lineup.is_owner() returns boolean
  language sql stable set search_path = ''
  as $$ select auth.jwt() -> 'app_metadata' -> 'owner' = 'true'::jsonb $$;

alter policy "The owner can change artist marks" on lineup.artist_marks
  using ((select lineup.is_owner()));

alter table lineup.gig_marks enable row level security;
grant select, insert, update, delete on lineup.gig_marks to authenticated;
create policy "The owner can read and change gig marks" on lineup.gig_marks
  for all to authenticated using ((select lineup.is_owner()));

-- The job removes unmarked gigs once they've passed or gone from their source.
-- Any that are left must be marked, so visitors can't see those gigs, their
-- line-ups or a venue kept for one.
alter policy "Anyone can read gigs" on lineup.gigs
  using (
    listed
    -- A night runs until 6am
    and night >= (now() at time zone 'Europe/London' - interval '6 hours')::date
  );
alter policy "Anyone can read gigs" on lineup.gigs
  rename to "Anyone can read upcoming gigs";
create policy "The owner can read every gig" on lineup.gigs
  for select to authenticated using ((select lineup.is_owner()));

-- The rules on gigs apply inside this query too
alter policy "Anyone can read line-ups" on lineup.gig_artists
  using (gig_id in (select id from lineup.gigs));
alter policy "Anyone can read line-ups" on lineup.gig_artists
  rename to "Anyone can read the line-ups of gigs they can see";

alter policy "Anyone can read venues" on lineup.venues using (listed);
alter policy "Anyone can read venues" on lineup.venues
  rename to "Anyone can read listed venues";
create policy "The owner can read every venue" on lineup.venues
  for select to authenticated using ((select lineup.is_owner()));

-- The job can't read marks, so this checks for it, as the table's owner. The
-- API offers every function in this schema, so visitors must not be able to
-- run it.
create function lineup.is_marked(gig_id bigint) returns boolean
  language sql stable security definer set search_path = ''
  as $$
    select exists (
      select from lineup.gig_marks where gig_marks.gig_id = is_marked.gig_id
    )
  $$;
revoke execute on function lineup.is_marked from public;
grant execute on function lineup.is_marked to lineup_job;

-- Deleting skips a marked gig instead of failing
create policy "The daily job can't delete marked gigs" on lineup.gigs
  as restrictive for delete to lineup_job using (not lineup.is_marked(id));

-- migrate:down

-- Left empty on purpose: undoing this would delete every gig mark
