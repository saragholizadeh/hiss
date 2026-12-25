// The "smart line": Haiku looks at one change Claude made and points at the ONE thing worth noticing.

import { tone, type Attitude } from './lines'

// What we send to Haiku about one edit or command.
export type Change = { file: string; diff: string; turn: number }

// Keep requests small (cheap and fast). Big edits are cut.
const MAX_DIFF_CHARS = 2500
// The bubble wraps over a few lines; answers longer than this are cut.
const MAX_LINE_CHARS = 280

export function systemPrompt(attitude: Attitude): string {
  return [
    'You are Hiss, a cheeky pixel cat sitting next to a developer while an AI coding assistant edits their code.',
    'The developer is distracted and tends to accept everything without reading it.',
    'Look at the change and pick ONE thing worth learning or noticing: a concept, a pattern, a risk, or a clever trick.',
    'If it is a shell command, explain in simple words what it does and why the AI runs it.',
    'Name the concrete thing (the function, keyword, API or pattern) and say in plain, simple English why it matters.',
    `Tone: ${tone[attitude]}.`,
    `Answer in 1 or 2 short, complete sentences, at most ${MAX_LINE_CHARS - 60} characters. No greeting, no quotes, no markdown, no emojis.`,
  ].join('\n')
}

// Turns a tool call's input into a short "before/after" text. Returns null for tools we don't explain.
export function describeEdit(tool: string, input: Record<string, unknown>): string | null {
  const str = (v: unknown) => (typeof v === 'string' ? v : '')
  let diff = ''

  if (tool === 'Edit') {
    diff = `- BEFORE:\n${str(input.old_string)}\n+ AFTER:\n${str(input.new_string)}`
  } else if (tool === 'Write') {
    diff = `+ NEW FILE CONTENT:\n${str(input.content)}`
  } else if (tool === 'Bash' || tool === 'PowerShell') {
    // For commands, the cat explains what the command does (it used to just ask "do you know?").
    const cmd = str(input.command)
    return cmd.trim() ? `COMMAND THE AI IS RUNNING:\n${cmd.slice(0, MAX_DIFF_CHARS)}` : null
  } else if (tool === 'MultiEdit' && Array.isArray(input.edits)) {
    diff = input.edits
      .map((ed: Record<string, unknown>) => `- BEFORE:\n${str(ed.old_string)}\n+ AFTER:\n${str(ed.new_string)}`)
      .join('\n\n')
  } else {
    return null
  }

  if (diff.trim().length < 40) return null // tiny edits (a typo fix) aren't worth a comment
  return diff.length > MAX_DIFF_CHARS ? diff.slice(0, MAX_DIFF_CHARS) + '\n[...cut]' : diff
}

// Cleans what Haiku answered: one paragraph, no quotes.
// If it's too long, keep only the full sentences that fit, so the cat never stops mid-sentence.
export function cleanLine(text: string, max = MAX_LINE_CHARS): string {
  const line = text.replace(/\s+/g, ' ').trim()
    // Remove quotes around the whole answer, but keep the ones around a word like `find`.
    .replace(/^(["'`])((?:(?!\1).)*)\1$/, '$2')
  if (line.length <= max) return line
  // A sentence ends with a dot AND a space, so "login.ts" stays in one piece.
  let kept = ''
  for (const sentence of line.split(/(?<=[.!?])\s+/)) {
    const longer = kept ? `${kept} ${sentence}` : sentence
    if (longer.length > max) break
    kept = longer
  }
  // No full sentence fits: cut at the last space instead of mid-word.
  return kept || line.slice(0, line.lastIndexOf(' ', max - 1)) + '…'
}
