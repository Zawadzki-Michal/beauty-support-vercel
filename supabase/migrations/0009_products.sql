-- Product resale tracking (wife orders retail products and resells them to
-- clients) - catalog with stock levels + a per-sale ledger. cost_pln_at_sale
-- snapshots the product's cost at the moment of sale so profit stays
-- accurate even after the catalog cost is later changed.

create table if not exists product (
  id bigint generated always as identity primary key,
  name varchar(200) not null,
  cost_pln numeric(10, 2) not null,
  price_pln numeric(10, 2) not null,
  quantity integer not null default 0,
  low_stock_threshold integer not null default 2,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists product_sale (
  id bigint generated always as identity primary key,
  product_id bigint not null references product (id),
  client_id bigint references client (id),
  quantity integer not null,
  price_charged_pln numeric(10, 2) not null,
  cost_pln_at_sale numeric(10, 2) not null,
  sold_at timestamptz not null default now(),
  note text
);

create index if not exists product_sale_product_id_idx on product_sale (product_id);
create index if not exists product_sale_client_id_idx on product_sale (client_id, sold_at desc);
create index if not exists product_sale_sold_at_idx on product_sale (sold_at desc);
