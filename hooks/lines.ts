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
  // Claude works but nothing happens on screen: the moment people drift off.
  | 'thinking'
  // You came back to the window (short: the reminder comes after it), or you typed /hiss where.
  | 'back' | 'lost'
  // The joke in a notification, after "Claude is done." or "Claude needs your answer."
  | 'callDone' | 'callAnswer'
  // Claude finished with a question for you.
  | 'question'
  // Claude runs a command that only looks at things.
  | 'look'
  // Commands and results that deserve their own joke.
  | 'commit' | 'push' | 'pushFriday' | 'install' | 'remove' | 'testsPass' | 'testsFail'

type Bank = Record<Moment, string[]>

// How the AI-written lines should sound. Used in every prompt, so the cat has one voice.
const LIMITS = 'Never joke about health, ADHD, or real harm to people.'
export const tone: Record<Attitude, string> = {
  chill: 'kind and encouraging, like a friendly coworker',
  sassy: 'sharp, dry and sarcastic, with dark developer humor (prod outages at 3am, layoffs, legacy code, AI taking jobs). ' +
    `The joke must sting: no cute, soft or motivational jokes. ${LIMITS}`,
  savage: 'a merciless roast of the developer\'s habits and code, with very dark developer humor (dead careers, burning prod, ' +
    `AI taking jobs). Hit hard: no cute, soft or motivational jokes. ${LIMITS}`,
}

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
  thinking: ["Claude is thinking. Take a breath, and stay with me.", "Still working. Stretch a little, I'm watching it."],
  back: ["Welcome back.", "Good to see you again."],
  lost: ["No problem, I kept your place."],
  callDone: ["I kept your place."],
  callAnswer: ["It waits for you."],
  look: ["Claude is just looking around. Nothing changes yet.", "Only reading. A good moment to think about what you want."],
  question: ["Claude has a question for you. Take your time.", "Your turn. Claude wants to know what you think."],
  commit: ["A commit. Nice, a safe point to come back to."],
  push: ["Pushing. Your work is on its way."],
  pushFriday: ["A Friday push. Check it once more before the weekend."],
  install: ["A new package. Worth a quick look at what it does."],
  remove: ["Claude is deleting something: `{cmd}`. Check that you don't need it."],
  testsPass: ["Tests pass. Good work, both of you."],
  testsFail: ["Tests fail. That's what they are for. Let's look."],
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
    "`{cmd}`. This one really does something. Eyes here.",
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
  thinking: [
    "Claude is thinking. One of you should.",
    "It's very quiet. That's what prod sounded like right before the outage.",
    "Still thinking. It found your old code and needs a minute.",
    "The last developer who looked away now sells insurance.",
    "Don't go. People who leave now come back to 47 changed files.",
    "Claude thinks for 30 seconds and changes everything. You think for 3 days and change the font.",
  ],
  back: ["Oh, you came back.", "Look who survived the internet.", "There you are. I told HR you died.", "Back from the dead."],
  lost: [
    "Lost in your own project. Even the bugs know their way around here.",
    "You forgot. I didn't. I never forget. That should scare you.",
  ],
  callDone: ["Come back before it asks for your salary.", "It worked. You didn't.", "Your code changed while you were gone. Sleep well."],
  callAnswer: ["It's alone in there with your code.", "Hurry, it's starting to make its own decisions."],
  look: [
    "Claude is only reading. Your code is safe. Your pride isn't.",
    "It's searching your project. Nobody told it there's nothing good in there.",
    "Just looking, not touching. Like you with your gym card.",
    "Nothing changes yet. It's still looking for the body.",
    "Claude is looking for clues. You are the main suspect.",
    "Reading, reading. One of you has to know this code.",
    "It's only looking. The damage comes later.",
    "Claude is reading your old code. Good thing it can't feel pain.",
  ],
  question: [
    "Claude asked you a question. An AI wants your opinion. Frame this moment.",
    "A question for you. Quick, act like you read the code.",
    "Claude doesn't know, so it asks you. This can't end well.",
    "Your turn. Answer before it starts to guess. You've seen its guesses.",
  ],
  commit: [
    "A commit. Now there's proof.",
    "Git never forgets. Your colleagues won't either.",
    "A commit. In 6 months you'll run git blame and meet yourself.",
  ],
  push: ["git push. From here on, it's everybody's problem.", "Pushing. Somewhere an on-call phone just woke up."],
  pushFriday: ["A push on a Friday. Say goodbye to your weekend.", "Friday push. I'll remember you as you were."],
  install: [
    "More packages. This folder now weighs more than your regrets.",
    "Installing code from a stranger on the internet. What could go wrong?",
  ],
  remove: ["`{cmd}`. Do you have a backup? No? Cute.", "Something gets deleted. No funeral, no flowers."],
  testsPass: [
    "Tests pass. So it works, or the tests are lying. I know which one.",
    "All green. Enjoy it. Prod is waiting in the dark.",
  ],
  testsFail: ["Tests fail. At least something here is honest.", "Red. The tests looked at your code and chose violence."],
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
    "Running `{cmd}`. Stay. This one can hurt.",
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
  thinking: [
    "Claude thinks. You breathe. Everybody has a role.",
    "Every second here, it learns to live without you.",
    "Look at the screen. This is your replacement's job interview, and it's going well.",
    "Claude is thinking about your code. So would a crime scene cleaner.",
    "Silence. Like the team chat after your last deploy.",
  ],
  back: ["The human returns. Nobody clapped.", "You again. I had just sold your chair.", "Oh no, it's alive."],
  lost: [
    "You forgot what you do here. Your boss has the same question.",
    "Lost again. The goldfish called, it wants its excuse back.",
  ],
  callDone: ["One of you two is still working. Guess who.", "It didn't need you. Come back and pretend."],
  callAnswer: ["Click yes, like you always do.", "It needs a human. You were the only one left."],
  look: [
    "Claude is reading your code. Even robots deserve better.",
    "It's searching for the good part of this project. This may take years.",
    "Only reading. The crime already happened. This is the investigation.",
    "It reads your code so you don't have to. You never did anyway.",
    "Looking at your files. If it had eyes, it would close them.",
    "Nothing changed yet. Enjoy the last quiet minute of this repo.",
    "Claude is looking for the person who wrote this. Run.",
    "It's digging in old code. Somebody should call the police.",
  ],
  question: [
    "Claude asked for a human. It got you.",
    "It wants you to decide something. You pay it so you don't have to.",
    "A question. Just say yes without reading it. That's your whole process.",
    "It needs your opinion. Let's all pretend you have one.",
  ],
  commit: ["Evidence saved, with your name and the time.", "Another commit your future self will curse you for."],
  push: ["Pushing. Update your CV, just in case.", "You push, we pray. And I don't even believe in you."],
  pushFriday: ["Friday push. Your weekend died at this exact second.", "Friday. Some people just want to watch prod burn."],
  install: [
    "A new package. One unpaid stranger now controls your whole company.",
    "Another package, so you don't have to write 4 lines yourself.",
  ],
  remove: ["`{cmd}`. If that was the wrong folder, I saw nothing.", "Deleted code. The only clean code you ever had."],
  testsPass: ["Tests pass. They check nothing, but they pass.", "Green. Even the tests have given up on you."],
  testsFail: ["Tests fail. They have standards. One of you should.", "All red, like the budget after your last idea."],
}

// Dark humor: about developer life (AI taking jobs, prod fires, legacy code), never about real harm.
// Chill mode stays friendly, so only sassy and savage get these.
const darkSassy: Partial<Bank> = {
  hello: [
    "Good news: you still have a job. I checked twice. I was surprised too.",
    "New session. Same bugs. Everybody is one day older.",
    "Welcome back. Nobody who wrote this codebase before you is still here."],
  start: [
    "Claude does in 2 minutes what took you a week. Don't think about it too long.",
    "Claude works all night and never asks for a raise. Your boss knows this too.",
    "Sit down. We're about to find out whose fault this is. It's yours.",
    "Every prompt you send trains your replacement. Anyway, eyes here.", "Watch now. Later you'll want to know who to blame."],
  edit: [
    "{file} is on the operating table. Nobody washed their hands.",
    "Claude is hiding the evidence in {file}. Act normal.",
    "Say goodbye to old {file}. It died as it lived: without documentation.",
    "{file} had one job. So did you.",
    "{file} is changing. Somewhere, a production server just felt a chill.", "RIP old {file}. It never had tests, and now it never will."],
  bash: [
    "`{cmd}`. If the screen goes black, we never met.",
    "`{cmd}`. Somewhere, a backup that doesn't exist starts to cry.",
    "`{cmd}`. Famous last words of many servers. Watch closely."],
  read: [
    "Claude opened {file}. Like a crime scene, but with worse variable names.",
    "Claude is reading {file}. It just asked me if the author got help.",
    "Claude is reading {file}. The comments in there were written by people long gone."],
  done: [
    "Done. You'll understand this code one day. At 3am, with prod on fire.",
    "Done. Your name is on it, so it's your funeral.",
    "Finished. It works, and nobody knows why. Just like your career.",
    "Done. It works on Claude's machine. Yours? We'll find out Friday at 5pm.", "Finished. If it breaks in prod, remember who clicked accept."],
  longDone: [
    "That took ages. Three JavaScript frameworks were born and died.",
    "It took so long that your ticket is legacy code now.",
    "That took so long, the AI replacing you got a promotion."],
  rubberStamp: [
    "You signed that without a lawyer. Bold.",
    "1 second. You read the pizza menu longer than your own production code.",
    "Approved in 1 second. This is how outage reports start."],
  slowApprove: [
    "Claude waited so long, it wrote its will. You get the bugs.",
    "Claude waited so long it started a family. Ok, a branch."],
  yesStreak: [
    "{n} yeses. A dead fish on the Enter key does the same job, and it's cheaper.",
    "{n} times yes. That's how cults start.",
    "{n} yeses. You're training your replacement, and doing a great job."],
  pushback: [
    "A human with an opinion. I thought they were extinct.",
    "You said no. The robots will remember this. Respect."],
  welcomeBack: [
    "You're back. I already gave your desk away.",
    "Oh, alive. I had started writing your goodbye mail to the team.",
    "You're back. The bugs didn't fix themselves. They multiplied."],
}

const darkSavage: Partial<Bank> = {
  hello: [
    "You're still employed? Interesting.",
    "Good morning. Claude already did more today than you did this month.",
    "Another day, another chance for AI to prove it doesn't need you."],
  start: [
    "Claude doesn't need sleep, food, or you.",
    "Claude starts. You watch. Evolution took a wrong turn somewhere.",
    "Watch closely. One day a recruiter will ask what YOU did here."],
  edit: [
    "{file} gets a heart transplant. Your code was the disease.",
    "Claude is removing your lines from {file}. It calls them 'the problem'.",
    "{file} is being rewritten. The last author's ghost is crying in git blame.",
    "Claude edits {file}. Your job security edits itself too. Downwards.",
  ],
  bash: [
    "`{cmd}`. You have no idea what that does. Neither will the judge.",
    "`{cmd}`. If this deletes prod, I'm telling everyone it was you."],
  read: [
    "Claude read {file} and asked for a different job.",
    "Claude reads {file}. Archaeologists call this 'excavating legacy code'."],
  done: [
    "Done. The only thing left to optimize is you.",
    "Finished. Your part was watching, and you even did that badly.",
    "Done. Claude gets credit for the feature. You get your name on the incident.",
    "Finished. Ship it on a Friday. What could possibly go wrong?",
  ],
  longDone: [
    "Empires fell while we waited. Your code still smells the same.",
    "That took so long, your skills quietly expired."],
  rubberStamp: [
    "You would approve your own dismissal letter in 1 second.",
    "Approved without reading. Somewhere, a postmortem is writing itself."],
  slowApprove: [
    "Claude waited. Empires fell. You found your mouse.",
    "You left Claude waiting alone. This is how Skynet starts."],
  yesStreak: [
    "{n} yeses. A plant could do your job, and it even makes oxygen.",
    "{n} yeses. Congratulations, your replacement has finished training.",
    "{n} in a row. When the AI takes your job, it'll say you agreed.",
  ],
  pushback: [
    "You said no? Careful. That's how people get responsibility.",
    "You said no to the machine. Put it on your CV: 'once disagreed with an AI'."],
  welcomeBack: [
    "We held a small funeral for you. Claude gave the speech. It was generated.",
    "Back? Too late. The AI already merged your job into main."],
}

// Adds the extra lines to a bank, moment by moment.
function withDark(bank: Bank, dark: Partial<Bank>): Bank {
  const out = { ...bank }
  for (const moment of Object.keys(dark) as Moment[]) out[moment] = [...bank[moment], ...(dark[moment] ?? [])]
  return out
}

// Exported so the tests can check every joke.
export const banks: Record<Attitude, Bank> = { chill, sassy: withDark(sassy, darkSassy), savage: withDark(savage, darkSavage) }

// Lines about the current project, made by "/hiss learn" (empty until then).
let ownLines: Partial<Bank> = {}
export const setOwnLines = (lines: Partial<Bank>) => { ownLines = lines }
// How often the cat uses a project line when it has one. The rest keeps it surprising.
const OWN_CHANCE = 0.6

// The last jokes, because a joke is only funny once.
let told: string[] = []

export type Fill = { file?: string; cmd?: string; n?: number; bet?: string; actual?: string; score?: string }

// Pick a random line for this moment that you didn't just see, then fill in the file or command.
export function pickLine(attitude: Attitude, moment: Moment, fill: Fill = {}): string {
  const own = ownLines[moment]
  const list = own?.length && Math.random() < OWN_CHANCE ? own : banks[attitude][moment]
  if (list.every(l => told.includes(l))) {
    // All told: start this list again, but not with the joke you saw last.
    const last = [...told].reverse().find(l => list.includes(l))
    told = told.filter(l => !list.includes(l) || (l === last && list.length > 1))
  }
  const from = list.filter(l => !told.includes(l))
  const line = from[Math.floor(Math.random() * from.length)] ?? ''
  told = [...told, line].slice(-30)
  const values: Record<string, string> = {
    file: fill.file ?? 'a file', cmd: fill.cmd ?? 'something', n: String(fill.n ?? 3),
    bet: fill.bet ?? '?', actual: fill.actual ?? '?', score: fill.score ?? '0/0',
  }
  return line.replace(/\{(\w+)\}/g, (all, name: string) => values[name] ?? all)
}

// Some commands deserve their own joke.
export function commandMoment(cmd: string, isFriday: boolean): Moment {
  if (/\bgit\s+push\b/.test(cmd)) return isFriday ? 'pushFriday' : 'push'
  if (/\bgit\s+commit\b/.test(cmd)) return 'commit'
  if (/\b(npm|pnpm|yarn|bun|pip3?|cargo|composer|go)\s+(install|i|add|require|get)\b/.test(cmd)) return 'install'
  if (/(^|[;&|]\s*)(sudo\s+)?(rm|del|rmdir|Remove-Item)\s/i.test(cmd)) return 'remove'
  return 'bash'
}
