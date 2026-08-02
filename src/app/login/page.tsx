import { signIn } from "@/auth";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-stone-950 p-6">
      <div className="w-full max-w-sm rounded-sm border border-gold-900/60 bg-stone-950 p-10 text-center shadow-2xl">
        <p className="mb-3 font-display text-xs uppercase tracking-[0.35em] text-gold-500">Kosmetologia Estetyczna</p>
        <h1 className="mb-2 font-display text-3xl italic text-white">Beauty Support</h1>
        <p className="mb-8 text-sm text-stone-400">Zaloguj się, żeby przejść do aplikacji.</p>
        <form
          action={async () => {
            "use server";
            await signIn("google", { redirectTo: "/clients" });
          }}
        >
          <button
            type="submit"
            className="w-full rounded-sm bg-gold-500 px-4 py-3 text-xs font-semibold uppercase tracking-widest text-stone-950 transition hover:bg-gold-400"
          >
            Zaloguj przez Google
          </button>
        </form>
      </div>
    </main>
  );
}
