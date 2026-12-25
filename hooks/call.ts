// Calls you with a desktop notification.

import type { EngineInterface } from 'claude-code'

// Returns true if a notification was sent.
// Never put your message or your code in the text: other people may see your screen.
export async function callPerson($: EngineInterface, text: string): Promise<boolean> {
  try {
    // First choice: the notifications Claude Code already uses in your terminal.
    const sent = await $.ui.notify(text, { title: 'Hiss' })
    if (sent.isSent) return true
    // You turned notifications off: respect that.
    if (sent.reason !== 'no-channel' && sent.reason !== 'no-surface') return false

    // Some Linux terminals (like GNOME Terminal) have none, so ask the desktop directly.
    if ((await $.session.info()).platform !== 'linux') return false
    const ran = await $.process.run(['notify-send', '--app-name=Hiss', 'Hiss', text], { timeoutMs: 5_000 })
    return ran.exitCode === 0
  } catch {
    return false // no notification program: the reminder above the prompt still works
  }
}
