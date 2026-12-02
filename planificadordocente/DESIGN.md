---
version: alpha
name: Mi Agenda
description: Mobile teaching planner with a school-year timeline and calm blue navigation.
colors:
  primary: "#0369a1"
  primary-strong: "#075985"
  on-primary: "#ffffff"
  primary-soft: "#f0f9ff"
  background: "#f5f7f9"
  surface: "#ffffff"
  surface-muted: "#f4f4f5"
  text: "#18181b"
  text-secondary: "#52525b"
  text-muted: "#71717a"
  border: "#e4e4e7"
  warning: "#8d5c05"
  warning-background: "#fdf6e7"
  success: "#1b6b3a"
  success-background: "#e7f4ec"
  danger: "#b3261e"
  danger-background: "#fdecea"
omitted:
  - section: typography
    reason: React Native uses native system fonts; role sizes, weights and line heights are defined in the runtime theme.
rounded:
  sm: 6px
  md: 10px
  lg: 14px
  xl: 20px
  full: 999px
spacing:
  xxs: 2px
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  xxl: 32px
  xxxl: 48px
components:
  course-page:
    backgroundColor: "{colors.background}"
    textColor: "{colors.text}"
  primary-button:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.md}"
    height: "52px"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.lg}"
  calendar-date:
    backgroundColor: "{colors.primary-soft}"
    textColor: "{colors.primary-strong}"
    rounded: "{rounded.md}"
  calendar-date-secondary:
    backgroundColor: "{colors.surface-muted}"
    textColor: "{colors.text-secondary}"
  calendar-note:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text-muted}"
  calendar-divider:
    backgroundColor: "{colors.border}"
  warning:
    backgroundColor: "{colors.warning-background}"
    textColor: "{colors.warning}"
  success:
    backgroundColor: "{colors.success-background}"
    textColor: "{colors.success}"
  error:
    backgroundColor: "{colors.danger-background}"
    textColor: "{colors.danger}"
---

# Mi Agenda — App Design System

## Overview

### Creative North Star

The mobile app should feel like a teacher's pocket planner: clear blue wayfinding, a quiet paper-like work surface, and a chronological route through the school year. The annual plan's memorable signature is the year number beside month markers and dated lesson cards. Avoid miniature wall calendars that squeeze dates and titles into unreadable cells.

### Product context and register

- **Audience and primary job:** Teachers in Argentina who check classes and course plans between lessons and need to scan the teaching year quickly.
- **Target market(s) and evidence:** Argentina; the product, locale and Buenos Aires timezone are documented in the repository and mobile date handling.
- **Locale(s) and language policy:** Spanish (Argentina), using direct educational language and locally familiar terms such as “cursada”, “trabajo práctico” and “año lectivo”.
- **Usage scene:** Primarily a phone, often in short intervals between classes; calendar entries must remain readable while scrolling.
- **Register:** Product utility. Clarity and familiar navigation lead over decorative expression.
- **Memorable signature:** The school year reads as one chronological path, with month numbers and clear date tiles.
- **Restraint:** Use brand blue for navigation and selected information; keep most content on neutral surfaces.
- **Anti-references:** Dense spreadsheet calendars, tiny 12-month grids, dashboard gradients, and decoration that competes with course titles.
- **Token ownership/runtime mapping:** `mobile/src/lib/tema.js` remains canonical. This file mirrors its accepted palette, spacing and radius values; screens consume the runtime tokens. No token export is generated.

## Colors

The established sky-blue brand palette is the navigation and action color. White surfaces sit on a cool gray background; zinc text and borders carry most content. Amber marks warnings, green marks confirmed success, and red is reserved for errors. The annual plan uses a pale blue date tile as a wayfinding cue, not as a status signal. Runtime values live in `mobile/src/lib/tema.js`.

## Typography

Use the platform's native system font. `mobile/src/lib/tema.js` owns role sizes and line heights: display 32/38, page title 24/30, section title 19/26, body 16/24, secondary body 15/22, labels 13/18, and micro labels 11/15. Use tabular numerals for years, counts, and dates. Keep Spanish sentence case and allow long activity names to wrap.

## Layout

Screens fill the available phone width and respect safe areas. Content uses the existing 2, 4, 8, 12, 16, 24, 32, and 48 point rhythm. Long calendar content belongs in one virtualized vertical list, grouped by month. Each month remains visible even when no activity is scheduled; undated activities and dates outside the course year get explicit groups so no plan entry is hidden.

## Elevation & Depth

Separate content with tonal surfaces and hairline borders. Static course and planning cards may use the existing subtle `sombra.tarjeta`; timeline rows should stay flat within their chronological groups. No blur or heavy floating layers.

## Shapes

Use the existing 6, 10, 14, and 20 point radii. Full pills are for compact labels only. Buttons keep a 52 point shared minimum height; date tiles use the control radius and never carry essential meaning by color alone.

## Components

### Foundational visual states

Pressed controls reduce opacity without changing geometry. Disabled and busy states use the shared button component. Data screens distinguish initial loading, refresh, error, empty planning, and populated content. Errors include a recovery action; empty text explains what belongs in the section.

### Buttons and actions

Use the shared `Boton` for primary actions. Route links use Expo Router `Link` with a visible pressable target. Keep one prominent action per decision area and a clear label on every navigation target.

### Navigation and data display

`SectionList` owns long, grouped mobile data. Calendar sections follow January through December. Month labels and readable date numbers carry the sequence; activity titles, types, descriptions and duration remain text so assistive technology does not depend on color or connector lines.

Primary navigation opens as a left overlay drawer. Keep the brand and teacher identity above short, labeled destinations; use the pale blue surface, blue icon and checkmark to identify the current route. The drawer respects safe areas and may scroll on short screens or at larger text sizes.

### Forms and overlays

Reuse the shared `Campo`, `Boton`, and `Aviso` components. Keep overlays limited to short decisions; long content belongs in a screen that can scroll.

### Iconography

The app uses compact, custom SVG outline icons from its shared components. Retain a text label beside any icon whose meaning is not universal. Use the logo mark in white on saturated blue and in `colores.primarioOscuro` on light surfaces; the app icon and splash assets keep the same canonical geometry.

### Motion

Route transitions remain the existing short fade. Press feedback is immediate and small. Do not animate every calendar row or month; motion must not delay scanning.

### Content and data visualization

Use concise Argentine Spanish. Format date-only activity values from their `YYYY-MM-DD` portion so UTC serialization cannot shift a class to the previous day. Keep activity count, type, date and duration available as text.

## Do's and Don'ts

- **Do:** Use `mobile/src/lib/tema.js` for every shared color, spacing, radius and text role.
- **Do:** Keep all twelve months visible and explain undated or out-of-year activities.
- **Don't:** Hide course activities because they have no date or a date outside the official school year.
- **Don't:** Use color, tiny calendar cells, or truncation as the only way to understand an activity.
