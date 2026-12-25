// "Where was I?": a short reminder of your current task.
// Made without AI, so nothing leaves your computer.

export type Work = {
  asked: string // your last real message, shortened
  files: string[] // files Claude changed for it
  tests?: 'pass' | 'fail' // the last test run, if Claude changed nothing after it
  status: 'working' | 'waiting' | 'question' | 'done' | 'stopped'
}

export const emptyWork = (): Work => ({ asked: '', files: [], status: 'done' })

const MAX_ASK = 70
// Older work than this is not shown when you open the project again.
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000

// "src/auth/login.ts" -> "login.ts": short names read better in a speech bubble.
export const shortName = (path: string) => path.split(/[\\/]/).pop() || path

// Your own words in a message. Apps add hidden notes to it: <system-reminder>...</system-reminder>.
const HIDDEN = /<(system-reminder|task-notification|command-[\w-]+|local-command-[\w-]+|ide_\w+)\b[^>]*>[\s\S]*?(?:<\/\1\b[^>]*>|$)/gi
const PASTE = /<pasted_content\b[^>]*>([\s\S]*?)(?:<\/pasted_content\b[^>]*>|$)/gi

export function ownWords(text: string): string {
  const seen = text.replace(HIDDEN, ' ')
  // You wrote something next to a paste? Your own words say best what you want.
  return seen.replace(PASTE, ' ').trim() || seen.replace(PASTE, '$1').trim()
}

// The first line of your message, cut between two words.
export function shortAsk(text: string): string {
  const line = (text.trim().split('\n')[0] ?? '').replace(/\s+/g, ' ').trim()
  if (line.length <= MAX_ASK) return line.replace(/[.,;:!]+$/, '')
  const cut = line.lastIndexOf(' ', MAX_ASK)
  return line.slice(0, cut > 20 ? cut : MAX_ASK) + '…'
}

function fileList(files: string[]): string {
  const names = files.map(shortName)
  return names.length > 2 ? `${names.slice(0, 2).join(', ')} and ${names.length - 2} more` : names.join(' and ')
}

// One small next step. Starting again is the hard part, so the cat picks it for you.
function nextStep(work: Work): string {
  if (work.status === 'waiting') return 'Claude needs your answer now.'
  if (work.status === 'question') return 'Claude asked you something. Next: answer it.'
  if (work.status === 'working') return 'Claude is still working.'
  if (work.status === 'stopped') return 'It stopped early. Next: tell Claude how to go on.'
  if (work.tests === 'fail') return 'Next: ask Claude why the tests fail.'
  if (work.files[0]) return `Next: read ${shortName(work.files[0])}.`
  return "Next: read Claude's answer."
}

// Does Claude's last message end with a question for you? "Which one?" + a list of choices counts too.
export function isQuestion(answer: string): boolean {
  const lines = answer.split('\n').map(line => line.trim()).filter(Boolean)
  for (const line of lines.reverse()) {
    if (/[?؟？][*_)"'`\]]*$/.test(line)) return true
    if (!/^([-*•]|\w{1,2}[.)])\s/.test(line)) return false // not a choice under the question
  }
  return false
}

// "You asked: ... Claude changed ... Next: ..."
export function recapText(work: Work, isLastTime = false): string {
  const parts = [`${isLastTime ? 'Last time you asked' : 'You asked'}: "${work.asked}".`]
  if (work.files.length) parts.push(`Claude changed ${fileList(work.files)}.`)
  if (work.tests) parts.push(work.tests === 'pass' ? 'Tests pass.' : 'Tests fail.')
  parts.push(nextStep(work))
  return parts.join(' ')
}

// Your place is saved per project, so the cat still knows it tomorrow.
export const workKey = (root: string) => `work:${root}`

// Reads a saved place. Returns null if there is none, or if it is too old to help.
export function savedWork(value: unknown, now: number): Work | null {
  const v = value as (Partial<Work> & { at?: number }) | undefined
  const asked = ownWords(v?.asked ?? '')
  if (!v || !asked || !Array.isArray(v.files) || now - Number(v.at ?? 0) > MAX_AGE_MS) return null
  // Claude can't still be working on it: that session is over.
  const status = v.status === 'done' || v.status === 'question' ? v.status : 'stopped'
  return { asked, files: v.files, tests: v.tests, status }
}
