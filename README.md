# 🐈‍⬛ Hiss

**A little pixel cat that keeps you awake while AI writes your code.**

You ask Claude for something. It works for a minute. You get bored and pick up your phone.
When you come back, the code is done, it works, and you have no idea what happened.

Hiss sits above your prompt in [Claude Code](https://claude.com/claude-code) and watches with you.
It points at the one thing worth knowing, and it roasts you a little when you stop paying attention.

```
 ▄▀▄▄▄▄▄▀▄
 █ o   o █   hiss › Claude added `await` here, so login waits for the server.
 █   ω   █          Without it, users get in before the password check. Fun times in prod.
  ▀▀▀▀▀▀▀
```

## What Hiss does

- 👀 **Watches Claude with you.** It comments when Claude edits a file, reads code or runs a command.
- 🧠 **Explains one thing.** A small, fast model (Haiku) picks the most interesting part of a change and explains it in simple words.
- 💬 **Talks back.** Type `/hiss what did Claude just change?` and it answers. Only you see the answer, so it doesn't fill up Claude's memory.
- 😾 **Catches your bad habits:**
  - You approve Claude's changes in under 1.5 seconds ("Somewhere, a postmortem is writing itself.")
  - You say "yes", "ok", "continue" 3 times in a row ("You're training your replacement, and doing a great job.")
  - You leave Claude waiting while you scroll
- 🎉 **Is proud of you** when you say no to Claude or ask "why?"
- 👋 **Says welcome back** after a break, so you remember where you were.

## 🎲 The bet game

Before Claude starts, guess what it will do. Add one or more bets to your message:

| Bet | You guess that... |
|---|---|
| `#bet auth.ts` | Claude changes this file first |
| `#bet pass` / `#bet fail` | the tests Claude runs will pass / fail |
| `#bet 3` | Claude changes exactly 3 files |

```
fix the login bug #bet auth.ts #bet pass
```

- Hiss removes your bets before Claude reads your message, so your guess doesn't help Claude. Fair game.
- The cat tells you if you were right, and keeps your record across sessions.
- Part of a file name is enough: `#bet login` matches `login.ts`.

Why? Guessing makes you think about your own code: "where does this bug live?" That's the skill we lose when AI does everything.

## 📊 Weekly report

Type `/hiss week` (or `/hiss last week`) to see your week: messages, approvals, how many you approved without reading, pushbacks, bets won. The cat adds its honest opinion. On your first session of a new week, it reminds you to look.

## Install

In Claude Code, type:

```
/plugin install hiss --marketplace saragholizadeh/hiss
```

Press `y` to add the marketplace, then pick where to install it. That's it. The cat shows up above your prompt.

## Settings

Type `/config` and look for **hiss**:

| Setting | Choices | What it changes |
|---|---|---|
| Attitude | `chill`, `sassy` (default), `savage` | How mean the cat is. Chill is kind. Savage has dark humor about prod outages and AI taking your job. |
| Smart lines | on (default) / off | The Haiku explanations. They use a little of your Claude usage. |

## Is it safe?

- Hiss only sees what happens inside Claude Code. No mouse, no screen, no other apps.
- Before a change goes to Haiku, secrets like API keys are hidden.
- It never blocks Claude or asks you to do anything. You can ignore it (it will notice, though).

## Why I made this

AI makes us fast, but it also makes it easy to stop paying attention and stop learning.
I wanted something small and funny that keeps me with my code. Maybe it helps you too.

## License

MIT. Do what you want with it. The cat doesn't care. (It does.)
