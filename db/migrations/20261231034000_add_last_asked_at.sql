-- migrate:up

-- Set before reading a venue that agreed to one read a day, so a failed read
-- isn't tried again until the next day. last_read_at only moves on success.
alter table lineup.venues add column last_asked_at timestamptz;

-- migrate:down

alter table lineup.venues drop column last_asked_at;
