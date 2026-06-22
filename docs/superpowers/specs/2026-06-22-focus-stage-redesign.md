# Focus Stage Redesign

## Goal

Reduce cognitive load and make the CTDP app feel more interesting by replacing the dense cockpit grid with a focused stage experience.

## Design Direction

Use a "Focus Stage" structure:

- One dominant central stage for the current CTDP phase.
- A compact top command bar for status, theme, and backup actions.
- Secondary protocol details live in collapsible disclosure panels below the stage.
- The visual metaphor is a ritual console, not a data dashboard.

## Requirements

- Preserve all existing protocol behavior, local storage, import/export, and tests.
- Do not change the versioned state schema.
- First screen should prioritize one primary action based on current state:
  - setup incomplete: enable protocol
  - idle: schedule appointment or start focus
  - appointment scheduled: show countdown and start when due
  - focus active: complete node or mark violation
- Keep advanced information available but collapsed by default:
  - hierarchy counts
  - precedent form and rule list
  - history
  - local data note
- Use fewer colors:
  - one primary accent
  - danger color only for chain-clearing decisions
  - neutral surfaces elsewhere
- Add interest through spatial composition and subtle motion:
  - stage orbit/ring around the timer
  - phase rail
  - active chain path
  - smooth hover/active states
- Mobile must collapse to a single-column stage-first layout.

## Acceptance Criteria

- `npm test` passes.
- `npm run build` passes.
- User can complete setup, schedule appointment, start focus, complete focus, decide precedent, export/import data.
- The default screen no longer shows all modules as equal-weight cards.
