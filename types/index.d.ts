// The cat's face. Each mood draws different eyes.
export type Mood = 'sleepy' | 'watching' | 'smug' | 'angry' | 'surprised'

// What the band above the prompt shows: the face and one line of text.
export type CatState = { mood: Mood; line: string }

declare module 'claude-code' {
  interface PluginState {
    hiss: { cat: CatState }
  }
}
