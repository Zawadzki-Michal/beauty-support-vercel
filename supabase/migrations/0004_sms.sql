-- SMS Phone Bridge (self-hosted SMS Gateway for Android, Private Server
-- mode) — mirrors app/models.py::SmsLog / SmsTemplate in the original repo.
-- See ROADMAP.md phase 3.

create table if not exists sms_log (
  id bigint generated always as identity primary key,
  appointment_id bigint references appointment (id) on delete set null,
  client_id bigint references client (id),
  direction varchar(16) not null, -- outbound|inbound
  kind varchar(32), -- booking|confirmation, null for free-text replies
  phone varchar(32) not null,
  body text not null,
  status varchar(16) not null, -- sent|failed|received
  gateway_message_id varchar(64),
  error text,
  created_at timestamptz not null default now()
);

create index if not exists sms_log_client_id_idx on sms_log (client_id);
create index if not exists sms_log_appointment_id_idx on sms_log (appointment_id);
create index if not exists sms_log_created_at_idx on sms_log (created_at desc);

create table if not exists sms_template (
  id bigint generated always as identity primary key,
  kind varchar(32) not null unique, -- booking|confirmation
  body text not null,
  updated_at timestamptz not null default now()
);
