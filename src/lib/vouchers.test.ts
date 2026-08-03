import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeQueryBuilder, makeSupabaseMock, ok, dbError } from "@/test/supabaseMock";

const supabase = makeSupabaseMock({});
vi.mock("@/lib/supabase", () => ({ getSupabase: () => supabase }));

import {
  createVoucher,
  deleteVoucher,
  listAllVouchers,
  listClientVouchers,
  listVoucherRedemptions,
  redeemVoucher,
  updateVoucher,
} from "./vouchers";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("listClientVouchers", () => {
  it("maps rows to numbers", async () => {
    supabase.from.mockReturnValueOnce(
      makeQueryBuilder(
        ok([
          {
            id: 1,
            client_id: 2,
            description: "Pakiet 5 zabiegów",
            amount_total_pln: "500.00",
            amount_remaining_pln: "300.00",
            purchased_at: "2026-01-01",
          },
        ])
      )
    );
    const result = await listClientVouchers(2);
    expect(result).toEqual({
      data: [
        {
          id: 1,
          client_id: 2,
          description: "Pakiet 5 zabiegów",
          amount_total_pln: 500,
          amount_remaining_pln: 300,
          purchased_at: "2026-01-01",
        },
      ],
    });
  });

  it("returns the error on failure", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
    expect(await listClientVouchers(2)).toEqual({ error: { message: "boom" } });
  });
});

describe("createVoucher", () => {
  it("inserts with amount_remaining_pln equal to the total", async () => {
    const builder = makeQueryBuilder(
      ok({ id: 5, client_id: 2, description: "Voucher", amount_total_pln: 200, amount_remaining_pln: 200, purchased_at: "2026-01-01" })
    );
    supabase.from.mockReturnValueOnce(builder);

    const result = await createVoucher(2, "Voucher", 200);

    expect(builder.insert).toHaveBeenCalledWith({
      client_id: 2,
      description: "Voucher",
      amount_total_pln: 200,
      amount_remaining_pln: 200,
    });
    expect(result.amount_remaining_pln).toBe(200);
  });

  it("throws a 500 on db failure", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("insert failed")));
    await expect(createVoucher(2, "Voucher", 200)).rejects.toMatchObject({ message: "insert failed", status: 500 });
  });
});

describe("deleteVoucher", () => {
  it("deletes scoped to client_id", async () => {
    const builder = makeQueryBuilder(ok(null));
    supabase.from.mockReturnValueOnce(builder);
    await deleteVoucher(2, 5);
    expect(builder.delete).toHaveBeenCalled();
    expect(builder.eq).toHaveBeenCalledWith("id", 5);
    expect(builder.eq).toHaveBeenCalledWith("client_id", 2);
  });
});

describe("updateVoucher", () => {
  it("only includes provided fields, scoped to client_id", async () => {
    const builder = makeQueryBuilder(
      ok({ id: 5, client_id: 2, description: "Nowy opis", amount_total_pln: 500, amount_remaining_pln: 300, purchased_at: "2026-01-01" })
    );
    supabase.from.mockReturnValueOnce(builder);

    const result = await updateVoucher(2, 5, { description: "Nowy opis" });

    expect(builder.update).toHaveBeenCalledWith({ description: "Nowy opis" });
    expect(builder.eq).toHaveBeenCalledWith("id", 5);
    expect(builder.eq).toHaveBeenCalledWith("client_id", 2);
    expect(result.description).toBe("Nowy opis");
  });

  it("throws a 500 on db failure", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("update failed")));
    await expect(updateVoucher(2, 5, { amount_total_pln: 100 })).rejects.toMatchObject({
      message: "update failed",
      status: 500,
    });
  });
});

describe("redeemVoucher", () => {
  it("throws 404 when the voucher doesn't exist", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));
    await expect(redeemVoucher(1, 50, null, null)).rejects.toMatchObject({
      message: "Nie znaleziono vouchera.",
      status: 404,
    });
  });

  it("rejects a non-positive amount", async () => {
    supabase.from.mockReturnValueOnce(
      makeQueryBuilder(ok({ id: 1, client_id: 2, description: "V", amount_total_pln: 100, amount_remaining_pln: 100, purchased_at: "x" }))
    );
    await expect(redeemVoucher(1, 0, null, null)).rejects.toMatchObject({
      message: "Kwota musi być większa od zera.",
      status: 400,
    });
  });

  it("rejects an amount larger than what remains", async () => {
    supabase.from.mockReturnValueOnce(
      makeQueryBuilder(ok({ id: 1, client_id: 2, description: "V", amount_total_pln: 100, amount_remaining_pln: 30, purchased_at: "x" }))
    );
    await expect(redeemVoucher(1, 50, null, null)).rejects.toMatchObject({
      message: "Kwota przekracza pozostałe środki na voucherze.",
      status: 400,
    });
  });

  it("logs a redemption and decrements the remaining balance", async () => {
    supabase.from.mockReturnValueOnce(
      makeQueryBuilder(ok({ id: 1, client_id: 2, description: "V", amount_total_pln: 100, amount_remaining_pln: 100, purchased_at: "x" }))
    );
    const redemptionBuilder = makeQueryBuilder(ok(null));
    supabase.from.mockReturnValueOnce(redemptionBuilder);
    const updateBuilder = makeQueryBuilder(
      ok({ id: 1, client_id: 2, description: "V", amount_total_pln: 100, amount_remaining_pln: 60, purchased_at: "x" })
    );
    supabase.from.mockReturnValueOnce(updateBuilder);

    const result = await redeemVoucher(1, 40, "wizyta", 9);

    expect(redemptionBuilder.insert).toHaveBeenCalledWith({
      voucher_id: 1,
      appointment_id: 9,
      amount_pln: 40,
      note: "wizyta",
    });
    expect(updateBuilder.update).toHaveBeenCalledWith({ amount_remaining_pln: 60 });
    expect(result.amount_remaining_pln).toBe(60);
  });

  it("throws a 500 when the redemption insert fails", async () => {
    supabase.from.mockReturnValueOnce(
      makeQueryBuilder(ok({ id: 1, client_id: 2, description: "V", amount_total_pln: 100, amount_remaining_pln: 100, purchased_at: "x" }))
    );
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("redemption failed")));
    await expect(redeemVoucher(1, 40, null, null)).rejects.toMatchObject({ message: "redemption failed", status: 500 });
  });

  it("throws a 500 when the balance update fails", async () => {
    supabase.from.mockReturnValueOnce(
      makeQueryBuilder(ok({ id: 1, client_id: 2, description: "V", amount_total_pln: 100, amount_remaining_pln: 100, purchased_at: "x" }))
    );
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("update failed")));
    await expect(redeemVoucher(1, 40, null, null)).rejects.toMatchObject({ message: "update failed", status: 500 });
  });
});

describe("listAllVouchers", () => {
  it("flattens the joined client name", async () => {
    supabase.from.mockReturnValueOnce(
      makeQueryBuilder(
        ok([
          {
            id: 1,
            client_id: 2,
            description: "V",
            amount_total_pln: 100,
            amount_remaining_pln: 60,
            purchased_at: "2026-01-01",
            client: { name: "Anna Nowak" },
          },
        ])
      )
    );
    const result = await listAllVouchers(false);
    expect(result.data).toEqual([
      {
        id: 1,
        client_id: 2,
        description: "V",
        amount_total_pln: 100,
        amount_remaining_pln: 60,
        purchased_at: "2026-01-01",
        client_name: "Anna Nowak",
      },
    ]);
  });

  it("filters to remaining balance > 0 when activeOnly is set", async () => {
    const builder = makeQueryBuilder(ok([]));
    supabase.from.mockReturnValueOnce(builder);
    await listAllVouchers(true);
    expect(builder.gt).toHaveBeenCalledWith("amount_remaining_pln", 0);
  });

  it("returns the error on failure", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
    expect(await listAllVouchers(false)).toEqual({ error: { message: "boom" } });
  });
});

describe("listVoucherRedemptions", () => {
  it("returns redemptions ordered by the query", async () => {
    const builder = makeQueryBuilder(
      ok([{ id: 1, voucher_id: 5, appointment_id: null, amount_pln: 40, note: "wizyta", redeemed_at: "2026-01-01" }])
    );
    supabase.from.mockReturnValueOnce(builder);

    const result = await listVoucherRedemptions(5);

    expect(builder.eq).toHaveBeenCalledWith("voucher_id", 5);
    expect(result).toEqual({
      data: [{ id: 1, voucher_id: 5, appointment_id: null, amount_pln: 40, note: "wizyta", redeemed_at: "2026-01-01" }],
    });
  });

  it("returns the error on failure", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
    expect(await listVoucherRedemptions(5)).toEqual({ error: { message: "boom" } });
  });
});
