import { expect, test } from 'claude-code/testing'

import { asDays, dayKey, todayTable } from './today'

const MINUTE = 60_000
// Local time on purpose: a day starts at midnight on your clock.
const MONDAY = new Date(2026, 11, 28, 9).getTime()

test('a new day starts at your midnight', () => {
  expect(dayKey(new Date(2026, 11, 28, 23, 59).getTime())).toBe('2026-12-28')
  expect(dayKey(new Date(2026, 11, 29, 0, 1).getTime())).toBe('2026-12-29')
})

test('after a weekend: today is 0, and the last day is shown with its date', () => {
  const saved = {
    day: '2026-12-25',
    today: { turns: 3, nextMs: 20 * MINUTE, nexts: 2 },
    before: { day: '2026-12-24', stats: { nextMs: 90 * MINUTE } },
  }
  const days = asDays(saved, MONDAY)
  expect(days.day).toBe('2026-12-28')
  expect(days.today.turns).toBe(0)
  const table = todayTable(days, MONDAY)
  expect(table).toMatch(/Claude waited for you\s+0s \(2026-12-25: 20m\)/)
  expect(table).not.toContain('yesterday') // Friday is not yesterday
})

test('nothing saved, or something broken: start at 0', () => {
  for (const saved of [undefined, null, 'broken', {}]) {
    const days = asDays(saved, MONDAY)
    expect([days.day, days.today.turns, days.before]).toEqual(['2026-12-28', 0, null])
  }
})
