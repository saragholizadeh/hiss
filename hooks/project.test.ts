import { expect, test } from 'claude-code/testing'

import { parseProject } from './project'

// How a command looks when a person types it.
const TYPED = { origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 100 } } as const

const ANSWER = JSON.stringify({
  about: 'A shop for plants, built with React.',
  lines: { hello: ['The plants missed you.'], edit: ['{file} needs water.', 'Bad {cmd} line', '{file} had one job. So did you.'], done: 'not a list' },
})

test('keeps good lines and drops bad ones', async () => {
  const p = parseProject('```json\n' + ANSWER + '\n```', 'sassy')
  expect(p?.lines.edit).toEqual(['{file} needs water.'])
  expect(p?.lines.done).toBe(undefined)
  expect(parseProject('sorry, no', 'sassy')).toBe(null)
})

test('learn reads only the basic files, saves, and forget removes', async ($, on) => {
  const read: string[] = []
  const prompts: string[] = []
  const saved = new Map<string, unknown>()
  const file = (name: string) => ({ name, kind: 'file' as const, size: 10, mtimeMs: 0, isLink: false })

  on('session.root', () => ({ value: '/shop' }))
  on('session.messages', () => ({ value: [] }))
  on('session.redact', (_, e) => ({ value: e.text }))
  on('clock.now', () => ({ value: 1_000_000 }))
  on('fs.list', () => ({ value: [file('README.md'), file('.env'), file('secret.ts')] }))
  on('fs.read', (_, e) => {
    read.push(e.path.split('/').pop() ?? '')
    return { value: 'A plant shop' }
  })
  on('store.get', (_, e) => ({ value: saved.get(e.key) }))
  on('store.set', (_, e) => {
    saved.set(e.key, e.value)
    return { value: undefined }
  })
  on('store.delete', (_, e) => {
    saved.delete(e.key)
    return { value: undefined }
  })
  on('model.complete', (_, e) => {
    prompts.push(e.prompt)
    return { value: { isAnswered: true, text: ANSWER } as never }
  })

  const learned = await $.command.run({ command: 'hiss', args: 'learn', ...TYPED })
  expect(learned.text).toContain('A shop for plants')
  expect(read).toEqual(['README.md'])
  expect(prompts[0]).not.toContain('.env')
  expect(saved.has('project:/shop')).toBe(true)

  // A question now carries the project summary.
  await $.command.run({ command: 'hiss', args: 'what is this?', ...TYPED })
  expect(prompts[1]).toContain('A shop for plants')

  await $.command.run({ command: 'hiss', args: 'forget', ...TYPED })
  expect(saved.has('project:/shop')).toBe(false)
})
