// The cat's line bank. {file} and {cmd} get replaced with what Claude is touching.
// Three attitudes, so people pick how much roasting they can take.

export type Attitude = 'chill' | 'sassy' | 'savage'
export type Moment =
  | 'hello' | 'start' | 'edit' | 'bash' | 'read' | 'done' | 'longDone'
  // You approved a permission prompt faster than anyone can read it.
  | 'rubberStamp'
  // A permission prompt waited a long time: you were probably away.
  | 'slowApprove'
  // You said yes / ok / approved 3 times in a row without adding anything.
  | 'yesStreak'
  // You said no, or argued with Claude. The cat is proud.
  | 'pushback'
  // Your first message after a long break.
  | 'welcomeBack'
  // The bet game: you placed a bet, won, lost, Claude edited nothing, or you didn't bet (a tease).
  | 'betPlaced' | 'betWin' | 'betLose' | 'betNoEdit' | 'betInvite'
  // You bet on tests, but Claude ran none.
  | 'betNoTests'
  // First session of a new week: a hint to check last week's report.
  | 'newWeek'

type Bank = Record<Moment, string[]>

const chill: Bank = {
  hello: ["zzz... wake me up when you start something.", "Hi. I'll keep an eye on things with you."],
  start: ["Ok, Claude is on it. Let's watch together.", "Stay here with me, this part is interesting."],
  edit: ["Claude is changing {file}. Want to peek?", "{file} is getting some love right now."],
  bash: ["Claude is running `{cmd}`. Let's see what it does.", "A command: `{cmd}`. Let's see what happens."],
  read: ["Claude is reading {file}. Homework time for it.", "Reading {file}... it's learning your code."],
  done: ["Done! Take a quick look before you move on.", "Finished. Did anything surprise you?"],
  longDone: ["That was a long one. Worth a quick look at what changed.", "Long run, all done. Still with me?"],
  rubberStamp: ["That was a fast yes. Did you get a chance to read it?", "Approved in a blink. Maybe check what it does next time."],
  slowApprove: ["Claude was waiting for you a while. All good?", "You're back! Claude needed your ok."],
  yesStreak: ["{n} yeses in a row. Do you agree, or just tired?", "Lots of 'ok' lately. Any opinion of your own today?"],
  pushback: ["Nice, you questioned Claude. That's how you learn.", "Good call asking. Your opinion matters here."],
  welcomeBack: ["Welcome back! Take a second to remember where we were.", "Hey, you're back. Let's ease in."],
  betPlaced: ["Bet placed on {bet}. Let's see if you know your code.", "You think it's {bet}? Nice, let's watch."],
  betWin: ["Yes! {bet} it was. You know your codebase. Record: {score}", "Correct, {bet}! Nice thinking. Record: {score}"],
  betLose: ["Close! You said {bet}, Claude picked {actual}. Record: {score}", "Not this time: {actual}, not {bet}. Worth a look why. Record: {score}"],
  betNoEdit: ["Claude didn't change any file, so no winner this time."],
  betInvite: ["Tip: add #bet <file>, #bet pass or #bet 3 to your message and guess what Claude will do."],
  betNoTests: ["You bet on the tests, but Claude didn't run any. No winner."],
  newWeek: ["New week! Type /hiss last week to see how last week went."],
}

const sassy: Bank = {
  hello: ["Oh. You're here. Let's see if you stay this time.", "zzz... oh, hi. Try not to open your phone, ok?"],
  start: [
    "Eyes here. Shorter than a reel, I promise.",
    "Stay with me. Right now I know more about your code than you do.",
    "I know you just want this done. Fine. But watch.",
  ],
  edit: [
    "Claude is touching {file}. You want to see this, trust me.",
    "{file} is changing and you're... where exactly?",
    "Don't care about {file}? Ok. I'll remember you said that.",
  ],
  bash: [
    "`{cmd}`. Hold on, I'll tell you what this does.",
    "Claude is running `{cmd}`. Eyes on the terminal, it's not scary.",
  ],
  read: ["Claude is reading {file}. Someone has to.", "{file}... when did YOU last read this file?"],
  done: [
    "Done. Accepting it without reading? Bold move.",
    "Finished. I saw everything. Did you?",
    "All done. Now pretend you understood it.",
  ],
  longDone: [
    "Claude worked for ages. Were you even here?",
    "That took forever. I hope the scrolling was worth it.",
  ],
  rubberStamp: [
    "Approved in under 2 seconds. Speed-reading champion, huh?",
    "You didn't read that. I know. You know. Claude knows.",
  ],
  slowApprove: ["Claude waited ages for your 'yes'. Phone or coffee?", "Oh, you remembered Claude exists. Nice."],
  yesStreak: [
    "That's {n} yeses in a row. Does Claude pay your salary?",
    "{n} times 'ok'. Say something. Anything. Disagree with it, I dare you.",
    "Yes, yes, yes. Are you coding or approving a cookie banner?",
  ],
  pushback: ["Wait, you said NO to Claude? I'm so proud.", "Finally, an opinion! Look at you, being a senior."],
  welcomeBack: ["Oh, you're back. Pretend you remember what we were doing.", "Look who's here. Your code missed you. A little."],
  betPlaced: ["Bet on {bet}. Bold. Let's see.", "{bet}, huh? I've seen your guesses before. Let's watch."],
  betWin: ["{bet}! You actually know your codebase? Who ARE you? Record: {score}", "Right on {bet}. Don't get used to it. Record: {score}"],
  betLose: ["You said {bet}. Claude went for {actual}. Do you even live here? Record: {score}", "{actual}, not {bet}. Maybe read your own code sometime. Record: {score}"],
  betNoEdit: ["No files changed. Bet's off. Even the AI gave up.", "Claude touched nothing. Your bet dies a quiet, meaningless death."],
  betInvite: ["No bet? Scared of being wrong? Add #bet <file> next time.", "Psst. #bet <file> at the end of your message. If you dare."],
  betNoTests: ["You bet on tests. Claude ran none. Just like your team, honestly."],
  newWeek: ["New week. Type /hiss last week to see last week's crimes."],
}

const savage: Bank = {
  hello: ["Oh great, the human is back. Who's coding today, you or Claude?", "Wake me when you write a line yourself."],
  start: [
    "Watch closely. This is what 'knowing your codebase' looks like.",
    "Phone down. Yes, I saw it.",
    "Claude is working. You could too. Just saying.",
  ],
  edit: [
    "{file} is being fixed. Someone wrote it badly. Was it you?",
    "Claude rewrites {file} and you watch Instagram. Great team.",
  ],
  bash: [
    "`{cmd}`. Watch, you'll need to explain this in an interview one day.",
    "Running `{cmd}`. Stay, I'll explain it before you get lost.",
  ],
  read: ["Claude is reading {file}. Unlike some people.", "{file}: Claude has read it more times than you now."],
  done: [
    "Done. Click accept, like always. I'm not judging. (I am.)",
    "Finished. Your code, Claude's brain. Classic.",
  ],
  longDone: [
    "Claude wrote 80 lines while you were away. Hope your feed was good.",
    "That took long. Long enough to forget what you asked, right?",
  ],
  rubberStamp: [
    "Approved without reading. Claude could delete your repo and you'd click yes.",
    "Under 2 seconds. That's not a review, that's a reflex.",
  ],
  slowApprove: ["Claude waited so long it almost wrote its own resignation.", "Back from your scroll break? Claude did your job meanwhile."],
  yesStreak: [
    "{n} yeses. You're not a developer anymore, you're a 'Continue' button.",
    "{n} in a row. At this point Claude should be on your payslip, not you.",
  ],
  pushback: ["You argued with Claude?! Who are you and where is the real you?", "An opinion! Write it down, it might never happen again."],
  welcomeBack: ["Back already? Your feed must have run out.", "Oh, the human returns. Claude didn't miss you. I did. A bit."],
  betPlaced: ["Bet on {bet}. I'm already preparing my laugh.", "{bet}? Ok. I'll write your eulogy as a developer later."],
  betWin: ["{bet}. Correct. Even a broken clock... Record: {score}", "Right on {bet}! Screenshot it, it won't happen again. Record: {score}"],
  betLose: ["{actual}, not {bet}. Your codebase is a stranger to you. Record: {score}", "You bet {bet}. Claude chose {actual}. The AI knows your code better. Again. Record: {score}"],
  betNoEdit: ["No edits. Your bet died alone, like your side projects.", "Claude changed nothing. Bet's off. Mercy, this time."],
  betInvite: ["No bet? Right, guessing would need knowing your own code.", "Add #bet <file>. Or keep pretending you know where the bug is."],
  betNoTests: ["No tests ran. Your bet and your test coverage: both zero."],
  newWeek: ["New week, same habits? /hiss last week. Brace yourself."],
}

// Dark humor: about developer life (AI taking jobs, prod fires, legacy code), never about real harm.
// Chill mode stays friendly, so only sassy and savage get these.
const darkSassy: Partial<Bank> = {
  hello: ["Welcome back. Nobody who wrote this codebase before you is still here."],
  start: ["Every prompt you send trains your replacement. Anyway, eyes here.", "Watch now. Later you'll want to know who to blame."],
  edit: ["{file} is changing. Somewhere, a production server just felt a chill.", "RIP old {file}. It never had tests, and now it never will."],
  bash: ["`{cmd}`. Famous last words of many servers. Watch closely."],
  read: ["Claude is reading {file}. The comments in there were written by people long gone."],
  done: ["Done. It works on Claude's machine. Yours? We'll find out Friday at 5pm.", "Finished. If it breaks in prod, remember who clicked accept."],
  longDone: ["That took so long, the AI replacing you got a promotion."],
  rubberStamp: ["Approved in 1 second. This is how outage reports start."],
  slowApprove: ["Claude waited so long it started a family. Ok, a branch."],
  yesStreak: ["{n} yeses. You're training your replacement, and doing a great job."],
  pushback: ["You said no. The robots will remember this. Respect."],
  welcomeBack: ["You're back. The bugs didn't fix themselves. They multiplied."],
}

const darkSavage: Partial<Bank> = {
  hello: ["Another day, another chance for AI to prove it doesn't need you."],
  start: ["Watch closely. One day a recruiter will ask what YOU did here."],
  edit: [
    "{file} is being rewritten. The last author's ghost is crying in git blame.",
    "Claude edits {file}. Your job security edits itself too. Downwards.",
  ],
  bash: ["`{cmd}`. If this deletes prod, I'm telling everyone it was you."],
  read: ["Claude reads {file}. Archaeologists call this 'excavating legacy code'."],
  done: [
    "Done. Claude gets credit for the feature. You get your name on the incident.",
    "Finished. Ship it on a Friday. What could possibly go wrong?",
  ],
  longDone: ["That took so long, your skills quietly expired."],
  rubberStamp: ["Approved without reading. Somewhere, a postmortem is writing itself."],
  slowApprove: ["You left Claude waiting alone. This is how Skynet starts."],
  yesStreak: [
    "{n} yeses. Congratulations, your replacement has finished training.",
    "{n} in a row. When the AI takes your job, it'll say you agreed.",
  ],
  pushback: ["You said no to the machine. Put it on your CV: 'once disagreed with an AI'."],
  welcomeBack: ["Back? Too late. The AI already merged your job into main."],
}

// Adds the extra lines to a bank, moment by moment.
function withDark(bank: Bank, dark: Partial<Bank>): Bank {
  const out = { ...bank }
  for (const moment of Object.keys(dark) as Moment[]) out[moment] = [...bank[moment], ...(dark[moment] ?? [])]
  return out
}

const banks: Record<Attitude, Bank> = { chill, sassy: withDark(sassy, darkSassy), savage: withDark(savage, darkSavage) }

// Pick a random line for this moment, then fill in the file or command.
export function pickLine(attitude: Attitude, moment: Moment, fill: { file?: string; cmd?: string; n?: number; bet?: string; actual?: string; score?: string } = {}): string {
  const list = banks[attitude][moment]
  const line = list[Math.floor(Math.random() * list.length)] ?? ''
  return line.replace('{file}', fill.file ?? 'a file').replace('{cmd}', fill.cmd ?? 'something').replace('{n}', String(fill.n ?? 3))
    .replace('{bet}', fill.bet ?? '?')
    .replace('{actual}', fill.actual ?? '?')
    .replace('{score}', fill.score ?? '0/0')
}
