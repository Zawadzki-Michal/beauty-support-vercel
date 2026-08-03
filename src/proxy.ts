import { auth } from "@/auth";

// Login-gate for the whole app (00-MASTER_SPEC.md). API routes get a 401
// JSON response instead of a redirect since they have no HTML page to send
// the browser to.
export default auth((req) => {
  const { pathname } = req.nextUrl;
  const isLoggedIn = !!req.auth;
  const isPublic =
    pathname.startsWith("/login") ||
    pathname.startsWith("/api/auth") ||
    // Called by the self-hosted SMS gateway (HMAC-verified in the route
    // itself) and by Vercel Cron (bearer-token-verified in the route
    // itself) - neither has a browser session to authenticate with.
    pathname === "/api/sms/webhook" ||
    pathname.startsWith("/api/cron/");

  if (isLoggedIn || isPublic) return;

  if (pathname.startsWith("/api")) {
    return new Response(JSON.stringify({ error: "Not authenticated" }), {
      status: 401,
      headers: { "content-type": "application/json" },
    });
  }

  return Response.redirect(new URL("/login", req.nextUrl));
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.json|sw.js|icons/).*)"],
};
