import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

beforeEach(() => {
  vi.stubEnv("GOOGLE_OAUTH_CLIENT_ID", "test-client-id");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("GET /api/calendar/authorize", () => {
  it("redirects to Google's OAuth consent screen with the expected params", async () => {
    const res = await GET(new NextRequest("http://localhost/api/calendar/authorize"));

    expect(res.status).toBe(302);
    const location = res.headers.get("location")!;
    expect(location).toContain("https://accounts.google.com/o/oauth2/v2/auth?");
    const params = new URL(location).searchParams;
    expect(params.get("client_id")).toBe("test-client-id");
    expect(params.get("redirect_uri")).toBe("http://localhost/api/calendar/callback");
    expect(params.get("response_type")).toBe("code");
    expect(params.get("scope")).toBe("https://www.googleapis.com/auth/calendar");
    expect(params.get("access_type")).toBe("offline");
    expect(params.get("prompt")).toBe("consent");
  });
});
