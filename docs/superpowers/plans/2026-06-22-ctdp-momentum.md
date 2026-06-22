# CTDP Momentum Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a local-first CTDP discipline-management web app that can deploy to GitHub Pages.

**Architecture:** Use Vite + React + TypeScript with a reducer-centered protocol core. Store versioned app state in `localStorage`, expose JSON import/export, and render a rich responsive cockpit UI.

**Tech Stack:** Vite, React, TypeScript, Vitest, CSS, GitHub Actions Pages deployment.

---

## File Structure

- `package.json`: npm scripts and dependencies.
- `index.html`, `vite.config.ts`, `tsconfig*.json`: Vite app configuration.
- `.github/workflows/deploy.yml`: GitHub Pages deployment workflow.
- `src/domain/ctdp.ts`: pure CTDP state, events, reducer, import validation, time helpers.
- `src/domain/ctdp.test.ts`: reducer and validation tests.
- `src/storage.ts`: localStorage load/save/export/import helpers.
- `src/App.tsx`: application shell and UI wiring.
- `src/main.tsx`: React entry point.
- `src/styles.css`: responsive rich cockpit styling.
- `README.md`: local development and GitHub Pages deployment notes.

## Task 1: Scaffold Vite React App

**Files:**
- Create: `package.json`
- Create: `index.html`
- Create: `vite.config.ts`
- Create: `tsconfig.json`
- Create: `tsconfig.app.json`
- Create: `tsconfig.node.json`
- Create: `src/main.tsx`
- Create: `src/App.tsx`
- Create: `src/styles.css`

- [ ] **Step 1: Create minimal project files**

Create a Vite React TypeScript app with scripts:

```json
{
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "preview": "vite preview",
    "test": "vitest run"
  },
  "dependencies": {
    "@vitejs/plugin-react": "latest",
    "vite": "latest",
    "typescript": "latest",
    "react": "latest",
    "react-dom": "latest",
    "lucide-react": "latest"
  },
  "devDependencies": {
    "vitest": "latest",
    "@types/react": "latest",
    "@types/react-dom": "latest"
  }
}
```

- [ ] **Step 2: Install dependencies**

Run: `npm install`

- [ ] **Step 3: Verify baseline build**

Run: `npm run build`

Expected: TypeScript compiles and Vite creates `dist/`.

## Task 2: CTDP Domain Core

**Files:**
- Create: `src/domain/ctdp.ts`
- Create: `src/domain/ctdp.test.ts`

- [ ] **Step 1: Write failing reducer tests**

Tests must cover:

```ts
import { describe, expect, it } from 'vitest';
import {
  createInitialState,
  ctdpReducer,
  getAppointmentStatus,
  validateImportedState,
} from './ctdp';

describe('ctdp reducer', () => {
  it('completes setup with default task archetypes', () => {
    const state = createInitialState(1000);
    const next = ctdpReducer(state, {
      type: 'completeSetup',
      sacredSeat: 'Desk lamp on',
      defaultFocusMinutes: 50,
      appointmentDelayMinutes: 15,
    }, 1000);

    expect(next.settings.setupComplete).toBe(true);
    expect(next.settings.sacredSeat).toBe('Desk lamp on');
    expect(next.settings.taskTypes.map((task) => task.id)).toEqual(['assault', 'scout', 'command', 'support']);
  });

  it('schedules a delayed appointment and reports due status', () => {
    const state = createInitialState(1000);
    const scheduled = ctdpReducer(state, { type: 'scheduleAppointment' }, 1000);

    expect(scheduled.appointment?.dueAt).toBe(901000);
    expect(getAppointmentStatus(scheduled, 900000)).toBe('scheduled');
    expect(getAppointmentStatus(scheduled, 901000)).toBe('due');
  });

  it('completes a focus node and rolls small nodes into higher levels', () => {
    const state = {
      ...createInitialState(1000),
      mainChain: { counts: { small: 2, medium: 0, large: 0 }, currentStreak: 2, bestStreak: 2, brokenCount: 0 },
    };

    const next = ctdpReducer(state, { type: 'completeFocus', taskTypeId: 'assault', title: 'Read paper' }, 2000);

    expect(next.mainChain.counts.small).toBe(0);
    expect(next.mainChain.counts.medium).toBe(1);
    expect(next.mainChain.currentStreak).toBe(3);
    expect(next.mainChain.bestStreak).toBe(3);
  });

  it('records an allowed precedent without clearing the chain', () => {
    const state = {
      ...createInitialState(1000),
      mainChain: { counts: { small: 2, medium: 1, large: 0 }, currentStreak: 5, bestStreak: 5, brokenCount: 0 },
    };

    const next = ctdpReducer(state, {
      type: 'decidePrecedent',
      title: 'Drink water without leaving seat',
      decision: 'allowed',
      notes: 'Allowed during focus.',
    }, 2000);

    expect(next.precedents[0].decision).toBe('allowed');
    expect(next.mainChain.currentStreak).toBe(5);
  });

  it('records a violation precedent and clears the active chain', () => {
    const state = {
      ...createInitialState(1000),
      mainChain: { counts: { small: 2, medium: 1, large: 0 }, currentStreak: 5, bestStreak: 5, brokenCount: 0 },
    };

    const next = ctdpReducer(state, {
      type: 'decidePrecedent',
      title: 'Short video scrolling',
      decision: 'violation',
      notes: 'Clears chain.',
    }, 2000);

    expect(next.precedents[0].decision).toBe('violation');
    expect(next.mainChain.counts).toEqual({ small: 0, medium: 0, large: 0 });
    expect(next.mainChain.currentStreak).toBe(0);
    expect(next.mainChain.brokenCount).toBe(1);
  });

  it('rejects malformed imported state', () => {
    expect(validateImportedState({ version: 99 })).toEqual({ ok: false, error: 'Unsupported Momentum data file.' });
  });
});
```

- [ ] **Step 2: Run test to verify RED**

Run: `npm test -- src/domain/ctdp.test.ts`

Expected: FAIL because `src/domain/ctdp.ts` does not exist or exported functions are missing.

- [ ] **Step 3: Implement protocol core**

Implement types, `createInitialState`, `ctdpReducer`, `getAppointmentStatus`, and `validateImportedState`.

- [ ] **Step 4: Run test to verify GREEN**

Run: `npm test -- src/domain/ctdp.test.ts`

Expected: PASS.

## Task 3: Storage and Import/Export

**Files:**
- Create: `src/storage.ts`
- Modify: `src/domain/ctdp.test.ts`

- [ ] **Step 1: Add validation tests for accepted import**

Add a test asserting `validateImportedState(createInitialState(1000))` returns `{ ok: true, state }`.

- [ ] **Step 2: Run test to verify RED if validation is incomplete**

Run: `npm test -- src/domain/ctdp.test.ts`

Expected: FAIL if accepted import is not implemented.

- [ ] **Step 3: Implement storage helper**

Create `loadStoredState`, `saveStoredState`, `downloadState`, and `readImportFile` using browser APIs. Do not test DOM download mechanics in unit tests.

- [ ] **Step 4: Run tests**

Run: `npm test`

Expected: PASS.

## Task 4: Rich Cockpit UI

**Files:**
- Modify: `src/App.tsx`
- Modify: `src/styles.css`
- Modify: `src/main.tsx`

- [ ] **Step 1: Build UI against the reducer**

Implement:

- Setup panel for sacred seat, focus minutes, and appointment delay.
- Main chain panel with live count, visual chain cells, current/best streak.
- Appointment panel with countdown and due state.
- Focus panel with task title, task type selection, start, complete, and violation controls.
- Hierarchical chain panel with small, medium, and large counts.
- Precedent panel with allowed and violation rules.
- History/statistics panel.
- Import/export panel.

- [ ] **Step 2: Add rich but functional styling**

Implement responsive layout, dark/light theme, state badges, animated chain changes, tactile buttons, empty states, and mobile single-column collapse.

- [ ] **Step 3: Run build**

Run: `npm run build`

Expected: PASS.

## Task 5: GitHub Pages Deployment and Docs

**Files:**
- Create: `.github/workflows/deploy.yml`
- Create: `README.md`
- Modify: `vite.config.ts`

- [ ] **Step 1: Configure Vite base**

Use `base: process.env.GITHUB_REPOSITORY ? \`/${process.env.GITHUB_REPOSITORY.split('/')[1]}/\` : './'`.

- [ ] **Step 2: Add Pages workflow**

Use `actions/configure-pages`, `actions/upload-pages-artifact`, and `actions/deploy-pages` after `npm ci` and `npm run build`.

- [ ] **Step 3: Document local and GitHub Pages usage**

README must include local commands, data privacy note, and GitHub Pages setup.

- [ ] **Step 4: Verify final build**

Run: `npm run build`

Expected: PASS.

## Self-Review

- Spec coverage: The plan covers CTDP cockpit, local persistence, import/export, reducer testing, richer UI, responsive behavior, and GitHub Pages deployment.
- Placeholder scan: No placeholder implementation steps remain.
- Type consistency: Planned action names and state fields are defined consistently across tests, reducer, and UI.
