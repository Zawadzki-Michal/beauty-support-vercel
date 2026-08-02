"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { id: "clients", href: "/clients", label: "Klientki", icon: "👤", ready: true },
  { id: "calendar", href: "/calendar", label: "Kalendarz", icon: "📅", ready: true },
  { id: "income", href: "/income", label: "Dochody", icon: "💰", ready: true },
  { id: "chat", href: "/chat", label: "Czat", icon: "💬", ready: true },
  { id: "settings", href: "/treatments", label: "Narzędzia", icon: "🛠️", ready: true },
];

export default function NavBar() {
  const pathname = usePathname();

  return (
    <nav className="flex shrink-0 justify-around border-t border-rose-100 bg-white pb-[env(safe-area-inset-bottom)] dark:border-stone-800 dark:bg-stone-900 sm:border-t-0 sm:border-r sm:flex-col sm:justify-start sm:gap-2 sm:p-3">
      {TABS.map((tab) => {
        const active = tab.ready && pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.id}
            href={tab.ready ? tab.href : "#"}
            aria-disabled={!tab.ready}
            title={tab.ready ? undefined : "Wkrótce"}
            className={`flex flex-1 flex-col items-center gap-1 py-2.5 text-xs font-medium transition sm:flex-none sm:rounded-2xl sm:py-3 ${
              active
                ? "text-rose-500 sm:bg-rose-50 sm:dark:bg-rose-500/10"
                : tab.ready
                  ? "text-stone-400 dark:text-stone-500"
                  : "pointer-events-none text-stone-300 dark:text-stone-700"
            }`}
          >
            <span className="text-2xl leading-none">{tab.icon}</span>
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
