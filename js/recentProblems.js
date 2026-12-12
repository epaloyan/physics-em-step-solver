// Recent problems: the last few problems solved on the equation screens, kept in this browser so
// one can be reopened (values filled back in and solved) after typing a new problem over it.
// Each entry is { tabId, caseId, title, values: { key: [raw, unit] }, target, targetUnit,
// direction, summary, answer }, where `summary` ("find E from Q = 2 nC, r = 50 cm") and `answer`
// ("71.9 N/C") are plain text, saved as shown when solved. Series & parallel and Several charges,
// which have lists instead of one box per value, keep their whole screen as `inputs` instead.

const STORAGE_KEY = 'em-step-solver-recent';
export const MAX_RECENT = 8;

// What makes two entries the same problem: the same case, target, values and directions (or
// screen inputs).
const signature = ({ tabId, caseId, target, values, direction, inputs }) => JSON.stringify([tabId, caseId, target, values, direction ?? {}, inputs ?? null]);

export const sameProblem = (a, b) => Boolean(a && b) && signature(a) === signature(b);

// The list with `entry` on top: a repeat of a problem already listed moves up instead of being
// listed twice, and only the newest MAX_RECENT are kept.
export function addRecent(list, entry) {
  return [entry, ...list.filter((other) => !sameProblem(other, entry))].slice(0, MAX_RECENT);
}

const isEntry = (entry) =>
  entry && typeof entry.tabId === 'string' && typeof entry.target === 'string' && entry.values && typeof entry.values === 'object' && typeof entry.summary === 'string';

// The saved list, newest first. Anything unreadable is dropped.
export function loadRecent() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter(isEntry).slice(0, MAX_RECENT) : [];
  } catch {
    return []; // storage unavailable or unreadable: nothing saved yet
  }
}

export function saveRecent(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Storage unavailable: the list lasts until the page closes, and nothing else breaks.
  }
}

const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// One button per problem, newest first; each button's data-recent is its place in the list.
export function recentListHtml(list) {
  return list
    .map(
      (entry, index) => `<li><button type="button" class="recent-problem" data-recent="${index}">
        <span class="recent-title">${escapeHtml(entry.title)}</span>
        <span class="recent-summary">${escapeHtml(entry.summary)} → <b>${escapeHtml(entry.answer)}</b></span>
      </button></li>`,
    )
    .join('');
}
