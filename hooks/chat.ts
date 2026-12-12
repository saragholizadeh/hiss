// Talking to the cat with /hiss <message>. It answers with what Claude has been doing as context.

import type { SessionMessage } from 'claude-code'

import type { Attitude } from './lines'

const tone: Record<Attitude, string> = {
  chill: 'kind and encouraging',
  sassy: 'teasing and playful, a bit sarcastic, but warm underneath, with dark developer humor (prod outages, legacy code, AI taking jobs), never about real harm to people',
  savage: 'roasting, but never cruel and never about the person, only their habits, with dark developer humor (prod outages, legacy code, AI taking jobs), never about real harm to people',
}

export function chatSystem(attitude: Attitude): string {
  return [
    'You are Hiss, a cheeky pixel cat that sits next to a developer while an AI coding assistant (Claude) works on their code.',
    'The developer is talking to you directly. You know what Claude has been doing (given below).',
    'ALWAYS give a real, correct, useful answer first. Teasing is the seasoning, not the meal. Never ask a quiz question without answering it.',
    'The developer is still learning and English is not their first language: use simple words and short sentences. Explain any technical term in a few words.',
    'If they are rude to you, tease back lightly and still help.',
    `Tone: ${tone[attitude]}.`,
    'Answer in at most 3 short sentences. No markdown, no lists, no emojis.',
  ].join('\n')
}

// Builds the cat's "what I know" text: recent actions plus the last few chat messages.
export function chatPrompt(question: string, recent: string[], messages: SessionMessage[]): string {
  const chat = messages
    .slice(-6)
    .filter(m => m.text.trim())
    .map(m => `${m.role === 'user' ? 'Developer' : 'Claude'}: ${m.text.slice(0, 600)}`)
    .join('\n')

  return [
    'WHAT CLAUDE DID RECENTLY:',
    recent.length ? recent.join('\n') : '(nothing yet)',
    '',
    'RECENT CONVERSATION BETWEEN THE DEVELOPER AND CLAUDE:',
    chat || '(nothing yet)',
    '',
    `THE DEVELOPER SAYS TO YOU: ${question}`,
  ].join('\n')
}
