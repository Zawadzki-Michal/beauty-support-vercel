-- Read-only cache of past Google Calendar events, imported once so visits
-- booked directly in the calendar before this app existed become
-- searchable. Not linked to client/appointment rows - free-text legacy
-- events. Mirrors app/models.py::CalendarEventCache in the original repo.

create table if not exists calendar_event_cache (
  id bigint generated always as identity primary key,
  google_event_id varchar(200) not null unique,
  summary varchar(500) not null,
  description text,
  start_at timestamptz not null,
  imported_at timestamptz not null default now()
);

create index if not exists calendar_event_cache_start_at_idx on calendar_event_cache (start_at desc);
