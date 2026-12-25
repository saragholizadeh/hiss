// The "leave and come back" story: reminders, calls, and what must stay quiet.

import type { On } from 'claude-code'
import { expect, mock, test, type Engine } from 'claude-code/testing'

import { banks } from './lines'
import { isQuestion, recapText, savedWork, shortAsk } from './recap'
import { cleanLine } from './smart'

const START = Date.UTC(2026, 11, 28, 9)
const SECOND = 1_000
const MINUTE = 60 * SECOND

// A pretend computer: a clock, a store, a window that can be in front or in the back, and notifications.
function computer(on: On, options: { notify?: 'sent' | 'no-channel' | 'no-surface' | 'disabled'; platform?: string; programError?: string; aiReply?: string; saved?: Record<string, unknown>; surfaces?: ('terminal' | 'desktop')[] } = {}) {
  const pc = {
    clock: mock.clock(on, { now: START }),
    focus: 'focused',
    draft: '',
    notes: [] as string[], // notifications sent by Claude Code
    programs: [] as string[][], // programs started
    aiCalls: 0,
    isToolOk: true,
    saved: new Map(Object.entries(options.saved ?? {})), // what the cat keeps on disk
  }
  on('store.get', (_, e) => ({ value: pc.saved.get(e.key) }))
  on('store.set', (_, e) => {
    pc.saved.set(e.key, e.value)
    return { value: undefined }
  })
  on('session.root', () => ({ value: '/shop' }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.surfaces', () => ({ value: options.surfaces ?? ['terminal'] }))
  on('session.redact', (_, e) => ({ value: e.text.replace(/sk-\w+/g, '[hidden]') }))
  on('session.info', () => ({ value: { platform: options.platform ?? 'linux' } as never }))
  on('session.state', (_, e) => ({ status: e.status }))
  on('command.register', () => ({ value: { command: 'hiss' } }))
  on('state.get', { plugin: 'engine', key: 'focus' }, () => ({ value: { value: pc.focus as 'focused', version: 1 } }))
  on('prompt.read', () => ({ value: { text: pc.draft, cursor: 0 } }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('tool.call', () => (pc.isToolOk ? { result: {} } : { result: {}, isError: true }) as never)
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('ui.notify', (_, e) => {
    if (options.notify && options.notify !== 'sent') return { value: { isSent: false, reason: options.notify } }
    pc.notes.push(e.text)
    return { value: { isSent: true, channel: 'kitty' } }
  })
  on('process.run', (_, e) => {
    pc.programs.push([...e.argv])
    return { value: { exitCode: options.programError ? 1 : 0, stdout: '', stderr: options.programError ?? '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  on('model.complete', () => {
    pc.aiCalls += 1
    return { value: (options.aiReply ? { isAnswered: true, text: options.aiReply } : { isAnswered: false, reason: 'empty-reply' }) as never }
  })
  return pc
}

const open = ($: Engine) => $.session.start({ cwd: '/shop', surface: 'terminal', isInteractive: true })

const ask = ($: Engine, text: string, kind: 'composer' | 'task-notification' | 'unclassified' = 'composer') =>
  $.prompt.submit({ text, wait: false, origin: { kind } })

const edit = ($: Engine, file: string) =>
  $.tool.call({ tool: 'Edit', file_path: `/shop/src/${file}`, old_string: 'a', new_string: 'b' })

async function finish($: Engine, durationMs = 5 * SECOND, agentId?: string, answer = 'ok') {
  await $.turn.complete({ answer, durationMs, isAborted: false, turnId: 't', reason: 'answer', ...(agentId ? { agentId } : {}) })
  if (!agentId) await $.session.state({ status: 'idle' })
}

// The cat checks the window every 5 seconds.
async function moveWindow(pc: ReturnType<typeof computer>, to: 'focused' | 'blurred') {
  pc.focus = to
  await pc.clock.advance(5 * SECOND)
}

// What the cat says right now.
async function bubble($: Engine, surface: 'terminal' | 'desktop' | 'vscode' = 'terminal') {
  const ui = await $.ui.mount({
    plugin: 'hiss', component: 'AbovePrompt', surface,
    props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, bodyColumns: 100, scroll: { offset: 0, bodyRows: 10 }, view: {} },
  } as never)
  const text = (await ui.findAll({ type: 'Text' })).map(t => t.text).join('\n')
  await ui.unmount()
  return text
}

const report = async ($: Engine) =>
  (await $.command.run({ command: 'hiss', args: 'week', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 100 } })).text ?? ''

test('the reminder says what you asked, what changed, and one next step', () => {
  const work = { asked: 'fix the login bug', files: ['/a/login.ts', '/a/auth.ts', '/a/db.ts'], status: 'done' as const }
  expect(recapText(work)).toBe('You asked: "fix the login bug". Claude changed login.ts, auth.ts and 1 more. Next: read login.ts.')
  expect(recapText({ ...work, tests: 'fail' })).toContain('Next: ask Claude why the tests fail.')
  expect(recapText({ ...work, status: 'waiting' })).toContain('Claude needs your answer now.')
  expect(recapText({ asked: 'why is it slow?', files: [], status: 'done' })).toBe('You asked: "why is it slow?". Next: read Claude\'s answer.')
})

test('a long message is cut between two words, and an old place is forgotten', () => {
  const short = shortAsk('please fix the login bug that happens when the session is expired and the user comes back\nmore text')
  expect(short.length < 75).toBe(true)
  expect(short).toMatch(/ \w+…$/)
  const saved = { asked: 'fix it', files: [], status: 'working', at: START }
  expect(savedWork(saved, START + MINUTE)?.status).toBe('stopped')
  expect(savedWork(saved, START + 8 * 24 * 60 * MINUTE)).toBe(null)
  expect(savedWork('broken', START)).toBe(null)
})

test('a dot in a file name does not end a sentence', () => {
  expect(cleanLine('Claude changed login.ts today. This second sentence is too long to fit.', 40)).toBe('Claude changed login.ts today.')
})

test('quotes around the whole answer go away, quotes around a word stay', () => {
  expect(cleanLine('"This is a loop."')).toBe('This is a loop.')
  expect(cleanLine('`find` skips `.git`')).toBe('`find` skips `.git`')
})

test('other window: one call, no private text in it, and a reminder when you are back', async ($, on) => {
  const pc = computer(on)
  await open($)
  await ask($, 'fix the secret client bug')
  await $.session.state({ status: 'busy' })
  await moveWindow(pc, 'blurred')
  await edit($, 'login.ts')
  await pc.clock.advance(90 * SECOND)
  await finish($)

  expect(pc.notes.length).toBe(1)
  expect(pc.notes[0]).toMatch(/^Claude is done\. \w/) // the fact first, then a joke
  expect(pc.notes[0]).not.toContain('secret client')

  // More work ends while you are away: still only one call.
  await finish($)
  await pc.clock.advance(MINUTE)
  expect(pc.notes.length).toBe(1)

  await moveWindow(pc, 'focused')
  const text = await bubble($)
  expect(text).toContain('You asked: "fix the secret client bug". Claude changed login.ts. Next: read login.ts.')
  expect(await report($)).toMatch(/Times I called you\s+1 \(back in 2 min: 1\)/)

  // You came back, so the next time it can call again.
  await ask($, 'now fix the footer')
  await moveWindow(pc, 'blurred')
  await finish($)
  expect(pc.notes.length).toBe(2)
})

test('Claude is done and the window is in front: it calls after 2 minutes, and typing means you are here', async ($, on) => {
  const pc = computer(on)
  await open($)
  await ask($, 'fix the footer')
  await finish($)
  await pc.clock.advance(110 * SECOND)
  expect(pc.notes).toEqual([])
  await pc.clock.advance(15 * SECOND)
  expect(pc.notes.length).toBe(1)
  expect(pc.notes[0]).toMatch(/^Claude is done\. \w/)

  await ask($, 'now the header')
  await finish($)
  await pc.clock.advance(MINUTE)
  pc.draft = 'and now'
  await pc.clock.advance(2 * MINUTE)
  expect(pc.notes.length).toBe(1) // you typed: no new call
  await pc.clock.advance(70 * SECOND)
  expect(pc.notes.length).toBe(2) // nothing new for 2 minutes: you drifted off
})

test('everything Claude needs from you: it calls after 30 seconds', async ($, on) => {
  const pc = computer(on)
  await open($)
  await ask($, 'fix the footer')
  const inputs = ['permission prompt', 'input needed', 'sandbox request', 'goal proposal', 'worker request'] as const
  for (const [i, waitingFor] of inputs.entries()) {
    await $.session.state({ status: 'busy' }) // you answered the last one
    await $.session.state({ status: 'waiting', waitingFor })
    await pc.clock.advance(25 * SECOND)
    if (pc.notes.length !== i) throw new Error(`too early: ${waitingFor}`)
    await pc.clock.advance(10 * SECOND)
    if (pc.notes.length !== i + 1) throw new Error(`no call: ${waitingFor}`)
    expect(pc.notes[i]).toMatch(/^Claude needs your answer\. \w/)
  }
})

test('a question in normal text: it calls after 30 seconds and says that Claude needs you', async ($, on) => {
  const pc = computer(on)
  await open($)
  await ask($, 'fix the footer')
  await finish($, 5 * SECOND, undefined, 'Which color do you want?\n- red\n- blue')
  const shown = (await bubble($)).replace(/\s+/g, ' ')
  expect(banks.sassy.question.some(joke => shown.includes(joke))).toBe(true)
  await pc.clock.advance(35 * SECOND)
  expect(pc.notes.length).toBe(1)
  expect(pc.notes[0]).toMatch(/^Claude needs your answer\. \w/)
  expect(await bubble($)).toContain('Claude asked you something. Next: answer it.')
})

test('the cat knows a question from a normal answer', () => {
  const yes = ['Which one?', 'Which one?\n- red\n- blue', 'Pick one?\n\n1. red\n2. blue', '**Want me to push it?**', 'Two things:\n- Red?\n- Big?', 'کدوم؟']
  const no = ['', 'Done.', 'Why did it fail? Because of a typo.', 'I changed:\n- login.ts\n- auth.ts']
  expect(yes.filter(text => !isQuestion(text))).toEqual([])
  expect(no.filter(text => isQuestion(text))).toEqual([])
})

test('a short look at another window shows no reminder', async ($, on) => {
  const pc = computer(on)
  await open($)
  await ask($, 'fix the footer')
  await moveWindow(pc, 'blurred')
  await pc.clock.advance(20 * SECOND)
  await moveWindow(pc, 'focused')
  expect(await bubble($)).not.toContain('You asked')
})

test('Claude needs an answer: it calls after 30 seconds, and your answer stops the call', async ($, on) => {
  const pc = computer(on)
  await open($)
  await ask($, 'fix the footer')
  await $.session.state({ status: 'busy' })

  // You answer after 20 seconds: no call.
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' })
  await pc.clock.advance(20 * SECOND)
  await $.session.state({ status: 'busy' })
  await pc.clock.advance(2 * MINUTE)
  expect(pc.notes).toEqual([])

  // A menu you opened yourself is not a question.
  await $.session.state({ status: 'waiting', waitingFor: 'dialog open' })
  await pc.clock.advance(2 * MINUTE)
  expect(pc.notes).toEqual([])

  await $.session.state({ status: 'busy' })
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' })
  await pc.clock.advance(35 * SECOND)
  expect(pc.notes[0]).toMatch(/^Claude needs your answer\. \w/)
  expect(await bubble($)).toContain('Claude needs your answer now.')
})

test('call switched off: silence', { options: { call: false } }, async ($, on) => {
  const pc = computer(on)
  await open($)
  await ask($, 'fix the footer')
  await moveWindow(pc, 'blurred')
  await finish($)
  await pc.clock.advance(10 * MINUTE)
  expect([pc.notes.length, pc.programs.length]).toEqual([0, 0])
})

test('a terminal without notifications uses the Linux desktop', async ($, on) => {
  const pc = computer(on, { notify: 'no-channel' })
  await open($)
  await ask($, 'fix the footer')
  await moveWindow(pc, 'blurred')
  await finish($)
  expect(pc.programs.length).toBe(1)
  expect(pc.programs[0]?.slice(0, 3)).toEqual(['notify-send', '--app-name=Hiss', 'Hiss'])
  expect(pc.programs[0]?.[3]).toContain('Claude is done.')
})

test('Windows app: it uses a Windows notification, without private text', async ($, on) => {
  const pc = computer(on, { notify: 'no-surface', platform: 'windows', surfaces: ['desktop'] })
  await open($)
  await ask($, 'fix the secret client bug')
  await finish($)
  await pc.clock.advance(125 * SECOND)
  expect(pc.programs.length).toBe(1)
  expect(pc.programs[0]?.[0]).toBe('powershell')
  const script = pc.programs[0]?.at(-1) ?? ''
  expect(script).toContain('<text>Hiss</text><text>Claude is done.')
  expect(script).not.toContain('secret client')
  expect(script).not.toContain('"') // a " could end the command too early
})

test('/hiss test sends a notification now, or says why it can not', async ($, on) => {
  const pc = computer(on, { notify: 'no-surface', platform: 'windows', programError: 'Access is denied' })
  await open($)
  const run = await $.command.run({ command: 'hiss', args: 'test', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 100 } })
  expect(pc.programs.length).toBe(1)
  expect(run.text).toContain('Access is denied')
})

test('notifications turned off in Claude Code are respected', async ($, on) => {
  const pc = computer(on, { notify: 'disabled' })
  await open($)
  await ask($, 'fix the footer')
  await moveWindow(pc, 'blurred')
  await finish($)
  expect(pc.programs).toEqual([])
  expect(await report($)).toMatch(/Times I called you\s+0/)
})

test('helper agents, background messages and "yes" do not move your place', async ($, on) => {
  const pc = computer(on)
  await open($)
  await ask($, 'fix the footer')
  await edit($, 'footer.css')
  await moveWindow(pc, 'blurred')
  await finish($, 5 * SECOND, 'helper-1')
  expect(pc.notes).toEqual([]) // only a helper is done

  await ask($, 'background job finished', 'task-notification')
  await ask($, 'yes')
  await finish($)
  expect(await bubble($)).toContain('You asked: "fix the footer". Claude changed footer.css.')
})

test('a change that failed is not in the reminder, and new changes reset the test result', async ($, on) => {
  const pc = computer(on)
  await open($)
  await ask($, 'fix the footer')
  pc.isToolOk = false
  await edit($, 'broken.ts')
  await $.tool.call({ tool: 'Bash', command: 'npm test' })
  await finish($, 2 * MINUTE)
  const failed = await bubble($)
  expect(failed).not.toContain('broken.ts')
  expect(failed).toContain('Tests fail.')

  pc.isToolOk = true
  await ask($, 'continue')
  await edit($, 'footer.css')
  await finish($, 2 * MINUTE)
  const fixed = await bubble($)
  expect(fixed).toContain('Claude changed footer.css. Next: read footer.css.')
  expect(fixed).not.toContain('Tests')
})

test('a bet result stays visible next to the reminder', async ($, on) => {
  const pc = computer(on)
  await open($)
  await ask($, 'fix the footer #bet footer')
  await moveWindow(pc, 'blurred')
  await edit($, 'footer.css')
  await finish($)
  const text = await bubble($)
  expect(text).toContain('You asked: "fix the footer".')
  expect(text).toContain('Record: 1/1')
})

const hiss = async ($: Engine, args: string) =>
  (await $.command.run({ command: 'hiss', args, origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 100 } })).text ?? ''
const shell = ($: Engine, command: string) => $.tool.call({ tool: 'Bash', command, description: 'test' })
const says = async ($: Engine) => (await bubble($)).replace(/\s+/g, ' ')

test('desktop app: a hidden note in your message is not your words', async ($, on) => {
  computer(on)
  await open($)
  const note = '<system-reminder>\nToday is Friday.\n</system-reminder>\n'
  await ask($, `${note}fix the footer`, 'unclassified')
  await finish($)
  expect(await hiss($, 'where')).toContain('You asked: "fix the footer".')
  await ask($, note, 'unclassified') // only a note: your place stays
  expect(await hiss($, 'where')).toContain('You asked: "fix the footer".')
})

test('a command that only reads gets a joke, a command that changes something gets an explanation', async ($, on) => {
  const pc = computer(on, { aiReply: 'You get one more package. Check who made it.' })
  await open($)
  await ask($, 'check the form')
  await pc.clock.advance(15 * SECOND)
  await shell($, "grep -rn 'footer' src | head -5")
  await pc.clock.advance(5 * SECOND)
  expect(pc.aiCalls).toBe(0)
  const text = await says($)
  expect(banks.sassy.look.some(joke => text.includes(joke))).toBe(true)

  await pc.clock.advance(20 * SECOND)
  await shell($, 'npm install zod')
  await pc.clock.advance(5 * SECOND)
  expect(pc.aiCalls).toBe(1)
  expect(await says($)).toContain('About this command: You get one more package. Check who made it.')
})

test('files in a temp folder are not your project', async ($, on) => {
  const pc = computer(on, { aiReply: 'Something.' })
  await open($)
  await ask($, 'fix the footer')
  await $.tool.call({ tool: 'Write', file_path: 'C:\\Users\\me\\AppData\\Local\\Temp\\claude\\try.ts', content: 'x'.repeat(100) })
  await pc.clock.advance(5 * SECOND)
  await finish($)
  expect(pc.aiCalls).toBe(0)
  expect(await hiss($, 'where')).not.toContain('try.ts')
})

test('the next day it starts with your last task, without secrets and without AI', async ($, on) => {
  const saved = { 'work:/shop': { asked: 'add the cart page', files: ['/shop/cart.tsx'], status: 'done', at: START - 20 * 60 * MINUTE } }
  const pc = computer(on, { saved })
  await open($)
  expect(await bubble($)).toContain('Last time you asked: "add the cart page". Claude changed cart.tsx. Next: read cart.tsx.')

  await ask($, 'use the key sk-abc123')
  const where = await $.command.run({ command: 'hiss', args: 'where was i?', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 100 } })
  expect(where.text).toContain('You asked: "use the key [hidden]". Claude is still working.')
  expect(pc.aiCalls).toBe(0)
})

test('a script run does not change your saved place', async ($, on) => {
  const pc = computer(on, { surfaces: [] })
  await open($)
  await ask($, 'from a script')
  await finish($)
  expect(pc.saved.has('work:/shop')).toBe(false)
})

test('the cat and its line are drawn in the terminal, the desktop app and VS Code', async ($, on) => {
  computer(on)
  await open($)
  await ask($, 'fix the footer')
  await finish($, 2 * MINUTE)
  for (const surface of ['terminal', 'desktop', 'vscode'] as const) {
    const text = await bubble($, surface)
    expect(text).toContain('▄▀▄▄▄▄▄▀▄')
    expect(text).toContain('You asked: "fix the footer".')
  }
})

test('Claude thinks and the screen is quiet: the cat tells jokes, but not when you are away', async ($, on) => {
  const pc = computer(on)
  const jokes = banks.sassy.thinking
  await open($)
  await ask($, 'fix the footer')
  await $.session.state({ status: 'busy' })
  await pc.clock.advance(30 * SECOND)
  const first = await bubble($)
  expect(jokes.some(j => first.includes(j))).toBe(true)
  await pc.clock.advance(30 * SECOND)
  expect(await bubble($)).not.toBe(first) // a new joke, not the same one

  await moveWindow(pc, 'blurred')
  const last = await bubble($)
  await pc.clock.advance(2 * MINUTE)
  expect(await bubble($)).toBe(last)
})

test('a failed test run gets its own joke', async ($, on) => {
  const pc = computer(on)
  await open($)
  await ask($, 'fix the footer')
  pc.isToolOk = false
  await $.tool.call({ tool: 'Bash', command: 'npm test' })
  const text = await bubble($)
  expect(banks.sassy.testsFail.some(j => text.includes(j))).toBe(true)
})

test('Windows: PowerShell commands and messages from the desktop app count too', async ($, on) => {
  const pc = computer(on, { surfaces: ['desktop'] })
  await open($)
  await ask($, 'fix the footer', 'unclassified')
  await $.tool.call({ tool: 'PowerShell', command: 'npm test' } as never)
  await $.tool.call({ tool: 'Edit', file_path: 'C:\\shop\\src\\footer.css', old_string: 'a', new_string: 'b' })
  pc.isToolOk = false
  await $.tool.call({ tool: 'PowerShell', command: 'npm test' } as never)
  await finish($, 2 * MINUTE)
  expect(await bubble($, 'desktop')).toContain('You asked: "fix the footer". Claude changed footer.css. Tests fail.')
})

test('a short turn never gets a "that took ages" joke, even in another window', { options: { call: false } }, async ($, on) => {
  const pc = computer(on)
  await open($)
  await ask($, 'fix the footer')
  await moveWindow(pc, 'blurred')
  await finish($)
  const short = await bubble($)
  expect(banks.sassy.done.some(j => short.includes(j))).toBe(true)
  await ask($, 'fix the header')
  await finish($, 2 * MINUTE)
  const long = await bubble($)
  expect(banks.sassy.longDone.some(j => long.includes(j))).toBe(true)
})
