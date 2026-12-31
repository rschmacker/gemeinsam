// Sends notifications to our phones. Runs on Supabase, not in the app.
//   key:    the public key a phone needs to sign up for notifications
//   test:   sends a test notification to the phone that asks for it
//   remind: called every 5 minutes (supabase/schedule.sql), sends what is due
// "remind" needs no password: the database decides what is due and gives out each
// reminder only once, so a stranger calling it can't cause anything that wouldn't happen
// anyway, and gets no information back.
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

type Device = { endpoint: string; p256dh: string; auth: string }
type Message = { title: string; body: string; badge?: number }

const url = Deno.env.get('SUPABASE_URL')!
// Supabase provides its own keys to every function, as {"default": "sb_..."}
function supabaseKey(name: string): string {
  const keys: Record<string, string> = JSON.parse(Deno.env.get(name)!)
  return keys.default ?? Object.values(keys)[0]
}
const publicKey = supabaseKey('SUPABASE_PUBLISHABLE_KEYS')
const secretKey = supabaseKey('SUPABASE_SECRET_KEYS')
// Our own key pair for push, see README.md
const vapid = {
  // Apple and Google want to know who sends: a web address is enough
  subject: 'https://rschmacker.github.io/gemeinsam/',
  publicKey: Deno.env.get('TODO_VAPID_PUBLIC_KEY')!,
  privateKey: Deno.env.get('TODO_VAPID_PRIVATE_KEY')!,
}

const admin = createClient(url, secretKey, { auth: { persistSession: false } })

// Returns whether it was handed over to Apple / Google
async function send(device: Device, message: Message): Promise<boolean> {
  const request = webpush.generateRequestDetails(
    { endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } },
    JSON.stringify(message),
    // If the phone is off, keep the message for 6 hours. A newer one replaces it.
    { vapidDetails: vapid, TTL: 6 * 60 * 60, urgency: 'high', topic: 'reminder' },
  )
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const response = await fetch(request.endpoint, {
        method: 'POST',
        headers: request.headers as Record<string, string>,
        body: request.body,
        signal: AbortSignal.timeout(8000),
      })
      const text = await response.text()
      if (response.ok) return true
      console.error(`Push service answered ${response.status}: ${text}`)
      if (response.status === 404 || response.status === 410) {
        // Notifications were switched off or the app was removed from this phone
        await admin.from('todo_devices').delete().eq('endpoint', device.endpoint)
        return false
      }
      if (response.status < 500 && response.status !== 429) return false
    } catch (error) {
      console.error(`Push service not reached: ${error}`)
    }
    if (attempt === 1) await new Promise((resolve) => setTimeout(resolve, 2000))
  }
  return false
}

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': '*, authorization',
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { headers })
  const { action, endpoint } = await request.json().catch(() => ({}))

  if (action === 'key') return Response.json({ key: vapid.publicKey }, { headers })

  if (action === 'test') {
    // Asks the database as the person who is logged in, so only their own phones are found
    const user = createClient(url, publicKey, {
      auth: { persistSession: false },
      global: { headers: { Authorization: request.headers.get('Authorization') ?? '' } },
    })
    const { data } = await user
      .from('todo_devices')
      .select('endpoint, p256dh, auth')
      .eq('endpoint', String(endpoint))
    const device = data?.[0] as Device | undefined
    const sent =
      device !== undefined &&
      (await send(device, { title: 'Es klappt', body: 'So sehen deine Erinnerungen aus.' }))
    return Response.json({ sent }, { headers })
  }

  if (action === 'remind') {
    const { data, error } = await admin.rpc('todo_claim_reminders')
    if (error) {
      console.error(error)
      return new Response(null, { status: 500, headers })
    }
    const reminders = data as (Device & Message)[]
    const results = await Promise.all(
      reminders.map(({ title, body, badge, ...device }) => send(device, { title, body, badge })),
    )
    if (results.length > 0) {
      console.log(`Reminders sent: ${results.filter(Boolean).length} of ${results.length}`)
    }
    return new Response(null, { status: 204, headers })
  }

  return new Response(null, { status: 400, headers })
})
