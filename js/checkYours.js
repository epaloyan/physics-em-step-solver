// "Check yours": under an answer, the student types the answer they worked out by hand and it's
// compared with the app's, naming a likely slip the same way practice does. Used by every screen
// that gives a single answer. What's typed is kept for one problem's target (`key`) only.

import { checkAnswer, feedbackHtml } from './practice.js';
import { allRevealed, tryFirstOn } from './tryFirst.js';
import { siUnit, UNITS, withUnit } from './units.js';

const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

let card = { key: '', typed: '', unit: '', open: false };
// The answer being checked: { symbol, category, problem: { values, asks, answerSI }, solving }.
// `solving` ({ topic, symbolOf }) lets it name the exact value behind a slip; without it, it
// still names the general kind (a power of ten, twice, a flipped sign).
let current = null;

// Opens the card, as when Try it first starts a new problem.
export function openCheckYours() {
  card.open = true;
}

// The card's HTML. `key` names the problem's target, so switching targets starts fresh.
export function checkYoursHtml({ key, symbol, category, problem, solving = null }) {
  if (card.key !== key) card = { key, typed: '', unit: siUnit(category), open: tryFirstOn() };
  current = { symbol, category, problem, solving };
  const options = UNITS[category].map(([unit]) => `<option${unit === card.unit ? ' selected' : ''}>${unit}</option>`).join('');
  return `<details class="card my-answer" id="my-answer"${card.open ? ' open' : ''}>
    <summary>${tryFirstOn() && !allRevealed() ? 'Worked it out? Check your answer' : 'Got a different answer? Check yours'}</summary>
    <p class="my-answer-intro">Type the answer you worked out. If it's off, the app looks for the slip that would give it.</p>
    <div class="practice-answer">
      <label class="vsym" for="my-answer-input">${symbol} =</label>
      <input id="my-answer-input" value="${escapeHtml(card.typed)}" autocomplete="off" spellcheck="false" enterkeyhint="go">
      <select id="my-answer-unit" aria-label="Your answer's unit">${options}</select>
      <button type="button" class="find" id="my-answer-check">Check</button>
    </div>
    <div id="my-answer-feedback" aria-live="polite">${feedback(checked())}</div>
  </details>`;
}

// The typed answer checked against the solution, or null when nothing's typed yet.
function checked() {
  if (!card.typed.trim() || !current) return null;
  return checkAnswer(card.typed, card.unit, current.problem, current.category, current.solving);
}

function feedback(result) {
  if (!result) return '';
  if (result.verdict === 'correct') return `<p class="practice-result good"><b>That matches.</b> ${current.symbol} = ${withUnit(result.correct, card.unit)}.</p>`;
  return feedbackHtml(result, current.symbol, card.unit);
}

// Wires the card after it's on the page. `log(result)` records each check; `revealAll()` shows
// every step, called when an answer matches while Try it first is holding steps back.
export function wireCheckYours({ log, revealAll }) {
  const element = document.getElementById('my-answer');
  if (!element) return;
  element.addEventListener('toggle', () => {
    card.open = element.open;
  });
  const check = () => {
    card.typed = document.getElementById('my-answer-input').value;
    card.unit = document.getElementById('my-answer-unit').value;
    const result = checked();
    if (result) log(result);
    document.getElementById('my-answer-feedback').innerHTML = feedback(result);
    if (result?.verdict === 'correct' && tryFirstOn() && !allRevealed()) revealAll();
  };
  document.getElementById('my-answer-check').addEventListener('click', check);
  document.getElementById('my-answer-input').addEventListener('keydown', (event) => {
    if (event.key === 'Enter') check();
  });
}
