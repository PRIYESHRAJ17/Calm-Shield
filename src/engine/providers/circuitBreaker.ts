export type CircuitStatus = 'closed' | 'open' | 'half-open';

export interface ModelCircuitSnapshot {
  model: string;
  status: CircuitStatus;
  consecutiveFailures: number;
  openedAt?: number;
  cooldownRemainingMs: number;
}

interface CircuitEntry {
  consecutiveFailures: number;
  openedAt: number | null;
  cooldownMs: number;
  probeInFlight: boolean;
}

const DEFAULT_FAILURE_THRESHOLD = 3;
const DEFAULT_COOLDOWN_MS = 30000;

const circuits = new Map<string, CircuitEntry>();

function getEntry(model: string): CircuitEntry {
  let entry = circuits.get(model);
  if (!entry) {
    entry = { consecutiveFailures: 0, openedAt: null, cooldownMs: DEFAULT_COOLDOWN_MS, probeInFlight: false };
    circuits.set(model, entry);
  }
  return entry;
}

export function canAttemptModel(
  model: string,
  now = Date.now(),
  cooldownMsOverride?: number,
): { allowed: boolean; isProbe: boolean; status: CircuitStatus } {
  const entry = getEntry(model);
  if (entry.openedAt === null) {
    return { allowed: true, isProbe: false, status: 'closed' };
  }
  const effectiveCooldown = cooldownMsOverride ?? entry.cooldownMs;
  const elapsed = now - entry.openedAt;
  if (elapsed < effectiveCooldown) {
    return { allowed: false, isProbe: false, status: 'open' };
  }
  if (entry.probeInFlight) {
    return { allowed: false, isProbe: false, status: 'open' };
  }
  entry.probeInFlight = true;
  return { allowed: true, isProbe: true, status: 'half-open' };
}

export function recordModelSuccess(model: string): void {
  const entry = getEntry(model);
  entry.consecutiveFailures = 0;
  entry.openedAt = null;
  entry.cooldownMs = DEFAULT_COOLDOWN_MS;
  entry.probeInFlight = false;
}

export function recordModelFailure(
  model: string,
  opts?: { hardOpen?: boolean; now?: number; threshold?: number; cooldownMs?: number },
): void {
  const entry = getEntry(model);
  entry.probeInFlight = false;
  const now = opts?.now ?? Date.now();
  const threshold = opts?.threshold ?? DEFAULT_FAILURE_THRESHOLD;
  entry.consecutiveFailures += 1;
  if (opts?.hardOpen || entry.consecutiveFailures >= threshold) {
    entry.openedAt = now;
    entry.cooldownMs = opts?.cooldownMs ?? DEFAULT_COOLDOWN_MS;
  }
}

export function getCircuitSnapshot(
  models: string[],
  now = Date.now(),
  cooldownMsOverride?: number,
): ModelCircuitSnapshot[] {
  return models.map((model) => {
    const entry = getEntry(model);
    if (entry.openedAt === null) {
      return {
        model,
        status: 'closed',
        consecutiveFailures: entry.consecutiveFailures,
        cooldownRemainingMs: 0,
      };
    }
    const effectiveCooldown = cooldownMsOverride ?? entry.cooldownMs;
    const remaining = Math.max(0, effectiveCooldown - (now - entry.openedAt));
    return {
      model,
      status: remaining > 0 ? 'open' : 'half-open',
      consecutiveFailures: entry.consecutiveFailures,
      openedAt: entry.openedAt,
      cooldownRemainingMs: remaining,
    };
  });
}

export function resetCircuitBreakers(): void {
  circuits.clear();
}
