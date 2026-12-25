import { expect, test } from 'claude-code/testing'

import { addRoasts, banks, dropRoasts, pickLine, setTold, toldJokes, type Attitude } from './lines'

// The placeholders each moment can fill in. Any other one would show up as "{file}" on screen.
const FILLS: Record<string, string[]> = {
  edit: ['{file}'], read: ['{file}'], remove: ['{cmd}'], yesStreak: ['{n}'],
  betPlaced: ['{bet}'], betWin: ['{bet}', '{score}'], betLose: ['{bet}', '{actual}', '{score}'],
}

test('every joke fits in the bubble, is told once, and has only placeholders that work', () => {
  const problems: string[] = []
  for (const [attitude, bank] of Object.entries(banks)) {
    for (const [moment, lines] of Object.entries(bank)) {
      if (!lines.length) problems.push(`${attitude}.${moment} is empty`)
      if (new Set(lines).size !== lines.length) problems.push(`${attitude}.${moment} has a joke twice`)
      for (const line of lines) {
        if (line.length > 130) problems.push(`too long: ${line}`)
        for (const p of line.match(/\{\w+\}/g) ?? []) if (!FILLS[moment]?.includes(p)) problems.push(`${attitude}.${moment}: ${p}`)
      }
    }
  }
  expect(problems).toEqual([])
})

const DAY = 24 * 60 * 60 * 1000

test('you hear a joke once in 3 days, also in a new session', () => {
  setTold({}, 100 * DAY)
  const jokes = banks.sassy.thinking.map(() => pickLine('sassy', 'thinking'))
  expect(new Set(jokes).size).toBe(banks.sassy.thinking.length)
  expect(pickLine('sassy', 'thinking')).toBe('') // all told: quiet is better than the same joke again

  const saved = toldJokes()
  expect(JSON.stringify(saved)).not.toContain('Claude') // only short codes, no text
  setTold(saved, 102 * DAY)
  expect(pickLine('sassy', 'thinking')).toBe('')
  setTold(saved, 104 * DAY)
  expect(pickLine('sassy', 'thinking')).not.toBe('')
})

test('news always gets a line, but never the same one twice in a row', () => {
  for (const attitude of ['chill', 'sassy', 'savage'] as Attitude[]) {
    let last = ''
    for (let i = 0; i < 100; i++) {
      const line = pickLine(attitude, 'testsFail')
      if (!line || line === last) throw new Error(`${attitude}: "${line}" after "${last}"`)
      last = line
    }
  }
})

test('a roast of your code is told once, and never after the file changed', () => {
  for (const _ of banks.savage.thinking) pickLine('savage', 'thinking') // use up the normal jokes
  addRoasts(['Roast of cart.ts: 9 ifs.', 'Roast of login.ts: 2 TODOs.'])
  dropRoasts('Roast of cart.ts:')
  expect(pickLine('savage', 'thinking')).toBe('Roast of login.ts: 2 TODOs.')
  expect(pickLine('savage', 'thinking')).toBe('')
})

test('a waiting roast is told soon after you send a message, but it never replaces the "done" line', () => {
  setTold({}, 200 * DAY)
  addRoasts(['Roast of cart.ts: 9 ifs. Bring a map.'])
  const isRoast = (line: string) => line.startsWith('Roast of')
  expect(banks.sassy.done.map(() => pickLine('sassy', 'done')).filter(isRoast)).toEqual([])
  expect(banks.sassy.start.slice(5).map(() => pickLine('sassy', 'start')).filter(isRoast).length).toBe(1)
})

test('a command with a $ sign is shown as it is', () => {
  expect(pickLine('chill', 'remove', { cmd: "rm $& $'x'" })).toContain("rm $& $'x'")
})
