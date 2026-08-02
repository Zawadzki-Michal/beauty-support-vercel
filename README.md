# 💅 Beauty Support (Vercel)

Kopia [`beauty-support`](https://github.com/Zawadzki-Michal/beauty-support) hostowana na Vercel + Supabase, żeby appka działała niezależnie od tego, czy komputer w domu jest włączony. Architektura i decyzje: [`ARCHITECTURE.md`](ARCHITECTURE.md). Co jest zrobione i co dalej: [`ROADMAP.md`](ROADMAP.md).

**Status:** login-gate (Google OAuth) + moduły Klientki, Kalendarz, Finanse (Dochody) i Dokumenty (e-podpis) gotowe. Reszta modułów (SMS, czat AI) w rozwoju, patrz roadmapa.

## Setup

### 1. Supabase

1. Utwórz projekt na [supabase.com](https://supabase.com) (darmowy tier).
2. W SQL Editor uruchom po kolei zawartość plików z `supabase/migrations/` (`0001_init.sql`, `0002_business_transaction.sql`, `0003_documents.sql`).
3. Project Settings → API: skopiuj `Project URL` → `SUPABASE_URL`, oraz `service_role` key (**nie** `anon`) → `SUPABASE_SERVICE_ROLE_KEY`.

### 2. Google OAuth

1. [Google Cloud Console](https://console.cloud.google.com/apis/credentials) → utwórz OAuth Client ID (typ: Web application).
2. Authorized redirect URI: `https://TWOJA-DOMENA-VERCEL/api/auth/callback/google` (i `http://localhost:3000/api/auth/callback/google` do developmentu lokalnego).
3. `GOOGLE_OAUTH_CLIENT_ID` / `GOOGLE_OAUTH_CLIENT_SECRET` z ekranu poświadczeń.

### 3. Zmienne środowiskowe

```bash
cp .env.example .env.local
# uzupełnij zgodnie z krokami 1-2 powyżej
```

`WEBAPP_SECRET_KEY` — dowolny losowy ciąg (`openssl rand -base64 32`). `WEBAPP_ALLOWED_EMAILS` — e-maile Google, które mają dostęp (rozdzielone przecinkiem).

### 4. Development

```bash
npm install
npm run dev
```

Aplikacja: http://localhost:3000

### 5. Deploy na Vercel

1. Import repo na [vercel.com/new](https://vercel.com/new).
2. Ustaw te same zmienne środowiskowe co w `.env.local` (Project Settings → Environment Variables).
3. Zaktualizuj Google OAuth redirect URI o docelową domenę Vercel (krok 2 powyżej).
4. Deploy — Vercel wykrywa Next.js automatycznie, zero dodatkowej konfiguracji.

## Stack

- **Next.js 16** (App Router, TypeScript) — frontend + backend (Route Handlers) w jednej aplikacji
- **Supabase** — zarządzany Postgres
- **Auth.js (NextAuth v5)** — Google OAuth, allow-lista e-maili
- **Tailwind CSS** — ten sam design system (paleta rose/stone, tablet-first) co w oryginalnym repo
- **Ollama** (lokalny LLM) — zostaje na komputerze w domu, dostęp przez tunel — patrz `ROADMAP.md`
