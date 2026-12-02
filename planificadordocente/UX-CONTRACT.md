# UX Contract

## Product context

- **Audience:** Teachers using the mobile app to review their courses and yearly planning.
- **Primary jobs:** Check the course's yearly teaching plan, student list, attendance, grades, and observations.
- **Target market(s):** Argentina, as described in the product README and mobile date handling.
- **Active locales:** Spanish (Argentina).
- **Language/content register:** Direct, familiar school terminology; use sentence case.
- **Timezone/calendar policy:** `America/Argentina/Buenos_Aires`; activity dates are date-only values and are grouped by their stored calendar date, not converted through device timezone.
- **Accessibility target:** WCAG 2.2 AA baseline, with native screen-reader roles and touch targets.

## Business-context sources

| Domain / scope | Authoritative source | Source type | Reviewed date |
|---|---|---|---|
| Course planning content | `docs/005_planificacion_anual.sql` | Domain schema and product requirement | 2026-11-20 |
| Read access to a course | `backend/src/modules/docente/cursada.routes.js`, `cursada.service.js` | API and authorization implementation | 2026-11-20 |
| Activity types and dates | `backend/src/modules/docente/actividades.schemas.js` | API validation contract | 2026-11-20 |
| Existing mobile visual system | `mobile/src/lib/tema.js` | Runtime design tokens | 2026-11-20 |

## Visual contract

- **Project `DESIGN.md`:** `DESIGN.md`.
- **Token ownership:** Existing runtime tokens remain canonical; `DESIGN.md` mirrors them.
- **Runtime token source:** `mobile/src/lib/tema.js`.
- **Mapping:** Screen styles consume `colores`, `espaciado`, `radio`, `tipografia`, and `sombra` from that module.
- **Supported theme:** The current mobile app uses its light palette.

## Canonical UI Map

| Capability | Canonical owner | Source of truth | Allowed variants | Verification |
|---|---|---|---|---|
| Primary navigation drawer | `MarcoDocente` | `NAVEGACION` and `usePathname()` | Left overlay drawer; current route selected | Opens from header button, closes on dismiss or route selection, safe-area content remains reachable |
| Course navigation | Expo Router `Link` and course cards | Mobile route tree | Course list / home course card | Route resolves to course annual plan |
| Course data | `apiRequest` and domain API modules | `mobile/src/lib/api.js` | Initial read / pull to refresh | Loading, error, retry, content |
| Annual activity list | React Native `SectionList` | `GET /docente/cursadas/:id` | Twelve month sections, “A programar”, “Fechas fuera del año lectivo” | Chronological date grouping and empty months |
| Date-only display | Annual-plan screen formatter | Activity `fecha` contract (`AAAA-MM-DD`) | Date tile / undated entry | Year, month, day remain stable across timezone |
| Alerts and primary buttons | Shared `Aviso` and `Boton` | `mobile/src/components` | Error / success / info; primary / secondary | Label, role, busy and retry behavior |

## Dataset navigation

- Course annual planning has one vertical scroll owner: the virtualized `SectionList`.
- Show the twelve months for the course's `anioLectivo`, including empty months.
- Keep undated activities under “A programar”; keep dated activities outside `anioLectivo` under “Fechas fuera del año lectivo”.
- Exclude AI variants from the annual count and timeline because they refer to an existing activity, consistent with the backend agenda and web summary.
- Initial load uses an app-owned spinner; refresh preserves the loaded plan; errors offer retry; an empty plan states that no activities are planned.

## Flow ledger

| Operation | Trigger | Pending | Success destination | Success feedback | Failure recovery | Focus outcome | Source ref |
|---|---|---|---|---|---|---|---|
| View annual plan | “Ver planificación anual” on a course card | Stable loading area | `/docente/cursos/:id/planificacion` | Course year, planning text and activities render | Inline error and retry; “Volver a cursos” remains available | Screen title and first content section | `mobile/src/modules/docente/components/TarjetaCursada.js`; course detail API |
| Refresh annual plan | Pull to refresh | Refresh indicator; keep existing content | Same route with current server data | Updated plan remains in place | Inline error and retry without discarding loaded data | Keep current list position where the native list allows | `mobile/src/modules/docente/screens/PlanificacionAnual.js` |

## Navigation and responsive behavior

- The header menu opens a left overlay drawer with account identity, labeled destinations, and a visible current-route state. It uses up to 88% of the screen width, capped at 360 points, and scrolls when the viewport or text scale needs more room.
- The drawer blocks the underlying screen while open. Close it with the close button, the backdrop, or the platform back action; selecting a destination closes it and navigates.
- When dismissed without navigating, accessibility focus returns to the menu trigger. The trigger exposes its expanded state, and the drawer respects the device safe areas.
- Each course card exposes separate links to its annual plan and student template.
- The annual plan route sets the stack title “Planificación anual” and provides a visible “Volver a cursos” link.
- The calendar is a single-column mobile timeline; long titles and descriptions wrap instead of truncating.
- No activity is editable from this screen; planning changes continue to use the web workflow.

## Async and resilience

- Read-only fetches use the shared authenticated API client.
- Ignore stale responses when the route changes or unmounts.
- Preserve loaded content during pull-to-refresh and on a refresh error.
- Do not queue or modify planning data offline from this read-only screen.
- Session expiry follows the existing auth context and re-authentication flow.

## Validation

- The annual plan is read-only in mobile. Editing remains in the web application.
- Date grouping uses the stored date prefix without timezone conversion.

## Verification

- Lint with `npm run lint` in `mobile/`.
- Typecheck with Expo Agent CLI; this JavaScript project currently has no `tsconfig.json`.
- Compare the route and course entry with `TarjetaCursada` and the web `DetalleCursada` planning content.
