// The weekly summary: the cat counts your habits per week and reports them with /hiss week.

import { tone, type Attitude } from './lines'

export type WeekStats = {
  turns: number // messages you sent to Claude
  approvals: number // permission prompts you approved
  rubberStamps: number // ...of those, approved in under 1.5 seconds
  yesStreaks: number // times you said yes 3 times in a row
  pushbacks: number // times you said no to Claude or asked why
  breaks: number // breaks longer than 10 minutes
  calls: number // times the cat called you with a notification
  comebacks: number // ...of those, you were back within 2 minutes
  edits: number // file edits Claude made
  betsWon: number
  betsTotal: number
  questions: number // /hiss questions you asked the cat
  smartLines: number // explanations the cat gave you
}

export type WeekField = keyof WeekStats

const FIELDS: WeekField[] = [
  'turns', 'approvals', 'rubberStamps', 'yesStreaks', 'pushbacks', 'breaks', 'calls', 'comebacks',
  'edits', 'betsWon', 'betsTotal', 'questions', 'smartLines',
]

export function asWeek(value: unknown): WeekStats {
  const v = (value ?? {}) as Partial<Record<WeekField, unknown>>
  const out = {} as WeekStats
  for (const f of FIELDS) out[f] = Number(v[f] ?? 0)
  return out
}

const DAY_MS = 24 * 60 * 60 * 1000

// The ISO week a time falls in, like "2026-W50". Weeks start on Monday.
export function weekKey(ms: number): string {
  const d = new Date(ms)
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
  const day = t.getUTCDay() || 7
  t.setUTCDate(t.getUTCDate() + 4 - day) // the Thursday of this week decides the year
  const yearStart = Date.UTC(t.getUTCFullYear(), 0, 1)
  const week = Math.ceil(((t.getTime() - yearStart) / DAY_MS + 1) / 7)
  return `${t.getUTCFullYear()}-W${String(week).padStart(2, '0')}`
}

export const lastWeekKey = (ms: number) => weekKey(ms - 7 * DAY_MS)

// The numbers as a small table for the chat.
export function weekTable(key: string, s: WeekStats): string {
  const row = (label: string, value: string) => `  ${label.padEnd(28)}${value}`
  const fast = s.approvals ? ` (${s.rubberStamps} in under 1.5s)` : ''
  return [
    `🐈‍⬛ Hiss weekly report · ${key}`,
    '',
    row('Messages to Claude', String(s.turns)),
    row('Changes you approved', `${s.approvals}${fast}`),
    row('Yes-streaks', String(s.yesStreaks)),
    row('Times you pushed back', String(s.pushbacks)),
    row('Breaks (10+ min)', String(s.breaks)),
    row('Times I called you', `${s.calls}${s.calls ? ` (back in 2 min: ${s.comebacks})` : ''}`),
    row('File edits by Claude', String(s.edits)),
    row('Bets won', `${s.betsWon} / ${s.betsTotal}`),
    row('Questions to the cat', String(s.questions)),
    row('Things the cat explained', String(s.smartLines)),
  ].join('\n')
}

// A verdict without AI, used when smart lines are off or Haiku doesn't answer.
export function plainVerdict(s: WeekStats): string {
  if (s.turns === 0) return 'Nothing happened this week. Either you rested, or you used another AI. I hope you rested.'
  if (s.calls >= 3 && s.comebacks / s.calls >= 0.5) return `I called you ${s.calls} times and you came back fast ${s.comebacks} times. Good human. The training works.`
  const stampRate = s.approvals ? s.rubberStamps / s.approvals : 0
  if (stampRate > 0.5) return 'More than half your approvals took under 1.5 seconds. That is not reviewing, that is a reflex.'
  if (s.pushbacks >= s.yesStreaks && s.pushbacks > 0) return 'You pushed back more than you rubber-stamped. Proud of you. Do not tell anyone I said that.'
  if (s.betsTotal >= 3 && s.betsWon / s.betsTotal >= 0.5) return 'You won half your bets. You actually know your codebase. Suspicious.'
  return 'An ok week. Read one more diff next week, and I will stop judging you. (I will not.)'
}

export function weekSystem(attitude: Attitude): string {
  return [
    'You are Hiss, a cheeky pixel cat that watches a developer work with an AI coding assistant.',
    'You get the numbers of their week. Write a short verdict: what they did well, and ONE concrete thing to do better next week.',
    'Use the real numbers. Simple English, short sentences (English is not their first language).',
    `Tone: ${tone[attitude]}`,
    'At most 3 sentences. No markdown, no lists, no emojis.',
  ].join('\n')
}

export function weekPrompt(s: WeekStats): string {
  return Object.entries(s).map(([k, v]) => `${k}: ${v}`).join('\n') +
    '\n\n(rubberStamps = approvals given in under 1.5 seconds; yesStreaks = 3 yeses in a row without own input; ' +
    'calls = times the cat called them back to work; comebacks = they were back within 2 minutes, which is a real win.)'
}
