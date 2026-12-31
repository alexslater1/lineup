-- migrate:up

-- False for a venue the daily job can't read, which is only there as a link
-- and for gigs added by hand.
alter table lineup.venues add column collected boolean not null default true;

-- migrate:down

alter table lineup.venues drop column collected;
