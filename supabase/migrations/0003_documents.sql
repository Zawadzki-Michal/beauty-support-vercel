-- Dokumenty (e-podpis) — informal e-signature (00-MASTER_SPEC.md section 1,
-- not an accredited/legally-binding provider). PDFs live in Supabase
-- Storage (bucket "documents") instead of bytea columns like the original
-- app's LargeBinary — cheaper on the DB, simpler to stream from a Route
-- Handler. These tables hold metadata + storage paths only.

create table if not exists document_template (
  id bigint generated always as identity primary key,
  name varchar(200) not null,
  storage_path text not null,
  uploaded_at timestamptz not null default now()
);

create table if not exists client_document (
  id bigint generated always as identity primary key,
  client_id bigint not null references client (id),
  document_type varchar(200) not null,
  storage_path text not null,
  signature_storage_path text not null,
  signed_at timestamptz not null default now()
);

create index if not exists client_document_client_id_idx on client_document (client_id);

-- Private bucket — every read/write goes through a Route Handler using the
-- service-role key (see src/lib/supabase.ts), so no public URL or RLS
-- policy is needed here, matching the rest of this app's trust model.
insert into storage.buckets (id, name, public)
values ('documents', 'documents', false)
on conflict (id) do nothing;
