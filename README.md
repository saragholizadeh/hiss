# 🐈‍⬛ Hiss

**Claude codes. You drift off. The cat brings you back.**

You ask Claude for something. It works for a minute. You open your phone, or another tab.
Twenty minutes later you come back and think: "wait, what was I doing?"

Hiss is a mean little pixel cat above your prompt in [Claude Code](https://claude.com/claude-code).
It calls you when Claude needs you, and it remembers where you were.

Made for developers who lose focus easily, with or without ADHD. It's a small helper, not a medical tool.

![Hiss in action: Claude fixes a bug, you leave, a notification calls you, and the cat tells you where you were](assets/focus.gif)

## How it brings you back

- 🔔 **It calls you once.** Claude is done or needs an answer, and you are in another window? You get one notification, not ten. If Hiss can't see that you left (like in the desktop app), it calls after 30 seconds when Claude needs your answer, and after 2 minutes when Claude is done.
- 📍 **It keeps your place.** When you come back, you see what you asked, what changed, and one small next step:
  > You asked: "fix the login bug". Claude changed login.ts and auth.ts. Next: read login.ts.
- 🌅 **It still knows tomorrow.** Open the project again and it starts with your last task.
- 🧭 **Lost? Type `/hiss where`.** Same reminder, any time. No AI needed.
- 📊 **It shows where your time went.** `/hiss today` tells you how long Claude waited for you.

## How it keeps you here while you wait

- 🧠 **One small explanation.** When Claude changes something, a fast model (Haiku) says in simple words what is different now. These lines start with "About", like "About login.ts: ...".
- 🔥 **It roasts your real code.** Claude opens a file? The cat finds a real thing in it, and it is not nice about it:
  > Roast of checkout.ts: The comment says "dont touch, breaks on fridays". So it's not a bug, it's a schedule.

  Want it all? Type `/hiss roast`. Your longest files, old TODOs, debug prints and commit messages get what they deserve:
  > CartPage.tsx has 2890 lines. A cart should not need a warehouse.
- 💬 **It talks back.** Type `/hiss what did Claude just change?`. Only you see the answer, so it doesn't fill up Claude's memory.
- 😾 **It notices autopilot.** You approve a change in under 1.5 seconds, or say "ok" 3 times in a row? It will say something. It is proud of you when you say no or ask "why?".
- 😈 **It roasts you, too.** Dark jokes about your career and the prod server you are about to kill. When Claude thinks and the screen is quiet, it gets worse. You won't hear the same joke every day.
  > Claude is thinking. One of you should.

## 🎓 Teach it your project

Type `/hiss learn` inside a project. The cat then makes jokes and explanations about *your* project, not only random ones.

- It reads the top folder names and the start of these files, if you have them: `README.md`, `package.json`, `pyproject.toml`, `composer.json`, `go.mod`, `Cargo.toml`.
- That text goes to Haiku through your own Claude account. The result is saved on your computer.
- It reads them only when you type the command. `/hiss forget` removes what it learned.
- Changed the attitude or the README? Run `/hiss learn` again.

## 📊 Where did my time go?

Small waits feel like nothing. Together they can be hours. Type `/hiss today` to see them:

```
  Claude waited for you       37m (yesterday: 1h 11m)
    for your answer           8m (3x, about 3m each)
    for your next message     29m (5x, about 6m each)
    longest wait              11m
  Breaks (30+ min)            1 (not in the waiting time)

hiss › We found the slow part of the system. It has a chair. Waiting time today: 37m.
```

- **For your answer:** Claude was stuck until you said something. This is the time you can win back.
- **For your next message:** Claude was done. You also read and test in this time, so it's not all lost.
- More than 30 minutes is a break, not waiting. Lunch is allowed.
- Two sessions open at the same time? Both count, so the total can be too high.

`/hiss week` (or `/hiss last week`) shows the whole week. You also see how many changes you approved without reading, how often you said no, and more. The cat adds its honest opinion. On your first session of a new week, it reminds you to look.

## Install

In Claude Code, type:

```
/plugin install hiss --marketplace saragholizadeh/hiss
```

Press `y` to add the marketplace, then pick where to install it. That's it. The cat shows up above your prompt.

**Desktop app (Mac or Windows):** Hiss works in the **Code** tab, not in the normal chat. The app uses the same settings as your terminal, so install it there:

```
claude plugin install hiss --marketplace saragholizadeh/hiss
```

Then close the app completely, open it again, and start a new local session. No `claude` command yet? [Install Claude Code](https://code.claude.com/docs/en/setup) first. Plugins don't work in cloud or WSL sessions.

**Update:** run `claude plugin update hiss@hiss` in your terminal, then start a new session.

**Notifications** work in iTerm2, kitty and Ghostty, on Linux with `notify-send`, and on Windows (new: they come from "Windows PowerShell"). Type `/hiss test` to try it. In other places you may not get the call, but the reminder above your prompt still works.

## Settings

Type `/config` and look for **hiss**:

| Setting | Choices | What it changes |
|---|---|---|
| Attitude | `chill`, `sassy` (default), `savage` | How mean the cat is. Chill is kind. Sassy has dark humor about prod outages and AI taking your job. Savage has no mercy. |
| Call me back | on (default) / off | The notification when Claude is done or needs you. |
| Smart lines | on (default) / off | The Haiku explanations and roasts. They use a little of your Claude usage. |

## Is it safe?

- Hiss only sees what happens inside Claude Code, and if your terminal window is in front or not. No mouse, no screen, no other apps.
- To keep your place, it saves your last message (one short line) and file names on your computer. `/hiss forget` removes them.
- Notifications never show your message or your code, because other people may see your screen.
- With smart lines on, these things go to Haiku through your Claude account: your last message (one short line), parts of changes and commands, and parts of the code files Claude opens. Check that your company allows this.
- `/hiss roast` sends facts from git: file names and sizes, TODO notes, some counts, and your last commit messages. Only when you type it.
- Your times and counts are saved on your computer. `/hiss today` sends nothing. `/hiss week` sends only these numbers, so Haiku can write the cat's opinion (not with smart lines off).
- If you ask the cat a question, your recent chat goes to Haiku too, even with smart lines off.
- Before text goes to Haiku, Hiss tries to hide secrets like API keys. It may miss some.
- It never blocks Claude or asks you to do anything. You can ignore it (it will notice, though).

## Why I made this

AI made the coding fast, but it also gave us many small waits. Every wait is a chance to drift off.
I wanted something small and funny that brings me back to my code. Maybe it helps you too.

## License

MIT. Do what you want with it. The cat doesn't care. (It does.)
