# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary user: Anna Zawadzka, sole practitioner running a one-person kosmetologia estetyczna (aesthetic cosmetology) studio. She is the only staff member and the only person operating the app day-to-day — no receptionist, no other stylists, no multi-tenancy. She manages her own client base, schedule, and finances alongside doing treatments.

## Product Purpose

Beauty Support is the day-to-day business system for Anna's solo studio: client records, appointment calendar, income/expense tracking, e-signed client documents, and product resale (retail stock sold alongside treatments). It exists so Anna can run the business — bookings, money, paperwork, inventory — without juggling separate tools or paper.

This repo (`beauty-support-vercel`) is a rehost of an earlier self-hosted version (`beauty-support`, FastAPI + Docker on a home PC behind ngrok). Success for this rehost specifically: the app stays reachable regardless of whether the home PC is on, with only the AI chat feature (local Ollama LLM) remaining tied to that machine.

## Positioning

Not a generic multi-tenant salon-booking SaaS — a single-tenant tool built to the exact shape of one person's practice, with no account/business-switching, no seat management, and no features scoped for a second practitioner. Where the original relied on a home-hosted stack that only worked while a specific PC was powered on and tunneled, this version puts the core business (clients, calendar, finances, documents, product sales) on always-on hosting (Vercel + Supabase), while intentionally keeping only the AI chat feature dependent on the home machine (local Ollama LLM).

## Operating Context

- **Language:** Polish (`lang: pl`); all user-facing copy is Polish.
- **Device:** tablet-first (per README), used standing at a treatment station as much as at a desk.
- **Auth:** Google OAuth login-gate in front of the entire app (page + `/api/*`), allow-listed by email (`WEBAPP_ALLOWED_EMAILS`) — not self-service signup.
- **PII sensitivity:** client records are real personal data (names, phone numbers, treatment/photo history, financial records). Production data must never be used for screenshots, demos, or any public-facing material.
- **Demo/staging surface:** a second deployment exists specifically to route around the PII constraint above — same `main` branch, separate Supabase project, seeded with fabricated Polish client data via `scripts/seed-demo.mjs` (names, phones, appointments, finances, product sales, vouchers, and placeholder before/after photos). It doubles as a staging environment (always reflects what's actually merged to `main`) and as the source for portfolio screenshots. Design/build work aimed at producing screenshots or a public-facing showcase of this app should target this demo surface, never the production one.
- **External dependencies with partial-outage modes:** Google Calendar sync (push-only) is a soft dependency — missing refresh token means silent no-op, not a broken app. AI chat depends on a home-hosted Ollama instance reachable through a tunnel; when that machine is off, chat alone is unavailable while every other module keeps working.

## Capabilities and Constraints

**Built:** client management (CRUD, search), calendar/appointments (day/week/month views, status lifecycle: potwierdzona/wykonana/nie stawiła się/odwołana, Google Calendar push sync), finances (income/expense tracking, period reports), documents (PDF template upload, on-canvas signature capture, signed-PDF generation and storage), vouchers/karnety with redemption ledger linked to appointment payment, product resale (catalog, stock, sales, profit tracking).

**Not yet built:** SMS sending/reminders (Faza 3 — planned via a self-hosted Android SMS Gateway using Anna's own phone number, not a cloud SMS API, so the physical sender stays the same number clients already know), calendar pull/import from Google Calendar (push-only today).

**Constraints:**
- Single login-gate authorization model, centralized in `src/proxy.ts` — no per-record Row Level Security in Supabase, because the browser client never talks to Supabase directly (all access goes through server-side Route Handlers with the service-role key).
- No accessibility standard or specific need has been established; treat as not yet specified rather than assuming none is needed.

## Brand Commitments

Product name: **Beauty Support — Anna Zawadzka** (short name **Beauty Support**), confirmed as the real name Anna sees and uses, not an internal-only codename (`public/manifest.json`).

## Evidence on Hand

No real client data may be used as evidence, reference, or content for any design, demo, or public-facing work — it is PII belonging to Anna's actual clients. The only content source future work should draw on is the fabricated demo dataset produced by `scripts/seed-demo.mjs` (Polish names/phones, appointments, finances, product sales, vouchers, placeholder before/after photos) on the separate demo Supabase project. Treat anything from the production database as off-limits, full stop.

## Product Principles

1. **One-tenant discipline.** Never grow features, data models, or UI toward multi-practitioner/multi-business support — this is built for exactly one user.
2. **Real data stays real, demo data stays demo.** Production PII never appears in screenshots, portfolio material, or design references; the seeded demo project is the only legitimate source for those.
3. **Graceful partial dependency.** Features tied to the home PC (AI chat) or optional integrations (Google Calendar sync) must degrade silently, not break the app, when unavailable — preserve this pattern in new work.
4. **Match the actual workflow, not a generic salon SaaS.** Anna runs treatments, bookings, money, paperwork, and product sales herself from a tablet — prioritize that reality over conventions borrowed from multi-seat booking platforms.

## Accessibility & Inclusion

Not yet established. No specific standard or user need has been confirmed; do not assume none is required.
