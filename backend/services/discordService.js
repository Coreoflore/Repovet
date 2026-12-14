import { env } from '../config/env.js';
import { log, deadline, track } from '../utils/runtime.js';
const recent = new Map();
let pending = 0;
// The caller supplies an event name only. Never forward text, identifiers or stack traces.
const events = {
  created: 'Interview created',
  completed: 'Report completed',
  limited: 'Requests throttled',
  mail: 'Email delivery failed',
  error: 'API error',
  fatal: 'Process stopping',
};
export function notify(event) {
  const url = ['mail', 'error', 'fatal'].includes(event)
    ? process.env.DISCORD_WEBHOOK_URL
    : process.env.DISCORD_LOGS_WEBHOOK_URL;
  if (!url || !Object.hasOwn(events, event) || pending >= 3 || recent.get(event) > Date.now())
    return;
  recent.set(event, Date.now() + 60000);
  pending++;
  track(
    fetch(url, {
      method: 'POST',
      redirect: 'error',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: events[event], allowed_mentions: { parse: [] } }),
      signal: deadline(env.DISCORD_TIMEOUT_MS),
    })
      .then(async (res) => {
        await res.body?.cancel();
        if (!res.ok) log.warn({ status: res.status }, 'Notification unavailable');
      })
      .catch(() => log.warn('Notification failed'))
      .finally(() => pending--)
  );
}
