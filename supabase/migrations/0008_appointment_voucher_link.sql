-- Links a completed appointment to the voucher that paid for it, so the
-- Finance report can exclude that appointment's price from appointment-
-- income (the cash was already recognized when the voucher was purchased -
-- see business/report and business/income routes).

alter table appointment add column if not exists paid_via_voucher_id bigint references client_voucher (id);

create index if not exists appointment_paid_via_voucher_id_idx
  on appointment (paid_via_voucher_id)
  where paid_via_voucher_id is not null;
