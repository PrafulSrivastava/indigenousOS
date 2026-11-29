# indigenous OS — Design System (Adapted from arbio.com)

This design system extracts the visual language, token architecture, typography scale, icon style, and interaction primitives from `https://arbio.com/` (`main-BEICXDXW.css`) and adapts them for **indigenous OS** (offline-first PWA, English + Hindi/Devanagari legibility, and PRD §4.6 safety/urgency badges).

---

## 1. Visual Direction

- **High-contrast monochrome canvas** (`#ffffff` / `#f3f3f3` in light mode, `#161616` / `#212121` in dark mode) paired with a single crisp **acid-lime brand highlight (`#ddf299`)** for active tabs, selected states, and key emphasis.
- **Editorial grotesque hierarchy**: tight display headlines, clean `Inter Variable` body copy, and **uppercase slashed-zero monospace** for buttons, metadata chips, and numeric readouts (eval metrics, island counts, timestamps).
- **Flat surfaces, hairline dividers, inset-shadow hovers**: minimal drop shadows, `1px` alpha dividers (`#1212121a` / `#ffffff1a`), `20px` (`1.25rem`) card corners, `8px` (`0.5rem`) buttons/tabs, and crisp `150ms` inset-tint hover states.
- **Offline-first & field-safe**: zero external CDN requests (PRD §9), high legibility at 2–3 metres for Screen 2 Broadcast (uses `.dark` surface tokens), and dedicated accessible urgency tokens (GREEN / AMBER / RED) that never clash with `#ddf299`.

---

## 2. Color Tokens

### 2.1 Base Palette (from `arbio.com`)

| Token | Hex | Role |
| --- | --- | --- |
| `--color-brand` | `#ddf299` | Brand highlight / active tab fill (always paired with `--text-static-dark`) |
| `--color-light-100` | `#ffffff` | Primary light background, inverse text |
| `--color-light-80` | `#f3f3f3` | Secondary / foreground card surface (light) |
| `--color-light-60` | `#e2e2e2` | Secondary button fill (light) |
| `--color-light-20` | `#939393` | Muted text |
| `--color-dark-100` | `#121212` | Primary text (light), primary button fill (light), static dark |
| `--color-dark-80` | `#161616` | Primary dark background (`.dark`) |
| `--color-dark-60` | `#212121` | Secondary / card surface (`.dark`) |
| `--color-dark-40` | `#2c2c2c` | Icon container surface (`.dark`) |
| `--color-dark-20` | `#2f2f2f` | Secondary button fill (`.dark`) |
| `--color-dark-10` | `#303030` | Inverse / thumbnail surface (`.dark`) |
| `--color-dark-100-alpha-10` | `#1212121a` | Hairline divider & hover tint on light surfaces |
| `--color-light-100-alpha-10` | `#ffffff1a` | Hairline divider & hover tint on dark surfaces |

### 2.2 Semantic Surface & Text Tokens

| Semantic Token | Light (`:root`) | Dark (`.dark`) |
| --- | --- | --- |
| `--background` | `#ffffff` | `#161616` |
| `--background-secondary` | `#f3f3f3` | `#212121` |
| `--background-foreground` | `#f3f3f3` | `#212121` |
| `--background-highlight` | `#ddf299` | `#ddf299` |
| `--background-inverse` | `#121212` | `#303030` |
| `--background-button-primary` | `#121212` | `#ffffff` |
| `--background-button-secondary` | `#e2e2e2` | `#2f2f2f` |
| `--background-icon` | `#ffffff` | `#2c2c2c` |
| `--background-hover-on-light` | `#1212121a` | `#ffffff1a` |
| `--background-hover-on-dark` | `#ffffff1a` | `#1212121a` |
| `--text-default` | `#121212` | `#ffffff` |
| `--text-muted` | `#939393` | `#939393` |
| `--text-inverse` | `#ffffff` | `#121212` |
| `--text-static-dark` | `#121212` | `#121212` |
| `--text-static-light` | `#ffffff` | `#ffffff` |
| `--divider` | `#1212121a` | `#ffffff1a` |

### 2.3 indigenous OS Safety & Urgency Tokens (PRD §4.6 & §6)

These extend the Arbio palette for clinical/hazard urgency and verification states while keeping WCAG AA contrast:

| Token | Light BG / Text / Border | Usage |
| --- | --- | --- |
| **Low / OK (`--status-low-*`)** | `#e8f5e9` / `#14532d` / `#86efac` | `urgency: "low"`, offline-ready chip, stock OK |
| **Medium / High (`--status-warn-*`)** | `#fef3c7` / `#78350f` / `#f59e0b` | `urgency: "medium"` and `"high"` (label still says `HIGH`), stock reorder |
| **Critical / Evac (`--status-critical-*`)** | `#fee2e2` / `#991b1b` / `#ef4444` (solid chip: `#dc2626` / `#ffffff`) | `urgency: "critical"`, `EVACUATION` chip, danger-sign safety override |
| **Pending Verification (`--status-pending-*`)** | `#f3f3f3` / `#121212` / `#12121233` (dashed border) | `"Pending council verification"` Nicobarese badge — visually distinct from verified text |

---

## 3. Typography

### 3.1 Font Families & Offline Licensing Note

`arbio.com` loads three self-hosted fonts:
1. **Display (`--font-display`):** `Haas Grot Disp` (Neue Haas Grotesk Display Pro, weights 400 & 500)
2. **Sans (`--font-sans`):** `Inter Variable` (weights 100–900, used at 400 & 500)
3. **Mono (`--font-mono`):** `Monument Grotesk Mono` (with `font-feature-settings: "zero" 1; font-variant-numeric: slashed-zero`)

**Offline & licensing rule for indigenous OS (PRD §9):**
- Never load fonts from a CDN (e.g., Google Fonts). Bundle fonts locally via npm (`@fontsource`) or system fallbacks so the PWA works 100% offline.
- Because *Neue Haas Grotesk Display Pro* and *ABC Monument Grotesk Mono* are commercial fonts, use open-source local bundles with identical metrics/character:
  - `--font-sans`: `"Inter Variable", "Inter", system-ui, -apple-system, sans-serif` (bundle `@fontsource-variable/inter`)
  - `--font-display`: `"Inter Variable", "Inter", system-ui, -apple-system, sans-serif` (tight tracking `-0.02em` at display sizes replicates Haas Grotesk Display closely)
  - `--font-mono`: `"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace` with `font-variant-numeric: slashed-zero tabular-nums` (bundle `@fontsource/ibm-plex-mono`)
  - **Hindi / Devanagari**: falls back cleanly to OS Devanagari (`"Kohinoor Devanagari"`, `"Noto Sans Devanagari"`, sans-serif) with `line-height >= 1.5` so matras never clip.

### 3.2 Type Scale (from `arbio.com`)

| Utility Class | Font | Size | Line Height | Transform / Weight | Usage in indigenous OS |
| --- | --- | --- | --- | --- | --- |
| `.t-display-64uc` | Display | `4rem` (64px) | `1.1` | uppercase | Full-screen Broadcast headline (Screen 2) |
| `.t-display-56` | Display | `3.5rem` (56px) | `1.0` | normal | Broadcast secondary / hero |
| `.t-display-40` | Display | `2.5rem` (40px) | `1.0` | normal | Broadcast Hindi / tablet page hero |
| `.t-display-32` | Display | `2rem` (32px) | `1.3` | normal | Page titles (`/intake`, `/announcer`, `/eval`) |
| `.t-display-24` | Display | `1.5rem` (24px) | `1.2` | normal | Section headings, result card domain title |
| `.t-display-20` | Display | `1.25rem` (20px) | `1.1` | normal | Card headers, phrase English gloss |
| `.t-display-18` | Display | `1.125rem` (18px) | `1.4` | normal | Hindi gloss on cards |
| `.t-display-14m` | Display | `0.875rem` (14px) | `1.5` | weight `500` | Emphasized labels, entity values |
| `.t-sans-16uc` | Sans | `1rem` (16px) | `1.5` | uppercase | Major section eyebrows |
| `.t-sans-14uc` | Sans | `0.875rem` (14px) | `1.4286` | uppercase | Nav links, tab labels |
| `.t-sans-14` | Sans | `0.875rem` (14px) | `1.5` | normal | Body copy, form inputs, notes |
| `.t-sans-12uc` | Sans | `0.75rem` (12px) | `1.0` | uppercase | Small tags, table headers |
| `.t-sans-12` | Sans | `0.75rem` (12px) | `1.0` | normal | Footer disclaimer, helper text |
| `.t-mono-32` | Mono | `2rem` (32px) | `1.0` | slashed-zero | Dashboard KPI counts, Eval headline numbers |
| `.t-mono-12uc` | Mono | `0.75rem` (12px) | `1.0` | uppercase, slashed-zero | Status chips (`MODEL: MOCK`, `OFFLINE`, `PHRASE_ID`, urgency badges) |

---

## 4. Layout, Spacing, Radii & Motion

- **Spacing base (`--spacing`)**: `0.25rem` (`4px`).
- **Containers**: `max-w-5xl` (`64rem`) for app shell; `max-w-3xl` (`48rem`) for intake and archive forms.
- **Border Radii**:
  - `--radius-md`: `0.375rem` (`6px`) — status chips, small badges
  - `--radius-lg`: `0.5rem` (`8px`) — buttons (`.btn`), tabs (`.tab`), form inputs
  - `--radius-xl`: `0.75rem` (`12px`) — nested panels (phrase panel, safety notice box)
  - `--radius-card`: `1.25rem` (`20px`) — primary cards (meaning card, archive item, dashboard card)
  - `--radius-3xl`: `1.5rem` (`24px`) — full-screen modals / referral sheet
- **Motion**:
  - Default duration: `150ms`, easing: `cubic-bezier(0.4, 0, 0.2, 1)`.
  - Expand/collapse / broadcast transitions: `300ms`, easing: `cubic-bezier(0, 0, 0.2, 1)`.

---

## 5. Iconography

`arbio.com` uses minimal, geometric inline SVG icons:
- **Stroke icons**: `viewBox="0 0 24 24"` (or `16 16`), `fill="none"`, `stroke="currentColor"`, `stroke-width="1.5"`, `stroke-linecap="round"`, `stroke-linejoin="round"`.
- **Standard sizes**: `16px` (`size-4`) inside buttons/chips, `20px` (`size-5`) in nav/headers, `24px` (`size-6`) for expandable cards and alerts.
- **Micro indicators**: `12px` (`size-3`) solid fill icons (e.g., offline dot, sun/moon theme toggle, 2×2 grid app icon).
- **Recommended library**: `lucide-react` with `strokeWidth={1.5}` (tree-shaken and bundled offline, zero network calls).

---

## 6. Core Component Primitives

All primitives are implemented in [src/styles/design-tokens.css](file:///Users/prafulsrivastava/Documents/GitHub/TribalOS/src/styles/design-tokens.css):

- **Buttons (`.btn`, `.btn-primary`, `.btn-secondary`, `.btn-highlight`, `.btn-danger`)**: `40px` (`2.5rem`) height, `8px` radius, uppercase monospace (`14px`), inset-shadow hover tint.
- **Tabs / Direction Toggle (`.tab`, `.tab-default`, `.tab-selected`)**: `40px` height, `8px` radius, uppercase sans (`14px`). Selected state uses `--background-highlight` (`#ddf299`) with `#121212` text — ideal for the `To mainland | To tribe | Archive` direction selector on Screen 1.
- **Cards (`.card`, `.card-subtle`)**: `20px` radius, `--background-foreground` (`#f3f3f3`) or `#ffffff` with `1px solid var(--divider)`.
- **Chips (`.chip`, `.chip-low`, `.chip-warn`, `.chip-critical`, `.chip-pending`)**: uppercase monospace `12px`, `6px` radius, `24px` height.
- **Broadcast Surface (`.dark`)**: Screen 2 full-screen broadcast switches to `.dark` (`#161616` background, `#ffffff` high-contrast text, `#ddf299` / `#ef4444` alert strip) for 2–3m visibility.
