# Roadmap

Stan: szkielet Next.js na Vercel + Supabase, login-gate (Google OAuth, Auth.js), moduł **Klientki**, moduł **Kalendarz + wizyty** i moduł **Finanse (Dochody)** gotowe. Reszta funkcji z oryginalnego `beauty-support` czeka na kolejne sesje — w kolejności, w jakiej najbardziej się przydadzą:

## 1. Kalendarz + wizyty (CRUD) — ✅ zrobione (poza Google Calendar sync)
- Widok dzień/tydzień/miesiąc (`src/components/CalendarView.tsx`), cennik zabiegów (`src/app/treatments`), CRUD wizyt ze zmianą statusu (potwierdzona/wykonana/nie stawiła się/odwołana), przejście klientka ↔ wizyta w obie strony.
- Świadomie pominięte na razie: wysyłka SMS-ów z poziomu wizyty (przyciski „Wyślij SMS”/„Przypomnienia na jutro” z oryginału) — czeka na Fazę 3 (Phone Bridge), inaczej appka udawałaby, że coś wysyła, a nie ma jeszcze czym.
- **Google Calendar sync** (dwukierunkowa, `primary` = zabiegi) — jedyna część tej fazy jeszcze nie zrobiona. Ten sam mechanizm co `app/calendar_client.py` w oryginale, do przeniesienia na `googleapis` (npm) po stronie Route Handlerów. Wymaga osobnego kroku OAuth (consent screen, `access_type=offline` po refresh token) — nietrywialne do zrobienia na ślepo bez dostępu do Google Cloud Console, więc zostawione jako świadomie odłożone, nie zapomniane.

## 2. Finanse (Dochody) — ✅ zrobione
- Tabela `business_transaction` (migracja `0002_business_transaction.sql`), raport okresowy (dziś/tydzień/miesiąc: przychód, koszty, bilans, nadchodzące wizyty), lista przychodów (wizyty wykonane + wpisy ręczne) i kosztów, dodawanie/usuwanie wpisów ręcznych (`src/app/income`, `src/components/FinanceView.tsx`).

## 3. Phone Bridge (SMS)
- Self-hosted SMS Gateway for Android zostaje na komputerze w domu (albo na osobnym małym hostingu) — Vercel nie hostuje tego serwisu, tylko woła jego REST API i przyjmuje webhooki na odebrane SMS-y.
- Wymaga: `sms_log`, `sms_template` w bazie, endpoint webhook (`/api/sms/webhook`), scheduler przypomnień (Vercel Cron zamiast ręcznego przycisku z oryginału — to jest okazja, żeby dowieźć to, czego brakowało w Fazie 3 oryginalnego projektu).

## 4. Dokumenty (e-podpis)
- `document_template`, `client_document` — upload wzoru PDF, podpis na canvasie, wygenerowanie i przechowanie podpisanego PDF-a. Storage: Supabase Storage zamiast `LargeBinary` w Postgresie (mniej obciążenia bazy, prostszy dostęp z Route Handlera).

## 5. Czat AI (lokalny LLM przez tunel)
- Ollama zostaje na komputerze w domu — dokładnie jak dziś, ale zamiast `host.docker.internal` (appka i Ollama na tym samym hoście) potrzebny jest **publiczny tunel do Ollamy**, bo appka teraz żyje na Vercel: ngrok / Cloudflare Tunnel / Tailscale Funnel, ten sam wzorzec co LifeOS.
- Ryzyko do ogarnięcia: tunel do Ollamy musi być zabezpieczony (token/basic auth), bo inaczej to publicznie wystawiony model do rozmowy za darmo dla kogokolwiek, kto trafi na URL.
- Gdy komputer w domu jest wyłączony, czat AI będzie po prostu niedostępny (błąd połączenia) — reszta appki (klientki, kalendarz, finanse, dokumenty) działa normalnie, bo to jedyna funkcja zależna od czegoś poza Vercel/Supabase.

## 6. Wersja demo pod zdjęcia na stronę (portfolio)

Potrzebne osobno od produkcyjnej appki żony — nie da się bezpiecznie robić zrzutów ekranu produkcyjnej wersji z prawdziwymi danymi klientek (PII) do publicznego opisu projektu na stronie.

Rekomendowane podejście, do zrobienia jako osobny krok gdy moduły z punktów 1-4 będą gotowe:

1. **Osobny projekt Supabase** ("beauty-support-demo") z tym samym schematem (te same pliki migracji, `supabase db push` na inny projekt).
2. **Skrypt seed** (`scripts/seed-demo.ts`) generujący realistyczne, ale fikcyjne dane: polskie imiona i nazwiska, telefony w formacie `+48 5XX XXX XXX` (nieprzypisane realnym osobom), zabiegi/wizyty rozłożone w czasie tak, żeby kalendarz i historia wyglądały na "żywe", przykładowe wpisy finansowe.
3. **Osobny deployment na Vercel** (drugi projekt albo drugi branch z innym zestawem zmiennych środowiskowych) wskazujący na bazę demo — bez realnych sekretów gabinetu (inny `WEBAPP_ALLOWED_EMAILS`, albo tymczasowo otwarty dostęp tylko na czas robienia zrzutów, potem z powrotem zamknięty).
4. Zrzuty ekranu z tej wersji trafiają na stronę portfolio — zero ryzyka wycieku danych prawdziwych klientek.

Alternatywa szybsza, ale mniej czysta: ten sam projekt Supabase, ale osobna flaga `is_demo` na rekordach + filtr w zapytaniach — odradzane, bo łatwo o pomyłkę (prawdziwe dane trafiające na zrzut ekranu) i miesza dane demo z produkcyjnymi w jednej bazie.
