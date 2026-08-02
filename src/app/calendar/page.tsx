"use client";

import { Suspense } from "react";
import { useRouter } from "next/navigation";
import CalendarView from "@/components/CalendarView";

export default function CalendarPage() {
  const router = useRouter();

  return (
    <Suspense fallback={<p className="p-6 text-sm text-stone-400">Wczytywanie…</p>}>
      <CalendarView onViewClient={(clientId) => router.push(`/clients?focus=${clientId}`)} />
    </Suspense>
  );
}
