# 🐈‍⬛ Hiss

**A pixel cat that keeps you watching (and learning) while Claude codes.**

AI writes code fast. You wait, you get bored, you open your phone. When you come back, the code works, but you learned nothing.

Hiss is a small, rude cat that sits above your prompt in [Claude Code](https://claude.com/claude-code). It watches what Claude does, teases you a bit, and points at the ONE thing worth knowing, so you stay with your code.

```
 ▄▀▄▄▄▄▄▀▄
 █ o   o █   hiss › Claude added `await` here so login waits for the server.
 █   ω   █          Without it, you'd log in before the password check. Classic.
  ▀▀▀▀▀▀▀
```

## What it does

- **Reacts to Claude:** comments when Claude edits a file, reads code or runs a command.
- **Smart lines:** a small model (Haiku) explains the one interesting thing in a change, in simple words.
- **Talk to it:** `/hiss what did Claude just change?` The answer is only for you, not added to Claude's conversation.
- **Catches your bad habits:**
  - approving a permission prompt in under 1.5 seconds 😾
  - saying "yes / ok / continue" 3 times in a row
  - leaving Claude waiting while you scroll
- **Praises you** when you say no to Claude or ask "why?".
- **Welcome back** message after a break.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install hiss --marketplace saragholizadeh/hiss
```

Answer `y` to add the marketplace, then choose a scope.

## Settings

Open `/config` and find **hiss**:

| Setting | Values | What it does |
|---|---|---|
| Attitude | `chill`, `sassy` (default), `savage` | How mean the cat is |
| Smart lines | on (default) / off | Haiku explanations. Uses a little of your Claude usage |

## Privacy

Hiss only sees what happens inside Claude Code (no mouse, no screen). Before a change is sent to Haiku, secrets like API keys are masked.

## License

MIT
