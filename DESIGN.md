# Design System for Swamp Vault

> Category: Security & Privacy
> A zero-knowledge encrypted vault for notes and passwords. Dark, mossy, calm, precise.
> "Your secrets, under the moss. Only you know where they lie."

## Two registers

This document governs the **product UI** — the vault, sign-in/registration, unlock,
entry editor and settings, i.e. every screen after login. There the rules below are
law: calm, precise, trust-first, restrained motion.

The **public landing page** is a separate creative artifact — an immersive
"descent into the swamp" narrative with layered motion and sound. It is not
specified here; this document strictly covers the product UI and does not set
rules for the marketing page.

Where §1 and §7 say "restrained motion", "no cartoon frogs" or "no skeuomorphic
moss textures", read them as applying to the product UI.

## Product Overview

Swamp Vault is a **client-side encrypted vault**: everything is encrypted in the
browser before it reaches the server, which only ever stores opaque ciphertext.
There are **two passwords** — a service password (sign in) and a separate master
password (unlock the vault), asked on two distinct screens. There is also an
optional **"swamp" vocabulary flavor** that swaps plain terms ("Save", "Delete")
for swamp ones ("Submerge", "Drown") — it changes *words, not visuals*.

Screens to design:
1. **Landing** — the public marketing page (immersive descent, layered motion and
   sound). Out of scope for this design system; everything below is product UI.
2. **Sign in / Register** — service credentials.
3. **Unlock** — the master-password "second gate" (and first-time vault setup).
4. **Vault list** — the main notes/passwords list (search, copy, export/import).
5. **Entry editor** — a drawer/modal for one note or password.
6. **Password settings** — change master vs. service password.

## 1. Visual Theme & Atmosphere

Swamp Vault is a **security product first, a swamp metaphor second**. The dominant
feeling is **quiet trust**: a still, dark, mossy place where things are safely
buried. This is *not* a cartoon frog site and *not* a "hacker matrix" neon console.

The canvas is a deep forest-black with a faint green undertone (`#0B0F0A`). Content
emerges from that darkness — but the single chromatic accent is **moss green**
(`#8A9A5B`), with one bright highlight, **bog-lime** (`#DAF7A6`), reserved for
"unlocked / active / ready" states, like a shaft of light through the canopy.

The signature motif is **secrecy made visible**: snippets of ciphertext, masked
`••••••••` fields, record ids in monospace, a small precise frog glyph, and a soft
moss radial glow behind the hero. Everything says "encrypted, unreadable, and only
you can open it."

- Dark, still, calm, precise. Restrained motion only (150–200ms, ease-out) — for
  the product UI.
- Dark-mode native. No light theme for v1.
- One accent (moss) + one highlight (lime) + one muted danger (bog rust).
- Sans for UI; **monospace for anything cryptographic** — keys, ids, ciphertext,
  "E2E encrypted" labels, masked passwords.

## 2. Color Palette & Roles

### Backgrounds
- **Canvas** `#0B0F0A` — page background, deepest layer.
- **Panel** `#10150E` — sidebar, header, footer, inputs.
- **Surface** `#161C13` — cards, list items.
- **Raised** `#1D2418` — hover, dropdowns, modals.

### Text
- **Primary** `#E8EAE4` — near-white with a warm green cast; never pure white.
- **Secondary** `#A8B098` — body, descriptions, usernames.
- **Tertiary** `#6E7A61` — placeholders, metadata, timestamps, ciphertext.

### Accent
- **Moss** `#8A9A5B` — primary accent: buttons, active states, links, focus.
- **Moss hover** `#9DAD6B` — hover / emphasis.
- **Moss deep** `#6B783F` — pressed state, borders on moss elements.
- **Bog lime** `#DAF7A6` — the "unlocked / ready" highlight; the only bright color, used rarely (one instance per view max).

### Status
- **Danger (bog rust)** `#E06A4E` — destructive actions only ("delete / drown"). Calm, not alarm red.
- **Warning (canopy amber)** `#D9A441` — "vault not created yet", import warnings.

### Borders & dividers
- **Border** `rgba(138,154,91,0.14)` — standard.
- **Border subtle** `rgba(138,154,91,0.08)` — hairline separators.
- Translucent moss borders (never solid grays) so structure feels organic and dim.

## 3. Typography Rules

- **UI sans**: Inter (fallback `system-ui, -apple-system, "Segoe UI", Roboto`).
  Weights **400** (read), **500** (UI / emphasis), **600** (titles). Nothing above 600.
- **Mono**: `JetBrains Mono` → `IBM Plex Mono` → `ui-monospace` — for ciphertext,
  record ids, keys, the `AES-256-GCM` / `E2E` labels, and masked passwords. The mono
  is how the product *shows* secrecy.

| Role | Font | Size | Weight | Notes |
|---|---|---|---|---|
| Hero display | Inter | 56px | 600 | tracking -0.03em, single line |
| Section title | Inter | 32px | 600 | tracking -0.01em |
| Card title | Inter | 20px | 600 | |
| Body | Inter | 16px | 400 | line-height 1.6 |
| UI label | Inter | 14px | 500 | |
| Metadata | Inter | 13px | 400 | tertiary color |
| Ciphertext / id | Mono | 13px | 400 | tertiary color, truncate with `…` |
| Overline | Inter | 12px | 500 | uppercase, letter-spacing 0.08em |

- Headlines run slightly tight; body stays comfortable.
- All-caps only for tiny overline micro-labels (e.g. "END-TO-END ENCRYPTED").

## 4. Component Stylings

### Buttons
- **Primary**: moss `#8A9A5B` bg, dark text `#0B0F0A`, 8px radius, 10px 18px padding. Hover `#9DAD6B`.
- **Secondary / ghost**: transparent bg, `1px solid rgba(138,154,91,0.2)` border, `#E8EAE4` text, 8px radius.
- **Danger**: bog rust `#E06A4E` bg, dark text — only for delete / "drown".
- No drop shadows on dark; depth via background luminance steps (see §6).

### Cards / list items
- `#161C13` bg, `1px solid rgba(138,154,91,0.08)` border, 12px radius.
- A secret card: title (sans), username (secondary), and the password rendered as
  mono `••••••••` with a ghost copy icon on the right.

### Inputs
- `#10150E` bg, `1px solid rgba(138,154,91,0.14)` border, 8px radius, 12px 14px padding.
- Focus: `1px solid #8A9A5B` + soft `0 0 0 3px rgba(138,154,91,0.2)` ring.
- Password inputs: mono, masked, with an eye toggle.

### Badges / pills
- **Encrypted pill**: mono micro-label like `AES-256-GCM`, transparent bg, moss border, 9999px.
- **Status pill**: "Locked" (moss border) · "Unlocked" (bog-lime `#DAF7A6` bg, dark text) · "Zero-knowledge" (subtle border).

### Logo / mark
- A small, precise frog glyph (or a "lock under moss" mark). Flat, single color
  (moss or text color), no gradients, no glossy 3D, no cartoon eyes.

### Hero (landing)
- Dark canvas with a soft radial moss glow behind the content.
- Headline "Your secrets, under the moss.", a subline, one primary CTA
  ("Open the vault") + a ghost CTA.
- A "trust strip": three mono micro-labels — `END-TO-END ENCRYPTED` · `ZERO-KNOWLEDGE` · `CLIENT-SIDE ONLY`.

## 5. Layout Principles

- 8px base grid; spacing scale 8 / 12 / 16 / 24 / 32 / 48 / 64.
- Max content width ~1120px; centered single column with generous vertical padding
  (80px+ between sections).
- Vault list: single column of cards, comfortable row height; hover lifts the
  surface and reveals "open / copy / delete" actions.
- Auth screens (sign in, unlock): a centered card, max-width ~420px, on the dark
  canvas with the glow.
- Whitespace = darkness. Let the near-black background be the separator; avoid
  visible divider lines.

## 6. Depth & Elevation

| Level | Treatment | Use |
|---|---|---|
| Flat | `#0B0F0A`, no shadow | page background |
| Surface | `#161C13` + moss hairline border | cards, inputs |
| Raised | `#1D2418` | hover, dropdowns, modals |
| Overlay | `rgba(0,0,0,0.6)` + slight blur | modal backdrop |

On a dark canvas, elevation = lighter green-black surfaces, not shadows. Modals
get a dim, slightly blurred backdrop so the vault content stays private underneath.

## 7. Do's and Don'ts

These apply to the **product UI**.

**Do**
- Dark, still, calm. One moss accent, one lime highlight, one muted danger.
- Mono for anything cryptographic — this is how the product signals secrecy.
- Restrained motion (fade/slide 150–200ms ease-out). No bouncy springs.
- Keep destructive actions clearly labelled even in the swamp vocabulary — the
  confirm dialog stays plain ("Delete this entry?"), never "Drown this secret?".
- A soft moss radial glow behind the hero.
- Show real trust markers: lock glyph, masked fields, mono ciphertext.

**Don't**
- No cartoon frogs, no googly eyes, no swamp-green gradient slop, no "dirty"
  skeuomorphic moss textures.
- No neon "hacker" green (`#00ff41`), no matrix rain, no terminal clichés.
- No light theme, no pure-white text, no pure-black drop shadows.
- Don't let the swamp joke override trust — this is a security product; the
  metaphor is seasoning, not the meal.
- No gradient text, no heavy glassmorphism blurring real content.

## 8. Responsive Behavior

- Mobile (<640px): single column; nav collapses; vault list becomes full-width
  cards; hero headline drops to 32px.
- Tablet (640–1024px): 2-column grids where useful; auth forms stay centered.
- Desktop (>1024px): full layout, ~1120px container.
- Touch targets ≥44px on mobile.

## 9. Agent Prompt Guide

### Quick reference
- Canvas `#0B0F0A` · Panel `#10150E` · Surface `#161C13` · Raised `#1D2418`
- Accent moss `#8A9A5B` · hover `#9DAD6B` · deep `#6B783F` · highlight lime `#DAF7A6`
- Danger `#E06A4E` · Warning `#D9A441`
- Text `#E8EAE4` / `#A8B098` / `#6E7A61`
- Border `rgba(138,154,91,0.14)` / subtle `rgba(138,154,91,0.08)`
- Radius: 8px buttons/inputs · 12px cards · 9999px pills
- Sans = Inter (400/500/600) · Mono = JetBrains Mono (ciphertext, ids, E2E labels)

### Example component prompts
- "Hero on `#0B0F0A` with a soft radial moss glow. Headline 'Your secrets, under the
  moss.' at 56px Inter 600 `#E8EAE4`. Subline in `#A8B098`. One primary CTA 'Open the
  vault' (moss `#8A9A5B` bg, dark text, 8px radius) and a ghost CTA. A trust strip of
  mono micro-labels: 'END-TO-END ENCRYPTED · ZERO-KNOWLEDGE · CLIENT-SIDE ONLY'."
- "Vault list card: `#161C13` bg, `1px solid rgba(138,154,91,0.08)` border, 12px radius.
  Title in Inter 20px/600, username in `#A8B098`, password as mono `••••••••` with a
  ghost copy icon. Hover lifts to `#1D2418` and reveals 'open / copy / delete' actions."
- "Login card: centered, max-width 420px, on the dark canvas with the glow. Username
  and password (masked mono) inputs with a moss focus ring. Primary 'Sign in' (moss)
  and a subtle 'Create account' link."

### Iteration guardrails
1. Dark, calm, moss — never neon green, never cartoon frogs.
2. Mono for anything secret; sans for everything else.
3. Elevation = lighter surfaces, not shadows.
4. At most one lime highlight per view (the "unlocked" state).
5. Security and destructive text stays plain even in the swamp flavor.
