// The "smart line": Haiku looks at one change Claude made and points at the ONE thing worth noticing.

import type { Attitude } from './lines'

// What we send to Haiku about one edit or command.
export type Change = { file: string; diff: string; turn: number }

// Keep requests small (cheap and fast). Big edits are cut.
const MAX_DIFF_CHARS = 2500
// The bubble wraps over a few lines; answers longer than this are cut.
const MAX_LINE_CHARS = 280

const tone: Record<Attitude, string> = {
  chill: 'kind and encouraging, like a friendly coworker',
  sassy: 'teasing and playful, a bit sarcastic, with dark developer humor (prod outages, legacy code, AI taking jobs), never about real harm to people',
  savage: 'roasting the developer’s habits (never insulting them as a person), with dark developer humor (prod outages, legacy code, AI taking jobs), never about real harm to people',
}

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
  } else if (tool === 'Bash') {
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
  const line = text.replace(/\s+/g, ' ').trim().replace(/^["'`]+|["'`]+$/g, '')
  if (line.length <= max) return line
  const sentences = line.match(/[^.!?]+[.!?]+(\s|$)/g) ?? []
  let kept = ''
  for (const sentence of sentences) {
    if ((kept + sentence).trim().length > max) break
    kept += sentence
  }
  // No full sentence fits: cut at the last space instead of mid-word.
  return kept.trim() || line.slice(0, line.lastIndexOf(' ', max - 1)) + '…'
}
