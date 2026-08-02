import { NextRequest } from "next/server";

// One-time interactive authorization to obtain a Google Calendar refresh
// token for the `primary` calendar of whichever Google account approves
// consent here. Reuses the same OAuth client as the login-gate
// (GOOGLE_OAUTH_CLIENT_ID/SECRET) with a different, offline-access scope —
// this is a separate Google consent flow from the app's login session, not
// tied to it.
export async function GET(request: NextRequest) {
  const redirectUri = new URL("/api/calendar/callback", request.nextUrl.origin).toString();
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_OAUTH_CLIENT_ID ?? "",
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "https://www.googleapis.com/auth/calendar",
    access_type: "offline",
    prompt: "consent",
  });
  return Response.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
}
