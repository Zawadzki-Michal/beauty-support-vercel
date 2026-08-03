import type { Metadata, Viewport } from "next";
import { Montserrat, Playfair_Display } from "next/font/google";
import { ThemeProvider } from "next-themes";
import "./globals.css";
import { auth, signOut } from "@/auth";
import NavBar from "@/components/NavBar";
import ThemeToggle from "@/components/ThemeToggle";
import ServiceWorkerRegistration from "@/components/ServiceWorkerRegistration";

const montserrat = Montserrat({ subsets: ["latin", "latin-ext"], variable: "--font-montserrat" });
const playfair = Playfair_Display({ subsets: ["latin", "latin-ext"], variable: "--font-playfair" });

export const metadata: Metadata = {
  title: "Beauty Support",
  description: "System zarządzania dla jednoosobowego gabinetu kosmetycznego",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Beauty Support",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#c4a567",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await auth();

  return (
    <html lang="pl" className={`h-full antialiased ${montserrat.variable} ${playfair.variable}`} suppressHydrationWarning>
      <body className="flex h-full min-h-screen flex-col bg-gold-50/40 text-stone-900 dark:bg-stone-950 dark:text-stone-100">
        <ServiceWorkerRegistration />
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          {session ? (
            <div className="flex h-screen min-h-0 flex-1 flex-col-reverse sm:flex-row">
              <NavBar />
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                <header className="flex items-center justify-between border-b border-gold-100 bg-white px-4 py-2.5 dark:border-stone-800 dark:bg-stone-900">
                  <span className="text-sm font-medium text-stone-500">
                    {session.user?.email}
                  </span>
                  <div className="flex items-center gap-3">
                    <ThemeToggle />
                    <form
                      action={async () => {
                        "use server";
                        await signOut({ redirectTo: "/login" });
                      }}
                    >
                      <button type="submit" className="text-sm text-gold-700 hover:underline dark:text-gold-400">
                        Wyloguj
                      </button>
                    </form>
                  </div>
                </header>
                <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>
              </div>
            </div>
          ) : (
            children
          )}
        </ThemeProvider>
      </body>
    </html>
  );
}
