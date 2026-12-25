// The "leave and come back" story: reminders, calls, and what must stay quiet.

import type { On } from 'claude-code'
import { expect, mock, test, type Engine } from 'claude-code/testing'

import { banks } from './lines'
import { isQuestion, recapText, savedWork, shortAsk } from './recap'
import { cleanLine } from './smart'
import { dayKey } from './today'
import { lastWeekKey } from './week'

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
    toolResult: { result: {} } as Record<string, unknown>, // what a tool answers
    git: (_args: string) => '', // what git answers
    aiSaw: [] as string[], // what was sent to Haiku
    saved: new Map(Object.entries(options.saved ?? {})), // what the cat keeps on disk
  }
  // Like the real store: every save gives a value a new version, and "ifVersion" refuses to save over a newer one.
  const versions = new Map([...pc.saved.keys()].map(key => [key, 1]))
  on('store.get', (_, e) => ({ value: pc.saved.get(e.key), version: versions.get(e.key) ?? 0 }))
  on('store.set', (_, e) => {
    const version = versions.get(e.key) ?? 0
    if (e.ifVersion !== undefined && e.ifVersion !== version) return { value: { isSet: false, version } }
    pc.saved.set(e.key, e.value)
    versions.set(e.key, version + 1)
    return { value: { isSet: true, version: version + 1 } }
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
  on('tool.call', () => (pc.isToolOk ? pc.toolResult : { result: {}, isError: true }) as never)
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('ui.notify', (_, e) => {
    if (options.notify && options.notify !== 'sent') return { value: { isSent: false, reason: options.notify } }
    pc.notes.push(e.text)
    return { value: { isSent: true, channel: 'kitty' } }
  })
  on('process.run', (_, e) => {
    pc.programs.push([...e.argv])
    const stdout = e.argv[0] === 'git' ? pc.git(e.argv.join(' ')) : ''
    return { value: { exitCode: options.programError ? 1 : 0, stdout, stderr: options.programError ?? '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  on('model.complete', (_, e) => {
    pc.aiCalls += 1
    pc.aiSaw.push(String((e as { prompt?: unknown }).prompt))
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

test('quiet about commands that only read, a real explanation for commands that change something', async ($, on) => {
  const pc = computer(on, { aiReply: 'You get one more package. Check who made it.' })
  await open($)
  await ask($, 'check the form')
  const before = await says($)
  await pc.clock.advance(15 * SECOND)
  await shell($, 'ls src 2>/dev/null | head -5')
  await shell($, 'cd "/my shop" && grep -rn footer src')
  await pc.clock.advance(5 * SECOND)
  expect(pc.aiCalls).toBe(0)
  expect(await says($)).toBe(before)

  await shell($, 'cd /shop && npm install zod')
  await pc.clock.advance(5 * SECOND)
  expect(pc.aiCalls).toBe(1)
  expect(await says($)).toContain('About "npm install zod": You get one more package. Check who made it.')
})

test('background jobs and helper agents get no comments, and a job that still runs is no test result', async ($, on) => {
  const pc = computer(on, { aiReply: 'Something happened.' })
  await open($)
  await ask($, 'fix the footer')
  const before = await says($)
  await pc.clock.advance(15 * SECOND)
  pc.toolResult = { result: { backgroundTaskId: 'b1' }, text: 'Command running in background with ID: b1.' }
  for (const command of ['node server.js', 'git push', 'npm test']) await $.tool.call({ tool: 'Bash', command, description: 'x', run_in_background: true })
  pc.toolResult = { result: {} }
  await $.tool.call({ tool: 'Bash', command: 'npm install zod', description: 'x', agentId: 'helper-1' } as never)
  await pc.clock.advance(5 * SECOND)
  expect(pc.aiCalls).toBe(0)
  expect(await says($)).toBe(before)
  expect(await hiss($, 'where')).not.toContain('Tests')
})

test('green tests are news only once, until they were red', async ($, on) => {
  const pc = computer(on)
  const isJoke = async (moment: 'testsPass' | 'testsFail') => {
    const text = await says($)
    return banks.sassy[moment].some(joke => text.includes(joke))
  }
  await open($)
  await ask($, 'fix the footer')
  await shell($, 'npm test')
  expect(await isJoke('testsPass')).toBe(true)

  await ask($, 'now the header')
  for (let i = 0; i < 10; i++) await shell($, 'npm test')
  expect(await isJoke('testsPass')).toBe(false) // 10 more green runs: not a word

  pc.isToolOk = false
  await shell($, 'npm test')
  expect(await isJoke('testsFail')).toBe(true)
  pc.isToolOk = true
  await shell($, 'npm test')
  expect(await isJoke('testsPass')).toBe(true)
})

const CART = `export function total(cart) {\n${'  if (cart.items) {\n'.repeat(20)}  // TODO: remove this before 2019 sk-abc123\n}\n`
const readFile = ($: Engine, pc: ReturnType<typeof computer>, path: string) => {
  pc.toolResult = { result: { type: 'text', file: { content: CART } } }
  return $.tool.call({ tool: 'Read', file_path: path })
}

test('Claude opens a file: a roast now, one more while Claude is thinking, and no secrets sent', async ($, on) => {
  const pc = computer(on, { aiReply: 'A TODO from 2019. It has seen three CEOs.\n20 ifs for one cart. Bring a map.' })
  await open($)
  await ask($, 'fix the total')
  await $.session.state({ status: 'busy' })
  await readFile($, pc, '/shop/src/cart.ts')
  await pc.clock.advance(5 * SECOND)
  expect(await says($)).toContain('Roast of cart.ts: A TODO from 2019. It has seen three CEOs.')
  expect(pc.aiSaw[0]).toContain('remove this before 2019 [hidden]')

  // The second one comes later, between the other jokes. It needs no new AI call.
  const heard = new Set<string>()
  for (let i = 0; i < 25; i++) {
    await pc.clock.advance(30 * SECOND)
    heard.add(await says($))
  }
  expect([...heard].filter(text => text.includes('Roast of cart.ts: 20 ifs for one cart.')).length).toBe(1)
  await readFile($, pc, '/shop/src/cart.ts') // the same file again: no second roast
  await pc.clock.advance(5 * SECOND)
  expect(pc.aiCalls).toBe(1)
})

// Claude is done before the roast is ready, so you hear it with one of your next messages.
async function hearLateRoast($: Engine, pc: ReturnType<typeof computer>) {
  await open($)
  await ask($, 'what does the cart do?')
  await readFile($, pc, '/shop/src/cart.ts')
  await finish($)
  await pc.clock.advance(5 * SECOND)
  expect(await says($)).not.toContain('Roast of') // the "done" line stays
  for (let i = 0; i < 40; i++) {
    await ask($, `question ${i}`)
    if ((await says($)).includes('Roast of cart.ts: A TODO from 2019. It has seen three CEOs.')) return
  }
  throw new Error('no roast in 40 messages')
}

test('a quick turn: the roast comes with a later message, and stays long enough to read it', async ($, on) => {
  await hearLateRoast($, computer(on, { aiReply: 'A TODO from 2019. It has seen three CEOs.' }))
  await finish($)
  expect(await says($)).toContain('Roast of cart.ts')
})

test('a roast is on screen and Claude asks you something: the question wins', async ($, on) => {
  await hearLateRoast($, computer(on, { aiReply: 'A TODO from 2019. It has seen three CEOs.' }))
  await finish($, 5 * SECOND, undefined, 'Which tax do you want?')
  expect(await says($)).toContain('Claude asked you something. Next: answer it.')
})

test('a roast never hides that Claude needs you, and a real change comes before the next roast', async ($, on) => {
  const pc = computer(on, { aiReply: 'The total is now correct. Check the tax.' })
  await open($)
  await ask($, 'fix the total')
  await readFile($, pc, '/shop/src/cart.ts')
  await finish($, 5 * SECOND, undefined, 'Which tax do you want?')
  await pc.clock.advance(5 * SECOND)
  expect(pc.aiCalls).toBe(1)
  const shown = await says($)
  expect(banks.sassy.question.some(joke => shown.includes(joke))).toBe(true)

  await ask($, 'the normal one')
  await pc.clock.advance(60 * SECOND)
  await readFile($, pc, '/shop/src/tax.ts')
  await pc.clock.advance(12 * SECOND)
  await $.tool.call({ tool: 'Edit', file_path: '/shop/src/tax.ts', old_string: 'return price * 1.19 // old tax', new_string: 'return price * tax(country)' })
  await pc.clock.advance(5 * SECOND)
  expect(await says($)).toContain('About tax.ts: The total is now correct.')
})

test('/hiss roast uses real facts from git, and says so when there is no code', async ($, on) => {
  const roasts = ['one', 'two', 'three', 'four', 'five'].map(n => `Roast number ${n}. It is about your code.`)
  const pc = computer(on, { aiReply: roasts.join('\n') })
  await open($)
  expect(await hiss($, 'roast')).toContain('Nothing to roast')
  expect(pc.aiCalls).toBe(0) // no code, so nothing is sent

  pc.git = args =>
    args.includes('grep -c') ? 'src/cart.ts:900\nsrc/a:b.ts:12\nREADME.md:80\nnode_modules/x.js:9000\n'
    : args.includes('TODO') ? 'TODO: remove this before 2019\n'
    : args.includes(' log ') ? 'fix\nfix\nadd the cart page with a long message\n' : ''
  const text = await hiss($, 'roast')
  expect(text).toContain('- Roast number four')
  expect(text).not.toContain('Roast number five') // kept for later
  const facts = pc.aiSaw[0] ?? ''
  expect(facts).toContain('2 code files, 912 lines together')
  expect(facts).toContain('cart.ts (900 lines)')
  expect(facts).toContain('"TODO: remove this before 2019"')
  expect(facts).toContain('"fix" (2 times)')
  expect(facts).not.toContain('9000')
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

test('the weekly report shows how long Claude waited for you', { options: { smart: false } }, async ($, on) => {
  const pc = computer(on)
  await open($)
  await ask($, 'fix the footer')
  await $.session.state({ status: 'busy' })

  // A permission prompt: 3 minutes.
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' })
  await pc.clock.advance(3 * MINUTE)
  await $.session.state({ status: 'busy' })
  await pc.clock.advance(8 * MINUTE) // Claude works: nobody waits for you
  await finish($, 11 * MINUTE)

  // Claude is done: 10 minutes. A background message in between does not start the time again.
  await pc.clock.advance(4 * MINUTE)
  await ask($, 'background job finished', 'task-notification')
  await finish($)
  await pc.clock.advance(6 * MINUTE)
  await ask($, 'now the header')

  // A question in normal text: 5 minutes.
  await finish($, 5 * SECOND, undefined, 'Which color do you want?')
  await pc.clock.advance(5 * MINUTE)
  await ask($, 'red')

  // Lunch: a break, not waiting.
  await finish($)
  await pc.clock.advance(50 * MINUTE)
  await ask($, 'now the menu')

  const text = await report($)
  expect(text).toMatch(/Claude waited for you\s+18m\n/)
  expect(text).toMatch(/for your answer\s+8m \(2x, about 4m each\)/)
  expect(text).toMatch(/for your next message\s+10m \(1x, about 10m each\)/)
  expect(text).toMatch(/longest wait\s+10m/)
  expect(text).toMatch(/Breaks \(30\+ min\)\s+1 /)
})

test('waits are compared with the week before, and scripts do not count', { options: { smart: false } }, async ($, on) => {
  const pc = computer(on, { surfaces: [], saved: { [`week:${lastWeekKey(START)}`]: { turns: 5, answerMs: 65 * MINUTE, answers: 9 } } })
  await open($)
  await ask($, 'fix the footer')
  await finish($)
  await pc.clock.advance(5 * MINUTE)
  await ask($, 'now the header')
  expect(await report($)).toMatch(/Claude waited for you\s+0s \(week before: 1h 05m\)/)
})

test('/hiss today: the times of today next to yesterday, with a joke and without AI', async ($, on) => {
  const yesterday = { day: dayKey(START - 24 * 60 * MINUTE), today: { turns: 9, nextMs: 40 * MINUTE, nexts: 8 } }
  const pc = computer(on, { saved: { days: yesterday } })
  const isJoke = (text: string, moment: 'waitedShort' | 'waitedLong', time: string) =>
    banks.sassy[moment].some(joke => text.includes(joke.replace('{time}', time)))
  await open($)
  expect(await hiss($, 'today')).toContain('No waiting time yet today.')

  // Claude is waiting right now: this time counts already.
  await ask($, 'fix the footer')
  await finish($)
  await pc.clock.advance(4 * MINUTE)
  const now = await hiss($, 'today')
  expect(now).toMatch(/Claude waited for you\s+4m \(yesterday: 40m\)/)
  expect(now).toMatch(/Messages to Claude\s+1\n/)
  expect(isJoke(now, 'waitedShort', '4m')).toBe(true)

  // You answer 6 minutes later. The first 4 minutes are not counted twice.
  await pc.clock.advance(6 * MINUTE)
  await ask($, 'now the header')
  expect(await hiss($, 'today')).toMatch(/for your next message\s+10m \(1x/)

  // Claude can't go on for 16 minutes: now the cat is not nice.
  await finish($, 5 * SECOND, undefined, 'Which color do you want?')
  await pc.clock.advance(16 * MINUTE)
  await ask($, 'red')
  const later = await hiss($, 'today')
  expect(later).toMatch(/Claude waited for you\s+26m /)
  expect(isJoke(later, 'waitedLong', '26m')).toBe(true)
  expect(pc.aiCalls).toBe(0)
})

test('many things at the same moment: no waiting time gets lost', async ($, on) => {
  const pc = computer(on)
  await open($)
  await ask($, 'fix the footer')
  await $.session.state({ status: 'busy' })
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' })
  await pc.clock.advance(3 * MINUTE)
  // You say yes: the wait is saved while Claude changes three files.
  await Promise.all([$.session.state({ status: 'busy' }), edit($, 'a.css'), edit($, 'b.css'), edit($, 'c.css')])
  for (const text of [await hiss($, 'today'), await report($)]) {
    expect(text).toMatch(/for your answer\s+3m \(1x/)
    expect(text).toMatch(/File edits by Claude\s+3/)
  }
})
