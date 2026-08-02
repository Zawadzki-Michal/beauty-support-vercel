# Beauty Support (Vercel) — architektura

Kopia [`beauty-support`](https://github.com/Zawadzki-Michal/beauty-support) pod inny stack hostingowy. Ten sam cel biznesowy (system dla jednoosobowego gabinetu kosmetycznego — 00-MASTER_SPEC.md w oryginalnym repo ma pełny opis domeny), inna infrastruktura: **strona ma działać niezależnie od tego, czy komputer w domu jest włączony**.

## Dlaczego zmiana stacku

Oryginalne repo: FastAPI + Postgres + Redis w Docker Compose, hostowane na komputerze w domu, wystawione przez tunel ngrok. Działa tylko wtedy, gdy ten komputer jest włączony i ma internet.

Ten projekt: frontend + backend jako jedna aplikacja Next.js hostowana na Vercel (zawsze włączona, darmowy tier wystarczający na ten ruch), baza danych na Supabase (zarządzany Postgres, też zawsze włączony). Jedyna rzecz, która nadal wymaga komputera w domu, to **lokalny model LLM** (Ollama) do czatu AI — do tego dojdzie tunel (ngrok/Cloudflare Tunnel/Tailscale Funnel), dokładnie jak w LifeOS. Gdy komputer jest wyłączony, cała reszta appki (klientki, kalendarz, finanse, dokumenty) nadal działa — tylko czat AI będzie wtedy niedostępny.

## Stack

| Warstwa | Oryginalne repo | Ten projekt |
|---|---|---|
| Backend | FastAPI (Python) | Next.js Route Handlers (TypeScript) — `src/app/api/**/route.ts` |
| Frontend | React/Vite SPA | Next.js App Router (React Server + Client Components) |
| Baza danych | Postgres w Dockerze (na hoście) | Supabase (Postgres zarządzany) |
| Auth | Własny Google OAuth + podpisany cookie (`app/auth.py`) | Auth.js (NextAuth) v5, provider Google, ten sam mechanizm allow-listy e-maili |
| AI / lokalny LLM | Ollama, `host.docker.internal` (ten sam host) | Ollama na komputerze w domu, wystawiony przez tunel — zob. ROADMAP.md |
| Hosting | self-hosted, tunel ngrok | Vercel (frontend + API), Supabase (baza) |
| Styl UI | Tailwind, paleta rose/stone, design tabletowy | Ten sam design system — 1:1 przeniesiony |

## Struktura repo

```
src/
  app/
    login/page.tsx          — ekran logowania (Google OAuth)
    clients/page.tsx         — moduł Klientki
    api/
      auth/[...nextauth]/    — Auth.js route handler
      clients/                — CRUD klientek
  auth.ts                    — konfiguracja Auth.js (provider, allow-lista, sesja)
  proxy.ts                   — login-gate na poziomie całej appki (dawne middleware.ts w Next <16)
  lib/
    supabase.ts               — klient Supabase (service-role key, tylko server-side)
    clientsApi.ts             — fetch-wrapper do /api/clients dla komponentów klienckich
  components/
    NavBar.tsx                 — nawigacja główna (zakładki), reużyta z oryginalnego UI
    ClientsView.tsx            — cały moduł Klientki (lista/szukaj/CRUD/szczegóły)
supabase/
  migrations/0001_init.sql    — schema: client, treatment_type, appointment
```

## Model danych

Ten sam schemat co w oryginalnym `app/models.py`, ale wdrażany etapami — patrz `supabase/migrations/`. Pierwsza migracja (`0001_init.sql`) obejmuje tylko `client`, `treatment_type`, `appointment` (potrzebne pod moduł Klientki), `0002_business_transaction.sql` dochodzi z Finansami, `0003_documents.sql` z modułem Dokumenty (`document_template`, `client_document` + prywatny bucket Supabase Storage `documents`). Kolejne tabele (`sms_log`, `sms_template`, `calendar_event_cache`, `chat_session`, `chat_message`) dochodzą razem z fazami, które ich używają.

## Auth

Ten sam login-gate co w oryginale: Google OAuth, allow-lista e-maili z `WEBAPP_ALLOWED_EMAILS` (identyczna nazwa zmiennej środowiskowej dla ciągłości). Różnica: zamiast ręcznej implementacji flow OAuth (`app/auth.py`, httpx + itsdangerous) używamy Auth.js — biblioteki rekomendowanej wprost przez dokumentację Next.js pod Vercel, mniej kodu do utrzymania, ten sam efekt końcowy (podpisany cookie sesji, dostęp tylko dla dozwolonych e-maili).

## Bezpieczeństwo dostępu do bazy

Wszystkie zapytania do Supabase idą przez `src/lib/supabase.ts` z kluczem `service_role`, wyłącznie po stronie serwera (Route Handlers) — front-end nigdy nie łączy się z Supabase bezpośrednio. Autoryzacja jest scentralizowana w `src/proxy.ts`, które blokuje każdy request (stronę i `/api/*`) bez ważnej sesji, zanim dotrze do handlera. To ten sam model zaufania co w oryginalnym repo (jeden login-gate przed całą appką, brak multi-tenancy) — RLS w Supabase nie jest tu potrzebne jako druga warstwa, bo klient przeglądarki nigdy nie ma bezpośredniego dostępu do bazy.

Zobacz `ROADMAP.md` po plan pozostałych faz (kalendarz, SMS Phone Bridge, finanse, dokumenty, czat AI) i strategię wersji demo pod zdjęcia na stronę portfolio.
