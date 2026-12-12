// How practice has gone on each topic tab, from the first answer to each problem: right or not.
// Showing the solution before answering counts as not right (Ellie's choice: looking first means
// it wasn't solved alone). Kept in this browser, and only the most recent answers count, so old
// mistakes stop counting once a topic is learned.

const STORAGE_KEY = 'em-step-solver-practice-record';
export const RECENT = 5; // how many recent answers per topic count
export const MIN_TRIES = 3; // fewer than this is too few to judge
export const NEEDS_WORK_BELOW = 0.7; // a share right below this suggests the topic needs work

// { tabId: [true, false, …] }, oldest first, at most RECENT per topic. Anything unreadable is dropped.
export function loadRecord() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return {};
    return Object.fromEntries(
      Object.entries(saved)
        .map(([tabId, results]) => [tabId, Array.isArray(results) ? results.filter((result) => typeof result === 'boolean').slice(-RECENT) : []])
        .filter(([, results]) => results.length),
    );
  } catch {
    return {}; // storage unavailable or unreadable: nothing recorded yet
  }
}

// Adds one first answer for a topic tab.
export function recordAnswer(tabId, right) {
  const record = loadRecord();
  record[tabId] = [...(record[tabId] ?? []), Boolean(right)].slice(-RECENT);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Storage unavailable: this answer isn't remembered, and nothing else breaks.
  }
}

// Forgets every practice answer on this device, for starting over.
export function clearRecord() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage unavailable: there was nothing saved to forget.
  }
}

// { tries, right, needsWork } for one topic's recent answers.
export function topicResults(results = []) {
  const right = results.filter(Boolean).length;
  return { tries: results.length, right, needsWork: results.length >= MIN_TRIES && right / results.length < NEEDS_WORK_BELOW };
}

// Tracks one practice problem, so only its first answer counts. `answered(verdict)` takes a
// checkAnswer verdict ('unreadable' doesn't count, since the number can be fixed and checked
// again); `revealed()` counts a look at the solution before any answer as not right.
export function trackProblem(tabId) {
  let counted = false;
  const count = (right) => {
    if (counted) return;
    counted = true;
    recordAnswer(tabId, right);
  };
  return {
    answered: (verdict) => verdict !== 'unreadable' && count(verdict === 'correct'),
    revealed: () => count(false),
  };
}
