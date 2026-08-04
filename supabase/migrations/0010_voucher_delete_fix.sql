-- appointment.paid_via_voucher_id had no ON DELETE behavior, which defaults
-- to RESTRICT: deleting a voucher that had ever paid for an appointment
-- failed with a foreign-key violation, silently swallowed by the UI (looked
-- like a voucher that could never be deleted). Redemption rows already
-- cascade (0007); do the same here so voucher deletion always succeeds and
-- the paid appointment just loses its voucher-payment link.

alter table appointment drop constraint if exists appointment_paid_via_voucher_id_fkey;
alter table appointment
  add constraint appointment_paid_via_voucher_id_fkey
  foreign key (paid_via_voucher_id) references client_voucher (id) on delete set null;
