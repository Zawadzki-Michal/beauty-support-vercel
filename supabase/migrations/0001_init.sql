-- Beauty Support — initial schema (Supabase/Postgres)
-- Mirrors the entity set in the original FastAPI/SQLAlchemy app
-- (00-MASTER_SPEC.md section 3), reduced to what the Klientki module needs
-- for this first vertical slice: client, treatment_type, appointment.
-- Remaining tables (business_transaction, sms_log, sms_template,
-- calendar_event_cache, document_template, client_document, chat_session,
-- chat_message) land with the phases that use them — see ROADMAP.md.

create table if not exists client (
  id bigint generated always as identity primary key,
  name varchar(120) not null,
  phone varchar(32) not null,
  has_whatsapp boolean not null default false,
  facebook_handle varchar(120),
  preferred_channel varchar(16) not null default 'sms', -- sms|whatsapp|facebook
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists client_name_idx on client using btree (lower(name));

create table if not exists treatment_type (
  id bigint generated always as identity primary key,
  name varchar(120) not null,
  price_pln numeric(10, 2) not null,
  duration_minutes integer not null,
  active boolean not null default true
);

create table if not exists appointment (
  id bigint generated always as identity primary key,
  client_id bigint not null references client (id),
  treatment_type_id bigint not null references treatment_type (id),
  scheduled_at timestamptz not null,
  status varchar(16) not null default 'scheduled', -- scheduled|confirmed|cancelled|completed|no_show
  calendar_event_id varchar(200),
  reminder_sent_at timestamptz,
  booking_sms_sent_at timestamptz,
  confirmed_at timestamptz,
  price_charged_pln numeric(10, 2),
  note text,
  created_at timestamptz not null default now()
);

create index if not exists appointment_client_id_idx on appointment (client_id);
create index if not exists appointment_scheduled_at_idx on appointment (scheduled_at);
