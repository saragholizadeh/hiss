// Calls you with a desktop notification.

import type { EngineInterface } from 'claude-code'

// Windows shows a notification only for an app it knows, so we use the name of Windows PowerShell.
const WINDOWS_APP = '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\\WindowsPowerShell\\v1.0\\powershell.exe'

// The command that shows a normal Windows notification. The text is one of the cat's own lines.
export function windowsNote(text: string): string[] {
  const safe = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/'/g, '&apos;').replace(/"/g, '&quot;')
  const script = [
    "$ErrorActionPreference = 'Stop'",
    '$null = [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]',
    '$null = [Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime]',
    '$xml = New-Object Windows.Data.Xml.Dom.XmlDocument',
    `$xml.LoadXml('<toast><visual><binding template=''ToastGeneric''><text>Hiss</text><text>${safe}</text></binding></visual></toast>')`,
    '$toast = New-Object Windows.UI.Notifications.ToastNotification $xml',
    `[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('${WINDOWS_APP}').Show($toast)`,
  ].join('; ')
  return ['powershell', '-NoProfile', '-NonInteractive', '-Command', script]
}

// Sends one notification. If that fails, "why" says it in plain words.
// Never put your message or your code in the text: other people may see your screen.
export async function callPerson($: EngineInterface, text: string): Promise<{ isSent: boolean; why: string }> {
  try {
    // First choice: the notifications Claude Code already uses in your terminal.
    const sent = await $.ui.notify(text, { title: 'Hiss' })
    if (sent.isSent) return { isSent: true, why: '' }
    // You turned notifications off: respect that.
    if (sent.reason !== 'no-channel' && sent.reason !== 'no-surface') return { isSent: false, why: 'Notifications are off in Claude Code.' }

    // The desktop app and many terminals have none, so ask your computer directly.
    const { platform } = await $.session.info()
    const isWindows = platform === 'windows'
    if (!isWindows && platform !== 'linux') return { isSent: false, why: 'This app or terminal has no notifications.' }
    const ran = await $.process.run(isWindows ? windowsNote(text) : ['notify-send', '--app-name=Hiss', 'Hiss', text], { timeoutMs: 15_000 })
    return ran.exitCode === 0 ? { isSent: true, why: '' } : { isSent: false, why: `Your computer said: ${ran.stderr.trim().slice(0, 300) || 'nothing'}` }
  } catch (error) {
    return { isSent: false, why: `It did not start: ${String(error).slice(0, 200)}` } // the reminder above the prompt still works
  }
}
