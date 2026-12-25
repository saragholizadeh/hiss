// The bet game: guesses you add to your message with "#bet".
//   #bet auth.ts   -> which file Claude changes first
//   #bet pass      -> the tests Claude runs will pass (or "#bet fail")
//   #bet 3         -> how many files Claude changes in this turn
// You can use several in one message.

export type Bets = { file?: string; tests?: 'pass' | 'fail'; count?: number }

const BET = /(^|\s)#bet\s+(\S+)/gi

// Finds the bets and removes them from the message, so Claude never sees your guesses.
export function takeBets(text: string): { bets: Bets | null; text: string } {
  const bets: Bets = {}
  let isFound = false

  for (const match of text.matchAll(BET)) {
    const word = match[2] ?? ''
    isFound = true
    if (/^(pass|passes|green)$/i.test(word)) bets.tests = 'pass'
    else if (/^(fail|fails|red)$/i.test(word)) bets.tests = 'fail'
    else if (/^\d+$/.test(word)) bets.count = Number(word)
    else bets.file = word.split('/').pop() ?? word // "src/auth.ts" -> "auth.ts"
  }

  return { bets: isFound ? bets : null, text: text.replace(BET, '$1').trim() }
}

// "auth.ts + tests pass + 3 files": how the cat says your bets out loud.
export function describeBets(bets: Bets): string {
  const parts: string[] = []
  if (bets.file) parts.push(bets.file)
  if (bets.tests) parts.push(`tests ${bets.tests}`)
  if (bets.count !== undefined) parts.push(filesText(bets.count))
  return parts.join(' + ')
}

export const filesText = (n: number) => `${n} ${n === 1 ? 'file' : 'files'}`

// A part of the name is enough: "login" matches "login.ts", "auth.ts" matches "auth.ts".
export function isWin(bet: string, file: string): boolean {
  const b = bet.toLowerCase()
  const f = file.toLowerCase()
  const fNoExt = f.replace(/\.[^.]+$/, '')
  return f.includes(b) || b === fNoExt
}

// Does this shell command run tests? (npm test, pytest, vitest, go test, ...)
const TEST_COMMAND =
  /\b(npm|pnpm|yarn|bun)\s+(run\s+)?test\b|\bnode\s+(\S+\s+)*--test\b|\b(jest|vitest|mocha|pytest|phpunit|rspec)\b|\b(go|cargo|dotnet|mix|deno)\s+test\b|\bpython3?\s+-m\s+(pytest|unittest)\b/i

export const isTestCommand = (command: string) => TEST_COMMAND.test(command)

// How a failing and a passing run look in the output of common test tools.
const FAIL_TEXT = /\b[1-9]\d* (fail(ed|ing|ures?)?|errors?)\b|\bfail(ures|ed)?[ :=]+[1-9]|\bFAIL(ED|URES)?\b|^not ok /m
const PASS_TEXT = /\b[1-9]\d* pass(ed|ing)?\b|\bpass(ed)? [1-9]|^ok\s|\bOK\b|test result: ok/m
const NOT_RUN_TEXT = /command not found|not recognized as|no such file or directory|missing script/i

// Did the tests pass? undefined = we can't tell, and then the cat must not guess.
// The output is checked first: in "npm test | tail" the "| tail" hides that the tests failed.
export function testResult(command: string, isOk: boolean, output: string): 'pass' | 'fail' | undefined {
  if (FAIL_TEXT.test(output)) return 'fail'
  if (PASS_TEXT.test(output)) return 'pass'
  if (NOT_RUN_TEXT.test(output)) return undefined
  if (!isOk) return 'fail'
  return /[|;]/.test(command) ? undefined : 'pass'
}

// Your all-time record, kept across sessions in the mod's store.
export type Score = { wins: number; total: number }

export function asScore(value: unknown): Score {
  const v = value as Partial<Score> | undefined
  return { wins: Number(v?.wins ?? 0), total: Number(v?.total ?? 0) }
}

export const scoreText = (s: Score) => `${s.wins}/${s.total}`
