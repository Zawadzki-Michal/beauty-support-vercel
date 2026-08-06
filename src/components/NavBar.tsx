"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { id: "today", href: "/today", label: "Dziś", icon: "☀️", ready: true },
  { id: "clients", href: "/clients", label: "Klientki", icon: "👤", ready: true },
  { id: "calendar", href: "/calendar", label: "Kalendarz", icon: "📅", ready: true },
  { id: "income", href: "/income", label: "Finanse", icon: "💰", ready: true },
  { id: "chat", href: "/chat", label: "Czat", icon: "💬", ready: true },
  { id: "settings", href: "/treatments", label: "Narzędzia", icon: "🛠️", ready: true },
];

export default function NavBar() {
  const pathname = usePathname();

  return (
    <nav className="flex shrink-0 justify-around border-t border-gold-100 bg-white pb-[env(safe-area-inset-bottom)] dark:border-stone-800 dark:bg-stone-900 sm:border-t-0 sm:border-r sm:flex-col sm:justify-start sm:gap-2 sm:p-3">
      <div className="hidden px-2 pb-4 pt-1 sm:block">
        <p className="font-display text-lg italic text-stone-900 dark:text-stone-100">Beauty Support</p>
        <p className="text-[10px] uppercase tracking-[0.2em] text-gold-600 dark:text-gold-500">Kosmetologia Estetyczna</p>
      </div>
      {TABS.map((tab) => {
        const active = tab.ready && pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.id}
            href={tab.ready ? tab.href : "#"}
            aria-disabled={!tab.ready}
            title={tab.ready ? undefined : "Wkrótce"}
            className={`flex flex-1 flex-col items-center gap-1 border-l-2 border-transparent py-2.5 text-[10px] font-medium uppercase tracking-[0.15em] transition sm:flex-none sm:items-start sm:py-3 sm:pl-3 ${
              active
                ? "text-gold-500 sm:border-gold-500"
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
