// The bet game: guess which file Claude will change first by adding "#bet <file>" to your message.

// "#bet auth.ts" anywhere in the message. The file name is the first word after it.
const BET = /(^|\s)#bet\s+(\S+)/i

// Finds the bet and removes it from the message, so Claude never sees your guess.
export function takeBet(text: string): { bet: string | null; text: string } {
  const match = BET.exec(text)
  if (!match?.[2]) return { bet: null, text }
  const bet = match[2].split('/').pop() ?? match[2] // "src/auth.ts" -> "auth.ts"
  return { bet, text: text.replace(BET, ' ').trim() }
}

// A part of the name is enough: "login" matches "login.ts", "auth.ts" matches "auth.ts".
export function isWin(bet: string, file: string): boolean {
  const b = bet.toLowerCase()
  const f = file.toLowerCase()
  const fNoExt = f.replace(/\.[^.]+$/, '')
  return f.includes(b) || b === fNoExt
}

// Your record, kept across sessions in the mod's store.
export type Score = { wins: number; total: number }

export function asScore(value: unknown): Score {
  const v = value as Partial<Score> | undefined
  return { wins: Number(v?.wins ?? 0), total: Number(v?.total ?? 0) }
}

export const scoreText = (s: Score) => `${s.wins}/${s.total}`
