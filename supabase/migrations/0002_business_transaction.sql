-- Finanse (Dochody) — manual income/expense entries not tied to an
-- appointment. Treatment income lives on appointment.price_charged_pln
-- instead (see 0001_init.sql comment) — mirrors the original app's
-- Transaction model (ROADMAP.md phase 2).

create table if not exists business_transaction (
  id bigint generated always as identity primary key,
  kind varchar(16) not null, -- income|expense
  amount_pln numeric(10, 2) not null,
  category varchar(64) not null,
  note text,
  ts timestamptz not null default now()
);

create index if not exists business_transaction_kind_ts_idx on business_transaction (kind, ts);
