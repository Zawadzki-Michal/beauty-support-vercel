import { Suspense } from "react";
import ClientsView from "@/components/ClientsView";

export default function ClientsPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-stone-400">Wczytywanie…</p>}>
      <ClientsView />
    </Suspense>
  );
}
