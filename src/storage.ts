import { createInitialState, type MomentumState, validateImportedState } from './domain/ctdp';

const STORAGE_KEY = 'momentum.ctdp.state.v4';
const LEGACY_STORAGE_KEYS = [
  'momentum.ctdp.state.v3',
  'momentum.ctdp.state.v2',
  'momentum.ctdp.state.v1',
];

export function loadStoredState(): MomentumState {
  if (typeof window === 'undefined') {
    return createInitialState();
  }

  const raw =
    window.localStorage.getItem(STORAGE_KEY) ??
    LEGACY_STORAGE_KEYS.map((key) => window.localStorage.getItem(key)).find(Boolean);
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

export function saveStoredState(state: MomentumState): string {
  const serialized = serializeCompactState(state);
  const fingerprint = fingerprintText(serialized);

  if (typeof window !== 'undefined') {
    window.localStorage.setItem(STORAGE_KEY, serialized);
    LEGACY_STORAGE_KEYS.forEach((key) => window.localStorage.removeItem(key));
  }

  return fingerprint;
}

export function serializeState(state: MomentumState): string {
  return JSON.stringify(getSerializableState(state), null, 2);
}

export function getStateFingerprint(state: MomentumState): string {
  return fingerprintText(serializeCompactState(state));
}

function getSerializableState(state: MomentumState) {
  const validation = validateImportedState(state);
  return validation.ok ? validation.state : state;
}

function serializeCompactState(state: MomentumState) {
  return JSON.stringify(getSerializableState(state));
}

function fingerprintText(input: string) {
  let hash = 0x811c9dc5;

  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }

  return (hash >>> 0).toString(16).padStart(8, '0').toUpperCase();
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
