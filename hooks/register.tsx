// Hiss: a pixel cat above the prompt that reacts to what Claude is doing.
// Hooks listen to Claude's events and change the cat's state; the band draws that state.

import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { CatState, Mood } from '../types'
import { catRows } from './cat'
import { pickLine, type Attitude, type Moment } from './lines'
import { cleanLine, describeEdit, systemPrompt, type Change } from './smart'
import { chatPrompt, chatSystem } from './chat'
import { asScore, describeBets, filesText, isTestCommand, isWin, scoreText, takeBets, type Bets } from './bet'
import { asWeek, lastWeekKey, plainVerdict, weekKey, weekPrompt, weekSystem, weekTable, type WeekField } from './week'

// The cat's state lives in $.state, so it survives a reload of the mod.
const cat = atom({ plugin: 'hiss', key: 'cat' } as const, { mood: 'sleepy', line: '' } as CatState)

// The cat talks at most once every 10 seconds while tools run, so it doesn't get annoying.
const QUIET_MS = 10_000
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
// At most one smart (Haiku) line every 20 seconds, to keep it cheap and calm.
const SMART_GAP_MS = 20_000
// After a smart line (or a bet result), the "done" line waits this long, so you have time to read it.
const SMART_READ_MS = 20_000
// When you don't bet, the cat invites you to, about 1 time in 4.
const BET_INVITE_CHANCE = 0.25

// Short "just do it" messages: yes, ok, continue, lgtm, 👍 ...
const AGREE = /^\s*(y|ya|yes|yep|yeah|ok|okay|k|sure|go|go on|go ahead|continue|proceed|do it|lgtm|sounds good|perfect|great|thanks|👍)[\s.!]*$/i
// Messages that question Claude: they start with no, wait, why, actually...
const PUSHBACK = /^\s*(no|nope|wait|why|actually|hmm|don'?t|stop|instead)\b|\bwhy did you\b|\binstead of\b/i

const EDIT_TOOLS = ['Edit', 'Write', 'MultiEdit', 'NotebookEdit']
const READ_TOOLS = ['Read', 'Grep', 'Glob']

// "src/auth/login.ts" -> "login.ts": short names read better in a speech bubble.
const shortName = (path: string) => path.split('/').pop() ?? path
const shortCmd = (cmd: string) => (cmd.length > 30 ? cmd.slice(0, 30) + '…' : cmd)

// Changes the face and the line in one go.
function say($: EngineInterface, attitude: Attitude, mood: Mood, moment: Moment, fill = {}) {
  return update($, cat, () => ({ mood, line: pickLine(attitude, moment, fill) }))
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

export const register: Register = (on, options) => {
  const attitude = (options.attitude as Attitude) ?? 'sassy'
  const isSmart = options.smart !== false
  let turnStartedAt = 0
  let lastTalkAt = 0
  let lastTurnEndedAt = 0
  // How many times in a row you agreed with Claude without adding anything.
  let yesStreak = 0
  // When a permission prompt opened (0 = none open), and how long you took to answer the last one.
  let askOpenedAt = 0
  let answeredAfterMs: number | null = null
  // Smart line: the latest change waiting for Haiku, and bookkeeping so old answers are dropped.
  let pending: Change | null = null
  let isAsking = false
  let lastSmartAt = 0
  let smartShownAt = 0
  let turnNumber = 0
  // The last few things Claude did, so the cat can answer /hiss questions.
  let recent: string[] = []
  const remember = (what: string) => {
    recent = [...recent, what].slice(-10)
  }
  // The bet game, for this turn: your bets, which ones are decided, and the files Claude edited.
  let bets: Bets | null = null
  let isFileSettled = false
  let isTestsSettled = false
  let editedFiles = new Set<string>()
  // Keeps a result on screen for a while (no other line or smart line right after it).
  const holdLine = (now: number) => {
    lastTalkAt = lastSmartAt = smartShownAt = now
  }

  on('session.start', async ($, e, next) => {
    await say($, attitude, 'sleepy', 'hello')
    await $.command.register({
      name: 'hiss',
      description: 'Talk to the cat, or "/hiss week" for your weekly report',
      argumentHint: '<question> | week | last week',
    })

    // First session of a new week: point at last week's report.
    const thisWeek = weekKey(await $.clock.now())
    const seenWeek = await $.store.get('lastWeekSeen')
    if (seenWeek !== thisWeek) {
      await $.store.set('lastWeekSeen', thisWeek)
      if (seenWeek) await say($, attitude, 'smug', 'newWeek')
    }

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
          const prompt = await $.session.redact(`File: ${job.file}\n\n${job.diff}`)
          const reply = await $.model.complete({
            model: 'haiku',
            system: systemPrompt(attitude),
            prompt,
            maxTokens: 300,
            effort: 'low',
            timeoutMs: 10_000,
          })
          // Drop the answer if you already started a new turn: it would be about old work.
          if (reply.isAnswered && job.turn === turnNumber) {
            const line = cleanLine(reply.text)
            if (line) {
              await update($, cat, () => ({ mood: 'watching', line }))
              smartShownAt = lastTalkAt = await $.clock.now()
              await bump($, 'smartLines')
            }
          }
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
    const now = await $.clock.now()
    // Take the "#bet ..." words out of the message first, so Claude doesn't see your guesses.
    const taken = takeBets(e.text ?? '')
    const text = taken.text
    bets = taken.bets
    isFileSettled = isTestsSettled = false
    editedFiles = new Set()
    const wasOnBreak = lastTurnEndedAt > 0 && now - lastTurnEndedAt > BREAK_MS
    turnStartedAt = lastTalkAt = now
    turnNumber += 1
    pending = null
    await bump($, 'turns')
    if (wasOnBreak) await bump($, 'breaks')

    if (bets) {
      yesStreak = 0 // betting means you're thinking, so the yes-streak resets
      await say($, attitude, 'watching', 'betPlaced', { bet: describeBets(bets) })
      return next({ ...e, text })
    }

    if (AGREE.test(text)) {
      yesStreak += 1
      if (yesStreak % YES_LIMIT === 0) {
        await bump($, 'yesStreaks')
        await say($, attitude, 'angry', 'yesStreak', { n: yesStreak })
        return next(e)
      }
    } else if (PUSHBACK.test(text)) {
      yesStreak = 0
      await bump($, 'pushbacks')
      await say($, attitude, 'surprised', 'pushback')
      return next(e)
    } else {
      // A real message with your own thoughts also breaks the streak.
      yesStreak = 0
    }

    if (wasOnBreak) await say($, attitude, 'smug', 'welcomeBack')
    else if (Math.random() < BET_INVITE_CHANCE) await say($, attitude, 'smug', 'betInvite')
    else await say($, attitude, 'watching', 'start')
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
    return next(e)
  })

  // Claude is about to use a tool: comment on it (if the cat hasn't talked too recently).
  on('tool.call', async ($, e, next) => {
    const now = await $.clock.now()
    const tool = String(e.tool)
    const input = e as { file_path?: string; notebook_path?: string; path?: string; command?: string }
    const file = shortName(input.file_path ?? input.notebook_path ?? input.path ?? '')
    const isEdit = EDIT_TOOLS.includes(tool)

    if (isEdit) {
      remember(`Edited ${file}`)
      editedFiles.add(input.file_path ?? input.notebook_path ?? file)
      await bump($, 'edits')
    } else if (tool === 'Bash' && input.command) remember(`Ran command: ${input.command.slice(0, 120)}`)
    else if (READ_TOOLS.includes(tool) && file) remember(`Read ${file}`)

    // File bet: the first file Claude edits decides it.
    if (bets?.file && !isFileSettled && isEdit && file) {
      isFileSettled = true
      const isRight = isWin(bets.file, file)
      await showLine($, isRight ? 'surprised' : 'smug', await settleBet($, attitude, isRight, bets.file, file))
      holdLine(await $.clock.now())
      return next(e)
    }

    // Put this change in the "to look at" slot for Haiku (the newest change wins).
    if (isSmart && now - lastSmartAt > SMART_GAP_MS) {
      const diff = describeEdit(tool, e as Record<string, unknown>)
      if (diff) {
        pending = { file: file || 'terminal', diff, turn: turnNumber }
        lastSmartAt = now
      }
    }

    if (now - lastTalkAt > QUIET_MS) {
      if (isEdit) {
        await say($, attitude, 'watching', 'edit', { file })
        lastTalkAt = now
      } else if (tool === 'Bash' && input.command) {
        await say($, attitude, 'surprised', 'bash', { cmd: shortCmd(input.command) })
        lastTalkAt = now
      } else if (READ_TOOLS.includes(tool) && file) {
        await say($, attitude, 'smug', 'read', { file })
        lastTalkAt = now
      }
    }

    // Run the tool. If you had to approve it, judge how you answered.
    answeredAfterMs = null
    const ran = await next(e)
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

    // Tests bet: the first test command Claude runs decides it. A failing command is an error result.
    if (bets?.tests && !isTestsSettled && tool === 'Bash' && input.command && isTestCommand(input.command)) {
      isTestsSettled = true
      const passed = ran.deny === undefined && ran.isError !== true
      const isRight = (bets.tests === 'pass') === passed
      const line = await settleBet($, attitude, isRight, `tests ${bets.tests}`, passed ? 'tests pass' : 'tests fail')
      await showLine($, isRight ? 'surprised' : 'smug', line)
      holdLine(await $.clock.now())
    }
    return ran
  })

  // Claude finished: settle what's left of the bets, or judge you a little.
  on('turn.complete', async ($, e, next) => {
    const now = await $.clock.now()
    const took = now - turnStartedAt
    lastTurnEndedAt = now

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
        await showLine($, isAnyWin ? 'surprised' : 'smug', lines.join('  '))
        holdLine(await $.clock.now())
        return next(e)
      }
    }

    // A smart line (or a bet result) just appeared: keep it on screen so you can read it.
    if (now - smartShownAt < SMART_READ_MS) return next(e)
    await say($, attitude, took > LONG_TURN_MS ? 'angry' : 'smug', took > LONG_TURN_MS ? 'longDone' : 'done')
    return next(e)
  })

  // /hiss <message>: you talk to the cat. /hiss week (or last week): your weekly report.
  // The answer is shown to you only: it does not go into Claude's conversation.
  on('command.run', { command: 'hiss' }, async ($, e) => {
    const question = e.args.trim()
    if (!question) {
      await update($, cat, () => ({ mood: 'smug', line: 'Talk to me: /hiss what did Claude just do? Or: /hiss week' }))
      return { text: 'Try: /hiss what did Claude just change?  or  /hiss week', isTextDisplayOnly: true as const }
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
    const prompt = await $.session.redact(chatPrompt(question, recent, messages))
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
        <Box flexDirection="column">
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
