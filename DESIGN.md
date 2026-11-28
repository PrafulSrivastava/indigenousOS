---
version: alpha
name: Scaff
description: Warm-paper studio site. Geist at editorial scale, ink pills, and one blue reserved for links, focus, and charts.
colors:
  background: "#f7f4ef"
  on-background: "#14130f"
  surface: "#ffffff"
  on-surface: "#14130f"
  primary: "#0962b0"
  on-primary: "#ffffff"
  secondary: "#f4f1eb"
  on-secondary: "#14130f"
  outline: "#e5e2dd"
  error: "#b42f27"
  on-error: "#ffffff"
  accent: "#ebe8e2"
  on-accent: "#14130f"
  muted: "#f4f1eb"
  on-muted: "#696560"
  chart-1: "#0a6cc2"
  chart-2: "#2c8e66"
  chart-3: "#2196a7"
  chart-4: "#cd9c34"
  chart-5: "#e04f98"
  popover: "#ffffff"
  on-popover: "#14130f"
  ring: "#0962b0"
  input: "#8d8880"
  hairline: "rgb(20 19 15 / 0.15)"
  header: "rgb(247 244 239 / 0.72)"
  primary-wash: "rgb(9 98 176 / 0.12)"
  quiet-hover: "rgb(20 19 15 / 0.05)"
  cream: "#FBFAF7"
  sky: "#D6EFFD"
  mark-blue: "#0C8CE9"
  ink: "#090A0D"
typography:
  display:
    fontFamily: Geist
    fontSize: 76px
    fontWeight: "400"
    lineHeight: 1.02
    letterSpacing: -0.045em
  headline:
    fontFamily: Geist
    fontSize: 60px
    fontWeight: "400"
    lineHeight: 1.04
    letterSpacing: -0.04em
  title:
    fontFamily: Geist
    fontSize: 17px
    fontWeight: "600"
    lineHeight: 1.375
    letterSpacing: -0.02em
  body:
    fontFamily: Geist
    fontSize: 17px
    fontWeight: "400"
    lineHeight: 1.625
    letterSpacing: 0
  body-sm:
    fontFamily: Geist
    fontSize: 15px
    fontWeight: "400"
    lineHeight: 1.5
    letterSpacing: 0
  caption:
    fontFamily: Geist
    fontSize: 13px
    fontWeight: "400"
    lineHeight: 1.625
    letterSpacing: 0
  button:
    fontFamily: Geist
    fontSize: 15px
    fontWeight: "500"
    lineHeight: 1
    letterSpacing: 0
  wordmark:
    fontFamily: Geist
    fontSize: 18px
    fontWeight: "400"
    lineHeight: 1
    letterSpacing: -0.03em
  eyebrow:
    fontFamily: Geist Mono
    fontSize: 11px
    fontWeight: "400"
    lineHeight: 1.4
    letterSpacing: 0.14em
rounded:
  sm: 10px
  md: 12px
  DEFAULT: 14px
  lg: 14px
  xl: 18px
  2xl: 22px
  3xl: 24px
  4xl: 32px
  full: 9999px
spacing:
  unit: 4px
  button-gap: 8px
  stack: 16px
  gutter: 24px
  gutter-wide: 32px
  header: 64px
  section: 96px
  section-wide: 128px
  container: 1312px
components:
  button-primary:
    backgroundColor: "{colors.on-background}"
    textColor: "{colors.background}"
    typography: "{typography.button}"
    rounded: "{rounded.full}"
    height: 48px
    padding: 0 32px
    shadow: "{shadows.lg}"
  button-primary-hover:
    shadow: 0 14px 32px -10px rgb(0 0 0 / 0.5)
  button-quiet:
    backgroundColor: "{colors.background}"
    textColor: "{colors.on-muted}"
    typography: "{typography.button}"
    rounded: "{rounded.full}"
    height: 48px
    padding: 0 24px
  button-quiet-hover:
    backgroundColor: "{colors.quiet-hover}"
    textColor: "{colors.on-background}"
  button-link:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.eyebrow}"
    rounded: "{rounded.full}"
    height: 28px
    padding: 0 10px
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.DEFAULT}"
    borderColor: "{colors.hairline}"
    borderWidth: 1px
    shadow: "{shadows.md}"
    padding: 16px
  window:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.3xl}"
    borderColor: "{colors.hairline}"
    borderWidth: 1px
    shadow: "{shadows.xl}"
  header:
    backgroundColor: "{colors.header}"
    textColor: "{colors.on-background}"
    height: "{spacing.header}"
    padding: 0 24px
  chip:
    backgroundColor: "{colors.primary-wash}"
    textColor: "{colors.primary}"
    borderColor: "{colors.primary}"
    borderWidth: 1px
    typography: "{typography.caption}"
    rounded: "{rounded.full}"
    height: 28px
    padding: 0 10px
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.caption}"
    height: 36px
  popover:
    backgroundColor: "{colors.popover}"
    textColor: "{colors.on-popover}"
    rounded: "{rounded.md}"
    borderColor: "{colors.outline}"
    borderWidth: 1px
    shadow: "{shadows.sm}"
x-scaff:
  shadows:
    sm: 0 1px 3px #0000001a, 0 1px 2px -1px #0000001a
    md: 0 18px 40px -28px rgb(0 0 0 / 0.35)
    lg: 0 8px 24px -8px rgb(0 0 0 / 0.45)
    xl: 0 1px 0 #fffc inset, 0 40px 80px -32px #2d2d3847, 0 12px 24px -12px #2d2d381f
  dark:
    colors:
      background: "#161615"
      on-background: "#f1eee6"
      surface: "#1f1f1d"
      on-surface: "#f1eee6"
      primary: "#6cbbf7"
      on-primary: "#161615"
      secondary: "#282826"
      on-secondary: "#f1eee6"
      outline: "#292928"
      error: "#f47b74"
      on-error: "#161615"
      accent: "#2e2e2c"
      on-accent: "#f1eee6"
      muted: "#282826"
      on-muted: "#9a958c"
      chart-1: "#6cbbf7"
      chart-2: "#4fd1a5"
      chart-3: "#43afc1"
      chart-4: "#f5d547"
      chart-5: "#ff8fc8"
      popover: "#282826"
      on-popover: "#f1eee6"
      ring: "#6cbbf7"
      input: "#7a766f"
      hairline: "rgb(241 238 230 / 0.15)"
      header: "rgb(22 22 21 / 0.72)"
      primary-wash: "rgb(108 187 247 / 0.12)"
      quiet-hover: "rgb(241 238 230 / 0.05)"
---

## Brand & Style

Scaff’s site is a design-tool brochure printed on warm stationery, set in Geist the way Vercel sets a product page, then warmed off pure white. The reference is a studio manual on `#f7f4ef` paper: huge normal-weight headlines, mono eyebrows, and one instrument blue that never fills a marketing button.

The only gradient is the sparkle-smile mark: cream `#FBFAF7` through sky `#D6EFFD` into mark-blue `#0C8CE9`, with ink `#090A0D` for the sparkle and the smile. UI chrome stays flat. The name is always “Scaff”: one word, capital S.

## Colors

Page ground is `background`, a warm paper, not white. Cards and windows sit on `surface` (`#ffffff` in light) so they read as sheets on that paper. Ink for headlines and the primary pill is `on-background` (`#14130f`). Do not substitute `#000`. The mark’s own ink (`ink`) is darker and stays on the logo only.

`primary` is a link, focus, and selection color. It paints the emphasized word in a headline, text links, the focus ring, and chart series 1. It does not paint the hero button. In dark mode it flips from `#0962b0` to `#6cbbf7` so it stays a light stroke on `#161615`, and `on-primary` flips with it to the dark paper.

`secondary` and `muted` share a fill. Use `secondary` for a quiet chip surface and `muted` as the wash behind de-emphasized groups. Text that should recede is `on-muted`, never a gray invented beside it. `accent` is one step darker than that wash, for hover rows and pressed quiet surfaces.

`outline` is the solid token border (`#e5e2dd` / `#292928`). Live cards and windows stroke with `hairline` instead: 15% of the current ink, so the edge adapts when the theme flips. `header` is paper at 72% opacity over a 16px blur and 140% saturation.

`error` is for failed actions only. Status greens and ambers live outside the role set: success `#146c4b` (dark `#4fd1a5`), warning `#805c01` (dark `#f5d547`). Chart series stay in order: blue, green, teal, gold, pink. Cream, sky, mark-blue, and ink do not change in dark mode; the mark is the same on both papers.

## Typography

Geist carries every sentence. Geist Mono is only for eyebrows, counters, and code. Both are the SIL faces from Vercel; fall back to system UI sans and system mono.

Display and headline stay at weight 400. Size and negative tracking do the hierarchy: display at 76px / −0.045em on the hero, headline at 60px / −0.04em on sections. On small screens those sizes clamp down (hero `clamp(2.5rem, 6vw, 4.75rem)`, sections `clamp(2.25rem, 4.6vw, 3.75rem)`) without gaining weight. Titles at 17px / 600 are the only semibold step, used for step names and card titles.

Body is 17px with relaxed leading (`1.625`), in `on-muted` for ledes and `on-background` when the sentence is the point. Captions and legal lines are 13px. Buttons are 15px / 500. The wordmark beside the mark is 18px at −0.03em, weight 400.

Eyebrows are 11px Geist Mono, uppercase, tracking `0.14em`, in `on-muted`. They label a section; they never become a headline.

## Layout & Spacing

The page is a single centered column, not a dashboard grid. The measure is `container` (82rem) with `gutter` 24px, widening to 32px from the small breakpoint. Headlines cap near 56rem; ledes cap near 36rem.

Vertical rhythm is section-sized: 96px, opening to 128px on larger screens. The hero is tighter at the top (48px, then 80px) and deeper at the bottom. Inside a section, stack related blocks at 16px and button pairs at 8px. The header is a 64px sticky bar.

An isometric line grid may sit behind a hero, masked, at 8% of the current ink, tiled at 120×69px. It is atmosphere, not a layout grid. Do not put content on the grid intersections.

## Elevation & Depth

Depth is a hairline plus a short shadow, not a floating-card system. Flat text and lists get no shadow. Cards lift with `shadows.md`, a long soft shadow pulled up so the sheet barely leaves the paper. The primary pill uses `shadows.lg` and, on hover, a slightly longer shadow with a 1px upward shift. Product windows use `shadows.xl`: a 1px white inset highlight and a wide cool shadow (`#2d2d38`). In dark mode that window shadow drops the cool tint and becomes `0 1px 0 #ffffff0f inset, 0 40px 80px -32px #000000b3`.

The header does not use a drop shadow. It separates with blur (16px), saturation (140%), and the translucent `header` fill. Focus is a 3px ring at 50% of `ring`, not a glow.

## Shapes

Buttons, chips, and badges are pills (`rounded.full`). Cards are 14px, the light-mode base radius. Windows and large frames are 24px (`rounded.3xl`). The token scale steps 4px around that base: 10, 12, 14, 18, 22. Dark mode moves the base from 14px to 16px; keep the same steps relative to the new base. Do not introduce 4px corners on marketing surfaces. The mark’s face is a soft squircle; do not redraw it as a hard rounded rect.

Strokes are 1px. The smile in the mark is an 18px round stroke and is not a UI stroke weight.

## Components

The primary action is an ink pill: `on-background` fill, `background` text, 48px tall, 32px horizontal padding, minimum width 240px on the hero. Hover lifts 1px and deepens `shadows.lg`. Press scales to 0.98 and returns. The quiet action beside it is transparent, `on-muted` text, same height, and picks up `quiet-hover` on hover. A blue pill is a small in-product control (a 28px link chip), not the page’s main call to action.

Cards are white sheets with a `hairline` border and `shadows.md`. Selected cards swap the hairline for a `primary` border and a 3px ring at 28% primary. Windows are the same sheet at `rounded.3xl` with `shadows.xl`.

The header is 64px, three columns (mark, nav, actions), sticky. The mark is 32px, followed by the wordmark. Nav links are body size, not mono. On scroll the bar can compress; that motion is 350ms on `cubic-bezier(0.22, 1, 0.36, 1)`.

Text links underline by growing a 1px `currentColor` line from the left on hover, over 150ms. They are not blue unless the word itself is the emphasized `primary` span.

Inputs in the marketing UI are borderless 13px fields on a card. Placeholder text is `on-muted`. Popovers use `popover` fill, a solid `outline`, and `shadows.sm`.

Motion stays short: 150ms ease-out for color and press, 250ms for borders and disclosures. Honor `prefers-reduced-motion` by dropping the transform.

## Do's and Don'ts

- Do set the page on `background` paper and cards on `surface`. Do not use pure white as the page or pure black as the ink.
- Do keep display and headline at weight 400. Do not bold a hero to make it “stronger.”
- Do paint the main button in ink. Do not fill it with `primary` or `mark-blue`.
- Do keep blue for links, focus, selection, and `chart-1`. Do not gradient a button, a card, or a headline.
- Do use Geist Mono only for eyebrows, counters, and code, uppercase and widely tracked. Do not set body copy in mono.
- Do stroke cards with `hairline`. Do not add a heavy border plus a heavy shadow.
- Do use the sparkle-smile files as they are, at 16px or larger, with clear space of at least a quarter of the mark’s width. Do not recolor, stretch, rotate, outline, or shadow the mark.
- Do write the name as Scaff. Do not write SCAFF, scaff, or Scaff Design.
