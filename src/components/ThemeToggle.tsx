"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";

export default function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  // Avoid a hydration mismatch: resolvedTheme is unknown on the server and
  // during the first client render, since it depends on localStorage/system
  // preference - render a stable placeholder until mounted.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) return <div className="h-8 w-8" />;

  const isDark = resolvedTheme === "dark";
  return (
    <button
      onClick={() => setTheme(isDark ? "light" : "dark")}
      title={isDark ? "Przełącz na jasny motyw" : "Przełącz na ciemny motyw"}
      className="flex h-8 w-8 items-center justify-center rounded-full text-stone-500 hover:bg-gold-50 hover:text-gold-600 dark:text-stone-400 dark:hover:bg-gold-500/10 dark:hover:text-gold-400"
    >
      {isDark ? "☀️" : "🌙"}
    </button>
  );
}
