// Notifications on this phone. The phone signs up with Apple (or Google) and gets an
// address; we save it in the database, and supabase/functions/todo-push sends to it.
import { supabase, toError } from './supabase'

export type PushStatus =
  | 'unsupported' // iPhone: only works when opened from the Home Screen
  | 'denied' // switched off in the phone's settings
  | 'off'
  | 'on'

const supported =
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

// Remembers that reminders were switched on here, see restorePush()
const ON_KEY = 'gemeinsam-push'

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return
  navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {})
  // After a tap on a notification while the app is still open
  navigator.serviceWorker.addEventListener('message', (event) => {
    if (event.data === 'show-today') window.location.hash = '#/'
  })
}

async function currentSubscription() {
  const registration = await navigator.serviceWorker.ready
  return registration.pushManager.getSubscription()
}

export async function getPushStatus(): Promise<PushStatus> {
  if (!supported) return 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  if (Notification.permission !== 'granted' || !localStorage.getItem(ON_KEY)) return 'off'
  return (await currentSubscription()) ? 'on' : 'off'
}

async function callFunction<T>(body: object): Promise<T> {
  const { data, error } = await supabase.functions.invoke('todo-push', { body })
  if (error) throw toError(error)
  return data as T
}

// Signs this phone up and saves its address for the logged-in person
async function subscribe() {
  const registration = await navigator.serviceWorker.ready
  const { key } = await callFunction<{ key: string }>({ action: 'key' })
  const options = { userVisibleOnly: true, applicationServerKey: key }
  const subscription = await registration.pushManager.subscribe(options).catch(async () => {
    // Signed up before with another key: start over
    await (await registration.pushManager.getSubscription())?.unsubscribe()
    return registration.pushManager.subscribe(options)
  })
  const { endpoint, keys } = subscription.toJSON()
  const { error } = await supabase.rpc('todo_save_device', {
    endpoint,
    p256dh: keys?.p256dh,
    auth: keys?.auth,
  })
  if (error) throw toError(error)
  localStorage.setItem(ON_KEY, 'on')
}

// Must be called directly from a tap, otherwise the iPhone doesn't show its question
export async function enablePush(): Promise<PushStatus> {
  const permission = await Notification.requestPermission()
  if (permission === 'granted') await subscribe()
  return getPushStatus()
}

export async function disablePush() {
  localStorage.removeItem(ON_KEY)
  if (!supported) return
  const registration = await navigator.serviceWorker.getRegistration()
  const subscription = await registration?.pushManager.getSubscription()
  if (!subscription) return
  await supabase.from('todo_devices').delete().eq('endpoint', subscription.endpoint)
  await subscription.unsubscribe()
}

// The phone can change its address on its own, or someone else logs in on it. So if
// reminders are on, save the current address again whenever the app starts.
export async function restorePush() {
  if (!supported || Notification.permission !== 'granted' || !localStorage.getItem(ON_KEY)) return
  await subscribe()
}

export async function sendTestPush() {
  const subscription = await currentSubscription()
  const { sent } = await callFunction<{ sent: boolean }>({
    action: 'test',
    endpoint: subscription?.endpoint,
  })
  if (!sent) throw new Error('Die Probe kam nicht an. Schalte die Erinnerungen aus und wieder ein.')
}

// The number on the app icon. Only works once notifications are allowed on the iPhone.
export function showBadge(count: number) {
  navigator.setAppBadge?.(count).catch(() => {})
}

export async function signOut() {
  // A logged-out phone should not show our tasks any more
  await disablePush().catch(() => {})
  showBadge(0)
  // "local": only this phone; the other apps and devices stay logged in
  await supabase.auth.signOut({ scope: 'local' })
}
