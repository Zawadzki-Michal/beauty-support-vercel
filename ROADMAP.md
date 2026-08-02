# Roadmap

Stan: szkielet Next.js na Vercel + Supabase, login-gate (Google OAuth, Auth.js), moduł **Klientki**, moduł **Kalendarz + wizyty**, moduł **Finanse (Dochody)** i moduł **Dokumenty (e-podpis)** gotowe. Reszta funkcji z oryginalnego `beauty-support` czeka na kolejne sesje — w kolejności, w jakiej najbardziej się przydadzą:

## Gdzie kontynuować (następna sesja)

**Wdrożone i działające na produkcji** (`https://beauty-support-vercel.vercel.app`, Supabase projekt `setbnspzdffgmfxixfpw`, eu-west-1):
- Wszystkie moduły z sekcji 1-2-4 poniżej, w tym Google Calendar sync (push) — `GOOGLE_CALENDAR_REFRESH_TOKEN` już skonfigurowany w Vercel Production, autoryzowany na `a.z.kosmetologia.estetyczna@gmail.com`.
- Fix na PDF-y zabezpieczone/zaszyfrowane (`src/lib/pdfUtils.ts::loadPdfOrThrowFriendly`) — upload takiego pliku jako wzoru dokumentu jest teraz odrzucany z czytelnym komunikatem zamiast po cichu psuć podpisany PDF.

**Decyzja podjęta, czeka na wykonanie — Faza 3 (SMS/Phone Bridge)**: zamiast chmurowego API SMS (co oznaczałoby nowy numer), zostajemy przy self-hosted "SMS Gateway for Android" (telefon żony = fizyczny nadawca, ten sam numer), ale **backend gatewaya (MariaDB + capcom6) przenosimy z komputera domowego na darmowy Oracle Cloud "Always Free" VPS** (2 OCPU/12GB, region Frankfurt) — eliminuje zależność od włączonego komputera, telefon tylko musi mieć zasięg/wifi.

**Następne kroki (robione z komputera domowego, stąd nowa sesja)**:
1. **Zrzut bazy z oryginalnego projektu** (`beauty-support`) — jedyny dostępny eksport to nocny `pg_dump` z Windows Scheduled Task (`scripts/backup_db.ps1`), 30 dni wstecz, mirror na iCloud Drive. Do zrobienia: zlokalizować najnowszy dump, przenieść dane (`client`, `treatment_type`, `appointment`, `business_transaction`, ...) do Supabase — schemat podobny, ale nie identyczny (np. `id` jako `identity`), więc to transformowany import, nie surowy restore.
2. **Konto Oracle Cloud + instancja Always Free** — poprzednia próba nie miała quoty; plan to nowe konto z home regionem Frankfurt (`eu-frankfurt-1`, najlepsza dostępność A1.Flex obok Singapuru) + skrypt retry (`oci-free-tier-retry.sh`, wysłany użytkownikowi, używa oficjalnego `oci` CLI) odpalony w tle aż capacity się zwolni. Po utworzeniu instancji: deploy capcom6/sms-gateway (Docker) na niej.
3. Dopiero po 1-2 gotowych: właściwa integracja SMS w tej appce (tabele `sms_log`/`sms_template`, webhook `/api/sms/webhook`, Vercel Cron na przypomnienia) — patrz sekcja 3 poniżej, jeszcze nie zaczęta.

## 1. Kalendarz + wizyty (CRUD) — ✅ zrobione, w tym Google Calendar sync (push)
- Widok dzień/tydzień/miesiąc (`src/components/CalendarView.tsx`), cennik zabiegów (`src/app/treatments`), CRUD wizyt ze zmianą statusu (potwierdzona/wykonana/nie stawiła się/odwołana), przejście klientka ↔ wizyta w obie strony.
- Świadomie pominięte na razie: wysyłka SMS-ów z poziomu wizyty (przyciski „Wyślij SMS”/„Przypomnienia na jutro” z oryginału) — czeka na Fazę 3 (Phone Bridge), inaczej appka udawałaby, że coś wysyła, a nie ma jeszcze czym.
- **Google Calendar sync — push zrobiony** (`src/lib/googleCalendar.ts`, ten sam mechanizm co oryginalne `app/calendar_client.py` + `app/appointment_service.py::_sync_calendar_event`, przez `fetch` zamiast `googleapis` npm): tworzenie/edycja/usuwanie wizyty w appce tworzy/aktualizuje/usuwa wydarzenie na kalendarzu `primary` konta, które przeszło jednorazową autoryzację. Jednorazowa autoryzacja: `/api/calendar/authorize` → `/api/calendar/callback` (te same `GOOGLE_OAUTH_CLIENT_ID/SECRET` co login, inny scope + `access_type=offline`), wynikowy `GOOGLE_CALENDAR_REFRESH_TOKEN` wklejany jako zmienna środowiskowa. Bez tego refresh tokena sync jest cichym no-op (appka działa normalnie, po prostu bez kalendarza) — dokładnie jak w oryginale.
- **Pull/import** (wydarzenia wpisane bezpośrednio w Google Calendar, historyczny import) — jeszcze nie zrobiony, tylko push z appki do kalendarza.

## 2. Finanse (Dochody) — ✅ zrobione
- Tabela `business_transaction` (migracja `0002_business_transaction.sql`), raport okresowy (dziś/tydzień/miesiąc: przychód, koszty, bilans, nadchodzące wizyty), lista przychodów (wizyty wykonane + wpisy ręczne) i kosztów, dodawanie/usuwanie wpisów ręcznych (`src/app/income`, `src/components/FinanceView.tsx`).

## 3. Phone Bridge (SMS)
- Self-hosted SMS Gateway for Android zostaje na komputerze w domu (albo na osobnym małym hostingu) — Vercel nie hostuje tego serwisu, tylko woła jego REST API i przyjmuje webhooki na odebrane SMS-y.
- Wymaga: `sms_log`, `sms_template` w bazie, endpoint webhook (`/api/sms/webhook`), scheduler przypomnień (Vercel Cron zamiast ręcznego przycisku z oryginału — to jest okazja, żeby dowieźć to, czego brakowało w Fazie 3 oryginalnego projektu).

## 4. Dokumenty (e-podpis) — ✅ zrobione
- `document_template`, `client_document` (migracja `0003_documents.sql`) — upload wzoru PDF (zakładka Narzędzia), podpis na canvasie (`src/components/SignaturePad.tsx`, zakładka Klientki przy wybranej klientce), wygenerowanie i przechowanie podpisanego PDF-a (`src/lib/pdfUtils.ts`, `pdf-lib` + `@pdf-lib/fontkit` + font DejaVu Sans dla polskich znaków). Storage: Supabase Storage (bucket `documents`, prywatny) zamiast `LargeBinary` w Postgresie z oryginału — mniej obciążenia bazy, prostszy dostęp z Route Handlera (`src/lib/documents.ts`).
- Wymaga ustawienia `outputFileTracingIncludes` w `next.config.ts`, żeby fonty DejaVu trafiły do paczki funkcji serverless na Vercel (nie są importowane jako moduł, więc file tracing Next.js by je pominął).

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
