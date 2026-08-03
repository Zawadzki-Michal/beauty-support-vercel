-- Vouchers/packages (prepaid amount tied to a client, drawn down over
-- visits) and a before/after photo log per client. Photos live in Supabase
-- Storage like client_document (0003_documents.sql) — metadata + storage
-- path only, no bytea columns.

create table if not exists client_voucher (
  id bigint generated always as identity primary key,
  client_id bigint not null references client (id),
  description varchar(200) not null,
  amount_total_pln numeric(10, 2) not null,
  amount_remaining_pln numeric(10, 2) not null,
  purchased_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists voucher_redemption (
  id bigint generated always as identity primary key,
  voucher_id bigint not null references client_voucher (id) on delete cascade,
  appointment_id bigint references appointment (id),
  amount_pln numeric(10, 2) not null,
  note text,
  redeemed_at timestamptz not null default now()
);

create index if not exists client_voucher_client_id_idx on client_voucher (client_id);
create index if not exists client_voucher_purchased_at_idx on client_voucher (purchased_at desc);
create index if not exists voucher_redemption_voucher_id_idx on voucher_redemption (voucher_id);

create table if not exists client_photo (
  id bigint generated always as identity primary key,
  client_id bigint not null references client (id),
  appointment_id bigint references appointment (id),
  kind varchar(16) not null default 'other', -- before|after|other
  storage_path text not null,
  content_type varchar(50) not null default 'image/jpeg',
  caption text,
  created_at timestamptz not null default now()
);

create index if not exists client_photo_client_id_idx on client_photo (client_id, created_at desc);

insert into storage.buckets (id, name, public)
values ('client-photos', 'client-photos', false)
on conflict (id) do nothing;
