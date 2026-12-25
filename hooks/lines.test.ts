import { expect, test } from 'claude-code/testing'

import { isTestCommand } from './bet'
import { banks, commandMoment, pickLine, type Attitude } from './lines'

// The placeholders each moment can fill in. Any other one would show up as "{file}" on screen.
const FILLS: Record<string, string[]> = {
  edit: ['{file}'], read: ['{file}'], bash: ['{cmd}'], remove: ['{cmd}'], yesStreak: ['{n}'],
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

test('the same joke does not come twice in a row', () => {
  for (const attitude of ['sassy', 'savage'] as Attitude[]) {
    let last = ''
    for (let i = 0; i < 200; i++) {
      const line = pickLine(attitude, 'thinking')
      if (line === last) throw new Error(`twice in a row: ${line}`)
      last = line
    }
  }
})

test('a command with a $ sign is shown as it is', () => {
  expect(pickLine('chill', 'remove', { cmd: "rm $& $'x'" })).toContain("rm $& $'x'")
})

test('commands get the right joke', () => {
  expect(isTestCommand('node --test login.test.ts')).toBe(true)
  expect(isTestCommand('node server.js')).toBe(false)
  expect(commandMoment('git add . && git commit -m "x" && git push', false)).toBe('push')
  expect(commandMoment('git push', true)).toBe('pushFriday')
  expect(commandMoment('git commit -m "rm old code"', false)).toBe('commit')
  expect(commandMoment('npm install left-pad', false)).toBe('install')
  expect(commandMoment('cd build && rm -rf dist', false)).toBe('remove')
  expect(commandMoment('Remove-Item dist -Recurse', false)).toBe('remove') // Windows
  expect(commandMoment('npm run format', false)).toBe('bash')
})
