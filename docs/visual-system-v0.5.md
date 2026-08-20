# Momentum Visual System 0.5 — Observatory

Date: 2026-08-20
Status: implementation and graphical-browser QA complete.

## Intent

Observatory makes Momentum feel like a personal instrument rather than a generic dashboard. The interface combines editorial hierarchy with developer-tool density: large human headlines carry intent, while small monospaced telemetry reports what the local system is doing.

The implementation borrows principles—not assets—from Anthropic Research, Linear, Raycast, Resend, and modern AI starter interfaces:

- editorial scale and deliberate whitespace;
- restrained structural lines instead of stacks of floating cards;
- dark-tool precision without forcing a permanently dark theme;
- motion attached to state changes and spatial relationships;
- local data presented as an inspectable system.

## Visual layers

### Paper

- Warm neutral background with subtle grid and grain.
- Serif display stack for large intent-setting headlines.
- Sans-serif interface text and monospaced telemetry.
- Light and dark themes share the same semantic hierarchy.

### Signal

- Forest green represents valid state, progress, and saved data.
- Clay orange identifies selection, focus, live telemetry, and transition edges.
- Red is reserved for destructive or broken-chain behavior.
- Small text tokens are held to a minimum 4.5:1 contrast ratio by automated tests.

### Motion

- Pointer-relative atmosphere and focus-field illumination.
- Slow concentric orbits and a transform-only stage scanner.
- Immediate tab selection followed by a single 180ms compositor-only opacity/translate entrance.
- CSS view-timeline reveals where supported.
- All continuous and transition motion is removed under `prefers-reduced-motion: reduce`.

## Interaction model

- Header tabs are the primary information architecture.
- Arrow keys move between focused tabs.
- `Option + 1…6` jumps directly to a tab.
- `Command/Control + K` opens the command palette.
- The command palette supports search, arrow navigation, Enter execution, Escape dismissal, focus trapping, and focus restoration.
- The fixed status rail reports local-write state, focus state, event count, recorded-day count, state fingerprint, and release version.

## Data visualization

- The focus stage reports live time, phase, current chain, and target minutes.
- Calendar cells encode daily activity intensity and eight tick channels.
- The selected day uses a conic completion dial.
- Activity records have stable visual sequence markers.
- Backup and status surfaces expose a deterministic FNV-1a fingerprint of the validated serialized state.
- Backup imports are reconstructed through an explicit schema whitelist; daily photos remain local data URLs.

## Responsive system

| Breakpoint | Behavior |
| --- | --- |
| `>1120px` | Single-row command bar, split focus stage, split calendar. |
| `≤1120px` | Header navigation moves to a second row; calendar editor stacks. |
| `≤980px` | Major workspaces and action decks become single-column. |
| `≤640px` | Compact 3×2 header tabs, 3×2 phase rail, two-column telemetry, constrained command palette. |
| `≤420px` | Minimal command trigger, condensed status rail, simplified calendar detail, single-column tick/photo grids. |

## Verification matrix

| Area | Automated evidence | Browser evidence |
| --- | --- | --- |
| Reducer and event history | Vitest | Setup, start, complete, reload persistence, and shared fragment rename verified |
| Local storage and backup migration | Vitest | Reload preserved the 30-minute setting, event history, daily-log entry, and fingerprint |
| Tabs and keyboard shortcuts | jsdom interaction tests | Six tab routes, Arrow Right, and Option+6 verified |
| Command palette and focus loop | jsdom + axe-core | Search, Enter execution, close, focus return, and post-close rendering verified |
| Daily ticks, notes, image compression/removal | jsdom interaction tests | Representative meal, immersion, workout, gaming, minutes, and note edits verified; upload remains automated-only |
| Music URL lifecycle | jsdom interaction tests | Music tab render verified; URL lifecycle remains automated-only |
| Semantic accessibility | axe-core, excluding jsdom-only color calculation | Dialog, tabs, panels, labeled inputs, pressed states, and status regions inspected |
| Design-token contrast | WCAG contrast regression tests | Light and dark themes visually inspected |
| Desktop/tablet/mobile composition | CSS breakpoint review | 1440×900, 1024×768, and 390×844 inspected with no document overflow or off-screen controls |

Graphical artifacts:

- [desktop focus workspace](qa/observatory-desktop.png)
- [tablet workspace](qa/observatory-tablet.png)
- [mobile 3×2 navigation](qa/observatory-mobile.png)
- [command palette](qa/observatory-command.png)
- [dark theme](qa/observatory-dark.png)

The browser console reported zero warnings or errors. A Chromium compositor regression caused by
the command overlay's backdrop blur was reproduced and fixed; the open → close → screenshot cycle
was repeated after a full refresh with a sharp resulting frame.

Automated snapshot (2026-08-20): 58 tests passed; 86.99% statements, 79.56% branches,
86.85% functions, and 87.95% lines. The Vite production build and full dependency audit also pass.
