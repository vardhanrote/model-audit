---
name: "ModelAudit — Editorial Research Telemetry"
description: "A high-contrast editorial and scientific AI security intelligence design system pairing warm parchment and deep graphite surfaces with acid olive telemetry accents."
---

# ModelAudit Design System

## Overview

ModelAudit is an AI model security intelligence platform built for machine learning engineers, AI researchers, cybersecurity professionals, and enterprise AI governance teams. The visual language merges the authority of a scientific research monograph with the precision of a modern cryptographic inspection instrument.

Rather than defaulting to dark-mode neon or sterile SaaS white, ModelAudit alternates between tactile **Warm Parchment** (`#EAE5D8`) and **Soft Chalk** (`#F5F2E9`) editorial surfaces and high-contrast **Graphite** (`#252923`) and **Deep Forest** (`#354239`) inspection chambers. **Acid Olive** (`#C4D15A`) illuminates active neural pathways and verified weight deltas on dark surfaces, while **Burnt Sienna** (`#B96943`) marks anomalies and structural divergence.

**Do's and Don'ts:**
- **Do** alternate between light parchment editorial bands and dark graphite/deep-forest technical inspection chambers.
- **Do** use `Red Hat Mono` with `tabular-nums` for all tensor identifiers, SHA-256 hashes, layer indices, and numerical telemetry.
- **Do** use crisp 1px architectural rules (`outline-variant`) and tonal surface shifts instead of drop shadows.
- **Don't** use purple-to-blue gradients, neon glow blobs, `backdrop-blur`, glassmorphism, or repetitive rounded stat cards.
- **Don't** make the entire application dark or entirely white; preserve intentional tonal transitions.

## Colors

The palette preserves ModelAudit's signature earth-and-mineral tones alongside contrast-verified semantic roles and restrained risk indicators.

- **Warm Parchment (`#EAE5D8`) & Soft Chalk (`#F5F2E9`):** Primary editorial canvas and elevated reading surfaces.
- **Graphite (`#252923`) & Deep Forest (`#354239`):** Contrasting dark inspection chambers, navigation rail, and primary action anchors.
- **Acid Olive (`#C4D15A`):** High-visibility telemetry accent for active transformer blocks, verified checkpoints, and interactive highlights on dark surfaces.
- **Burnt Sienna (`#B96943`):** Secondary accent for weight drift, candidate model markers, and investigative callouts.
- **Muted Stone (`#A9A69A`):** Hairline structural rules, secondary metadata, and inactive indicators.

```yaml
colors:
  warm-parchment: "#EAE5D8"
  soft-chalk: "#F5F2E9"
  graphite: "#252923"
  deep-forest: "#354239"
  acid-olive: "#C4D15A"
  burnt-sienna: "#B96943"
  muted-stone: "#A9A69A"
  primary: "#354239"
  on-primary: "#F5F2E9"
  primary-container: "#D7E6DA"
  on-primary-container: "#121E17"
  secondary: "#924B27"
  on-secondary: "#FFFFFF"
  secondary-container: "#FFEDE7"
  on-secondary-container: "#571E00"
  tertiary: "#444B00"
  on-tertiary: "#FFFFFF"
  tertiary-container: "#ECFA7D"
  on-tertiary-container: "#1A1E00"
  surface: "#EAE5D8"
  on-surface: "#252923"
  surface-container-lowest: "#F5F2E9"
  surface-container-low: "#EFECE1"
  surface-container: "#E4DFD1"
  surface-container-high: "#DBD5C5"
  on-surface-variant: "#434844"
  surface-dark: "#252923"
  on-surface-dark: "#F5F2E9"
  surface-dark-elevated: "#354239"
  on-surface-dark-elevated: "#F5F2E9"
  on-surface-dark-muted: "#BCCABE"
  outline: "#737873"
  outline-variant: "#C3C8C2"
  outline-dark: "#444B45"
  error: "#94342D"
  on-error: "#FFFFFF"
  error-container: "#FFDAD6"
  on-error-container: "#410002"
  risk-low: "#50634F"
  on-risk-low: "#FFFFFF"
  risk-low-container: "#DCE9D9"
  on-risk-low-container: "#192618"
  risk-moderate: "#805600"
  on-risk-moderate: "#FFFFFF"
  risk-moderate-container: "#F5E4C3"
  on-risk-moderate-container: "#291800"
  risk-high: "#9D431A"
  on-risk-high: "#FFFFFF"
  risk-high-container: "#F7DDD2"
  on-risk-high-container: "#370E00"
  risk-critical: "#94342D"
  on-risk-critical: "#FFFFFF"
  risk-critical-container: "#F5D6D3"
  on-risk-critical-container: "#410002"
```

## Typography

ModelAudit pairs **Playfair** for expressive editorial authority on major headings, **Poppins** for clean contemporary UI controls and body copy, and **Red Hat Mono** for tensor identifiers, cryptographic hashes, layer indices, and telemetry logs.

```yaml
typography:
  display-lg:
    fontFamily: "Playfair"
    fontSize: 56px
    fontWeight: 600
    lineHeight: 62px
    letterSpacing: -0.02em
  display-lg-mobile:
    fontFamily: "Playfair"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 38px
    letterSpacing: -0.015em
  headline-lg:
    fontFamily: "Playfair"
    fontSize: 36px
    fontWeight: 600
    lineHeight: 42px
    letterSpacing: -0.015em
  headline-lg-mobile:
    fontFamily: "Playfair"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: "Playfair"
    fontSize: 26px
    fontWeight: 500
    lineHeight: 32px
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: "Poppins"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.005em
  title-md:
    fontFamily: "Poppins"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0em
  body-lg:
    fontFamily: "Poppins"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 26px
    letterSpacing: 0em
  body-md:
    fontFamily: "Poppins"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0em
  body-sm:
    fontFamily: "Poppins"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0.01em
  label-lg:
    fontFamily: "Poppins"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0.01em
  label-md:
    fontFamily: "Poppins"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.02em
  label-sm:
    fontFamily: "Poppins"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.04em
  mono-md:
    fontFamily: "Red Hat Mono"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0em
  mono-sm:
    fontFamily: "Red Hat Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.01em
```

## Layout & Spacing

ModelAudit uses an architectural 12-column grid anchored by a compact, refined 72px left navigation rail on desktop (expanding on hover/toggle or collapsing to a top bar on tablet/mobile). Content inside the main workspace uses a max-width container (`1440px`) with generous breathing room and a strict 8px base rhythm (with a 4px micro-step for compact telemetry rows).

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 32px
```

## Elevation & Depth

Depth is achieved through **tonal surface transitions** (Warm Parchment `#EAE5D8` to Soft Chalk `#F5F2E9`, or Graphite `#252923` to Deep Forest `#354239`) and **1px architectural hairline borders** (`outline-variant` on light surfaces, `outline-dark` on dark surfaces). Avoid drop shadows and blurred glass surfaces; every container sits flush in its structural grid.

## Shapes

Corners are crisp and technical, echoing scientific instrumentation and printed research plates rather than soft consumer widgets.

```yaml
rounded:
  sm: 2px
  DEFAULT: 4px
  md: 6px
  lg: 8px
  xl: 12px
  full: 9999px
```

## Motion & Micro-interaction

Motion communicates live inspection state without distraction. Neural connections pulse along defined paths, transformer layer nodes illuminate sequentially during active inspection, and numeric counters settle smoothly. All motion respects `prefers-reduced-motion: reduce`.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 280ms
    delay: 0ms
    timingFunction: cubic-bezier(0.16, 1, 0.3, 1)
  layer-pulse:
    duration: 1800ms
    delay: 0ms
    timingFunction: ease-in-out
```

## Voice & Content Strategy

- **Tone of voice:** Authoritative, empirical, concise, and transparent. Write like a senior AI security researcher presenting reproducible findings—never hype or marketing buzzwords.
- **Capitalisation:** Sentence case for headings, navigation labels, and buttons (`Start new audit`, `View previous assessments`). Uppercase with tracked monospace only for compact technical tags (`SHA-256`, `BF16`, `LAYER 18`).
- **Terminology:** Consistently use `Base checkpoint`, `Candidate checkpoint`, `Weight delta`, `Activation drift`, `Trigger probe`, and `Assessment`.
- **Numbers & identifiers:** Always pair numerical metrics with units or precision (`0.0412 L2`, `94.2% F1`, `24/24 blocks`) and format timestamps in ISO-like or unambiguous UTC shorthand (`2026-12-18 22:14 UTC`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
