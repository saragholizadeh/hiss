// /hiss today: the waiting times of one day. A whole week is too long to wait for news.

import { asStats, row, waitedMs, waitRows, type Stats } from './week'

// Today, and the last day before it when you used Claude.
export type Days = { day: string; today: Stats; before: { day: string; stats: Stats } | null }

// The date on your own clock, like "2026-12-28". A new day starts at your midnight.
export function dayKey(ms: number): string {
  const d = new Date(ms)
  const two = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
}

// Reads the saved days. Is it a new day? Then the saved numbers move to "before", and today starts at 0.
export function asDays(value: unknown, now: number): Days {
  const saved = value as Partial<Days> | undefined
  const day = dayKey(now)
  const before = saved?.before ? { day: String(saved.before.day), stats: asStats(saved.before.stats) } : null
  if (saved?.day === day) return { day, today: asStats(saved.today), before }
  return { day, today: asStats({}), before: saved?.day ? { day: saved.day, stats: asStats(saved.today) } : before }
}

// Is this a lot for one day? 15 minutes for your answers, or half an hour in all. Then the cat is not nice.
export const isLongDay = (s: Stats) => s.answerMs >= 15 * 60_000 || waitedMs(s) >= 30 * 60_000

// Short on purpose: only the times, and how much you did.
export function todayTable({ day, today, before }: Days, now: number): string {
  const isYesterday = before?.day === dayKey(now - 24 * 60 * 60_000)
  return [
    `🐈‍⬛ Hiss today · ${day}`,
    '',
    ...waitRows(today, before?.stats ?? asStats({}), isYesterday ? 'yesterday' : before?.day ?? ''),
    '',
    row('Messages to Claude', today.turns),
    row('File edits by Claude', today.edits),
  ].join('\n')
}
