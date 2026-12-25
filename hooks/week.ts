// Your numbers: the cat counts your habits and how long Claude waited. /hiss week shows them per week.

import { tone, type Attitude } from './lines'
import { LONG_BREAK_MS, timeText, type Wait } from './wait'

export type Stats = {
  turns: number // messages you sent to Claude
  approvals: number // permission prompts you approved
  rubberStamps: number // ...of those, approved in under 1.5 seconds
  yesStreaks: number // times you said yes 3 times in a row
  pushbacks: number // times you said no to Claude or asked why
  answerMs: number // time Claude waited for your answer, in milliseconds
  answers: number // ...and how many times
  nextMs: number // time Claude was done and waited for your next message
  nexts: number
  longestMs: number // the longest of these waits
  longBreaks: number // waits so long that they are a break: not in the times above
  calls: number // times the cat called you with a notification
  comebacks: number // ...of those, you were back within 2 minutes
  edits: number // file edits Claude made
  questions: number // /hiss questions you asked the cat
  smartLines: number // explanations the cat gave you
}

export type StatsField = keyof Stats

const FIELDS: StatsField[] = [
  'turns', 'approvals', 'rubberStamps', 'yesStreaks', 'pushbacks', 'answerMs', 'answers', 'nextMs', 'nexts',
  'longestMs', 'longBreaks', 'calls', 'comebacks', 'edits', 'questions', 'smartLines',
]

export function asStats(value: unknown): Stats {
  const v = (value ?? {}) as Partial<Record<StatsField, unknown>>
  const out = {} as Stats
  for (const f of FIELDS) out[f] = Number(v[f] ?? 0)
  return out
}

// Adds one wait to your numbers.
export function addWait(s: Stats, kind: Wait['kind'], ms: number): Stats {
  if (ms > LONG_BREAK_MS) return { ...s, longBreaks: s.longBreaks + 1 }
  const out = { ...s, longestMs: Math.max(s.longestMs, ms) }
  if (kind === 'answer') return { ...out, answerMs: s.answerMs + ms, answers: s.answers + 1 }
  return { ...out, nextMs: s.nextMs + ms, nexts: s.nexts + 1 }
}

export const waitedMs = (s: Stats) => s.answerMs + s.nextMs
const waitText = (ms: number, times: number) =>
  times ? `${timeText(ms)} (${times}x, about ${timeText(ms / times)} each)` : '0s'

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

// One line of a table in the chat.
export const row = (label: string, value: string | number) => `  ${label.padEnd(28)}${value}`

// The waiting times. "before" is the week or day before, so you see if you get better.
export function waitRows(s: Stats, before: Stats, beforeName: string): string[] {
  const compare = waitedMs(before) ? ` (${beforeName}: ${timeText(waitedMs(before))})` : ''
  return [
    row('Claude waited for you', `${timeText(waitedMs(s))}${compare}`),
    row('  for your answer', waitText(s.answerMs, s.answers)),
    row('  for your next message', waitText(s.nextMs, s.nexts)),
    row('  longest wait', timeText(s.longestMs)),
    row('Breaks (30+ min)', `${s.longBreaks}${s.longBreaks ? ' (not in the waiting time)' : ''}`),
  ]
}

// The numbers as a small table for the chat.
export function weekTable(key: string, s: Stats, before: Stats): string {
  const fast = s.approvals ? ` (${s.rubberStamps} in under 1.5s)` : ''
  return [
    `🐈‍⬛ Hiss weekly report · ${key}`,
    '',
    ...waitRows(s, before, 'week before'),
    '',
    row('Messages to Claude', s.turns),
    row('Changes you approved', `${s.approvals}${fast}`),
    row('Yes-streaks', s.yesStreaks),
    row('Times you pushed back', s.pushbacks),
    row('Times I called you', `${s.calls}${s.calls ? ` (back in 2 min: ${s.comebacks})` : ''}`),
    row('File edits by Claude', s.edits),
    row('Questions to the cat', s.questions),
    row('Things the cat explained', s.smartLines),
  ].join('\n')
}

// A verdict without AI, used when smart lines are off or Haiku doesn't answer.
export function plainVerdict(s: Stats): string {
  if (s.turns === 0) return 'Nothing happened this week. Either you rested, or you used another AI. I hope you rested.'
  if (s.calls >= 3 && s.comebacks / s.calls >= 0.5) return `I called you ${s.calls} times and you came back fast ${s.comebacks} times. Good human. The training works.`
  if (s.answerMs >= 60 * 60_000) return `Claude needed an answer and waited ${timeText(s.answerMs)} for it. That was the fast part of your team, standing still.`
  const stampRate = s.approvals ? s.rubberStamps / s.approvals : 0
  if (stampRate > 0.5) return 'More than half your approvals took under 1.5 seconds. That is not reviewing, that is a reflex.'
  if (s.pushbacks >= s.yesStreaks && s.pushbacks > 0) return 'You pushed back more than you rubber-stamped. Proud of you. Do not tell anyone I said that.'
  return 'An ok week. Read one more diff next week, and I will stop judging you. (I will not.)'
}

export function weekSystem(attitude: Attitude): string {
  return [
    'You are Hiss, a cheeky pixel cat that watches a developer work with an AI coding assistant.',
    'You get the numbers of their week. Write a short verdict: what they did well, and ONE concrete thing to do better next week.',
    'The waiting time matters most: they use you to see where their time goes.',
    'Waiting for the next message is not all lost time: they also read and test then.',
    'Use the real numbers. Simple English, short sentences (English is not their first language).',
    `Tone: ${tone[attitude]}`,
    'At most 3 sentences. No markdown, no lists, no emojis.',
  ].join('\n')
}

export function weekPrompt(s: Stats): string {
  // Haiku gets "1h 05m", not 3900000.
  const value = (k: string, v: number) => (k.endsWith('Ms') ? timeText(v) : String(v))
  return Object.entries(s).map(([k, v]) => `${k.replace(/Ms$/, 'Time')}: ${value(k, v)}`).join('\n') +
    '\n\n(answerTime = Claude was blocked and waited for their answer, "answers" times; nextTime = Claude was done and waited for ' +
    'their next message, "nexts" times; longBreaks = breaks over 30 minutes, not in these times; ' +
    'rubberStamps = approvals given in under 1.5 seconds; yesStreaks = 3 yeses in a row without own input; ' +
    'calls = times the cat called them back to work; comebacks = they were back within 2 minutes, which is a real win.)'
}
