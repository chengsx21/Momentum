# CTDP Momentum Design

## Goal

Build a local-first GitHub Pages web app for personal discipline management based on the first 12 sections of the referenced CTDP protocol. The app should help a single user run daily commitment chains, schedule delayed starts, record precedent decisions, and review history without requiring a backend account.

## Source Interpretation

The source article is protected by Zhihu's anti-bot page, so implementation should use the CTDP concepts the user explicitly referenced and the accessible fragments found during research. The app maps these CTDP ideas into product behavior:

- Sacred seat: a configured physical/context trigger for entering discipline mode.
- Main chain: completed focus nodes, displayed as a visible streak/progression chain.
- Auxiliary chain: a 15-minute delayed appointment that reduces immediate-start pressure.
- Precedent law: every ambiguous exception is converted into a durable rule, either allowed or treated as a violation that clears the active chain.
- Hierarchical chain: small nodes can roll into higher-level nodes, such as 3 `#` nodes becoming 1 `##` node.
- Task units: multiple task archetypes can exist under the same protocol, such as assault, scouting, command, and support work.

The app is not a medical, psychiatric, or productivity-coaching product. It is a personal protocol tracker.

## Product Shape

The first version is a single-page "today cockpit" rather than a long onboarding wizard. It opens directly into execution mode:

- Left rail navigation: today cockpit, chain settings, precedent law, history, import/export.
- Center execution panel: active protocol, sacred seat cue, main chain counter, focus timer, complete/violate controls.
- Auxiliary appointment panel: 15-minute appointment creation, countdown, missed-appointment handling.
- Hierarchical chain panel: count `#`, `##`, and `###` nodes with automatic roll-up.
- Right rail: precedent list, pending precedent decisions, task archetypes, compact recent history.

UI should be richer than a minimal utility. Richness should come from meaningful state, not decorative clutter:

- Live chain visualization with completed, active, reserved, and broken states.
- Timer states for idle, scheduled, focusing, review, completed, and violation pending.
- Animated but restrained transitions for chain updates, timer state changes, and precedent decisions.
- Empty states for first launch and no history.
- Inline error states for invalid settings or malformed import files.
- Dense but readable history and statistics.
- Light/dark mode support if it can be done without bloating implementation.

## Technical Approach

Use Vite, React, TypeScript, and CSS modules or plain CSS. Avoid a backend. Persist all app data in `localStorage` under a versioned schema. Provide JSON export/import for backup and migration.

Use a reducer-centered state model so protocol behavior is testable independently of React components.

GitHub Pages deployment should work from the built static `dist/` output. The repository should include a GitHub Actions workflow that builds and deploys Pages from `main`.

## Core Data Model

The app state should be versioned:

- `settings`: sacred seat, default focus minutes, appointment delay minutes, roll-up ratio, task archetypes, theme.
- `mainChain`: active level counts, current streak, best streak, broken count.
- `appointment`: optional active appointment with start time, due time, status.
- `focusSession`: optional active session with task title, task type, start time, planned minutes, status.
- `precedents`: durable rules with id, title, decision (`allowed` or `violation`), notes, createdAt, updatedAt, usage count.
- `events`: append-only history of appointments, starts, completions, violations, chain clears, and precedent decisions.

## Main Flows

### First Launch

Show a setup panel inside the cockpit:

1. Configure sacred seat cue.
2. Set default focus duration.
3. Confirm 15-minute appointment delay.
4. Add or accept default task archetypes.

After setup, the cockpit becomes usable immediately.

### Appointment Flow

1. User clicks "Schedule 15-minute start".
2. App records the appointment and starts a countdown.
3. When due, the app moves to "appointment due" state and prompts the user to start focus.
4. If the user misses or cancels, the app records an event and presents a precedent decision if the behavior is not already covered.

Browser notifications may be added only as an optional progressive enhancement, not as a core dependency.

### Focus Flow

1. User starts a focus node from immediate start or appointment due.
2. Timer runs locally in the browser.
3. User completes the node, which increments the main chain and applies hierarchical roll-up.
4. User can mark a violation, which opens a precedent decision.

### Precedent Flow

When a behavior is ambiguous:

1. User writes a short behavior label.
2. User chooses "permanently allowed" or "violation clears chain".
3. Allowed rules are added to precedent list.
4. Violation rules clear the active main chain and record a chain-clear event.

The UI must make this feel deliberate. It should not be a casual dismiss button.

### Import/Export Flow

Export downloads the full versioned state as JSON. Import validates schema shape before replacing state. Invalid files show an inline error and do not mutate existing data.

## Testing Strategy

Test the reducer/protocol logic first:

- Initial state and setup completion.
- Appointment scheduling and due/missed states.
- Focus completion increments chain.
- Hierarchical roll-up.
- Precedent allowed decision.
- Violation decision clears chain.
- Import validation rejects malformed data.

Component and browser testing can be lighter for v1, but the built app must be manually verified in desktop and mobile viewport sizes.

## Out Of Scope

- Accounts and cloud sync.
- Multi-device conflict resolution.
- Backend database.
- Social accountability.
- Native mobile app.
- Medical or therapeutic recommendations.
- Full RSIP implementation beyond CTDP first-version hooks.

## Acceptance Criteria

- App can be built with `npm run build`.
- App can be served statically from `dist/`.
- App state survives page reloads.
- User can configure protocol settings, schedule an appointment, start and complete a focus node, record a precedent, clear a chain through violation, and export/import JSON.
- GitHub Pages deployment configuration is present.
- UI is responsive and presents richer operational states without relying on a landing page.
