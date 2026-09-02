# Momentum visual iterations

The visual version is independent from the persisted-data schema version. Data migrations remain controlled by `MOMENTUM_STATE_VERSION`.

## 0.6.0 — Next actions · 2026-09-02

- Added a dedicated Todo workspace with Today, Unscheduled, Later, and Completed sections.
- Added editable titles and dates, direct completion, deletion, and one-click focus from every open todo.
- Linked active focus sessions back to their source todo, with an optional complete-todo action when the focus ends.
- Added daily todo summaries and compact completion controls to the check-in calendar.
- Kept six primary header tabs by moving Backup into the command palette.
- Migrated schema v3 data to v4 without dropping focus history, rules, daily logs, or settings.

## 0.5.3 — Stable frame · 2026-08-24

- Prevented the app grid from distributing unused viewport height across the header and active page.
- Kept all six tabs at one shared header height on short, tall, mobile, intermediate, and wide layouts.
- Added a layout regression test for short pages inside tall viewports.

## 0.5.2 — Aligned tabs · 2026-08-20

- Normalized active header icons to a consistent bold-stroke weight instead of uneven filled silhouettes.
- Fixed every mobile tab row at 42px with symmetric vertical centering; desktop tabs remain uniformly 52px.
- Moved the keyboard focus indicator inside each tab so it no longer makes the selected slot appear taller than its neighbors.
- Verified all six active states at both responsive sizes with no document overflow.

## 0.5.1 — Crisp navigation · 2026-08-20

- Replaced full-panel native View Transition snapshots with immediate React tab selection.
- Consolidated the overlapping 300/420/520ms entrances into one 180ms transform-and-opacity animation.
- Added a rapid six-tab switching regression test and verified in Chromium that no intermediate clicks are dropped.

## 0.5.0 — Observatory · 2026-08-20

- Enforced a 30-minute minimum for focus settings and imported active sessions while keeping appointment delays independently capped at 60 minutes.
- Changed narrow-screen header tabs to a complete 3×2 grid and condensed the mobile status rail so no controls sit outside the viewport.
- Replaced the command overlay's Chromium-sensitive backdrop blur with a composited-safe signal glow to prevent residual page blur after closing it.
- Added an accessible command palette and keyboard-first navigation.
- Added an Observatory orbit favicon and complete sharing metadata.
- Added a local-system status rail with live session, record, and storage signals.
- Added calendar heat intensity, a daily completion dial, and richer record sequencing.
- Added live focus telemetry and an eight-character fingerprint for local-data integrity checks.
- Extended the editorial signal field with restrained scan, orbit, pointer-reactive, and scroll-linked layers.
- Added DOM interaction, image compression, storage round-trip, accessibility, and contrast regression suites.
- Canonicalized imported backups so unknown legacy fields, malformed records, and remote image URLs are discarded.
- Kept all animation progressive and compatible with `prefers-reduced-motion`.

## 0.4.0 — Signal Paper · 2026-08-20

- Introduced warm paper texture, editorial display typography, indexed header tabs, and section folios.
- Added native View Transition enhancement for tab switches.
- Added pointer atmosphere, timer orbits, section reveals, and responsive motion fallbacks.

## 0.3.0 — Workspace · 2026-08-19

- Split focus, calendar, rules, music, records, and backup into independent header tabs.
- Added daily check-ins, image attachments, day notes, editable focus-fragment names, and local backup.
- Removed the fixed category system and legacy categorized events.
