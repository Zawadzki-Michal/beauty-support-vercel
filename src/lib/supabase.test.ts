import { describe, expect, it } from "vitest";
import { getSupabase } from "./supabase";

// Env vars are stubbed in src/test/setup.ts. createClient() from
// @supabase/supabase-js doesn't make a network call just by being
// constructed, so calling getSupabase() for real is safe here.

describe("getSupabase", () => {
  it("returns a Supabase client", () => {
    const client = getSupabase();
    expect(client).toBeTruthy();
    expect(typeof client.from).toBe("function");
    expect(typeof client.storage).toBe("object");
  });

  it("memoizes the client instance across repeated calls", () => {
    const a = getSupabase();
    const b = getSupabase();
    expect(a).toBe(b);
  });
});
