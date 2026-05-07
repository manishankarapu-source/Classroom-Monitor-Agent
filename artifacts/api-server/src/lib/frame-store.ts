type FrameEntry = {
  buffer: Buffer;
  pushedAt: Date;
};

const store = new Map<number, FrameEntry>();

const MAX_AGE_MS = 60_000; // frames older than 60s are considered stale

export function pushFrame(cameraId: number, buffer: Buffer) {
  store.set(cameraId, { buffer, pushedAt: new Date() });
}

export function getFrame(cameraId: number): FrameEntry | null {
  const entry = store.get(cameraId);
  if (!entry) return null;
  if (Date.now() - entry.pushedAt.getTime() > MAX_AGE_MS) return null;
  return entry;
}

export function getAgentStatus(cameraId: number): {
  connected: boolean;
  pushedAt: string | null;
  ageSeconds: number | null;
} {
  const entry = store.get(cameraId);
  if (!entry) return { connected: false, pushedAt: null, ageSeconds: null };
  const age = Math.round((Date.now() - entry.pushedAt.getTime()) / 1000);
  return {
    connected: age < 30,
    pushedAt: entry.pushedAt.toISOString(),
    ageSeconds: age,
  };
}
