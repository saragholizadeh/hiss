// The "smart line": Haiku looks at one change Claude made and says in simple words what is different now.

import { isTestCommand } from './bet'
import { tone, type Attitude } from './lines'

// What we send to Haiku about one edit or command, and what the line is about ("login.ts").
export type Change = { about: string; diff: string; turn: number }

// Keep requests small (cheap and fast). Big edits are cut.
const MAX_DIFF_CHARS = 2500
// One look must be enough to read it.
const MAX_LINE_CHARS = 180

export function systemPrompt(attitude: Attitude): string {
  return [
    'You are Hiss, a mean little pixel cat next to a developer while an AI assistant (Claude) works on their code.',
    'The developer looks away a lot. You get one change. Tell them what is different now, so they understand it in one look.',
    'Say what it means for the app or for their task. Do not describe how the code or the command is written.',
    'If something can go wrong or needs a look, say that.',
    'Their English is basic. Use short, common words, like you talk to a friend. No jargon, no names of functions or variables.',
    'Only say what you can really see in the change. Do not guess.',
    'Nothing useful to say? Answer only: SKIP',
    'Good: The login now checks the password. Before, every password worked. Yes, every one.',
    'Bad: The function now uses strict equality instead of assignment. (this is how, not what it means)',
    'Bad: This runs a command that lists the files. (nobody needs that)',
    `Tone: ${tone[attitude]}.`,
    'Answer in 1 or 2 short, complete sentences, at most 25 words in total. No greeting, no quotes, no markdown, no emojis.',
  ].join('\n')
}

// Commands that only look at things.
const LOOKS = new Set(
  'ls dir tree cat type head tail less more grep egrep rg findstr find fd wc sort uniq cut tr awk sed jq echo printf pwd cd which where file stat du df diff cmp test true sleep date basename dirname gc gci sls'.split(' '),
)
const GIT_LOOKS = new Set('status log diff show blame grep ls-files rev-parse describe shortlog reflog fetch'.split(' '))
// Words around a command that do nothing alone: "for f in ...", "do", "xargs", "NAME=value".
const GLUE = /^(\s*(for\s.*|do|done|if|then|else|elif|fi|while|until|[{}()!]|xargs(\s+-\S+)*|time|\w+=\S*)(\s+|$))+/

// Does this command change nothing? Then there is nothing to explain.
export function isOnlyReading(command: string): boolean {
  const plain = command
    .replace(/'[^']*'|"[^"]*"/g, 'x')
    .replace(/\d?>\s*(&\d|\/dev\/null|\$null|nul\b)/gi, '')
    .replace(/\bgit(\s+(-[Cc]\s+\S+|--[\w-]+(=\S+)?))+/g, 'git')
  // It writes to a file, edits a file, or deletes.
  if (/>|\bsed\b[^|;&]*\s-i|-delete\b|-exec(dir)?\s+(rm|mv)\b/.test(plain)) return false
  const parts = plain.split(/[;|&\n]+/).map(part => part.replace(GLUE, '').trim()).filter(Boolean)
  return parts.length > 0 && parts.every(part => {
    const [first = '', second = ''] = part.toLowerCase().split(/\s+/)
    if (first === 'git') return GIT_LOOKS.has(second)
    return LOOKS.has(first) || /^(get|select|where|sort|measure|format|test|resolve)-/.test(first) // PowerShell
  })
}

// Claude keeps its own notes and test scripts in a temp folder. They are not your project.
export function isScratch(path: string, root: string): boolean {
  const clean = (p: string) => p.replace(/\\/g, '/').toLowerCase()
  return /\/(tmp|temp|scratchpad)\//.test(clean(path)) && !clean(path).startsWith(`${clean(root)}/`)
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
    const cmd = str(input.command)
    if (!cmd.trim() || isOnlyReading(cmd) || isTestCommand(cmd)) return null
    return `COMMAND THE AI IS RUNNING:\n${cmd.slice(0, MAX_DIFF_CHARS)}`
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

// One paragraph, without quotes around the whole answer (the ones around a word like `find` stay).
const tidy = (text: string) => text.replace(/\s+/g, ' ').trim().replace(/^(["'`])((?:(?!\1).)*)\1$/, '$2')

// Only the full sentences that fit. '' if there is none: half a sentence helps nobody.
export function wholeSentences(text: string, max = MAX_LINE_CHARS): string {
  let kept = ''
  // A sentence ends with a dot AND a space, so "login.ts" stays in one piece.
  for (const sentence of tidy(text).split(/(?<=[.!?])\s+/)) {
    const longer = kept ? `${kept} ${sentence}` : sentence
    if (longer.length > max || !/[.!?][)"'`]*$/.test(sentence)) break
    kept = longer
  }
  return kept
}

// What Haiku said, ready to show. '' if it has nothing useful, or if it didn't finish a sentence.
// "About ..." tells you that this one is real and not a joke.
export function smartLine(about: string, reply: string): string {
  const line = /\bSKIP\b/.test(reply) ? '' : wholeSentences(reply)
  return line && `About ${about}: ${line}`
}

// For the bubble: everything if it fits, else full sentences, else a cut between two words.
export function cleanLine(text: string, max = MAX_LINE_CHARS): string {
  const line = tidy(text)
  if (line.length <= max) return line
  return wholeSentences(line, max) || line.slice(0, line.lastIndexOf(' ', max - 1)) + '…'
}
