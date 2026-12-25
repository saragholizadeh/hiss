// How long Claude waited for you. Small waits feel like nothing, but together they can be hours.

// 'answer' = Claude can't go on without you. 'next' = Claude is done and waits for your next message.
export type Wait = { kind: 'answer' | 'next'; since: number; isPrompt: boolean }

// Longer than this is lunch, a meeting or the night: a break, not waiting.
export const LONG_BREAK_MS = 30 * 60_000

// Claude starts to wait. If it was waiting already, the first start time stays.
// "ended" is the old wait, when it stops because Claude now needs an answer.
export function startWait(old: Wait | null, kind: Wait['kind'], now: number, isPrompt = false): { wait: Wait; ended: Wait | null } {
  if (old && (old.kind === kind || kind === 'next')) return { wait: { ...old, isPrompt: old.isPrompt || isPrompt }, ended: null }
  return { wait: { kind, since: now, isPrompt }, ended: old }
}

// 45s, 12m, 1h 05m
export function timeText(ms: number): string {
  const seconds = Math.round(ms / 1000)
  if (seconds < 60) return `${seconds}s`
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes}m`
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`
}
