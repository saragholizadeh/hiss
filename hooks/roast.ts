// Roasts: jokes about your real code. The facts come from the files Claude opens, and from git.

import type { EngineInterface } from 'claude-code'

import { isOnlyReading, wordsOf } from './command'
import { tone, type Attitude } from './lines'
import { wholeSentences } from './smart'

// The AI likes to copy its examples, so a line with one of these is thrown away.
// They are about rare things on purpose: an old TODO is in every project, and then it copies the joke too.
const EXAMPLES = ['the hackers feel sorry', 'not a function, it is a crowd', 'The third one was not final']

// Asks for roasts of a piece of code, or of facts about the whole codebase.
export function roastPrompt(attitude: Attitude, count: number, said: string[] = []): string {
  return [
    'You are Hiss, a mean little pixel cat next to a developer. You see a part of their code, or facts about their codebase.',
    `Write up to ${count} roasts, the funniest one first. Each one is about ONE different real thing: a name, a comment, an old TODO, too many ifs, a strange number, copied code, a commit message.`,
    'Write each roast on its own line, as 2 short sentences of at most 10 words. The first one says what is there, with the real name or number. The second one is the joke.',
    'Only say what you really see. You do not know who wrote it, what happened later, or if it runs in production.',
    'The joke is about this one thing, not about work in general. So no 3am, no on-call, no layoffs, no AI taking jobs: the cat says that all day.',
    'Their English is basic. Use very common words and no idioms, so the joke is clear in one look.',
    'Never joke about a person, a customer or a company by name.',
    `Tone: ${tone[attitude]}.`,
    `Good: The admin password is 1234. Even ${EXAMPLES[0]}.`,
    `Good: This function has 14 parameters. It is ${EXAMPLES[1]}.`,
    `Good: The file is called final_final3.js. ${EXAMPLES[2]} either.`,
    'Bad: This code could be cleaner. (no real thing, no joke)',
    'Bad: The function is long, so nobody will ever want to be the one who has to open it again. (one long sentence, no surprise)',
    'Only clean, normal code? Then there is nothing to roast. Answer only: SKIP',
    'Never use the jokes from these examples. Write only the roasts: no numbers in front, no markdown, no emojis.',
    ...(said.length ? ['You already said this, so find different ideas:', ...said.map(line => `- ${line}`)] : []),
  ].join('\n')
}

// A roast has two sentences: what is there, and the joke. Half a roast is not funny.
const HAS_JOKE = /[.!?]["')]*\s+\S/

// The answer as clean lines. Half roasts, copied examples and other talk are dropped.
// SKIP = the AI found nothing really funny. Then no joke is better than a weak one.
export function parseRoasts(reply: string): string[] {
  if (/\bSKIP\b/.test(reply)) return []
  const lines = reply.split('\n').map(line => wholeSentences(line.replace(/^\s*([-*•]|\d+[.)])\s*/, '')))
  return [...new Set(lines)].filter(line => HAS_JOKE.test(line) && !EXAMPLES.some(joke => line.includes(joke)))
}

const CODE_FILE = /\w\.(tsx?|jsx?|mjs|cjs|py|php|cs|java|kt|go|rs|rb|vue|svelte|s?css|sql|c|cc|cpp|h|swift|dart)$/i
const NOT_YOURS = /(^|\/)(node_modules|vendor|dist|build)\/|\.min\.|\.d\.ts$/i

// Is this code from your project? Jokes about other people's packages are not about you.
export function isYourCode(path: string, root: string): boolean {
  // "C:\shop", "C:/shop" and "/c/shop" are the same folder on Windows.
  const clean = (p: string) => p.replace(/\\/g, '/').replace(/^\/([a-z])\//i, '$1:/').toLowerCase()
  const isFullPath = /^([a-z]:)?\//.test(clean(path))
  return CODE_FILE.test(path) && !NOT_YOURS.test(clean(path)) && (!isFullPath || clean(path).startsWith(`${clean(root)}/`))
}

const SMELLS = /TODO|FIXME|HACK|XXX|workaround|don'?t touch|ts-ignore|eslint-disable|\bas any\b|: any\b|catch\s*(\(\w*\))?\s*\{\s*\}|console\.log|!important|setTimeout|sleep\(/gi

// The most interesting 50 lines of a file: old notes, checks that are switched off, deep nesting.
export function worstPart(code: string): string {
  const lines = code.split('\n')
  let best = 0
  let bestScore = -1
  for (let from = 0; from < lines.length; from += 25) {
    const part = lines.slice(from, from + 50)
    const deep = part.filter(line => /^(\s{16}|\t{4})\s*\S/.test(line)).length
    const score = (part.join('\n').match(SMELLS)?.length ?? 0) * 3 + deep / 5
    if (score > bestScore) [best, bestScore] = [from, score]
  }
  return lines.slice(best, best + 50).join('\n').slice(0, 2500)
}

// Commands that show a file: cat, head, "sed -n" and their Windows friends.
const SHOWS = /(?:^|[;&|\n]\s*)(?:cat|bat|nl|head|tail|less|more|type|gc|get-content|sed\s+-n)\s+([^;&|\n]+)/gi

// The code Claude just read, with the Read tool or with a command like "cat cart.ts". Null if it was not your code.
export function seenCode(
  input: { file_path?: string; command?: string },
  ran: { result?: unknown; text?: string; isError?: boolean; deny?: string },
  root: string,
): { path: string; code: string } | null {
  if (ran.deny !== undefined || ran.isError) return null
  let path = input.file_path ?? ''
  let code = (ran.result as { file?: { content?: string } } | undefined)?.file?.content ?? ''
  if (input.command) {
    if (!isOnlyReading(input.command)) return null
    const files = [...input.command.matchAll(SHOWS)].flatMap(found => wordsOf(found[1] ?? '')).filter(word => CODE_FILE.test(word))
    path = new Set(files).size === 1 ? files[0]! : '' // two files in one answer: we can't tell which line is from where
    code = ran.text ?? ''
  }
  return isYourCode(path, root) && code.length > 400 ? { path, code: worstPart(code) } : null
}

// Real facts about the project, from git: numbers, file names, TODO notes and commit messages. No other code.
export async function codeFacts($: EngineInterface, root: string): Promise<string> {
  const git = async (...args: string[]) => {
    try {
      const ran = await $.process.run(['git', ...args], { cwd: root, timeoutMs: 10_000 })
      return ran.exitCode === 0 ? ran.stdout.split('\n').filter(line => line.trim()) : []
    } catch {
      return []
    }
  }
  const find = (pattern: string) => git('grep', '-h', '-I', '-o', '-E', pattern)
  const [sizes, notes, prints, anys, muted, commits] = await Promise.all([
    git('grep', '-c', '-I', '-e', ''), // "cart.ts:120" = 120 lines
    find('(TODO|FIXME|HACK)[ :(].{0,90}'),
    find('console\\.log\\(|var_dump\\(|print_r\\(|System\\.out\\.print|Console\\.Write'),
    find('(: any|as any)([^a-zA-Z]|$)'),
    find('@ts-ignore|eslint-disable|phpstan-ignore|# type: ignore|#pragma warning disable'),
    git('log', '-60', '--format=%s'),
  ])
  const code = sizes
    .map(line => ({ file: line.slice(0, line.lastIndexOf(':')), count: Number(line.slice(line.lastIndexOf(':') + 1)) }))
    .filter(f => f.count > 0 && isYourCode(f.file, root))
    .sort((a, b) => b.count - a.count)
  if (!code.length) return ''

  const facts = [
    `${code.length} code files, ${code.reduce((sum, f) => sum + f.count, 0)} lines together`,
    `The longest files: ${code.slice(0, 5).map(f => `${f.file.split('/').pop()} (${f.count} lines)`).join(', ')}`,
  ]
  const step = Math.max(1, Math.floor(notes.length / 10)) // from all over the project, not only the first file
  const someNotes = notes.filter((_, i) => i % step === 0).slice(0, 10)
  if (notes.length) facts.push(`${notes.length} TODO, FIXME or HACK notes. Some: ${someNotes.map(note => `"${note.trim()}"`).join(', ')}`)
  if (prints.length) facts.push(`${prints.length} debug prints still in the code`)
  if (anys.length) facts.push(`${anys.length} times the type "any", which switches off type checks`)
  if (muted.length) facts.push(`${muted.length} places where somebody switched off a warning`)
  if (commits.length) {
    // Short messages ("fix", "wip") and repeated ones are the funny ones.
    const times = (text: string) => commits.filter(other => other === text).length
    const funny = [...new Set(commits)].sort((a, b) => times(b) - times(a) || a.length - b.length).slice(0, 12)
    facts.push(`Commit messages: ${funny.map(text => `"${text.slice(0, 80)}"${times(text) > 1 ? ` (${times(text)} times)` : ''}`).join(', ')}`)
  }
  return `FACTS:\n${facts.map(fact => `- ${fact}`).join('\n')}`
}
