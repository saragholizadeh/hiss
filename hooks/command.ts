// What does a shell command do, and what do we call it?

import type { Moment } from './lines'

// Commands that only look at things.
const LOOKS = new Set(
  'ls dir tree cat type head tail less more grep egrep rg findstr find fd wc sort uniq cut tr awk sed jq echo printf pwd cd which where file stat du df diff cmp test true sleep date basename dirname gc gci sls'.split(' '),
)
const GIT_LOOKS = new Set('status log diff show blame grep ls-files rev-parse describe shortlog reflog fetch'.split(' '))
// Words around a command that do nothing alone: "for f in ...", "do", "xargs", "NAME=value".
const GLUE = /^(\s*(for\s.*|do|done|if|then|else|elif|fi|while|until|[{}()!]|xargs(\s+-\S+)*|time|\w+=("[^"]*"|'[^']*'|\S*))(\s+|$))+/
// Output that goes nowhere: "> /dev/null", "2>&1".
const NO_OUTPUT = /\d?>\s*(&\d|\/dev\/null|\$null|nul\b)/gi
// "git -C shop push" is just "git push".
const GIT_OPTIONS = /\bgit(\s+(-[Cc]\s+\S+|--[\w-]+(=\S+)?))+/g
const DELETES = /^(rm|del|rmdir|Remove-Item)\s/i

// Does this command change nothing? Then there is nothing to explain.
export function isOnlyReading(command: string): boolean {
  const plain = command.replace(/'[^']*'|"[^"]*"/g, 'x').replace(NO_OUTPUT, '').replace(GIT_OPTIONS, 'git')
  // It writes to a file, edits a file, or deletes.
  if (/>|\bsed\b[^|;&]*\s-i|-delete\b|-exec(dir)?\s+(rm|mv)\b/.test(plain)) return false
  const parts = plain.split(/[;|&\n]+/).map(part => part.replace(GLUE, '').trim()).filter(Boolean)
  return parts.length > 0 && parts.every(part => {
    const [first = '', second = ''] = part.toLowerCase().split(/\s+/)
    if (first === 'git') return GIT_LOOKS.has(second)
    return LOOKS.has(first) || /^(get|select|where|sort|measure|format|test|resolve)-/.test(first) // PowerShell
  })
}

// The single commands in a line, without "cd ..." and settings.
// "cd shop && X=1 npm run build | tail" -> "npm run build", "tail"
function partsOf(command: string): string[] {
  // Cut at ; | & and new lines, but not inside quotes.
  return (command.replace(NO_OUTPUT, '').replace(GIT_OPTIONS, 'git').match(/(?:"[^"]*"|'[^']*'|[^;|&\n"'])+/g) ?? [])
    .map(part => part.trim().replace(GLUE, '').replace(/^((sudo|nohup|env|timeout\s+\S+)\s+)+/, '').trim())
    .filter(part => part && !/^(#|set\s|export\s|source\s|cd\s|\$[\w:]+\s*=)/.test(part))
}

// Some commands deserve their own joke. All others get none: a joke about "ls" is not funny.
export function commandMoment(command: string, isFriday: boolean): Moment | null {
  const parts = partsOf(command)
  const has = (what: RegExp) => parts.some(part => what.test(part))
  if (has(/^git\s+push\b/)) return isFriday ? 'pushFriday' : 'push'
  if (has(/^git\s+commit\b/)) return 'commit'
  // Only with a name: "npm install" alone brings nothing new.
  if (has(/^(npm|pnpm|yarn|bun|(python3?\s+-m\s+)?pip3?|cargo|composer|go)\s+(install|i|add|require|get)\s+(?!-r\b)(-\S+\s+)*[@a-z]/i)) return 'install'
  // Claude cleans up its own temp files: not your project, no drama.
  if (has(DELETES) && !/[\\/](tmp|temp|scratchpad)[\\/]/i.test(command)) return 'remove'
  return null
}

// Words of a command, without the quotes: node "my app.js" -> node, my app.js
export const wordsOf = (text: string) => (text.match(/"[^"]*"|'[^']*'|\S+/g) ?? []).map(word => word.replace(/^["']|["']$/g, ''))

// "C:/shop/src/cart.ts" -> "cart.ts", "http://localhost:3000/api" -> "localhost:3000". "@types/node" stays.
const baseName = (word: string) =>
  word.startsWith('@') ? word : word.replace(/^https?:\/\/([^/\s]+).*/, '$1').split(/[\\/]/).pop() || word

// Programs that run a script. "a node script" says more than "node -e".
const RUNNERS = /^(node|deno|bun|python3?|py|php|ruby|perl|bash|sh|zsh|pwsh|powershell)(\.exe)?$/i

// A short name, so you know which command the cat means: "npm install zod", without folders and settings.
export function commandName(command: string, moment?: Moment | null): string {
  const parts = partsOf(command)
  // The part the joke is about, or else the first part that changes something.
  const main = (moment === 'remove' && parts.find(part => DELETES.test(part)))
    || parts.find(part => !isOnlyReading(part)) || parts[0] || ''
  const [, target = ''] = /(?:^|\s)\d?>>?\s*("[^"]*"|'[^']*'|\S+)/.exec(main) ?? []
  const words = wordsOf(
    main
      .replace(/\s-{1,2}[\w-]+[\s=]+("[^"]*\s[^"]*"|'[^']*\s[^']*')/g, '') // -m "a long text"
      .replace(/(^|\s)\d?>>?\s*("[^"]*"|'[^']*'|\S+)/, ''), // > file
  ).map(baseName).filter(word => word.length <= 30 && !/\s|^<|^-$|^\$/.test(word))
  const [first = '', ...rest] = words

  // "echo hi > a.txt" and "sed -i ... a.txt" are about the file.
  if (target && LOOKS.has(first.toLowerCase())) return wordsOf(target).map(baseName)[0] ?? 'a file'
  if (first === 'sed') return rest.filter(word => /\w\.\w+$/.test(word)).at(-1) ?? 'some files'
  if (!first) return 'a command'
  if (RUNNERS.test(first) && rest.every(word => word.startsWith('-'))) return `a ${first.replace(/3?(\.exe)?$/i, '')} script`
  let name = first
  for (const word of rest) {
    if (`${name} ${word}`.length > 34) break
    name += ` ${word}`
  }
  return `"${name}"`
}
