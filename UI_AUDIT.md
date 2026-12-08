# EventHub UI/UX Audit Report

Automated audit executed using Playwright (headless Chromium) + `axe-core` (WCAG 2.0 Level A & AA) across 6 viewports (`360x740`, `390x844`, `768x1024`, `1024x768`, `1280x800`, `1536x864`), covering 21 route/theme states (126 total screen × viewport checks) plus Event Management tabs.

---

## 1. Summary Table (Screen × Viewport: Before → After)

| Screen | 360x740 | 390x844 | 768x1024 | 1024x768 | 1280x800 | 1536x864 |
| --- | --- | --- | --- | --- | --- | --- |
| `/` (`public-home`) | FAIL → **PASS** | FAIL → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** |
| `/login` | FAIL → **PASS** | FAIL → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** |
| `/signup` | FAIL → **PASS** | FAIL → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** |
| `/event/:slug` (`open`) | FAIL → **PASS** | FAIL → **PASS** | FAIL → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** |
| `/event/:slug` (`minimal-classic`, `not_started`) | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** |
| `/event/:slug` (`bold-gradient`, `closed_manual`) | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** |
| `/event/:slug` (`sold_out`) | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** |
| `/event/:slug` (long title text) | FAIL → **PASS** | FAIL → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** |
| `/event/removed-event` (404) | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** |
| `/registration/:id` (confirmation) | FAIL → **PASS** | FAIL → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** |
| `/404` & `/403` | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** |
| `/dashboard` (Light) | FAIL → **PASS** | FAIL → **PASS** | FAIL → **PASS** | FAIL → **PASS** | FAIL → **PASS** | FAIL → **PASS** |
| `/dashboard` (Dark) | FAIL → **PASS** | FAIL → **PASS** | FAIL → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** |
| `/dashboard/events` | FAIL → **PASS** | FAIL → **PASS** | FAIL → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** |
| `/dashboard/events/new` (Wizard) | FAIL → **PASS** | FAIL → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** |
| `/dashboard/profile` | FAIL → **PASS** | FAIL → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** |
| `/dashboard/events/:id` (Light) | FAIL → **PASS** | FAIL → **PASS** | FAIL → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** |
| `/dashboard/events/:id` (Dark) | FAIL → **PASS** | FAIL → **PASS** | FAIL → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** |
| `/dashboard/events/:id/preview` | FAIL → **PASS** | FAIL → **PASS** | FAIL → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** |
| `/admin` | FAIL → **PASS** | FAIL → **PASS** | FAIL → **PASS** | PASS → **PASS** | PASS → **PASS** | PASS → **PASS** |

*Result across all 126 post-fix checks: **0 horizontal overflow**, **0 contrast violations**, **0 axe accessibility violations**, **0 small text (<12px)**, **0 small tap targets (<40px on mobile & tablet)**.*

---

## 2. Issues Found and Fixed

### Typography
- Replaced sub-12px `text-[11px]` labels in `DashboardLayout`, `RegistrationConfirmationPage`, and `LandingPageBuilder` with `text-xs` (`12px` minimum).
- Bumped Recharts `XAxis` / `YAxis` ticks in `EventManagePage` from `11px` to `12px`.
- Applied responsive `clamp()` sizing (`text-[clamp(1.75rem,4.5vw,3.35rem)]`) and `break-words` to hero headlines in `LandingMarketingPage` and `LandingPageRenderer` so long titles wrap cleanly at `360px`.
- Set `text-base sm:text-sm` (`16px` on mobile) on form inputs and selects to prevent iOS Safari focus zoom.

### Contrast & Accessibility
- Fixed `text-slate-400` (`2.56:1`) on light surfaces in `ImageUploader`, `PublicEventPage`, `DashboardHomePage`, and `FormControls` placeholders → upgraded to `text-slate-600` / `placeholder:text-slate-500` (`>= 4.7:1`).
- Fixed dark mode `text-slate-500` (`3.75:1` on `#0F172A`) in `EventManagePage`, `AdminPanelPage`, `DashboardHomePage`, `EventsListPage`, and `Card` → upgraded to `dark:text-slate-300`.
- Added `AlertCircle` icon next to form field error messages (`13px`) so validation errors never rely on color alone.
- Added accessible `title` and `aria-label` on `QRCodeSVG` in `EventManagePage` (resolved `svg-img-alt` axe violation).
- Added a theme readability warning in `LandingPageBuilder` if `primaryColor === backgroundColor`.

### Horizontal Overflow & Wrapping
- Fixed `scrollWidth=395` on `/` at `360px` & `390px` by tightening header spacing and using `"Sign Up"` on `< sm` screens.
- Fixed `scrollWidth=1354` on `/dashboard` caused by CSS grid items lacking `min-w-0` around truncated long event titles (`Card` now includes `min-w-0` by default).
- Fixed clipped search/filter controls in `ParticipantsPanel` at `1280px` by splitting the filter bar into 2 clean rows (`Search`, `Ticket Category`, `Status`, `Sort` on row 1; date range + `Export CSV` on row 2).
- Adjusted `LandingPageRenderer` preview grid to `sm:grid-cols-2` when `isPreview` is active so speaker names do not truncate to `"A..."` inside the split builder pane.

### Layout, Compactness & Viewport Shell
- Switched `DashboardLayout` to `h-dvh overflow-hidden` with fixed sidebar and independent scrollable `<main>` (`pb-24 lg:pb-8`) + `pb-safe` (`env(safe-area-inset-bottom)`) on the mobile bottom nav and public sticky CTA bar.
- Added an `Edit Sections & Theme | Live Preview` tab switcher below `lg` in `LandingPageBuilder` (keeping split-screen on `lg+`).
- Fixed StrictMode initial-render autosave false positive in `LandingPageBuilder` using a serialized snapshot ref.
- Tightened section/card padding (`p-4 sm:p-5`, `py-12 md:py-16`) and made the wizard `Stepper` sticky.
- Made `Modal` and `Drawer` `max-h-[90dvh]` / `h-dvh` with bottom-sheet behavior on mobile.

### Tap Targets & Console Cleanliness
- Updated `Button`, filter pills, inline action links (`Open in Maps`, `mailto:`, `View all`, `Log in`, `Create an organization account`), password toggle, and reorder/delete icon buttons to maintain `>= 40px` touch height across `360px`, `390px`, and `768px` viewports (`lg:` breakpoint for compact desktop sizing).
- Eliminated spurious `401 Unauthorized` browser console errors on unauthenticated public routes by gating the startup `/auth/me` probe in `AuthContext` with `eh_has_session` (while always probing protected `/dashboard` and `/admin` routes).

---

## 3. Design Tokens & Type Scale Applied

Defined in [client/tailwind.config.js](file:///C:/Users/praja/Desktop/Event%20amangement/client/tailwind.config.js) and [client/src/index.css](file:///C:/Users/praja/Desktop/Event%20amangement/client/src/index.css):
- **Type Scale**: `caption` (`12px` / `1.4`), `body-sm` (`13px` / `1.45`), `body` (`14px` / `1.55`), `body-lg` (`16px` / `1.6`), `clamp()` display headings.
- **Colors**: Primary `brand-600` (`#4F46E5`), neutral Slate (`slate-700`/`800`/`900` on white; `slate-100`/`200`/`300` on `slate-900`/`950` dark), semantic status badges (`emerald`, `amber`, `rose`, `indigo`).
- **Spacing & Radius**: 8px rhythm, `rounded-xl` controls, `rounded-2xl` cards, `min-h-[44px]` inputs, `pb-safe` (`env(safe-area-inset-bottom)`), and `prefers-reduced-motion` global override.

---

## 4. Remaining Known Notes

- **Intentional 404 console log on `/event/removed-event`**: When testing a taken-down event slug, the API correctly responds with HTTP `404`, which Chromium logs as a network resource 404 while the UI renders the friendly 404 state.
- **Audit harness scripts**: [server/scripts/audit-server.mjs](file:///C:/Users/praja/Desktop/Event%20amangement/server/scripts/audit-server.mjs) and [client/scripts/ui-audit.mjs](file:///C:/Users/praja/Desktop/Event%20amangement/client/scripts/ui-audit.mjs) use Chrome at `C:\Program Files\Google\Chrome\Application\chrome.exe` and `mongodb-memory-server` so the audit can be re-run without external DB setup.

---

## 5. 10-Point Manual QA Checklist (Real Phone & Desktop)

1. Open `/` at `360px` width — confirm header buttons fit on one row with zero horizontal scroll.
2. Open `/login` and `/signup` on iOS/Android — tap email/password inputs and verify no pinch/zoom jump (`16px` input size) and password toggle is easy to tap.
3. Log in and inspect `/dashboard` in **Light** and **Dark** modes — confirm long event titles truncate cleanly inside cards and mobile bottom nav never hides the bottom registration item.
4. Open `/dashboard/events` — verify filter chips wrap cleanly and are easy to tap on mobile.
5. Open `/dashboard/events/new` — confirm sticky stepper stays visible as you scroll Step 1 fields.
6. Open Event Manage → **Overview** in Dark Mode — confirm stat labels, QR code, and 14-day bar chart labels are sharp and readable.
7. Open Event Manage → **Participants** on desktop (`1280px`) and mobile (`360px`) — confirm search/ticket/status/sort/date filters are unclipped on desktop, rows collapse to cards on mobile, and tapping a row opens the full-height detail drawer.
8. Open Event Manage → **Landing Page** on mobile (`360px`) — switch between **Edit Sections & Theme** and **Live Preview** tabs; verify `Saved` state on desktop split screen.
9. Open `/event/tech-summit-2026` on mobile — verify sticky bottom CTA respects safe area, ticket seat bars are readable, and submitting an empty required field displays an icon + readable error.
10. Open `/registration/EVT-...` — verify Registration ID copy button (`40x40px`), `.ics` calendar download, and QR PDF ticket download.
