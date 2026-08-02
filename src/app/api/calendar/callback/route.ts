import { NextRequest } from "next/server";

const TOKEN_URL = "https://oauth2.googleapis.com/token";

function text(body: string, status = 200) {
  return new Response(body, { status, headers: { "content-type": "text/plain; charset=utf-8" } });
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const error = request.nextUrl.searchParams.get("error");
  if (error) return text(`Autoryzacja nieudana: ${error}`, 400);
  if (!code) return text("Brak kodu autoryzacji.", 400);

  const redirectUri = new URL("/api/calendar/callback", request.nextUrl.origin).toString();
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_OAUTH_CLIENT_ID ?? "",
      client_secret: process.env.GOOGLE_OAUTH_CLIENT_SECRET ?? "",
      code,
      grant_type: "authorization_code",
      redirect_uri: redirectUri,
    }),
  });
  const tokens = await res.json();

  if (!res.ok || !tokens.refresh_token) {
    return text(
      "Brak refresh_token w odpowiedzi. Jeśli ta aplikacja była już wcześniej autoryzowana na to konto, " +
        "cofnij dostęp na https://myaccount.google.com/permissions i spróbuj ponownie.\n\n" +
        JSON.stringify(tokens, null, 2),
      400
    );
  }

  return text(`Gotowe. Skopiuj ten refresh token:\n\n${tokens.refresh_token}`);
}
