/** The few things the Android app must do differently from the website. */
import { Capacitor } from '@capacitor/core'
import type { PriceAlert } from './alerts'

export const isApp = Capacitor.isNativePlatform()

const RUNNER = 'np.com.sudeepsigdel.kitta.alerts'

/** Downloads do nothing inside an app, so the file is offered to the share sheet instead. */
export async function saveFile(name: string, url: string) {
  if (!isApp) {
    Object.assign(document.createElement('a'), { href: url, download: name }).click()
    return
  }
  const [{ Filesystem, Directory }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')])
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1])
    reader.onerror = () => reject(reader.error)
    void fetch(url).then((r) => r.blob()).then((blob) => reader.readAsDataURL(blob), reject)
  })
  const { uri } = await Filesystem.writeFile({ path: name, data, directory: Directory.Cache })
  // Closing the share sheet rejects, which is not a failure.
  await Share.share({ files: [uri] }).catch(() => {})
}

export function saveText(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  void saveFile(name, url).finally(() => URL.revokeObjectURL(url))
}

export async function askToNotify() {
  if (isApp) {
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    await LocalNotifications.requestPermissions()
  } else if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
    await Notification.requestPermission()
  }
}

export async function notify(title: string, body: string) {
  try {
    if (isApp) {
      const { LocalNotifications } = await import('@capacitor/local-notifications')
      await LocalNotifications.schedule({ notifications: [{ id: Math.floor(Math.random() * 1e9), title, body }] })
    } else if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      new Notification(title, { body })
    }
  } catch {
    // Some phone browsers only allow notifications from a service worker; the banner still shows.
  }
}

/** Tells the background check whether to remind about dates, and for which shares. */
export async function syncReminders(on: boolean, symbols: string[]) {
  if (!isApp) return
  const { BackgroundRunner } = await import('@capacitor/background-runner')
  await BackgroundRunner.dispatchEvent({ label: RUNNER, event: 'reminders', details: { on, symbols } }).catch(() => {})
}

/** Gives the background check the current alerts. */
export async function syncAlerts(alerts: PriceAlert[]) {
  if (!isApp) return
  const { BackgroundRunner } = await import('@capacitor/background-runner')
  await BackgroundRunner.dispatchEvent({ label: RUNNER, event: 'sync', details: { alerts } }).catch(() => {})
}
