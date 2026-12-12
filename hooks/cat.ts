// 🐈‍⬛ Meet Hiss. It judges your code, your habits, and your commit messages.
// The pixel cat, drawn with block characters. Only the eyes and mouth change per mood.

import type { Mood } from '../types'

const faces: Record<Mood, { eyes: string; mouth: string }> = {
  sleepy: { eyes: '-   -', mouth: ' ω ' },
  watching: { eyes: 'o   o', mouth: ' ω ' },
  smug: { eyes: '¬   ¬', mouth: ' ‿ ' },
  angry: { eyes: '>   <', mouth: ' ^ ' },
  surprised: { eyes: 'O   O', mouth: ' o ' },
}

// Returns the cat as 4 rows of text.
export function catRows(mood: Mood): string[] {
  const { eyes, mouth } = faces[mood]
  return [
    ' ▄▀▄▄▄▄▄▀▄ ',
    ` █ ${eyes} █ `,
    ` █  ${mouth}  █ `,
    '  ▀▀▀▀▀▀▀  ',
  ]
}
