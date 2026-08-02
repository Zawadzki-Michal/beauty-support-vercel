"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";

const noopSubscribe = () => () => {};

// Avoid a hydration mismatch: resolvedTheme is unknown on the server and
// during the first client render, since it depends on localStorage/system
// preference - render a stable placeholder until mounted. useSyncExternalStore
// (rather than a useState+useEffect pair) reports the client snapshot as soon
// as it's available without an extra setState-in-effect render.
function useMounted(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  );
}

export default function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useMounted();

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
