import { createInitialState, type MomentumState, validateImportedState } from './domain/ctdp';

const STORAGE_KEY = 'momentum.ctdp.state.v1';

export function loadStoredState(): MomentumState {
  if (typeof window === 'undefined') {
    return createInitialState();
  }

  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return createInitialState();
  }

  try {
    const parsed = JSON.parse(raw) as unknown;
    const validation = validateImportedState(parsed);
    return validation.ok ? validation.state : createInitialState();
  } catch {
    return createInitialState();
  }
}

export function saveStoredState(state: MomentumState): void {
  if (typeof window === 'undefined') {
    return;
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function serializeState(state: MomentumState): string {
  return JSON.stringify(state, null, 2);
}

export function downloadState(state: MomentumState): void {
  const blob = new Blob([serializeState(state)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `momentum-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export async function readImportFile(file: File): Promise<MomentumState> {
  const text = await file.text();
  const parsed = JSON.parse(text) as unknown;
  const validation = validateImportedState(parsed);

  if (!validation.ok) {
    throw new Error(validation.error);
  }

  return validation.state;
}
