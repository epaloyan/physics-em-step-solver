// Practice problems: a tab's sample problem with fresh random numbers, and answer checking.

import { solve } from './solver.js';
import { formatNumber, fromSI, NO_UNIT, parseNumber, toSI, UNITS, withUnit } from './units.js';

// Values that stay as written, because changing them would make no physical sense:
// a fundamental charge or mass, and unitless numbers like κ or the power n.
const FIXED_UNITS = new Set(['e', 'mₑ', 'mₚ']);
const FIXED_CATEGORIES = new Set(['ratio']);
const TRIES = 30;
const TOLERANCE = 0.02;
// How exactly a wrong answer must fit a slip pattern. Tighter than TOLERANCE, because a looser fit
// would also match many unrelated wrong answers by coincidence.
const SLIP_TOLERANCE = 0.01;

// Rounds to two significant figures, the way numbers usually appear in problems.
const twoSignificant = (x) => (x === 0 ? 0 : Number(x.toPrecision(2)));

function varyValue(raw, unit, category, random) {
  const number = parseNumber(raw);
  if (number === 0 || FIXED_UNITS.has(unit) || FIXED_CATEGORIES.has(category)) return raw;
  // A random factor between 0.5 and 2, spread evenly on a log scale.
  let varied = twoSignificant(number * 2 ** (2 * random() - 1));
  if (category === 'count') varied = Math.max(1, Math.round(varied));
  if (category === 'angle' && unit === '°') varied = Math.max(-90, Math.min(90, varied));
  return String(varied);
}

// Each level with what it means, shown wherever levels are picked so "Easy" isn't read as an
// easy topic.
export const LEVELS = [
  { id: 'easy', label: 'Easy', meaning: 'plug straight in' },
  { id: 'medium', label: 'Medium', meaning: 'rearrange one equation' },
  { id: 'hard', label: 'Hard', meaning: 'two or more equations' },
];

// How hard a solved problem is, from its solution: two or more equations is hard, one equation
// that has to be rearranged is medium, and one you can plug straight into is easy.
export function difficultyOf(result) {
  if (result.steps.length > 1) return 'hard';
  return result.steps[0].algebra.length > 0 ? 'medium' : 'easy';
}

const threeSignificant = (x) => Number(x.toPrecision(3));

// Every problem one sample can become: its own question, plus asking for each of its other values
// instead (finding C from U and V, not just U from C and V). Each comes with its difficulty.
// `vary` turns a sample value into the one shown, so the same code serves random and fixed numbers.
function problemsFromSample(topic, example, vary) {
  const values = {};
  const known = {};
  for (const [key, [raw, unit]] of Object.entries(example.values)) {
    const { category } = topic.variables[key];
    const shown = vary(raw, unit, category);
    values[key] = [shown, unit];
    known[key] = toSI(parseNumber(shown), category, unit);
  }
  const original = solve(topic, known, example.asks);
  if (original.value === undefined) return [];

  // The sample's own answer becomes a given, shown the way a problem would state it.
  const { category: askedCategory } = topic.variables[example.asks];
  const answerShown = threeSignificant(fromSI(original.value, askedCategory, example.answerUnit));
  values[example.asks] = [String(answerShown), example.answerUnit];

  const problems = [];
  for (const [asks, [, unit]] of Object.entries(values)) {
    const { category } = topic.variables[asks];
    if (FIXED_UNITS.has(unit) || FIXED_CATEGORIES.has(category)) continue;
    const givens = Object.fromEntries(Object.entries(values).filter(([key]) => key !== asks));
    const givenSI = Object.fromEntries(
      Object.entries(givens).map(([key, [raw, givenUnit]]) => [key, toSI(parseNumber(raw), topic.variables[key].category, givenUnit)]),
    );
    const result = solve(topic, givenSI, asks);
    if (result.value === undefined) continue;
    problems.push({ values: givens, asks, answerUnit: unit, answerSI: result.value, level: difficultyOf(result) });
  }
  return problems;
}

// The levels a topic can offer, worked out from its samples as written.
export function practiceLevels(topic) {
  const levels = new Set(topic.examples.flatMap((example) => problemsFromSample(topic, example, (raw) => raw).map((p) => p.level)));
  return LEVELS.map(({ id }) => id).filter((id) => levels.has(id));
}

// Returns { values: { key: [raw, unit] }, asks, answerUnit, answerSI, level } for a random sample of
// `topic` with new numbers, at `level` if one is given ('easy', 'medium' or 'hard'). Without a level
// it asks the sample's own question. Returns null if no try gives numbers the physics allows (for
// example r < R when inside) at that level.
export function makePracticeProblem(topic, random = Math.random, level = null) {
  for (let attempt = 0; attempt < TRIES; attempt++) {
    const example = topic.examples[Math.floor(random() * topic.examples.length)];
    const problems = problemsFromSample(topic, example, (raw, unit, category) => varyValue(raw, unit, category, random));
    const matching = level ? problems.filter((problem) => problem.level === level) : problems.filter((problem) => problem.asks === example.asks);
    if (matching.length) return matching[Math.floor(random() * matching.length)];
  }
  return null;
}

// Compares a typed answer with the right one. Returns { verdict, correct, slip, mistake, ratio }
// where verdict is 'correct', 'wrong' or 'unreadable', correct is the right answer in the chosen
// unit, ratio is typed / correct, and for a wrong answer:
//   - mistake names a specific slip on one given that reproduces the answer, or is null (only
//     when `solving` = { topic, symbolOf } is passed, so the problem can be redone)
//   - slip describes a general pattern, or is null:
//     { sign: flipped?, power: off by 10^power, factor: one of SLIP_FACTORS or null }
export function checkAnswer(typed, unit, problem, category, solving = null) {
  const correct = fromSI(problem.answerSI, category, unit);
  const answer = parseNumber(typed);
  if (answer === null || Number.isNaN(answer)) return { verdict: 'unreadable', correct, slip: null, mistake: null };
  if (correct === 0) return { verdict: Math.abs(answer) < 1e-12 ? 'correct' : 'wrong', correct, slip: null, mistake: null };
  if (Math.abs(answer - correct) <= Math.abs(correct) * TOLERANCE) return { verdict: 'correct', correct, slip: null, mistake: null };
  const ratio = answer / correct;
  const mistake = solving ? findMistake(problem, toSI(answer, category, unit), solving) : null;
  return { verdict: 'wrong', correct, ratio, slip: findSlip(ratio), mistake };
}

const DEGREES = Math.PI / 180;
const siUnitOf = (category) => UNITS[category].find(([, factor]) => factor === 1)?.[0];

// The specific slips to try on one given, each as { value: the wrong SI value, text: what to say }.
// `shown` is the given as written ("5 cm").
function whatIfs(category, unit, number, valueSI, symbol, shown) {
  const tries = [];
  if (category === 'angle') {
    if (unit === '°') {
      tries.push({ value: number, text: `Your answer matches taking ${symbol} = ${shown} as ${formatNumber(number)} radians: check that your calculator is in degrees mode.` });
    }
    tries.push({
      value: Math.PI / 2 - valueSI,
      text: `Your answer matches using ${formatNumber(90 - valueSI / DEGREES)}° for ${symbol} instead of ${shown}: check whether this formula needs sin or cos of the angle.`,
    });
    return tries;
  }
  const siUnit = siUnitOf(category);
  if (siUnit && unit !== siUnit && valueSI !== number) {
    tries.push({
      value: number,
      text: `Your answer matches using ${symbol} = ${shown} as if it were ${formatNumber(number)} ${siUnit}. Convert it first: ${shown} = ${withUnit(valueSI, siUnit)}.`,
    });
  }
  if (category === 'length') {
    tries.push({ value: valueSI * 2, text: `Your answer matches using twice ${symbol} (${withUnit(number * 2, unit)}): check you used a radius, not a diameter.` });
    tries.push({ value: valueSI / 2, text: `Your answer matches using half of ${symbol} (${withUnit(number / 2, unit)}): check you didn’t halve a value that’s already a radius or distance.` });
  }
  return tries;
}

// Redoes the problem with one slip at a time on one given, and returns { text } for the first that
// gives the student's answer (in SI), or null. A slip that doesn't change the answer (a given the
// formula doesn't use) is skipped.
function findMistake(problem, answerSI, { topic, symbolOf }) {
  if (!problem.values || !topic) return null;
  const known = {};
  const givens = [];
  for (const [key, [raw, unit]] of Object.entries(problem.values)) {
    const category = topic.variables[key]?.category;
    const number = parseNumber(raw);
    if (!category || number === null) return null;
    known[key] = toSI(number, category, unit);
    if (FIXED_UNITS.has(unit) || FIXED_CATEGORIES.has(category) || category === 'count') continue;
    givens.push({ key, category, unit, number, shown: unit === NO_UNIT ? formatNumber(number) : withUnit(number, unit) });
  }
  const close = (a, b) => Math.abs(a - b) <= Math.abs(b) * SLIP_TOLERANCE;
  for (const { key, category, unit, number, shown } of givens) {
    for (const { value, text } of whatIfs(category, unit, number, known[key], symbolOf(key), shown)) {
      let wrongSI;
      try {
        wrongSI = solve(topic, { ...known, [key]: value }, problem.asks).value;
      } catch {
        continue;
      }
      if (!Number.isFinite(wrongSI) || close(wrongSI, problem.answerSI)) continue;
      if (close(answerSI, wrongSI)) return { text };
      if (close(-answerSI, wrongSI)) return { text: `${text} The sign is flipped too.` };
    }
  }
  return null;
}

// Factors that come from common slips, with what to check for each. Plain 1 comes first, so a
// wrong sign or a power of ten alone is reported as just that. Only 1, 2 and ½ also combine with a
// power of ten (a unit slip on top of a missing ½ is believable); letting every factor combine
// would match about one random wrong answer in five by coincidence, and give confident bad advice.
const PI_HINT = 'check the π’s in the formula, like μ₀I / (2πr) or 1 / (4πε₀).';
const SLIP_FACTORS = [
  { value: 1, text: null, withPowers: true },
  { value: 2, text: 'It’s exactly twice the right size: check for a ½ in the formula, like ½CV² or ½mv².', withPowers: true },
  { value: 0.5, text: 'It’s exactly half the right size: check for a missing 2, like 2πr or 2ε₀.', withPowers: true },
  { value: 4, text: 'It’s 4 times too big: check a squared value, like using the diameter where the radius goes.' },
  { value: 0.25, text: 'It’s a quarter of the right size: check a squared value, like using the radius where the diameter goes.' },
  ...[
    ['π', Math.PI],
    ['2π', 2 * Math.PI],
    ['4π', 4 * Math.PI],
  ].flatMap(([name, value]) => [
    { value, text: `It’s ${name} times too big: ${PI_HINT}` },
    { value: 1 / value, text: `It’s ${name} times too small: ${PI_HINT}` },
  ]),
];

// The first slip factor that, times a whole power of ten, explains the ratio, or null.
function findSlip(ratio) {
  const size = Math.abs(ratio);
  for (const factor of SLIP_FACTORS) {
    const exponent = Math.log10(size / factor.value);
    const power = Math.round(exponent);
    if ((power === 0 || factor.withPowers) && Math.abs(exponent - power) < Math.log10(1 + SLIP_TOLERANCE)) {
      const slip = { sign: ratio < 0, power, factor: factor.value === 1 ? null : factor };
      return slip.sign || slip.power || slip.factor ? slip : null;
    }
  }
  return null;
}

// How far off an answer with no recognizable slip is: "3× too high", "20% too low".
function howFarOff(ratio) {
  const size = Math.abs(ratio);
  const rounded = (x) => parseFloat(x.toPrecision(2));
  if (size >= 1.5) return `about ${rounded(size)}× too high`;
  if (size <= 1 / 1.5) return `about ${rounded(1 / size)}× too low`;
  return `about ${Math.round(Math.abs(size - 1) * 100)}% too ${size > 1 ? 'high' : 'low'}`;
}

const result = (good, html) => `<p class="practice-result ${good ? 'good' : 'bad'}">${html}</p>`;

// The message shown after checking an answer, from checkAnswer's result. Shared by practice on
// the tabs and the Study page's quiz.
export function feedbackHtml({ verdict, correct, slip, mistake, ratio }, symbol, unit) {
  if (verdict === 'correct') return result(true, `<b>Correct!</b> ${symbol} = ${withUnit(correct, unit)}.`);
  if (verdict === 'unreadable') return result(false, '<b>Can’t read that number.</b> Type something like 1.8e6 or 1.8×10^6.');
  if (mistake) return result(false, `<b>Close: this looks like one slip.</b> ${mistake.text}`);
  if (!slip) {
    return result(false, `<b>Not quite.</b> Your answer is ${howFarOff(ratio)}. Check each step, or look at the solution to compare.`);
  }
  const hints = [
    slip.sign && 'The sign is flipped: check which way it points, or the signs of the charges.',
    slip.power && `It’s off by a factor of 10<sup>${String(slip.power).replace('-', '−')}</sup>: check unit prefixes, like mm → m or µC → C.`,
    slip.factor?.text,
  ].filter(Boolean);
  const title = hints.length > 1 ? 'Close: this looks like a couple of slips.' : 'Close: this looks like one slip.';
  return result(false, `<b>${title}</b> ${hints.join(' ')}`);
}

const andList = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);

// The hint for a practice problem: which equation to start with and why, with no numbers, so the
// algebra and arithmetic are still the student's. `symbolOf` gives a variable's (or constant's)
// symbol. Empty when the problem can't be redone.
export function hintHtml(topic, problem, symbolOf) {
  const known = {};
  for (const [key, [raw, unit]] of Object.entries(problem.values)) {
    const category = topic.variables[key]?.category;
    if (!category) return '';
    known[key] = toSI(parseNumber(raw), category, unit);
  }
  const { steps } = solve(topic, known, problem.asks);
  if (!steps?.length) return '';
  const [{ equation, target }] = steps;
  const form = equation.form.replace(/\{(\w+)\}/g, (_, key) => symbolOf(key));
  const givens = equation.variables.filter((key) => key !== target && key in problem.values).map(symbolOf);
  const use = `<b>${equation.name}</b>, <span class="hint-eq">${form}</span>`;
  if (steps.length > 1) {
    return `<p class="practice-hint"><b>Hint:</b> this takes ${steps.length} equations. First find ${symbolOf(target)} with ${use}.</p>`;
  }
  return `<p class="practice-hint"><b>Hint:</b> use ${use}. You want ${symbolOf(target)}${givens.length ? `, and you know ${andList(givens)}` : ''}.</p>`;
}

// A sentence like "Given Q = 3.4 µC, R = 12 cm and r = 5 cm, find E."
export function describeProblem(problem, symbolOf) {
  const givens = Object.entries(problem.values).map(([key, [raw, unit]]) => {
    const number = formatNumber(parseNumber(raw));
    return `${symbolOf(key)} = ${unit === NO_UNIT ? number : `${number} ${unit}`}`;
  });
  const list = givens.length < 2 ? givens.join('') : `${givens.slice(0, -1).join(', ')} and ${givens.at(-1)}`;
  return `Given ${list}, find ${symbolOf(problem.asks)}.`;
}

const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// What each level's problems take, to say why a level is greyed out.
const LEVEL_MEANINGS = {
  easy: 'plugs straight into one equation',
  medium: 'needs one equation rearranged',
  hard: 'takes two or more equations',
};

// The Easy | Medium | Hard buttons above a practice problem. `available` lists the levels with
// problems; `selected` is the current problem's level, if any. A greyed-out level gets a line
// saying why, since a button's hover text never shows on a phone.
export function levelPickerHtml(available, selected) {
  const buttons = LEVELS.map(
    ({ id, label }) =>
      `<button type="button" data-level="${id}" aria-pressed="${selected === id}" ${available.includes(id) ? '' : 'disabled'}>${label}</button>`,
  ).join('');
  return `<span class="segmented level-picker" role="group" aria-label="Difficulty">${buttons}</span>${missingLevelNote(available)}`;
}

// "Hard is greyed out: no problem on this tab takes two or more equations." With only one level
// left, it says what every problem takes instead.
function missingLevelNote(available) {
  const missing = LEVELS.filter(({ id }) => !available.includes(id));
  if (!missing.length || !available.length) return '';
  const names = missing.map(({ label }) => label).join(' and ');
  const reason = missing.length === 1 ? `no problem on this tab ${LEVEL_MEANINGS[missing[0].id]}` : `every problem on this tab ${LEVEL_MEANINGS[available[0]]}`;
  return `<span class="level-note">${names} ${missing.length === 1 ? 'is' : 'are'} greyed out: ${reason}.</span>`;
}

// The box where a practice answer is typed and checked. `practice` holds what's typed so far:
// { typed, unit, feedback, revealed }.
// `canHint` adds a Hint button (on screens that can write a hint for the problem).
export function practiceCardHtml(practice, symbol, category, canHint = false) {
  const options = UNITS[category].map(([unit]) => `<option${unit === practice.unit ? ' selected' : ''}>${unit}</option>`).join('');
  return `<div class="card practice-card">
    <p class="eyebrow">Your answer</p>
    <div class="practice-answer">
      <label class="vsym" for="practice-input">${symbol} =</label>
      <input id="practice-input" value="${escapeHtml(practice.typed)}" autocomplete="off" spellcheck="false">
      <select id="practice-unit" aria-label="Answer unit">${options}</select>
      <button type="button" class="find" id="practice-check">Check</button>
    </div>
    <div id="practice-hint-box">${practice.hint ?? ''}</div>
    <div id="practice-feedback" aria-live="polite">${practice.feedback}</div>
    <div class="practice-actions">
      ${canHint && !practice.hint && !practice.revealed ? '<button type="button" class="ghost" id="practice-hint">Hint</button>' : ''}
      ${practice.revealed ? '' : '<button type="button" class="ghost" id="practice-reveal">Show solution</button>'}
      <button type="button" class="ghost" id="practice-new">New problem</button>
    </div>
  </div>`;
}

// Connects the practice card's buttons. Check (or Enter) stores what's typed in `practice`, checks
// it against `practice.answerSI`, shows the feedback, and passes the verdict to `answered`.
// `solving` ({ topic, symbolOf }) lets the feedback redo the problem to name a specific slip.
export function wirePracticeCard(practice, symbol, category, { reveal, next, answered, hinted = () => {}, hint = null, solving = null }) {
  const check = () => {
    practice.typed = document.getElementById('practice-input').value;
    practice.unit = document.getElementById('practice-unit').value;
    const checked = checkAnswer(practice.typed, practice.unit, practice, category, solving);
    practice.feedback = feedbackHtml(checked, symbol, practice.unit);
    document.getElementById('practice-feedback').innerHTML = practice.feedback;
    answered(checked.verdict);
  };
  document.getElementById('practice-check').addEventListener('click', check);
  document.getElementById('practice-input').addEventListener('keydown', (event) => {
    if (event.key === 'Enter') check();
  });
  document.getElementById('practice-reveal')?.addEventListener('click', reveal);
  // A hint doesn't count against the practice record: the algebra and numbers are still yours.
  document.getElementById('practice-hint')?.addEventListener('click', (event) => {
    // Screens that don't solve with the solver's equations write their own hint (`hint`).
    practice.hint = hint ? hint() : solving ? hintHtml(solving.topic, practice, solving.symbolOf) : '';
    document.getElementById('practice-hint-box').innerHTML = practice.hint;
    event.currentTarget.remove();
    hinted();
  });
  document.getElementById('practice-new').addEventListener('click', next);
}
