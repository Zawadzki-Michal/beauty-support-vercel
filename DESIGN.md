---
name: Beauty Support — Anna Zawadzka
description: Editorial, boutique-studio system for a one-person aesthetic cosmetology practice
colors:
  primary: "#c4a567"
  primary-hover: "#ac8b4e"
  primary-deep: "#8c6e3c"
  primary-wash: "#fbf8f1"
  primary-soft: "#eadfc0"
  neutral-paper: "#ffffff"
  neutral-mist: "#fafaf9"
  neutral-border: "#e7e5e4"
  neutral-ink: "#1c1917"
  neutral-quiet: "#78716c"
  neutral-dusk: "#0c0a09"
  neutral-dusk-fg: "#e7e5e4"
  success: "#16a34a"
  success-wash: "#f0fdf4"
  error: "#dc2626"
  error-wash: "#fef2f2"
  accent-info: "#1d4ed8"
  accent-info-wash: "#eff6ff"
typography:
  display:
    fontFamily: "Playfair Display, Georgia, serif"
    fontSize: "1.5rem"
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: "normal"
  eyebrow:
    fontFamily: "Montserrat, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Arial, sans-serif"
    fontSize: "0.625rem"
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: "0.2em"
  body:
    fontFamily: "Montserrat, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Arial, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "normal"
  label:
    fontFamily: "Montserrat, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Arial, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: "normal"
rounded:
  sm: "2px"
  xl: "24px"
  full: "9999px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "#ffffff"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "10px 16px"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.neutral-quiet}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "10px 16px"
  input:
    backgroundColor: "{colors.neutral-paper}"
    textColor: "{colors.neutral-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "10px 12px"
  card-stat:
    backgroundColor: "{colors.neutral-paper}"
    rounded: "{rounded.xl}"
    padding: "16px"
  row-item:
    backgroundColor: "{colors.neutral-mist}"
    rounded: "{rounded.sm}"
    padding: "12px 16px"
---

# Design System: Beauty Support — Anna Zawadzka

## Overview

**Creative North Star: "The Private Atelier"**

Beauty Support reads like the appointment book and ledger of a quiet, appointment-only studio — not a piece of clinical scheduling software wearing a beauty skin. Italic Playfair Display headlines and uppercase, wide-tracked eyebrow labels give every screen an editorial, hand-set quality; a single champagne-gold accent, held to primary actions and active states, carries the whole brand identity against an otherwise restrained stone-and-white field. The login screen commits hardest to this register: it stays dark (stone-950) regardless of theme, with a gold-bordered card, a wide-tracked "Kosmetologia Estetyczna" eyebrow, and an italic "Beauty Support" wordmark — a boutique threshold, not a SaaS splash page.

The system is unapologetically flat and functional at the control level — inputs, buttons, and list rows all share a tight, near-square `rounded-sm` corner — and reserves generous, soft-rounded surfaces (`rounded-3xl`) and shadow for exactly two situations: summary stat tiles and floating dialogs. That contrast is deliberate, not inconsistent: the everyday working surface stays crisp and gets out of the way; the surfaces that summarize or interrupt get room to breathe. Emoji stand in for an icon system throughout (💅 📞 💬 🎟️ 📷 ✍️), reinforcing the personal, handmade-for-one-practice feel over a generic component-library look.

**Anti-reference:** this must never read as a generic clinical or multi-tenant SaaS booking tool — no corporate blue palette, no dense dashboard chrome, no icon-font UI kit standing in for the emoji vocabulary.

**Key Characteristics:**
- Champagne gold as a rare, deliberate accent — never a dominant fill.
- Italic Playfair Display for names, headings, and modal titles; uppercase tracked Montserrat for labels and eyebrows.
- Flat-by-default controls; soft radius and shadow reserved for stat cards and overlay dialogs.
- Bottom-sheet modals on mobile, centered dialogs on desktop — same component, responsive presentation.
- Emoji as the icon system.
- Full light/dark support via a class-based toggle (`next-themes`), with the login screen intentionally exempt (always dark).

## Colors

A restrained stone-and-white field with a single warm accent; color is used to mark meaning (action, status, selection), not to decorate.

### Primary
- **Champagne Gold** (`#c4a567`): the one brand color. Primary buttons, active nav tab (text + left border), links, focus rings, selected-state borders/backgrounds, preferred-channel badges, price/balance highlights.
- **Champagne Gold — Hover** (`#ac8b4e`): hover state for gold-filled buttons.
- **Champagne Gold — Deep** (`#8c6e3c`): dark-mode link/accent text where full-saturation gold would be too loud on a dark surface.
- **Champagne Gold — Wash** (`#fbf8f1`): tinted background for selected chips, badges, and the app's overall page background tint (`bg-gold-50/40`).
- **Champagne Gold — Soft** (`#eadfc0`): default border color for text inputs and selects, light-mode dividers.

### Neutral
- **Paper** (`#ffffff`): light-mode card, modal, and header surfaces.
- **Mist** (`#fafaf9`): light-mode list-row and inset-panel backgrounds (`stone-50`).
- **Border** (`#e7e5e4`): default light-mode borders and dividers (`stone-200`).
- **Ink** (`#1c1917`): primary light-mode text (`stone-900`); doubles as dark-mode card/modal surface (`stone-900` reused across the scale by role, not by mode).
- **Quiet** (`#78716c`): secondary text, field labels, timestamps, placeholder-weight copy (`stone-500`).
- **Dusk** (`#0c0a09`): dark-mode page background and the login screen's permanent background (`stone-950`).
- **Dusk Foreground** (`#e7e5e4`): dark-mode primary text (`stone-100`-range).

### Semantic
- **Success** (`#16a34a`) / **Success Wash** (`#f0fdf4`): WhatsApp-availability indicator only.
- **Error** (`#dc2626`) / **Error Wash** (`#fef2f2`): error banners, destructive inline actions ("Usuń").
- **Info Accent** (`#1d4ed8`) / **Info Wash** (`#eff6ff`): one-off Facebook-channel badge; not a general-purpose second brand color.

### Named Rules
**The One Accent Rule.** Champagne gold marks the primary action or the active/selected state — never more than one element per view carries a filled-gold treatment. Everything else stays stone or white.

**The Status-Color Discipline.** Green, blue, and red are reserved for their literal real-world referents (WhatsApp, Facebook, error/delete) — never repurposed as decorative or generic-emphasis colors.

## Typography

**Display Font:** Playfair Display (with Georgia, serif fallback)
**Body Font:** Montserrat (with system sans fallback)

**Character:** A serif/sans pairing borrowed from editorial print — an italic display serif for anything personal or important (a client's name, a modal's purpose), set against a clean, slightly technical sans for everything functional.

### Hierarchy
- **Display** (400, italic, 1.25rem–1.875rem, line-height 1.2): client names, section headings, modal titles, the login wordmark. Always italic — regular-weight (never bold) Playfair Display in italic style is the system's signature move.
- **Eyebrow** (500, 0.625rem–0.75rem, uppercase, tracking 0.2em–0.35em): the small labels that sit above a display headline ("Kosmetologia Estetyczna" on the login screen, the sidebar tagline) and the active-tab label style in the nav.
- **Body** (400, 0.875rem–1rem): default UI copy, list rows, descriptions. Inputs render at `text-base` (16px) on mobile to avoid iOS auto-zoom, dropping to `text-sm` at `sm:` breakpoint.
- **Label** (500, 0.75rem, uppercase on buttons/tags): form field labels (not uppercase), button labels (uppercase + tracking-wide), segmented-control options.

### Named Rules
**The Italic Display Rule.** Display type is set in italic, never upright — it's the one typographic flourish the system allows itself, and it's used consistently, not selectively.

## Layout

Two responsive skeletons sharing one codebase: a bottom tab bar with a stacked single-column content area on narrow viewports, and a fixed left sidebar with more spacious multi-column or split (list + detail) layouts at `sm:` and above. Density is comfortable rather than tight: functional rows use `px-4 py-2.5`–`py-3`, stacked sections use `space-y-4`–`space-y-5`, and grouped controls use `gap-2`–`gap-3`. Split views (Clients: list + detail) collapse to a single visible pane on mobile, controlled by conditional `hidden`/`flex` rather than a route change.

## Elevation & Depth

Flat by default. Inputs, buttons, list rows, and page chrome carry no shadow — depth is conveyed through color contrast (mist backgrounds against paper) and borders, not elevation. Shadow is reserved for two roles only: **summary** (stat tiles, `shadow-sm`) and **overlay** (bottom-sheet/modal dialogs, `shadow-lg`, over a `bg-black/30` scrim). A selected list row also gets `shadow-sm` as a lightweight "lifted" cue.

### Named Rules
**The Flat-Unless-Floating Rule.** A surface earns a shadow only by summarizing data (a stat card) or floating above the page (a modal, a selected row). Every other surface stays flat.

## Shapes

Two corner languages, deliberately mismatched: functional controls (buttons, inputs, list rows, chips-as-buttons) use a tight, near-square `rounded-sm` (2px) — precise, unfussy, gets out of the way. Surfaces that summarize or float (stat tiles, modals) jump to a generous `rounded-3xl` (24px) — modal sheets round only the top corners on mobile (`rounded-t-3xl`, bottom-anchored) and all four on desktop (`rounded-3xl`, centered). Avatars, initial badges, status pills, and count badges use `rounded-full`. There is no intermediate radius step in active use.

### Named Rules
**The Two-Radii Rule.** Every rounded corner in the system is either `rounded-sm` (functional) or `rounded-3xl`/`rounded-full` (summary, floating, or circular) — never a value in between.

## Components

### Buttons
- **Shape:** `rounded-sm` (2px), always.
- **Primary:** solid champagne gold (`#c4a567`) background, white text, `px-4 py-2.5`, label uppercase with `tracking-wide` at `text-xs font-semibold`. Disabled state drops to `opacity-40`.
- **Hover:** primary darkens to `#ac8b4e`.
- **Secondary/Ghost:** transparent background, `border border-stone-200` (dark: `border-stone-700`), `text-stone-600` (dark: `text-stone-300`), same uppercase/tracked label treatment, same padding and radius as primary — differs only in fill and border.
- **Segmented toggle** (e.g. contact-channel picker, photo-kind picker): unselected = `border-stone-200 text-stone-500`; selected = `border-gold-400 bg-gold-50 text-gold-600` (dark: `bg-gold-500/10`). Options sit in an equal-width `flex-1` row.

### Cards / Containers
- **Stat tile:** `rounded-3xl`, `bg-white` (dark: `bg-stone-800`), `shadow-sm`, `p-4` — a small eyebrow label over a large semibold number.
- **List row:** `rounded-sm`, `bg-stone-50` (dark: `bg-stone-800`), `px-4 py-3`, no border, `hover:bg-stone-100`.
- **Modal / bottom sheet:** `fixed inset-0` scrim (`bg-black/30`), sheet anchored to the bottom on mobile (`rounded-t-3xl`) and centered on desktop (`sm:rounded-3xl`), `bg-white`/`dark:bg-stone-900`, `shadow-lg`, `p-4`/`sm:p-6`, header row pairs an italic display title with a plain `✕` close button.

### Inputs / Fields
- **Style:** `rounded-sm`, `border border-gold-200` (dark: `border-stone-700`), `bg-white`/`dark:bg-stone-900`, `px-3 py-2.5`, `text-base` on mobile dropping to `text-sm` at `sm:`.
- **Focus:** `focus:ring-2 focus:ring-gold-300`, no visible border-color change — the ring is the only focus cue.
- **Labels:** `text-xs font-medium text-stone-500`, sentence case, sit directly above the field with `mb-1`.

### Navigation
- Bottom tab bar on mobile (`border-t`), left sidebar on desktop (`border-r`, `sm:flex-col`). Tab label: uppercase, `tracking-[0.15em]`, `text-[10px]`, paired with an emoji icon above it. Active tab: gold text, plus a `sm:border-l-2 border-gold-500` accent on desktop. Not-yet-ready tabs render at `text-stone-300`/`700` with `pointer-events-none` and a "Wkrótce" (soon) tooltip rather than being hidden.

### Badges / Pills
- `rounded-full`, small horizontal padding (`px-2.5`–`px-3`, `py-0.5`–`py-1`), colored by literal meaning: gold wash for "preferred channel," green wash for WhatsApp, blue wash for Facebook, plain white/stone for a neutral status pill (appointment status).

## Do's and Don'ts

### Do:
- **Do** hold champagne gold to exactly one primary action or active/selected element per view (The One Accent Rule).
- **Do** set names, headings, and modal titles in italic Playfair Display — never upright, never bold.
- **Do** use `rounded-sm` for every functional control and `rounded-3xl`/`rounded-full` for every summary, floating, or circular surface — nothing in between (The Two-Radii Rule).
- **Do** reserve shadow for stat tiles and floating/overlay surfaces only (The Flat-Unless-Floating Rule).
- **Do** use emoji as the icon vocabulary rather than introducing an icon font or SVG icon library.
- **Do** keep the login screen permanently dark (`stone-950`) regardless of the active theme.

### Don't:
- **Don't** introduce a corporate-blue or clinical-SaaS palette; this is not a multi-tenant booking dashboard.
- **Don't** add drop shadows to inputs, buttons, or list rows — flat is the resting state.
- **Don't** repurpose green/blue/red for decoration; they're reserved for WhatsApp, Facebook, and error/destructive states respectively.
- **Don't** set body or label text in italic — italic is exclusively a display-type signal.
- **Don't** add a mid-scale border radius (e.g. `rounded-md`/`rounded-lg`); the system deliberately jumps from 2px to 24px.
