import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

function mockFetch(body: unknown, status = 200) {
  const fn = vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

beforeEach(() => {
  vi.stubEnv("GOOGLE_OAUTH_CLIENT_ID", "test-client-id");
  vi.stubEnv("GOOGLE_OAUTH_CLIENT_SECRET", "test-client-secret");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function get(query: string) {
  return GET(new NextRequest(`http://localhost/api/calendar/callback${query}`));
}

describe("GET /api/calendar/callback", () => {
  it("reports the OAuth error when Google redirects back with one", async () => {
    const res = await get("?error=access_denied");
    expect(res.status).toBe(400);
    await expect(res.text()).resolves.toBe("Autoryzacja nieudana: access_denied");
  });

  it("requires a code", async () => {
    const res = await get("");
    expect(res.status).toBe(400);
    await expect(res.text()).resolves.toBe("Brak kodu autoryzacji.");
  });

  it("returns 400 with the raw token response when no refresh_token comes back", async () => {
    mockFetch({ access_token: "at", expires_in: 3600 });
    const res = await get("?code=abc123");
    expect(res.status).toBe(400);
    const text = await res.text();
    expect(text).toContain("Brak refresh_token w odpowiedzi");
    expect(text).toContain('"access_token": "at"');
  });

  it("returns 400 when the token endpoint responds with an error status", async () => {
    mockFetch({ error: "invalid_grant" }, 400);
    const res = await get("?code=abc123");
    expect(res.status).toBe(400);
    await expect(res.text()).resolves.toContain("Brak refresh_token w odpowiedzi");
  });

  it("returns the refresh token on success", async () => {
    const fetchMock = mockFetch({ access_token: "at", refresh_token: "rt-123", expires_in: 3600 });
    const res = await get("?code=abc123");
    expect(res.status).toBe(200);
    await expect(res.text()).resolves.toBe("Gotowe. Skopiuj ten refresh token:\n\nrt-123");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://oauth2.googleapis.com/token",
      expect.objectContaining({ method: "POST" })
    );
  });
});
