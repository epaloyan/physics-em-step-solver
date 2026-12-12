// Usage logging: short records of what people do in the app (searches that found nothing, errors,
// which quantity they pressed Find on, samples and practice problems opened), so Ellie can see
// where classmates get stuck when they try the app on Ellie's own laptop or phone.
//
// Records are saved only when the page runs on claude.ai signed in as the artifact's owner, the
// only account allowed to write its data. Anywhere else (the local server, a classmate's phone,
// a saved copy) logEvent does nothing. Records hold app events only, never names or accounts;
// a random visit id groups one visit's events together without saying who it was.

const MAX_EVENTS_PER_VISIT = 300;
const visitId = Math.random().toString(36).slice(2, 10);

let sent = 0;
let pending = []; // events from before the database answered
let events = null; // the "events" collection once writing is allowed, false when it never will be

export function logEvent(type, details = {}) {
  if (events === false || sent >= MAX_EVENTS_PER_VISIT) return;
  sent += 1;
  const record = { type, ...details, at: new Date().toISOString(), visit: visitId };
  if (events) save(record);
  else pending.push(record);
}

function save(record) {
  // A refused or failed write only loses this record; the app never waits on it or shows it.
  events.add(record).catch(() => {});
}

async function connect() {
  try {
    if (typeof window.claude?.use !== 'function') throw new Error('not on claude.ai');
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db || !(await user?.isOwner())) throw new Error('not the owner');
    events = db.collection('events');
    pending.forEach(save);
  } catch {
    events = false;
  }
  pending = [];
}

connect();
