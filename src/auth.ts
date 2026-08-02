import NextAuth from "next-auth";
import Google from "next-auth/providers/google";

/** Single-tenant login gate (00-MASTER_SPEC.md) — every allowed email sees
 * the same data, this is not multi-tenancy. Mirrors the allow-list check
 * from the original FastAPI app's app/auth.py. */
function allowedEmails(): Set<string> {
  return new Set(
    (process.env.WEBAPP_ALLOWED_EMAILS || "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean)
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Google({
      clientId: process.env.GOOGLE_OAUTH_CLIENT_ID,
      clientSecret: process.env.GOOGLE_OAUTH_CLIENT_SECRET,
    }),
  ],
  secret: process.env.WEBAPP_SECRET_KEY,
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
  },
  callbacks: {
    async signIn({ user }) {
      const email = user.email?.toLowerCase();
      return !!email && allowedEmails().has(email);
    },
  },
});
