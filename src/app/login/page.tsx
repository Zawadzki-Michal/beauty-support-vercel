import { signIn } from "@/auth";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-rose-50 p-6 dark:bg-stone-950">
      <div className="w-full max-w-sm rounded-3xl bg-white p-8 text-center shadow-sm dark:bg-stone-900">
        <p className="mb-1 text-3xl">💅</p>
        <h1 className="mb-1 text-lg font-semibold text-stone-900 dark:text-stone-100">Beauty Support</h1>
        <p className="mb-6 text-sm text-stone-500">Zaloguj się, żeby przejść do aplikacji.</p>
        <form
          action={async () => {
            "use server";
            await signIn("google", { redirectTo: "/clients" });
          }}
        >
          <button
            type="submit"
            className="w-full rounded-2xl bg-rose-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-rose-600"
          >
            Zaloguj przez Google
          </button>
        </form>
      </div>
    </main>
  );
}
