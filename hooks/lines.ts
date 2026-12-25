// The cat's line bank. {file} and {cmd} get replaced with what Claude is touching.
// Three attitudes, so people pick how much roasting they can take.

export type Attitude = 'chill' | 'sassy' | 'savage'
export type Moment =
  | 'hello' | 'start' | 'edit' | 'read' | 'done' | 'longDone'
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
  start: [
    "Ok, Claude is on it. Let's watch together.",
    "Stay here with me, this part is interesting.",
    "Claude is working. You don't have to hurry.",
    "Here we go. One step at a time.",
    "Claude starts. I'll tell you when something happens.",
  ],
  edit: ["Claude is changing {file}. Want to peek?", "{file} is getting some love right now."],
  read: ["Claude is reading {file}. Homework time for it.", "Reading {file}... it's learning your code."],
  done: [
    "Done! Take a quick look before you move on.",
    "Finished. Did anything surprise you?",
    "Done. One small look now saves you time later.",
    "Finished. Read the first file, the rest gets easier.",
    "Done. You asked, it's there. Nice teamwork.",
  ],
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
  thinking: [
    "Claude is thinking. Take a breath, and stay with me.",
    "Still working. Stretch a little, I'm watching it.",
    "Nothing on the screen yet. That's normal, it's reading.",
    "A good moment to think about what you want to do next.",
    "Still working. Drink some water, I'm watching.",
    "It takes a little longer. Stay with me.",
  ],
  back: ["Welcome back.", "Good to see you again."],
  lost: ["No problem, I kept your place."],
  callDone: ["I kept your place."],
  callAnswer: ["It waits for you."],
  question: ["Claude has a question for you. Take your time.", "Your turn. Claude wants to know what you think."],
  commit: ["A commit. Nice, a safe point to come back to."],
  push: ["Pushing. Your work is on its way."],
  pushFriday: ["A Friday push. Check it once more before the weekend."],
  install: ["A new package. Worth a quick look at what it does."],
  remove: ["Claude is deleting something: {cmd}. Check that you don't need it."],
  testsPass: [
    "Tests pass. Good work, both of you.",
    "All green. That feels good, doesn't it?",
  ],
  testsFail: [
    "Tests fail. That's what they are for. Let's look.",
    "Red for now. A bug you see here is a bug your users never see.",
  ],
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
  betNoEdit: ["No files changed. Nobody wins. Even the AI gave up.", "Claude touched nothing. Your bet dies a quiet, meaningless death."],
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
  remove: ["{cmd}. Do you have a backup? No? Cute.", "Something gets deleted. No funeral, no flowers."],
  testsPass: [
    "Tests pass. So it works, or the tests are lying. I know which one.",
    "All green. Enjoy it. Prod is waiting in the dark.",
  ],
  testsFail: ["Tests fail. At least something here is honest.", "Red. The tests looked at your code and screamed."],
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
  betPlaced: ["Bet on {bet}. I'm already preparing my laugh.", "{bet}? Ok. I'll write the goodbye speech for your career."],
  betWin: ["{bet}. Correct. Even you get lucky sometimes. Record: {score}", "Right on {bet}! Screenshot it, it won't happen again. Record: {score}"],
  betLose: ["{actual}, not {bet}. Your codebase is a stranger to you. Record: {score}", "You bet {bet}. Claude chose {actual}. The AI knows your code better. Again. Record: {score}"],
  betNoEdit: ["No edits. Your bet died alone, like your side projects.", "Claude changed nothing. No winner. You were lucky."],
  betInvite: ["No bet? Right, guessing would need knowing your own code.", "Add #bet <file>. Or keep pretending you know where the bug is."],
  betNoTests: ["No tests ran. Your bet and your test coverage: both zero."],
  newWeek: ["New week, same habits? Type /hiss last week. It will hurt."],
  thinking: [
    "Claude thinks. You breathe. Everybody has a role.",
    "Every second here, it learns to live without you.",
    "Look at the screen. This is your replacement's job interview, and it's going well.",
    "Silence. Like the team chat after your last deploy.",
  ],
  back: ["The human returns. Nobody clapped.", "You again. I had just sold your chair.", "Oh no, it's alive."],
  lost: [
    "You forgot what you do here. Your boss has the same question.",
    "Lost again. Claude knows your plan better than you do.",
  ],
  callDone: ["One of you two is still working. Guess who.", "It didn't need you. Come back and pretend."],
  callAnswer: ["Click yes, like you always do.", "It needs a human. You were the only one left."],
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
  remove: ["{cmd}. If that was the wrong folder, I saw nothing.", "Deleted code. The only clean code you ever had."],
  testsPass: ["Tests pass. They check nothing, but they pass.", "Green. Even the tests have given up on you."],
  testsFail: ["Tests fail. They have standards. One of you should.", "All red, like the budget after your last idea."],
}

// Dark humor: about developer life (AI taking jobs, prod fires, legacy code), never about real harm.
// Chill mode stays friendly, so only sassy and savage get these.
const darkSassy: Partial<Bank> = {
  hello: [
    "Good news: you still have a job. I checked twice. I was surprised too.",
    "New session. Same bugs. Everybody is one day older.",
    "Welcome back. Nobody who wrote this codebase before you is still here.",
    "You again. Good. The bugs were asking about you.",
    "New session. Let's break something together.",
    "Hi. Somebody has to watch Claude. Sadly, it's you.",
    "Good news: prod is still alive. We can change that today.",
  ],
  start: [
    "Claude does in 2 minutes what took you a week. Don't think about it too long.",
    "Claude works all night and never asks for a raise. Your boss knows this too.",
    "Sit down. We're about to find out whose fault this is. It's yours.",
    "Every prompt you send trains your replacement. Anyway, eyes here.",
    "Watch now. Later you'll want to know who to blame.",
    "Here we go. Every line it writes is a line you can't explain in the meeting.",
    "Claude works, you watch. One of you costs 20 dollars a month. Guess who stays.",
    "Ok, it starts. If this breaks prod, we both saw nothing.",
    "Your keyboard can rest now. It has suffered enough.",
    "Watch the screen. The next bug is being born right now.",
    "Put the phone down. Nobody in there misses you.",
    "Claude is on it. Remember when this was your job?",
    "It starts. Stay, so you can tell the police what you saw.",
    "Your idea, Claude's work. In school this was called cheating.",
    "It started. Do you have a backup? Your face says no.",
    "You typed one sentence, Claude does the rest. Please don't tell your boss.",
    "Go on, Claude. The human will sit here and look important.",
  ],
  edit: [
    "{file} is on the operating table. Nobody washed their hands.",
    "Claude is hiding the evidence in {file}. Act normal.",
    "Say goodbye to old {file}. It died as it lived: without documentation.",
    "{file} had one job. So did you.",
    "RIP old {file}. It never had tests, and now it never will.",
    "Claude is inside {file}. Count your functions when it leaves.",
    "The old bugs are moving out of {file}. New ones are moving in.",
    "Claude changes {file}. In one week you'll ask: who did this?",
    "{file} worked yesterday. Let's see about today.",
    "Goodbye, old {file}. You were bad, but we knew you.",
    "{file} is changing. Look now, or look at 3am.",
  ],
  read: [
    "Claude opened {file}. Like a crime scene, but with worse variable names.",
    "Claude is reading {file}. The comments in there were written by people long gone."],
  done: [
    "Done. You'll understand this code one day. At 3am, with prod on fire.",
    "Done. Your name is on it, so it's your funeral.",
    "Finished. It works, and nobody knows why. Just like your career.",
    "Done. It works on Claude's machine. Yours? We'll find out Friday at 5pm.",
    "Finished. If it breaks in prod, remember who clicked accept.",
    "Done. It took Claude a minute. Tell your boss it took you two days.",
    "Finished. Read it now, or read it at 3am when prod is down.",
    "Done. Somewhere in there is a bug with your name on it.",
    "It's done. You did nothing, and you did it very well.",
    "Finished. Don't ask me if it works. I'm a cat, not a liar.",
    "Done. If it works, you wrote it. If it breaks, Claude did.",
    "Claude is done. Your turn. Don't worry, nobody expects much.",
    "Finished. One more day without getting fired.",
    "Done. The old code is dead. Nobody cried.",
    "It looks good. The last one looked good too, and you remember that night.",
    "Done. Now check it, like the senior you say you are.",
    "Finished. The next developer will hate you for this. The next developer is you.",
  ],
  longDone: [
    "That took ages. Three JavaScript frameworks were born and died.",
    "It took so long that your ticket is legacy code now.",
    "That took so long, the AI replacing you got a promotion.",
    "It took so long that you forgot the question. I didn't.",
    "Long work, big change. Big changes are where the bugs live. Go look.",
    "That took long. Your coffee is cold and your code is different.",
  ],
  rubberStamp: [
    "You signed that without reading. People lose their house like that.",
    "1 second. You read the pizza menu longer than your own production code.",
    "Approved in 1 second. This is how outage reports start.",
    "You said yes before your eyes arrived.",
    "That was fast. It could have been 'delete everything', and you said yes.",
    "Approved. What was it? You don't know. I do. I won't tell.",
  ],
  slowApprove: [
    "Claude waited so long, it wrote its will. You get the bugs.",
    "Claude waited so long it started a family. Ok, a branch."],
  yesStreak: [
    "{n} yeses. A dead fish on the Enter key does the same job, and it's cheaper.",
    "{n} times yes. That's how cults start.",
    "{n} yeses. You're training your replacement, and doing a great job.",
    "{n} times yes. My food bowl has more opinions.",
  ],
  pushback: [
    "A human with an opinion. I thought they were extinct.",
    "You said no. The robots will remember this. Respect.",
    "You stopped it. Good. I don't trust it either.",
    "A real doubt! So somebody is awake in there.",
  ],
  welcomeBack: [
    "You're back. I already gave your desk away.",
    "Oh, alive. I had started writing your goodbye mail to the team.",
    "You're back. The bugs didn't fix themselves. They multiplied.",
    "You're back. Claude didn't notice. I did.",
    "Long break. The code didn't get better alone. Nobody is surprised.",
  ],
  betPlaced: [
    "{bet}? You say that like you know the code. Ok, let's see.",
    "Your bet: {bet}. I'm not laughing yet. I'm waiting.",
    "{bet}. I wrote it down. No crying later.",
  ],
  betWin: [
    "{bet}. You were right. I need to sit down. Record: {score}",
    "{bet}, correct. So you do read your code. At night? In secret? Record: {score}",
  ],
  betLose: [
    "{actual}, not {bet}. You work here, yes? Record: {score}",
    "You said {bet}. It was {actual}. Your own code is laughing at you. Record: {score}",
  ],
  betNoEdit: [
    "No file changed. You didn't lose. It only feels like it.",
  ],
  betInvite: [
    "Which file will it change? You don't know? It's YOUR project. Add #bet <file>.",
    "Guess how many files it changes: add #bet 3. Wrong? I'll be kind. (I won't.)",
    "Will the tests pass? Add #bet pass or #bet fail. Be honest.",
  ],
  betNoTests: [
    "No tests ran. You bet on something that doesn't exist. Bold.",
  ],
  thinking: [
    "Claude is reading what you wrote last year. It needs a moment alone.",
    "Quiet, isn't it? Your office will sound like this next year.",
    "Claude is thinking about who to blame. You're the only one here.",
    "You want to check your phone now. Your phone knows it too. Don't.",
    "Still working. It doesn't need coffee, holidays, or you.",
    "If you leave now, Claude will name the variables alone.",
    "Thinking takes time. You wouldn't know.",
    "While you wait: when did you last test your backup? Exactly.",
    "Nothing moves. Like your career, but this will end soon.",
    "Your boss is thinking too: why do I pay two of them?",
    "The people who looked away early are now called 'former employees'.",
    "It's thinking about your code. I would cry, but I'm a cat.",
    "You wait for Claude. Your users wait for you. Nobody is happy.",
    "Somewhere a server is dying right now. Maybe it's yours. Keep watching.",
    "Claude doesn't have a phone. That's why it will get your desk.",
    "10 seconds without a new line and you already look bored. Claude saw that.",
  ],
  back: [
    "Oh, it lives.",
    "And? Was the phone worth it?",
    "You're back. The code changed. You didn't.",
    "You found the way home. I'm surprised.",
  ],
  lost: [
    "I'm a cat made of 40 pixels, and I remember more than you.",
    "Don't worry. Your colleagues don't know what you do here either.",
    "Write it down next time. Oh wait, I do that for you.",
  ],
  callDone: [
    "Come and look, before somebody merges it.",
    "It's finished. You're not.",
    "Your phone will still be there tomorrow. Your job, maybe.",
  ],
  callAnswer: [
    "Nothing happens without you. Enjoy it, this won't last.",
    "It doesn't get tired of waiting. Your users do.",
    "One click. Then you can go back to your phone.",
  ],
  question: [
    "Claude asks before it guesses. Your colleagues could learn from it.",
    "It needs a decision. Wake up, this is the part they pay you for.",
    "A question for you. 'I don't know' is an answer too. You use it a lot.",
    "Claude stopped. Nothing moves until you say something.",
    "It's your turn. Say something smart. Or just say something.",
  ],
  commit: [
    "A commit. The message will say 'fix', and nobody will ever know what.",
    "A commit. One day a new colleague will read it and quit.",
    "A commit. Now the crime has a date and a name.",
    "A commit. Git will remember this longer than your friends will remember you.",
    "Saved in git forever. Yes, the bad parts too.",
  ],
  push: [
    "git push. If the phone rings in 10 minutes, don't pick up.",
    "Pushing. The pipeline will tell everybody what you did.",
    "There it goes. Say goodbye to the last version that worked.",
    "Pushing. Now it's real. Now it can wake people up at night.",
    "Pushing. Somebody has to review this. Buy them a coffee. A big one.",
  ],
  install: [
    "A new package. It brings 200 friends you never invited.",
    "A new package. One bored teenager somewhere can now break your company.",
    "A new package. When its author stops answering, it's your code. Congratulations.",
    "Another package. You'll learn its name on the day it breaks.",
    "Installing. Nobody reads what's inside. You won't either.",
  ],
  remove: [
    "Claude is deleting something: {cmd}. I hope git knows about it.",
    "{cmd}. One second to delete. Weeks to explain.",
  ],
  testsPass: [
    "The tests pass. The bug just learned to hide better.",
    "All green. The bug isn't dead. It moved to prod.",
    "Tests pass. Who wrote them? Claude. Who checked them? Nobody. Sleep well.",
    "Green. Take a picture, you'll need it in court.",
    "The tests pass. Your users will find the rest.",
    "All green. They said that before the last fire, too.",
    "Tests pass. Did Claude fix the code, or the test? Go and look.",
  ],
  testsFail: [
    "Tests fail. Good. Better here than in front of all your users.",
    "Red. Claude broke it, and your name is on the commit.",
    "Tests fail. Quick, say 'it works on my machine'.",
    "Red. Somebody will say 'just run it again'. Don't be that person.",
    "The tests fail. The code is dead. Now find out who killed it.",
    "Red. One of you two broke it. Claude says it was you.",
  ],
}

const darkSavage: Partial<Bank> = {
  hello: [
    "You're still employed? Interesting.",
    "Good morning. Claude already did more today than you did this month.",
    "Another day, another chance for AI to prove it doesn't need you.",
    "You're here. The project was doing fine until now.",
    "Another day, another chance to be replaced.",
    "Hi. Claude asked if you could stay home today.",
  ],
  start: [
    "Claude doesn't need sleep, food, or you.",
    "Claude starts. You watch. Evolution took a wrong turn somewhere.",
    "Watch closely. One day a recruiter will ask what YOU did here.",
    "It writes code, you write 'ok'. One of these jobs still exists in 2 years.",
    "Claude works. Try to look useful.",
    "Years of experience, and now you watch a robot type.",
    "It started without you. Get used to that sentence.",
    "You can leave. Nothing here will change. That's the sad part.",
    "Stay and watch. It's the closest you'll get to good code today.",
    "Claude does your work. I do your thinking. And you?",
  ],
  edit: [
    "{file} gets a heart transplant. Your code was the disease.",
    "Claude is removing your lines from {file}. It calls them 'the problem'.",
    "{file} is being rewritten. The last author's ghost is crying in git blame.",
    "Claude edits {file}. Your job security edits itself too. Downwards.",
    "Claude is in {file}. Every line it deletes is one of yours.",
    "{file} is being saved. From you.",
    "Claude didn't ask who wrote {file}. It knows.",
    "Look at {file} now. This is what it looks like when somebody cares.",
    "{file} was your best work. That's why we need Claude.",
  ],
  read: [
    "Claude read {file} and asked for a different job.",
    "Claude reads {file}. Mummies are in better shape than this code."],
  done: [
    "Done. The only thing left to optimize is you.",
    "Finished. Your part was watching, and you even did that badly.",
    "Done. Claude gets credit for the feature. You get your name on the incident.",
    "Finished. Ship it on a Friday. What could possibly go wrong?",
    "Done. You'll read every line, right? Sorry, I had to laugh.",
    "Finished. It needed a minute. You needed a minute to type the question.",
    "Done. When it breaks, you can't explain it. Everybody will see that.",
    "Done. The best part of this code: you didn't write it.",
    "Finished. Your only job is to check it. And you're on your phone already.",
    "Done. Put it in prod. What's one more fire?",
    "Finished. Claude made this look easy. You made it look impossible for a week.",
  ],
  longDone: [
    "Empires fell while we waited. Your code still smells the same.",
    "That took so long, your skills quietly expired.",
    "It worked, you scrolled. Only one of you got better.",
    "A long one. You'll look at it for 4 seconds and say 'looks good'.",
    "All this time, and nobody noticed you were gone.",
  ],
  rubberStamp: [
    "You would approve your own dismissal letter in 1 second.",
    "Approved without reading. Somewhere, a postmortem is writing itself.",
    "A monkey would look longer, and it can't read.",
    "You approve like somebody pays you per click.",
    "One day you'll say yes to the wrong thing this fast. I'll bring snacks.",
  ],
  slowApprove: [
    "Claude waited. Empires fell. You found your mouse.",
    "You left Claude waiting alone. This is how Skynet starts."],
  yesStreak: [
    "{n} yeses. A plant could do your job, and it even makes oxygen.",
    "{n} yeses. Congratulations, your replacement has finished training.",
    "{n} in a row. When the AI takes your job, it'll say you agreed.",
    "{n} yeses. They could replace you with a stamp. A stamp doesn't need a salary.",
  ],
  pushback: [
    "You said no? Careful. That's how people get responsibility.",
    "You said no to the machine. Put it on your CV: 'once disagreed with an AI'.",
    "You think now? Today? Without a warning?",
    "Good. Fight it. It never sleeps, but you're very stubborn.",
  ],
  welcomeBack: [
    "We held a small funeral for you. Claude gave the speech. It was generated.",
    "Back? Too late. The AI already merged your job into main.",
    "You're back. And it was so productive here.",
  ],
  betPlaced: [
    "{bet}? That's not a bet, that's a cry for help.",
    "You bet on {bet}. Your record is already afraid.",
  ],
  betWin: [
    "{bet}. Right. Who told you? Record: {score}",
  ],
  betLose: [
    "{bet}? It was {actual}. How long have you worked here? Record: {score}",
    "{actual}. You said {bet}. A coin knows this project better. Record: {score}",
  ],
  betNoEdit: [
    "No file changed. You guessed, and it did nothing. Two useless things at once.",
  ],
  betInvite: [
    "It's your project, and you can't guess the file? Add #bet <file>, coward.",
    "Add #bet fail to your message. With your code it's easy money.",
    "Add #bet 3: you say Claude changes 3 files. Go on, be wrong in public.",
  ],
  thinking: [
    "Claude is thinking about the code. Nobody is thinking about you.",
    "It would be faster, but it has to read your code first.",
    "Quiet. Your phone will sound like this after the layoffs.",
    "You wait and do nothing. It's the part of the job you're best at.",
    "If you close the laptop now, the project gets better.",
    "Nobody asked where you are. Think about that.",
    "Your replacement is thinking. Please don't disturb it.",
    "Look at it go. It never says 'I'll do it tomorrow'.",
    "Somewhere a junior costs half and watches the screen. Just saying.",
    "It has to understand what you did here. Nobody else could.",
    "One of you is working right now. Your boss can see which one.",
  ],
  back: [
    "Look, it can still walk.",
    "You're back. The average here just went down.",
    "Oh. I told everybody you quit. They were fine with it.",
  ],
  lost: [
    "You again, without a plan. At least that never changes.",
    "I know what you did here. I wish I didn't.",
  ],
  callDone: [
    "It asked for somebody better. We only have you.",
    "Everybody can see your empty chair.",
  ],
  callAnswer: [
    "A robot is waiting for a human. It picked the wrong one.",
    "Say yes or no. You only know one of them.",
  ],
  question: [
    "Claude has a question. It still believes in you. That's its worst bug.",
    "It asks you. There was nobody else. Really nobody.",
    "A decision! Your big moment. Please don't say 'whatever you think'.",
    "Answer it. It's the last thing they can't automate. Yet.",
  ],
  commit: [
    "A commit. Now git has to live with it too.",
    "Your name on code you didn't read. Brave. Stupid, but brave.",
    "A commit. In court this is called a signed confession.",
    "A commit. The only proof that you were here today.",
  ],
  push: [
    "git push. Somebody has to review this now. I would quit.",
    "git push. The servers did nothing wrong, and look what they get.",
    "Pushing. Now your mistake belongs to the whole team.",
    "Pushing. Turn off your phone tonight. Trust me.",
  ],
  install: [
    "A new package. You'll never read it, and it will stay here longer than you.",
    "Installing. One day this line will be in the news.",
    "A package for this? Somewhere your old teacher is crying.",
    "More code that nobody here understands. It will feel at home.",
  ],
  remove: [
    "{cmd}. Cheaper than fixing it.",
  ],
  testsPass: [
    "All green. So the tests are as blind as your code review.",
    "Tests pass. Prod will give you the real exam.",
    "Green. A test that can't fail always passes. Go and check yours.",
    "Tests pass. Don't smile. You didn't write them.",
    "All green. The bug is happy too. Now it can travel to prod.",
  ],
  testsFail: [
    "Red. Even your tests don't want to work with you.",
    "Tests fail. Somebody should say sorry to the computer.",
    "Red. Don't look surprised. Nobody else is.",
    "The tests fail. Your plan B is to delete them, right? I know you.",
    "Tests fail. And this was the easy part.",
  ],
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

// Roasts of your real code wait here for a quiet moment: Claude starts, or it is thinking.
// Each one is told once, then it is gone.
let roasts: string[] = []
export const addRoasts = (lines: string[]) => { roasts = [...roasts, ...lines].slice(-12) }
// A changed file makes its old roasts wrong. No name = drop all.
export const dropRoasts = (about = '') => { roasts = roasts.filter(line => !line.startsWith(about)) }

// How often the cat uses a project line when it has one. The rest keeps it surprising.
const OWN_CHANCE = 0.6

// A joke is only funny once. So the cat remembers when it told each one, also in your next session.
const REST_MS = 3 * 24 * 60 * 60 * 1000
let told: Record<string, number> = {}
let clock = 0
let count = 0
// Only a short code of the joke is saved, not its text.
const codeOf = (line: string) => [...line].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36)

// Adds what other sessions told, and forgets what is old enough to be funny again.
export function setTold(saved: unknown, now: number) {
  clock = now
  const all = Object.entries({ ...(saved as Record<string, number> | undefined), ...told })
  told = Object.fromEntries(all.filter(([, when]) => now - when < REST_MS))
}
export const toldJokes = () => told

// These carry news, so the cat always says something. In all other moments it stays quiet when it has no fresh joke.
const ALWAYS: Moment[] = [
  'hello', 'rubberStamp', 'yesStreak', 'pushback', 'betPlaced', 'betWin', 'betLose', 'betNoEdit', 'betNoTests',
  'newWeek', 'back', 'lost', 'callDone', 'callAnswer', 'remove', 'testsPass', 'testsFail',
]

export type Fill = { file?: string; cmd?: string; n?: number; bet?: string; actual?: string; score?: string }

// Pick a random line that you didn't see in the last days, then fill in the file or command. '' = nothing fresh.
export function pickLine(attitude: Attitude, moment: Moment, fill: Fill = {}): string {
  const fresh = (lines: string[] = []) => lines.filter(line => told[codeOf(line)] === undefined)
  const bank = fresh(banks[attitude][moment])
  const isQuiet = moment === 'start' || moment === 'thinking'
  const own = isQuiet && roasts.length ? roasts.slice(0, 1) : fresh(ownLines[moment])
  const list = own.length && (!bank.length || Math.random() < OWN_CHANCE) ? own : bank
  let line = list[Math.floor(Math.random() * list.length)]
  if (!line) {
    if (!ALWAYS.includes(moment)) return ''
    // All told: take the one you saw longest ago.
    const when = (joke: string) => told[codeOf(joke)] ?? 0
    line = [...banks[attitude][moment]].sort((a, b) => when(a) - when(b))[0] ?? ''
  }
  told[codeOf(line)] = clock + (count += 1)
  roasts = roasts.filter(roast => roast !== line)
  const values: Record<string, string> = {
    file: fill.file ?? 'a file', cmd: fill.cmd ?? 'something', n: String(fill.n ?? 3),
    bet: fill.bet ?? '?', actual: fill.actual ?? '?', score: fill.score ?? '0/0',
  }
  return line.replace(/\{(\w+)\}/g, (all, name: string) => values[name] ?? all)
}
