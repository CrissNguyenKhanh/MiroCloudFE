# CloudStay 2.0 — Design System Specification

> **Owner:** Khánh (Platform & Administration)  
> **Scope:** Unified CSS token architecture, typography, color palette, layout primitives, and responsive rules across Customer Portal, Account Center, Staff Portals, and Super Admin.

---

## 1. CSS Architecture & Load Order

Styles are loaded centrally from `src/styles/index.css`:

1. `src/styles/tokens.css` — Canonical design tokens (`:root` variables `--cs-*`) plus backward-compatible aliases (`--navy-*`, `--cream-*`, `--copper-*`) so existing Customer/Booking/Room pages render seamlessly.
2. `src/styles/ui.css` — Shared UI kit primitives (`ui-btn`, `ui-input`, `ui-card`, `ui-badge`, `ui-table`, `ui-modal`, `ui-drawer`, `ui-dropdown`, `ui-skeleton`, `ui-pagination`, `ui-tabs`, `ui-stat-card`, `ui-page-header`).
3. `src/styles/platform.css` — Layout shells (`dash-shell`, `dash-sidebar`, `dash-topbar`, `dash-content`), `auth-split`, `account-shell`, notification dropdown popover, filters, role charts, and RBAC matrix styles.
4. `src/styles/index.css` — Preserved Vietnamese `Noto Serif` `@font-face` declarations, global reset, Header/Footer, and domain page styles.

---

## 2. Color Tokens (`src/styles/tokens.css`)

| Category | Token | Value | Usage |
|---|---|---|---|
| **Primary Navy** | `--cs-navy-950` | `#0e2230` | Dashboard sidebar, high-contrast headings, sticky unsaved bar |
| **Primary Navy** | `--cs-navy-900` | `#142c3c` | Primary buttons, active navigation state, primary dark banners |
| **Secondary Navy** | `--cs-navy-800` / `--cs-navy-700` | `#203c4b` / `#2c5165` | Hover/gradient accents, focus borders |
| **Champagne Gold** | `--cs-gold-500` / `--cs-gold-600` | `#c5a572` / `#ab8650` | Eyebrows, active sidebar indicator, accent CTAs, highlight badges |
| **Gold Soft** | `--cs-gold-100` | `#f6efe2` | Warm highlight fills, demo chip hover, icon badges |
| **Ivory / Warm Neutral** | `--cs-ivory-50` / `--cs-ivory-100` / `--cs-ivory-200` | `#fcfbf8` / `#f7f4ee` / `#eee8dc` | Page background (`ivory-100`), table headers, soft surfaces |
| **Surfaces** | `--cs-surface` / `--cs-surface-admin` | `#ffffff` / `#f2f4f3` | Cards, inputs, modals (`#ffffff`); admin workspace backdrop (`#f2f4f3`) |
| **Text Ink** | `--cs-text-primary` | `#17212b` | Body text and high-legibility labels |
| **Text Secondary** | `--cs-text-secondary` / `--cs-text-muted` | `#64748b` / `#728296` | Descriptions, metadata, table headings |
| **Success** | `--cs-success` / `--cs-success-bg` | `#16a34a` / `#ecfdf3` | Active status, verified actions |
| **Warning** | `--cs-warning` / `--cs-warning-bg` | `#d97706` / `#fffbeb` | Mock mode badges, pending notices |
| **Danger** | `--cs-danger` / `--cs-danger-bg` | `#dc2626` / `#fef2f2` | Destructive actions, locked accounts, form errors |
| **Info** | `--cs-info` / `--cs-info-bg` | `#2563eb` / `#eff6ff` | Informational badges and customer tags |
| **Borders** | `--cs-border` / `--cs-border-subtle` / `--cs-border-strong` | `#e2dfd6` / `#ece9e1` / `#cbd5e1` | Card edges, table row dividers, form control borders |

> **Rule:** Never hardcode hex values directly in new components when a `--cs-*` CSS variable exists.

---

## 3. Typography & Vietnamese Support

- **Display / Headings:** `--font-heading` (`"Noto Serif", "Times New Roman", serif`) backed by bundled Vietnamese + Latin `.woff2` font files in `@font-face` inside `src/styles/index.css` (preserves crisp Vietnamese diacritics across all OSes).
- **Body / Controls / Tables:** `--font-body` (`"Segoe UI", ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif`) for legible operational tables, forms, and SaaS dashboards.
- **Monospace IDs & Metadata:** `--font-mono` (`ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`) used for UUIDs, Request IDs, and JSON audit metadata.
- **Scale:** `--text-xs` (`0.75rem`), `--text-sm` (`0.875rem`), `--text-base` (`1rem`), `--text-lg` (`1.125rem`), `--text-xl` (`1.25rem`), `--text-2xl` (`1.5rem`), `--text-3xl` (`1.875rem`).

---

## 4. Spacing, Radii, Shadows & Layering

- **Spacing Scale:** `--space-1` (`4px`), `--space-2` (`8px`), `--space-3` (`12px`), `--space-4` (`16px`), `--space-5` (`20px`), `--space-6` (`24px`), `--space-8` (`32px`), `--space-10` (`40px`), `--space-12` (`48px`), `--space-16` (`64px`).
- **Border Radius:** `--radius-xs` (`6px`), `--radius-sm` (`10px`), `--radius-md` (`16px`), `--radius-lg` (`24px`), `--radius-full` (`9999px`).
- **Elevation:** `--shadow-xs` (subtle card border lift), `--shadow-sm` (auth & panel cards), `--shadow-md` (hover/elevated), `--shadow-lg` (modals, drawers, popovers).
- **Z-Index Convention:**
  - `--z-base`: `1`
  - `--z-sticky`: `20` (`.unsaved-bar`)
  - `--z-header`: `40` (`.site-header`, `.dash-topbar`)
  - `--z-dropdown`: `60` (`.ui-dropdown__menu`, `.ui-tooltip`)
  - `--z-drawer`: `150` (`.ui-drawer-backdrop`)
  - `--z-modal`: `200` (`.ui-backdrop`)
  - `--z-toast`: `1000` (`.toast-viewport`, positioned `bottom: 24px; right: 20px`)
- **Motion:** `--duration-fast` (`150ms`), `--duration-normal` (`220ms`), `--duration-slow` (`320ms`), easing `--ease-standard` (`cubic-bezier(0.2, 0.8, 0.2, 1)`).
- **Focus Ring:** `--focus-ring` (`0 0 0 3px rgba(197, 165, 114, 0.38)`).

---

## 5. Responsive Breakpoints & Overflow Rules

- **Verified Viewports:** `360px`, `390px`, `768px`, `1024px`, `1440px`, `1920px`.
- **Dashboard Shell (`DashboardLayout`):**
  - Desktop (`> 1024px`): sticky collapsible sidebar (`264px` expanded, `78px` collapsed via `.dash-shell--collapsed`).
  - Tablet/Mobile (`<= 1024px`): sidebar collapses into mobile left `Drawer`; `.dash-topbar__menu-btn` opens navigation drawer.
  - Narrow Mobile (`<= 640px`): hides topbar breadcrumb and role pill (available in drawer) so header title + bell + avatar never collide; stacks `.ui-page-header`, `.ui-card__header`, and `.ui-pagination`.
- **Containment:** `.platform-stack`, `.platform-grid-2`, `.platform-grid-3`, `.dash-main`, `.dash-content`, `.ui-card`, and `.ui-table-shell` enforce `min-width: 0; max-width: 100%;` so wide tables stay strictly inside `.ui-table-scroll` (`overflow-x: auto`) with zero document-level horizontal overflow.
- **Showcase Route (dev-only helper):** `http://localhost:5173/design-system` (`DesignSystemShowcasePage`).
