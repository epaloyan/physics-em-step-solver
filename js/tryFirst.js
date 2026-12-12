// Try it first: Find shows one step at a time, and the answer only after the last step (or when
// your own answer matches). One setting for every screen, remembered in this browser like the
// theme. Each screen marks what gives the answer away with data-reveal="answer", calls
// startProblem() with something that identifies the problem, and after drawing its solution calls
// holdBackSteps().

const STORAGE_KEY = 'em-step-solver-try-first';

function readSetting() {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'on';
  } catch {
    return false; // storage unavailable: start with the switch off
  }
}

// `shown` counts the steps showing (Infinity once everything is revealed); `problem` is the last
// problem drawn, so a change starts over at step 1.
const progress = { on: readSetting(), problem: '', shown: 1 };

export const tryFirstOn = () => progress.on;
export const allRevealed = () => progress.shown === Infinity;

export function setTryFirst(on) {
  progress.on = on;
  progress.shown = 1;
  try {
    localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off');
  } catch {
    // Storage unavailable: the switch lasts until the page closes.
  }
}

// Starts over at step 1 when `problem` (a string) differs from the last one. True when it did.
export function startProblem(problem) {
  if (problem === progress.problem) return false;
  progress.problem = problem;
  progress.shown = 1;
  return true;
}

export function revealAll() {
  progress.shown = Infinity;
}

// The switch, for screens that draw their own controls. `id` must be unique on the page.
export const tryFirstSwitchHtml = (id) =>
  `<label class="try-first-switch"><input type="checkbox" role="switch" id="${id}" ${progress.on ? 'checked' : ''}> Try it first <span class="try-first-note">(steps one at a time)</span></label>`;

// Hides every step in `solutionEl` after the first `shown`, and everything marked
// data-reveal="answer" until the last step shows, with a bar under the last step showing to go
// on. `redraw` draws the solution again; `log(action, details)` records Next step and Show the
// answer. Returns true when every step (and so the answer) is showing.
export function holdBackSteps(solutionEl, { redraw, log }) {
  const stages = [...solutionEl.querySelectorAll('.card.block .stage')].filter((element) => !element.closest('[data-reveal]'));
  const shown = Math.min(progress.shown, stages.length);
  const allShown = shown >= stages.length;
  stages.forEach((element, index) => {
    element.hidden = index >= shown;
  });
  solutionEl.querySelectorAll('.card.block').forEach((card) => {
    const cardStages = card.querySelectorAll('.stage');
    if (cardStages.length) card.hidden = [...cardStages].every((element) => element.hidden);
  });
  solutionEl.querySelectorAll('[data-reveal="answer"]').forEach((element) => {
    element.hidden = !allShown;
  });
  if (allShown) return true;
  const bar = document.createElement('div');
  bar.className = 'try-first-bar';
  bar.innerHTML = `<span>Step ${shown} of ${stages.length}. Work out the next step, then check.</span>
    <button type="button" class="find" id="next-step">Next step</button>
    <button type="button" class="ghost" id="show-all-steps">Show the answer</button>`;
  stages[shown - 1].closest('.card.block').after(bar);
  bar.querySelector('#next-step').addEventListener('click', () => {
    log('next-step', { step: shown + 1, of: stages.length });
    progress.shown += 1;
    redraw();
    solutionEl.querySelectorAll('.stage:not([hidden])')[progress.shown - 1]?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  });
  bar.querySelector('#show-all-steps').addEventListener('click', () => {
    log('show-answer', { step: shown, of: stages.length });
    revealAll();
    redraw();
  });
  return false;
}
