// Hiss: a pixel cat above the prompt that brings you back when you drift off.
// Hooks listen to Claude's events and change the cat's state; the band draws that state.

import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { CatState, Mood } from '../types'
import { catRows } from './cat'
import { commandMoment, commandName } from './command'
import { addRoasts, dropRoasts, pickLine, setOwnLines, setTold, toldJokes, type Attitude, type Moment } from './lines'
import { codeFacts, parseRoasts, roastPrompt, seenCode } from './roast'
import { cleanLine, describeEdit, isScratch, smartLine, systemPrompt, type Change } from './smart'
import { chatPrompt, chatSystem } from './chat'
import { aboutText, collectFacts, learnSystem, parseProject, projectKey, type Project } from './project'
import { asScore, describeBets, filesText, isTestCommand, isWin, scoreText, takeBets, testResult, type Bets } from './bet'
import { callPerson } from './call'
import { emptyWork, isQuestion, ownWords, recapText, savedWork, shortAsk, shortName, workKey, type Work } from './recap'
import { asWeek, lastWeekKey, plainVerdict, weekKey, weekPrompt, weekSystem, weekTable, type WeekField } from './week'

// The cat's state lives in $.state, so it survives a reload of the mod.
const cat = atom({ plugin: 'hiss', key: 'cat' } as const, { mood: 'sleepy', line: '' } as CatState)

// The cat talks at most once every 10 seconds while tools run.
const QUIET_MS = 10_000
// Nothing happens on screen for this long: tell a joke, because now is when you would leave.
const BORED_MS = 25_000
// A turn longer than this counts as "long" (you probably left).
const LONG_TURN_MS = 90_000
// Approving a permission prompt faster than this = you didn't read it.
const RUBBER_STAMP_MS = 1_500
// A permission prompt waiting longer than this = you were away.
const AWAY_MS = 120_000
// No message from you for this long = you took a break.
const BREAK_MS = 10 * 60_000
// Every this many yeses in a row, the cat complains.
const YES_LIMIT = 3
// At most one smart (Haiku) line every 20 seconds, to keep it cheap.
const SMART_GAP_MS = 20_000
// A roast of a file Claude opened comes at most every 40 seconds.
const ROAST_GAP_MS = 40_000
// Haiku writes this many roasts per file: one for now, the others for later.
const FILE_ROASTS = 3
// After a smart line (or a bet result), the "done" line waits this long, so you have time to read it.
const SMART_READ_MS = 20_000
// Your window was in the back longer than this = you left, so the cat says where you were.
const LEFT_MS = 60_000
// Your window is in front, but you do nothing: the cat waits this long before it calls you.
const CALL_ANSWER_MS = 30_000 // Claude needs something from you
const CALL_DONE_MS = 2 * 60_000 // Claude is done (you may still be reading)
// Back this soon after a call = the call worked.
const COMEBACK_MS = 2 * 60_000
// What Claude can wait for that really needs you (a menu you opened yourself does not).
const NEEDS_YOU = ['permission prompt', 'input needed', 'sandbox request', 'goal proposal', 'worker request']
// Messages that come from you: the terminal, your phone, the desktop app, or an app that doesn't say.
const FROM_YOU = ['composer', 'bridge', 'sdk', 'unclassified']
// When you don't bet, the cat invites you to, about 1 time in 4.
const BET_INVITE_CHANCE = 0.25

// Short "just do it" messages: yes, ok, continue, lgtm, 👍 ...
const AGREE = /^\s*(y|ya|yes|yep|yeah|ok|okay|k|sure|go|go on|go ahead|continue|proceed|do it|lgtm|sounds good|perfect|great|thanks|👍)[\s.!]*$/i
// Messages that question Claude: they start with no, wait, why, actually...
const PUSHBACK = /^\s*(no|nope|wait|why|actually|hmm|don'?t|stop|instead)\b|\bwhy did you\b|\binstead of\b/i

const EDIT_TOOLS = ['Edit', 'Write', 'MultiEdit', 'NotebookEdit']
const READ_TOOLS = ['Read', 'Grep', 'Glob']
// On Windows, Claude can run commands with PowerShell instead of Bash.
const SHELL_TOOLS = ['Bash', 'PowerShell']

// Changes the face and the line in one go.
// Returns false if there was no fresh joke: then the old line stays.
async function say($: EngineInterface, attitude: Attitude, mood: Mood, moment: Moment, fill = {}) {
  const line = pickLine(attitude, moment, fill)
  if (line) await update($, cat, () => ({ mood, line }))
  // A roast of your code needs time to read, so the "done" line waits.
  if (line.startsWith('Roast of')) smartShownAt = await $.clock.now()
  return line !== ''
}

// Remembers which jokes you know, so you don't hear them again tomorrow.
async function saveTold($: EngineInterface) {
  setTold(await $.store.get('told'), await $.clock.now())
  await $.store.set('told', toldJokes())
}

// Shows a line with a face (used for results that should stay on screen).
function showLine($: EngineInterface, mood: Mood, line: string) {
  return update($, cat, () => ({ mood, line }))
}

// Adds to this week's counters (kept across sessions, one record per week).
async function bump($: EngineInterface, field: WeekField, by = 1) {
  const key = `week:${weekKey(await $.clock.now())}`
  const stats = asWeek(await $.store.get(key))
  stats[field] += by
  await $.store.set(key, stats)
}

// Records one bet result (all-time score + this week) and returns the cat's line about it.
async function settleBet($: EngineInterface, attitude: Attitude, isRight: boolean, bet: string, actual: string) {
  const score = asScore(await $.store.get('score'))
  score.total += 1
  if (isRight) score.wins += 1
  await $.store.set('score', score)
  await bump($, 'betsTotal')
  if (isRight) await bump($, 'betsWon')
  return pickLine(attitude, isRight ? 'betWin' : 'betLose', { bet, actual, score: scoreText(score) })
}

// When the cat last talked, last asked Haiku, and last showed something you should have time to read.
let lastTalkAt = 0
let lastSmartAt = 0
let smartShownAt = 0
// Keeps a result on screen for a while (no other line or smart line right after it).
const holdLine = (now: number) => {
  lastTalkAt = lastSmartAt = smartShownAt = now
}

// Bringing you back: what you were doing, when you left, and when to call you.
let attitude: Attitude = 'sassy' // how mean the cat is
let canCall = true // the "Call me back" setting
let work: Work = emptyWork()
let projectRoot = ''
let lastTests: 'pass' | 'fail' | undefined // the last test result the cat talked about
const roasted = new Set<string>() // files that got their roast already
let said: string[] = [] // the last roasts, so Haiku finds new ideas
let betNews = '' // this turn's bet results, so the reminder doesn't hide them
let leftAt = 0 // when your window went to the back (0 = you are here)
let isIdle = true
let hasNews = false // Claude finished something you may not have seen
let callAt = 0 // when to call you if you give no sign (0 = no call planned)
let calledAt = 0 // when the cat called (0 = no call, or you came back)
let recapAt = 0 // when the reminder was shown
let draft = '' // the prompt box when the call was planned: if it changes, you are typing

// Saves your place, so the cat still knows it when you open the project again.
const savePlace = async ($: EngineInterface) => {
  // No screen = a script is running Claude, not you.
  if (!work.asked || !(await $.session.surfaces()).length) return
  await $.store.set(workKey(await $.session.root()), { ...work, at: await $.clock.now() })
}

// Shows what you asked, what changed, and one next step.
// A joke at the end is dropped when there is no room, the reminder never is.
const showRecap = async ($: EngineInterface, mood: Mood, hello = '', joke = '') => {
  if (!work.asked) return
  await showLine($, mood, [hello, recapText(work), betNews, joke].filter(Boolean).join(' '))
  recapAt = await $.clock.now()
  holdLine(recapAt)
}

const needsYou = () => work.status === 'waiting' || work.status === 'question'
const waitMs = () => (needsYou() ? CALL_ANSWER_MS : CALL_DONE_MS)

const callNow = async ($: EngineInterface) => {
  callAt = 0
  if (!(await $.session.surfaces()).length) return // no screen, so nobody to call
  const isWaiting = needsYou()
  const joke = pickLine(attitude, isWaiting ? 'callAnswer' : 'callDone')
  await showRecap($, 'angry', '', joke) // it is on screen when you come back
  const now = await $.clock.now()
  const { isSent } = await callPerson($, `${isWaiting ? 'Claude needs your answer.' : 'Claude is done.'} ${joke}`)
  if (!isSent) return
  calledAt = now
  await bump($, 'calls')
}

// Claude is done or needs you. In another window: call now. Else give you some time first.
const planCall = async ($: EngineInterface) => {
  hasNews = false
  // One call until you are back: many calls would only be noise.
  if (!canCall || calledAt) return
  const focus = await $.state.get({ plugin: 'engine', key: 'focus' } as const)
  if (focus.value === 'blurred') return callNow($)
  draft = (await $.prompt.read()).text
  callAt = (await $.clock.now()) + waitMs()
}

// You are here again: the window is in front, or you sent a message or an answer.
const cameBack = async ($: EngineInterface) => {
  const wasCalledAt = calledAt
  callAt = calledAt = 0
  if (wasCalledAt && (await $.clock.now()) - wasCalledAt < COMEBACK_MS) await bump($, 'comebacks')
}

// Is your window in the back, or in front again? Terminals that don't tell count as "in front".
const checkWindow = async ($: EngineInterface) => {
  const focus = await $.state.get({ plugin: 'engine', key: 'focus' } as const)
  const now = await $.clock.now()
  if (focus.value === 'blurred') {
    leftAt ||= now
    return
  }
  if (!leftAt) return
  const wasGone = now - leftAt
  leftAt = 0
  await cameBack($)
  if (wasGone > LEFT_MS) await showRecap($, 'smug', pickLine(attitude, 'back'))
}

export const register: Register = (on, options) => {
  attitude = (options.attitude as Attitude) ?? 'sassy'
  const isSmart = options.smart !== false
  canCall = options.call !== false
  let lastTurnEndedAt = 0
  // How many times in a row you agreed with Claude without adding anything.
  let yesStreak = 0
  // When a permission prompt opened (0 = none open), and how long you took to answer the last one.
  let askOpenedAt = 0
  let answeredAfterMs: number | null = null
  // Smart line: the latest change waiting for Haiku, and bookkeeping so old answers are dropped.
  let pending: Change | null = null
  let isAsking = false
  let turnNumber = 0
  // The last few things Claude did, so the cat can answer /hiss questions.
  let recent: string[] = []
  // What the cat learned about this project (null until you type /hiss learn).
  let project: Project | null = null
  const useProject = (p: Project | null) => {
    project = p
    // Lines written in another attitude would sound wrong, so only the summary is kept then.
    setOwnLines(p && p.attitude === attitude ? p.lines : {})
  }
  const remember = (what: string) => {
    recent = [...recent, what].slice(-10)
  }
  // The bet game, for this turn: your bets, which ones are decided, and the files Claude edited.
  let bets: Bets | null = null
  let isFileSettled = false
  let isTestsSettled = false
  let editedFiles = new Set<string>()

  on('session.start', async ($, e, next) => {
    const root = projectRoot = await $.session.root()
    useProject(((await $.store.get(projectKey(root))) as Project | undefined) ?? null)
    await saveTold($)
    await $.command.register({
      name: 'hiss',
      description: 'Where was I? Type "/hiss where". Or ask the cat a question.',
      argumentHint: 'where | roast | <question> | learn | forget | week | last week | test',
      immediate: true, // answer now, also while Claude is working
    })

    // Were you working here before? Then your last task is a better hello than a joke.
    const now = await $.clock.now()
    const last = savedWork(await $.store.get(workKey(root)), now)
    if (last) work = last
    const news = last ? [recapText(last, true)] : []
    let joke = pickLine(attitude, 'hello')

    // First session of a new week: point at last week's report.
    const thisWeek = weekKey(now)
    const seenWeek = await $.store.get('lastWeekSeen')
    if (seenWeek !== thisWeek) {
      await $.store.set('lastWeekSeen', thisWeek)
      if (seenWeek) joke = pickLine(attitude, 'newWeek')
    }
    await showLine($, last ? 'watching' : 'sleepy', [...news, joke].join(' '))

    // Every 5 seconds: did you leave or come back, and is it time to call you?
    $.clock.every(5_000, async () => {
      await checkWindow($)
      // Claude thinks and the screen is quiet: keep you here with a joke.
      if (work.status === 'working' && !isIdle && !leftAt && (await $.clock.now()) - lastTalkAt > BORED_MS) {
        await say($, attitude, 'smug', 'thinking')
        lastTalkAt = await $.clock.now()
      }
      if (!callAt || (await $.clock.now()) < callAt) return
      const { text } = await $.prompt.read()
      if (text === draft) return callNow($)
      // You typed something, so you are here. Look again later.
      draft = text
      callAt = (await $.clock.now()) + waitMs()
    })

    // Every 2 seconds: if a change is waiting, ask Haiku about it.
    // This runs on a timer so Claude never has to wait for the cat.
    if (isSmart) {
      $.clock.every(2_000, async () => {
        if (!pending || isAsking) return
        const job = pending
        pending = null
        isAsking = true
        try {
          // Mask secrets (API keys, tokens) before the text leaves this machine.
          const task = job.isRoast ? '' : `THE DEVELOPER ASKED: ${work.asked || '(unknown)'}\n\n`
          const prompt = await $.session.redact(aboutText(project) + task + job.diff)
          const reply = await $.model.complete({
            model: 'haiku',
            system: job.isRoast ? roastPrompt(attitude, FILE_ROASTS, said) : systemPrompt(attitude),
            prompt,
            maxTokens: 300,
            effort: 'low',
            timeoutMs: 10_000,
          })
          // Drop the answer if you already started a new turn: it would be about old work.
          if (!reply.isAnswered || job.turn !== turnNumber) return
          let line = ''
          if (job.isRoast) {
            const lines = parseRoasts(reply.text).map(roast => `Roast of ${job.about}: ${roast}`)
            said = [...said, ...lines].slice(-6)
            // Claude is done or needs you? A joke must not hide that, so it waits.
            if (work.status === 'working') line = lines.shift() ?? ''
            addRoasts(lines)
          } else line = smartLine(job.about, reply.text)
          // The reminder is on screen: that one matters more.
          const now = await $.clock.now()
          if (!line || now - recapAt < SMART_READ_MS) return
          await showLine($, job.isRoast ? 'smug' : 'watching', line)
          smartShownAt = lastTalkAt = now
          if (!job.isRoast) await bump($, 'smartLines')
        } finally {
          isAsking = false
        }
      })
    }
    return next(e)
  })

  // You sent a prompt: the cat wakes up.
  // The first matching rule wins: bets, yes-streak, pushback, welcome back.
  on('prompt.submit', async ($, e, next) => {
    // Not from you (a background task, a timer): your place and your bets stay as they are.
    if (e.isMeta || !FROM_YOU.includes(e.origin.kind)) return next(e)
    // Take the "#bet ..." words out of the message first, so Claude doesn't see your guesses.
    const taken = takeBets(e.text ?? '')
    const text = taken.text
    const mine = ownWords(text)
    // Only a hidden note from the app: not from you either.
    if (!mine && !taken.bets && !e.attachments?.length) return next(e)
    const now = await $.clock.now()
    await cameBack($)
    bets = taken.bets
    isFileSettled = isTestsSettled = false
    editedFiles = new Set()
    betNews = ''
    // "yes" and "continue" go on with the same task. A message sent while Claude works adds to it.
    if (AGREE.test(mine) && work.asked) work = { ...work, status: 'working' }
    // Secrets are hidden first, because your place is saved on disk.
    else work = { asked: shortAsk(await $.session.redact(mine)), files: e.turnId ? work.files : [], status: 'working' }
    await savePlace($)
    const wasOnBreak = lastTurnEndedAt > 0 && now - lastTurnEndedAt > BREAK_MS
    lastTalkAt = now
    turnNumber += 1
    pending = null
    await bump($, 'turns')
    if (wasOnBreak) await bump($, 'breaks')

    if (bets) {
      yesStreak = 0 // betting means you're thinking, so the yes-streak resets
      await say($, attitude, 'watching', 'betPlaced', { bet: describeBets(bets) })
      return next({ ...e, text })
    }

    if (AGREE.test(mine)) {
      yesStreak += 1
      if (yesStreak % YES_LIMIT === 0) {
        await bump($, 'yesStreaks')
        await say($, attitude, 'angry', 'yesStreak', { n: yesStreak })
        return next(e)
      }
    } else if (PUSHBACK.test(mine)) {
      yesStreak = 0
      await bump($, 'pushbacks')
      await say($, attitude, 'surprised', 'pushback')
      return next(e)
    } else {
      // A real message with your own thoughts also breaks the streak.
      yesStreak = 0
    }

    // The first one that has a fresh joke wins. No joke left? Then something useful.
    const isSaid = (wasOnBreak && (await say($, attitude, 'smug', 'welcomeBack')))
      || (Math.random() < BET_INVITE_CHANCE && (await say($, attitude, 'smug', 'betInvite')))
      || (await say($, attitude, 'watching', 'start'))
      || (await say($, attitude, 'watching', 'thinking'))
    if (!isSaid && work.asked) await showLine($, 'watching', `Claude is working on: "${work.asked}".`)
    return next(e)
  })

  // Claude Code tells us when it waits for you (a permission prompt) and when it moves on.
  on('session.state', async ($, e, next) => {
    const now = await $.clock.now()
    if (e.status === 'waiting' && e.waitingFor === 'permission prompt') {
      if (askOpenedAt === 0) askOpenedAt = now
    } else if (askOpenedAt !== 0) {
      answeredAfterMs = now - askOpenedAt
      askOpenedAt = 0
    }

    const wasWaiting = work.status === 'waiting'
    isIdle = e.status === 'idle'
    if (e.status === 'waiting' && NEEDS_YOU.includes(e.waitingFor ?? '')) {
      work.status = 'waiting'
      await planCall($)
    } else if (e.status === 'busy') {
      callAt = 0
      if (wasWaiting) {
        work.status = 'working' // you answered
        await cameBack($)
      }
    } else if (isIdle && hasNews) await planCall($)
    return next(e)
  })

  // Claude Code tells us right away when your window goes to the back or comes to the front.
  on('state.set', { plugin: 'engine', key: 'focus' }, async ($, e, next) => {
    await checkWindow($)
    return next(e)
  })

  // Claude is about to use a tool: comment on it (if the cat hasn't talked too recently).
  on('tool.call', async ($, e, next) => {
    const now = await $.clock.now()
    const tool = String(e.tool)
    const input = e as { file_path?: string; notebook_path?: string; path?: string; command?: string; run_in_background?: boolean }
    const file = shortName(input.file_path ?? input.notebook_path ?? input.path ?? '')
    const isEdit = EDIT_TOOLS.includes(tool) && !isScratch(input.file_path ?? input.notebook_path ?? '', projectRoot)
    const isShell = SHELL_TOOLS.includes(tool)
    const isTest = isShell && !!input.command && isTestCommand(input.command)
    // Helper agents and background jobs do their own thing: no comments about them.
    const isAside = e.agentId !== undefined || input.run_in_background === true

    // Runs the tool, then notes what really happened (you can still say no to a change).
    let tests: 'pass' | 'fail' | undefined
    const run = async () => {
      const ran = await next(e)
      const isOk = ran.deny === undefined && ran.isError !== true
      const path = input.file_path ?? input.notebook_path
      // Still running in the background: no result yet.
      const isRunning = (ran.result as { backgroundTaskId?: string } | undefined)?.backgroundTaskId !== undefined
      if (isTest && ran.deny === undefined && !isRunning) {
        tests = testResult(input.command ?? '', isOk, (ran as { text?: string }).text ?? '')
        if (tests) work.tests = tests
        else delete work.tests
      }
      if (isEdit && isOk && path) {
        if (!work.files.includes(path)) work.files.push(path)
        delete work.tests // the code changed, so the old test result means nothing
        dropRoasts(`Roast of ${file}:`) // and the old jokes about it may be wrong
      }
      return ran
    }

    if (isEdit) {
      remember(`Edited ${file}`)
      editedFiles.add(input.file_path ?? input.notebook_path ?? file)
      await bump($, 'edits')
    } else if (isShell && input.command) remember(`Ran command: ${input.command.slice(0, 120)}`)
    else if (READ_TOOLS.includes(tool) && file) remember(`Read ${file}`)

    // File bet: the first file Claude edits decides it.
    if (bets?.file && !isFileSettled && isEdit && file) {
      isFileSettled = true
      const isRight = isWin(bets.file, file)
      const line = await settleBet($, attitude, isRight, bets.file, file)
      betNews = line
      await showLine($, isRight ? 'surprised' : 'smug', line)
      holdLine(await $.clock.now())
      return run()
    }

    // Put this change in the "to look at" slot for Haiku (the newest change wins).
    if (isSmart && !isAside && now - lastSmartAt > SMART_GAP_MS) {
      const diff = isEdit || isShell ? describeEdit(tool, e as Record<string, unknown>) : null
      if (diff) {
        pending = { about: file || commandName(input.command ?? ''), diff: file ? `File: ${file}\n${diff}` : diff, turn: turnNumber }
        lastSmartAt = now
      }
    }

    // No joke if Haiku says something real about it in a moment.
    if (!isAside && !pending && now - lastTalkAt > QUIET_MS) {
      const moment = isEdit ? 'edit'
        : isShell && input.command ? commandMoment(input.command, new Date(now).getDay() === 5)
        : READ_TOOLS.includes(tool) && file && !isSmart ? 'read' : null
      if (moment && (await say($, attitude, 'watching', moment, { file, cmd: commandName(input.command ?? '', moment) }))) lastTalkAt = now
    }

    // Run the tool. If you had to approve it, judge how you answered.
    answeredAfterMs = null
    const ran = await run()
    // Claude opened a file: roast what is really in it (once per file).
    if (isSmart && !isAside && !pending && now - lastSmartAt > ROAST_GAP_MS) {
      const seen = seenCode(input, ran, projectRoot)
      const about = shortName(seen?.path ?? '')
      if (seen && !roasted.has(about)) {
        roasted.add(about)
        pending = { about, diff: `File: ${about}\n${seen.code}`, turn: turnNumber, isRoast: true }
        // You need to know about a real change more than you need a joke, so it waits only half the time.
        lastSmartAt = now - SMART_GAP_MS / 2
      }
    }
    // The tests are done: only news if the result changed (your bet gets its own line below).
    const isNewResult = tests !== undefined && tests !== lastTests
    if (tests) lastTests = tests
    if (isNewResult && !isAside && !bets?.tests && answeredAfterMs === null) {
      const isGreen = tests === 'pass'
      await say($, attitude, isGreen ? 'smug' : 'angry', isGreen ? 'testsPass' : 'testsFail')
      lastTalkAt = await $.clock.now()
    }
    if (answeredAfterMs !== null) {
      const waited: number = answeredAfterMs
      answeredAfterMs = null
      lastTalkAt = now
      const resultText = (ran as { text?: string }).text ?? ''
      const saidNo = ran.deny !== undefined || (ran.isError === true && /reject|doesn't want|denied/i.test(resultText))

      if (saidNo) {
        yesStreak = 0
        await bump($, 'pushbacks')
        await say($, attitude, 'surprised', 'pushback')
      } else {
        yesStreak += 1
        await bump($, 'approvals')
        if (waited < RUBBER_STAMP_MS) {
          await bump($, 'rubberStamps')
          await say($, attitude, 'angry', 'rubberStamp')
        } else if (waited > AWAY_MS) await say($, attitude, 'sleepy', 'slowApprove')
        else if (yesStreak % YES_LIMIT === 0) {
          await bump($, 'yesStreaks')
          await say($, attitude, 'angry', 'yesStreak', { n: yesStreak })
        }
      }
    }

    // Tests bet: the first test run with a clear result decides it.
    if (bets?.tests && !isTestsSettled && tests) {
      isTestsSettled = true
      const passed = tests === 'pass'
      const isRight = (bets.tests === 'pass') === passed
      const line = await settleBet($, attitude, isRight, `tests ${bets.tests}`, passed ? 'tests pass' : 'tests fail')
      betNews = [betNews, line].filter(Boolean).join(' ')
      await showLine($, isRight ? 'surprised' : 'smug', line)
      holdLine(await $.clock.now())
    }
    return ran
  })

  // Claude finished: settle what's left of the bets, say where you were, or judge you a little.
  on('turn.complete', async ($, e, next) => {
    // Only a helper agent finished, not Claude itself.
    if (e.agentId !== undefined) return next(e)
    const now = await $.clock.now()
    lastTurnEndedAt = now
    await saveTold($)

    work.status = e.reason !== 'answer' ? 'stopped' : isQuestion(e.answer) ? 'question' : 'done'
    const moment = work.status === 'question' ? 'question' : e.durationMs > LONG_TURN_MS ? 'longDone' : 'done'
    await savePlace($)
    hasNews = !e.isAborted // you stopped it yourself, so you are here
    if (isIdle && hasNews) await planCall($)

    if (bets) {
      const lines: string[] = []
      let isAnyWin = false
      if (bets.file && !isFileSettled) lines.push(pickLine(attitude, 'betNoEdit'))
      if (bets.tests && !isTestsSettled) lines.push(pickLine(attitude, 'betNoTests'))
      if (bets.count !== undefined) {
        const isRight = editedFiles.size === bets.count
        isAnyWin ||= isRight
        lines.push(await settleBet($, attitude, isRight, filesText(bets.count), filesText(editedFiles.size)))
      }
      bets = null
      if (lines.length) {
        betNews = [betNews, ...lines].filter(Boolean).join(' ')
        await showLine($, isAnyWin ? 'surprised' : 'smug', lines.join('  '))
        holdLine(await $.clock.now())
        return next(e)
      }
    }

    // It took long, or you are in another window: say where you were, and what the cat thinks of it.
    if (work.asked && (leftAt || e.durationMs > LONG_TURN_MS)) {
      await showRecap($, 'angry', '', pickLine(attitude, moment))
      return next(e)
    }

    // An explanation, a roast or a bet result just appeared: keep it on screen so you can read it.
    // Only a question for you is more important.
    const isReading = now - smartShownAt < SMART_READ_MS
    if (isReading && moment !== 'question') return next(e)
    // The reminder has your bet result and the next step. It also helps when there is no fresh joke.
    if (isReading || !(await say($, attitude, 'smug', moment))) await showRecap($, 'smug')
    return next(e)
  })

  // /hiss <message>: you talk to the cat. /hiss week (or last week): your weekly report.
  // The answer is shown to you only: it does not go into Claude's conversation.
  on('command.run', { command: 'hiss' }, async ($, e) => {
    const question = e.args.trim()
    if (!question) {
      await update($, cat, () => ({ mood: 'smug', line: 'Lost? Type /hiss where. Or ask me: /hiss what did Claude just do?' }))
      return { text: 'Try: /hiss where  or  /hiss roast  or  /hiss what did Claude just change?  or  /hiss learn  or  /hiss week  or  /hiss test', isTextDisplayOnly: true as const }
    }

    // Where was I? Your last task and one next step. No AI needed.
    if (/^(where( was i)?|recap)\W*$/i.test(question)) {
      const text = work.asked ? recapText(work) : 'Nothing yet. Tell Claude what you want to do, and I will remember it.'
      const joke = pickLine(attitude, 'lost')
      await showLine($, 'smug', `${text} ${joke}`)
      holdLine(await $.clock.now())
      return { text: `🐈‍⬛ ${text} ${joke}`, isTextDisplayOnly: true as const }
    }

    // Forget this project: remove what the cat saved about it.
    if (/^forget$/i.test(question)) {
      const root = await $.session.root()
      await $.store.delete(projectKey(root))
      await $.store.delete(workKey(root))
      dropRoasts()
      work = emptyWork()
      useProject(null)
      await showLine($, 'sleepy', 'Project? What project?')
      return { text: 'Hiss forgot this project.', isTextDisplayOnly: true as const }
    }

    // Roast the whole codebase: real facts from git, jokes from Haiku.
    if (/^roast\b/i.test(question)) {
      const fail = async (text: string) => {
        await showLine($, 'sleepy', text)
        return { text, isTextDisplayOnly: true as const }
      }
      if (!isSmart) return await fail('Turn on "Smart lines" first: a roast uses Haiku.')
      await showLine($, 'watching', 'Looking at your code. Oh no.')
      holdLine(await $.clock.now())
      const root = await $.session.root()
      const facts = await codeFacts($, root)
      if (!facts) return await fail('I found no code in git here. Nothing to roast. That is a roast too.')
      const reply = await $.model.complete({
        model: 'haiku',
        system: roastPrompt(attitude, 8, said),
        prompt: await $.session.redact(facts),
        maxTokens: 1200,
        effort: 'low',
        timeoutMs: 40_000,
      })
      if (!reply.isAnswered) return await fail('Haiku did not answer. Try again.')
      const roasts = parseRoasts(reply.text)
      if (!roasts.length) return await fail('I found nothing to roast. Clean code. Disgusting.')
      said = roasts.slice(-6)
      // You see 4 now. The cat tells the others later.
      addRoasts(roasts.slice(4).map(line => `Roast of your code: ${line}`))
      await showLine($, 'smug', roasts[0]!)
      holdLine(await $.clock.now())
      return { text: `🔥 Your codebase, roasted:\n\n${roasts.slice(0, 4).map(line => `- ${line}`).join('\n')}`, isTextDisplayOnly: true as const }
    }

    // Try the notification now, without waiting for Claude.
    if (/^test$/i.test(question)) {
      const { isSent, why } = canCall
        ? await callPerson($, 'This is a test. Now I can find you everywhere.')
        : { isSent: false, why: '"Call me back" is off in the settings.' }
      const answer = isSent ? "I sent you a notification. You don't see it? Check your computer's notification settings." : `I can't send notifications here. ${why}`
      await showLine($, isSent ? 'smug' : 'sleepy', answer)
      holdLine(await $.clock.now())
      return { text: answer, isTextDisplayOnly: true as const }
    }

    // Learn this project: read a few basic files and write lines about it.
    if (/^learn$/i.test(question)) {
      if (!isSmart) return { text: 'Turn on "Smart lines" in /config first: learning uses Haiku.', isTextDisplayOnly: true as const }
      await showLine($, 'watching', 'Reading about your project...')
      const fail = async (why: string) => {
        await showLine($, 'sleepy', why)
        return { text: `${why} Nothing was changed.`, isTextDisplayOnly: true as const }
      }
      try {
        const root = await $.session.root()
        const facts = await collectFacts($, root)
        if (!facts.used.length) return await fail('I found no README or package file here.')
        const reply = await $.model.complete({
          model: 'haiku',
          system: learnSystem(attitude),
          prompt: await $.session.redact(facts.text),
          maxTokens: 2500,
          effort: 'low',
          timeoutMs: 45_000,
        })
        const learned = reply.isAnswered ? parseProject(reply.text, attitude) : null
        if (!learned) return await fail('I could not learn this project. Try again.')
        await $.store.set(projectKey(root), learned)
        useProject(learned)
        await say($, attitude, 'smug', 'hello')
        lastTalkAt = smartShownAt = await $.clock.now()
        return {
          text: `Hiss learned this project.\n\n${learned.about}\n\nRead: ${facts.used.join(', ')} and the top folder names. To remove it: /hiss forget`,
          isTextDisplayOnly: true as const,
        }
      } catch {
        return await fail('I could not read this project.')
      }
    }

    // Weekly report.
    const weekAsk = /^(this\s+)?(week|summary|report)$|^last\s+week$/i.exec(question)
    if (weekAsk) {
      const now = await $.clock.now()
      const key = /^last/i.test(question) ? lastWeekKey(now) : weekKey(now)
      const stats = asWeek(await $.store.get(`week:${key}`))
      await update($, cat, () => ({ mood: 'watching', line: 'Counting your sins...' }))

      let verdict = plainVerdict(stats)
      if (isSmart && stats.turns > 0) {
        const reply = await $.model.complete({
          model: 'haiku',
          system: weekSystem(attitude),
          prompt: weekPrompt(stats),
          maxTokens: 400,
          effort: 'low',
          timeoutMs: 15_000,
        })
        if (reply.isAnswered && cleanLine(reply.text, 400)) verdict = cleanLine(reply.text, 400)
      }

      await update($, cat, () => ({ mood: 'smug', line: verdict }))
      lastTalkAt = smartShownAt = await $.clock.now()
      return { text: `${weekTable(key, stats)}\n\nhiss › ${verdict}`, isTextDisplayOnly: true as const }
    }

    // A question for the cat.
    await bump($, 'questions')
    await update($, cat, () => ({ mood: 'watching', line: 'Hmm, let me think...' }))
    const messages = await $.session.messages()
    const prompt = await $.session.redact(aboutText(project) + chatPrompt(question, recent, messages))
    const reply = await $.model.complete({
      model: 'haiku',
      system: chatSystem(attitude),
      prompt,
      maxTokens: 400,
      effort: 'low',
      timeoutMs: 15_000,
    })

    const answer = reply.isAnswered ? cleanLine(reply.text, 500) : ''
    if (!answer) {
      await update($, cat, () => ({ mood: 'sleepy', line: 'My brain froze. Ask me again?' }))
      return { text: "Hiss couldn't answer right now. Try again.", isTextDisplayOnly: true as const }
    }

    await update($, cat, () => ({ mood: 'smug', line: answer }))
    lastTalkAt = smartShownAt = await $.clock.now()
    return { text: `🐈‍⬛ ${answer}`, isTextDisplayOnly: true as const }
  })

  // Draw the cat and its speech bubble in the band above the prompt.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const state = await read($, cat)
    if (e.props.hasSurvey || !state.line) return next(e)

    const { Box, Text } = $.ui.resolve(e)
    const rows = catRows(state.mood)
    // The band shows about as many text rows as the cat is tall. Fit the line to that space,
    // keeping only full sentences, so the text is never cut in the middle.
    const bubbleWidth = Math.max(20, e.props.bodyColumns - 13)
    const room = (bubbleWidth - 8) * rows.length
    const line = cleanLine(state.line, room)

    return (
      <Box flexDirection="row">
        {/* "mono" gives every character the same width, so the face is not crooked in the desktop app. */}
        <Box flexDirection="column" mono>
          {rows.map((row, i) => (
            <Text key={`r${i}`} color="#f0a35e">
              {row}
            </Text>
          ))}
        </Box>
        {/* The bubble takes the rest of the width (the cat is 11 columns) and wraps long text. */}
        <Box flexDirection="column" justifyContent="center" paddingLeft={1} width={bubbleWidth}>
          <Text wrap="wrap">
            <Text dimColor>hiss › </Text>
            {line}
          </Text>
        </Box>
      </Box>
    )
  })
}
