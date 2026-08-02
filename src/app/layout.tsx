import type { Metadata } from "next";
import "./globals.css";
import { auth, signOut } from "@/auth";
import NavBar from "@/components/NavBar";

export const metadata: Metadata = {
  title: "Beauty Support",
  description: "System zarządzania dla jednoosobowego gabinetu kosmetycznego",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await auth();

  return (
    <html lang="pl" className="h-full antialiased">
      <body className="flex h-full min-h-screen flex-col bg-rose-50/40 text-stone-900 dark:bg-stone-950 dark:text-stone-100">
        {session ? (
          <div className="flex h-screen min-h-0 flex-1 flex-col-reverse sm:flex-row">
            <NavBar />
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <header className="flex items-center justify-between border-b border-rose-100 bg-white px-4 py-2.5 dark:border-stone-800 dark:bg-stone-900">
                <span className="text-sm font-medium text-stone-500">
                  {session.user?.email}
                </span>
                <form
                  action={async () => {
                    "use server";
                    await signOut({ redirectTo: "/login" });
                  }}
                >
                  <button type="submit" className="text-sm text-rose-500 hover:underline">
                    Wyloguj
                  </button>
                </form>
              </header>
              <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>
            </div>
          </div>
        ) : (
          children
        )}
      </body>
    </html>
  );
}
