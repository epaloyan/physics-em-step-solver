// The Several charges case of Electric fields: a list of charges with positions, a point P, and
// Find buttons for the net field or the net force at P, worked as a vector sum. Practice mode
// gives random charges to work on paper (see superpositionPractice.js).

import { superposition as tab } from './topics.js';
import { formatNumber, parseNumber, toSI, UNITS } from './units.js';
import { fewestSigFigs, sigFigLine } from './sigFigs.js';
import { findableForSuperposition, MAX_CHARGES, missingForSuperposition, superpose } from './superposition.js';
import { logEvent } from './usageLog.js';
import { pastedProblemHtml } from './wordProblem.js';
import { LEVELS, levelPickerHtml, practiceCardHtml, wirePracticeCard } from './practice.js';
import { trackProblem } from './practiceRecord.js';
import { chargesHintHtml, describeChargesProblem, makeChargesProblem } from './superpositionPractice.js';
import { holdBackSteps, revealAll, setTryFirst, startProblem, tryFirstOn, tryFirstSwitchHtml } from './tryFirst.js';
import { checkYoursHtml, openCheckYours, wireCheckYours } from './checkYours.js';

const TAB_ID = 'electric';

const DEFAULT_CHARGE_UNIT = 'µC';

// What Find can solve for here, in the order the rows appear.
const TARGETS = {
  E: 'Net electric field at P',
  F: 'Net force on the charge at P',
};

const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const emptyCharge = () => ({ value: '', unit: DEFAULT_CHARGE_UNIT, x: '', y: '' });

// What the user has typed. Kept while they visit other tabs.
const state = {
  positionUnit: 'cm',
  charges: [emptyCharge(), emptyCharge()],
  point: { x: '', y: '' },
  pointCharge: { value: '', unit: DEFAULT_CHARGE_UNIT },
  exampleIndex: null,
  target: null, // 'E' or 'F' after a Find, null before
};

let panelEl;
let solutionEl;
let pasted = null; // a pasted word problem's { text, note }, shown above the inputs; not saved
// Practice, kept out of `state` so it isn't saved: practiceMode is on once Practice problem is
// tapped; practice is the current problem, with what's typed in the answer box.
let practiceMode = false;
let practice = null;
// Working a practice problem on paper: the inputs aren't used until the solution is shown.
const practicing = () => practiceMode && !practice?.revealed;
let onChange; // called whenever what's typed changes, so the app can remember it
let onSolved; // called with { target, summary, answer } after a problem is solved, for Recent problems
// Which parts the last update could read ({ charges, point, pointCharge }), for pressing Enter.
let lastKnown = { charges: false, point: false, pointCharge: false };

export function showSuperposition(panel, solution, changed, solved) {
  panelEl = panel;
  solutionEl = solution;
  onChange = changed;
  onSolved = solved;
  renderPanel();
  update();
}

// What's typed, for saving, and putting a saved copy back (already checked by savedInputs.js).
export const superpositionInputs = () => structuredClone(state);
// A practice or quiz problem filled in and solved, for a quiz question's "See the steps".
export function loadSuperpositionProblem(problem) {
  applyProblem(problem);
  state.exampleIndex = null;
  state.target = problem.target;
  pasted = null;
  practiceMode = false;
  practice = null;
}

// Putting inputs back (a reload, or reopening a recent problem) also leaves practice.
export function restoreSuperpositionInputs(saved) {
  Object.assign(state, structuredClone(saved));
  pasted = null;
  practiceMode = false;
  practice = null;
}

// What's typed, with units, for "Ask about this step".
export function superpositionGivens() {
  const withUnit = (value, unit) => `${value.trim()} ${unit}`;
  const givens = state.charges
    .filter((charge) => charge.value.trim())
    .map((charge, i) => `q${i + 1} = ${withUnit(charge.value, charge.unit)} at (${charge.x}, ${charge.y}) ${state.positionUnit}`);
  givens.push(`P at (${state.point.x}, ${state.point.y}) ${state.positionUnit}`);
  if (state.pointCharge.value.trim()) givens.push(`Charge at P = ${withUnit(state.pointCharge.value, state.pointCharge.unit)}`);
  return givens;
}

// Fills in a word problem Claude read (shaped like a sample) and finds what it asks for.
export function loadSuperpositionWordProblem(problem, text, note) {
  applyProblem(problem);
  state.exampleIndex = null;
  state.target = problem.asks;
  pasted = { text, note };
  stopPractice();
  renderPanel();
  update();
}

function stopPractice() {
  practiceMode = false;
  practice = null;
}

function openPractice() {
  stopPractice();
  practiceMode = true;
  pasted = null;
  state.exampleIndex = null;
  state.target = null;
  renderPanel();
  update();
}

function startPractice(level) {
  const problem = makeChargesProblem(level);
  logEvent('practice', { tab: TAB_ID, situation: tab.id, level, found: true });
  practiceMode = true;
  practice = { ...problem, typed: '', unit: problem.answerUnit, feedback: '', revealed: false, track: trackProblem(TAB_ID) };
  state.exampleIndex = null;
  state.target = null;
  renderPanel();
  update();
  document.getElementById('practice-input').focus();
}

// Fills the screen with the practice problem's charges and shows its steps.
function revealPractice() {
  practice.track.revealed();
  applyProblem(practice);
  state.target = practice.target;
  practice.revealed = true;
  renderPanel();
  update();
}

function practiceBox() {
  const level = LEVELS.find(({ id }) => id === practice?.level);
  return `<p class="problem"><b>Practice problem${level ? ` · ${level.label}` : ''}</b>${levelPickerHtml(LEVELS.map(({ id }) => id), practice?.level)}${
    practice ? `${describeChargesProblem(practice)} Work it out on paper, then enter your answer below.` : ''
  }</p>`;
}

// Puts `html` in the answer area, under the practice answer box while there's a problem.
function setSolution(html) {
  solutionEl.innerHTML = (practice ? practiceCardHtml(practice, practice.symbol, practice.category, true) : '') + html;
  if (practice) {
    wirePracticeCard(practice, practice.symbol, practice.category, {
      reveal: revealPractice,
      next: () => startPractice(practice.level),
      answered: practice.track.answered,
      hint: () => chargesHintHtml(practice),
      hinted: () => logEvent('hint', { where: 'practice', tab: TAB_ID, situation: tab.id }),
    });
  }
}

function applyProblem(example) {
  state.positionUnit = example.positionUnit;
  state.charges = example.charges.map(([value, unit, x, y]) => ({ value, unit, x, y }));
  state.point = { x: example.point[0], y: example.point[1] };
  state.pointCharge = { value: example.pointCharge[0], unit: example.pointCharge[1] };
}

function loadExample(index) {
  const example = tab.examples[index];
  pasted = null;
  stopPractice();
  applyProblem(example);
  state.exampleIndex = index;
  state.target = null;
}

const unitOptions = (category, selected) =>
  UNITS[category].map(([unit]) => `<option${unit === selected ? ' selected' : ''}>${unit}</option>`).join('');

const input = (id, value, label, field) =>
  `<input id="${id}" data-field="${field}" value="${escapeHtml(value)}" aria-label="${label}" autocomplete="off" spellcheck="false" enterkeyhint="go">`;

// Draws the inputs. Typing only updates the solution, so the box being typed in keeps focus.
function renderPanel() {
  const example = tab.examples[state.exampleIndex];
  const chargeRows = state.charges
    .map(
      (charge, i) => `<div class="charge-row" data-index="${i}">
        <span class="vsym">q<sub>${i + 1}</sub></span>
        ${input(`sp-q${i}`, charge.value, `Charge ${i + 1} value`, 'value')}
        <select id="sp-q${i}-unit" data-field="unit" aria-label="Charge ${i + 1} unit">${unitOptions('charge', charge.unit)}</select>
        <button type="button" class="remove-charge" aria-label="Remove charge ${i + 1}" ${state.charges.length === 1 ? 'disabled' : ''}>×</button>
        <div class="position">
          <label for="sp-q${i}-x">x</label>${input(`sp-q${i}-x`, charge.x, `Charge ${i + 1} x position`, 'x')}
          <label for="sp-q${i}-y">y</label>${input(`sp-q${i}-y`, charge.y, `Charge ${i + 1} y position`, 'y')}
        </div>
      </div>`,
    )
    .join('');

  panelEl.innerHTML = `
    <div class="examples" role="group" aria-label="Sample problems"><span class="examples-label">Sample problems</span>${tab.examples
      .map((sample, i) => `<button type="button" class="chip" data-example="${i}" aria-pressed="${i === state.exampleIndex}">${escapeHtml(sample.title)}</button>`)
      .join('')}<span class="examples-label">Practice with new numbers</span><button type="button" class="chip practice-chip" aria-pressed="${practiceMode}">Practice problem</button></div>
    ${example ? `<p class="problem"><b>Sample problem</b>${escapeHtml(example.text)}</p>` : pasted && !practiceMode ? pastedProblemHtml(pasted) : ''}
    ${practiceMode ? practiceBox() : ''}
    <div class="combination-inputs" ${practicing() ? 'hidden' : ''}>
    <div class="picker-row sp-units">
      <label class="picker-label" for="sp-position-unit">Positions in</label>
      <select id="sp-position-unit">${unitOptions('length', state.positionUnit)}</select>
    </div>
    <h3 class="sp-heading">Charges</h3>
    <div class="charge-list">${chargeRows}</div>
    <button type="button" class="ghost" id="sp-add" ${state.charges.length >= MAX_CHARGES ? 'disabled' : ''}>+ Add charge</button>
    <h3 class="sp-heading">Point P</h3>
    <div class="charge-row point-row">
      <span class="vsym">P</span>
      <div class="position">
        <label for="sp-px">x</label>${input('sp-px', state.point.x, 'P x position', 'px')}
        <label for="sp-py">y</label>${input('sp-py', state.point.y, 'P y position', 'py')}
      </div>
    </div>
    <div class="charge-row point-charge-row">
      <label class="point-charge-label" for="sp-pq">Charge at P <span>(only for the force)</span></label>
      ${input('sp-pq', state.pointCharge.value, 'Charge at P value', 'pq')}
      <select id="sp-pq-unit" aria-label="Charge at P unit">${unitOptions('charge', state.pointCharge.unit)}</select>
    </div>
    <h3 class="sp-heading">Find</h3>
    ${Object.entries(TARGETS)
      .map(
        ([key, name]) => `<div class="vrow sp-find" data-target="${key}">
          <span class="vsym" aria-hidden="true">${key}</span>
          <span class="sp-find-name">${name}</span>
          <button type="button" class="find" data-target="${key}" aria-pressed="false" aria-label="Solve for ${name}">Find</button>
        </div>`,
      )
      .join('')}
    <div class="row-actions">
      <button type="button" class="ghost" id="sp-clear">Clear all</button>
      ${practiceMode ? '' : tryFirstSwitchHtml('sp-try-first')}
    </div>
    </div>`;

  panelEl.querySelector('.practice-chip').addEventListener('click', openPractice);
  panelEl.querySelectorAll('[data-level]').forEach((button) => button.addEventListener('click', () => startPractice(button.dataset.level)));
  panelEl.querySelectorAll('.chip[data-example]').forEach((chip) =>
    chip.addEventListener('click', () => {
      loadExample(Number(chip.dataset.example));
      renderPanel();
      update();
    }),
  );
  panelEl.querySelectorAll('.charge-row[data-index]').forEach((row) => {
    const charge = state.charges[Number(row.dataset.index)];
    row.querySelectorAll('[data-field]').forEach((control) =>
      control.addEventListener(control.tagName === 'SELECT' ? 'change' : 'input', () => {
        charge[control.dataset.field] = control.value;
        update();
      }),
    );
    row.querySelector('.remove-charge').addEventListener('click', () => {
      state.charges.splice(Number(row.dataset.index), 1);
      renderPanel();
      update();
    });
  });
  const bind = (id, apply) =>
    panelEl.querySelector(`#${id}`).addEventListener(id.endsWith('unit') ? 'change' : 'input', (event) => {
      apply(event.target.value);
      update();
    });
  bind('sp-position-unit', (value) => (state.positionUnit = value));
  bind('sp-px', (value) => (state.point.x = value));
  bind('sp-py', (value) => (state.point.y = value));
  bind('sp-pq', (value) => (state.pointCharge.value = value));
  bind('sp-pq-unit', (value) => (state.pointCharge.unit = value));
  panelEl.querySelector('#sp-add').addEventListener('click', () => {
    state.charges.push(emptyCharge());
    renderPanel();
    panelEl.querySelector(`#sp-q${state.charges.length - 1}`).focus();
    update();
  });
  panelEl.querySelectorAll('.find').forEach((button) =>
    button.addEventListener('click', () => {
      const key = button.dataset.target;
      if (state.target === key) {
        state.target = null;
        update();
      } else {
        chooseTarget(key, 'button');
      }
    }),
  );
  panelEl.querySelectorAll('input').forEach((box) =>
    box.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' || event.isComposing) return;
      event.preventDefault();
      solveOnEnter(box);
    }),
  );
  panelEl.querySelector('#sp-try-first')?.addEventListener('change', (event) => {
    setTryFirst(event.target.checked);
    if (event.target.checked) openCheckYours();
    logEvent('try-first', { action: event.target.checked ? 'on' : 'off', tab: TAB_ID, situation: tab.id });
    update();
  });
  panelEl.querySelector('#sp-clear').addEventListener('click', () => {
    state.charges = [emptyCharge(), emptyCharge()];
    state.point = { x: '', y: '' };
    state.pointCharge = { value: '', unit: DEFAULT_CHARGE_UNIT };
    state.exampleIndex = null;
    state.target = null;
    pasted = null;
    stopPractice();
    renderPanel();
    update();
  });
}

function chooseTarget(key, via) {
  state.target = key;
  logEvent('find', { tab: 'electric', situation: tab.id, target: key, via });
  update();
  bringAnswerIntoView();
}

function bringAnswerIntoView() {
  if (solutionEl.getBoundingClientRect().top > window.innerHeight * 0.7) solutionEl.scrollIntoView({ block: 'start' });
}

// Enter in a box works like it does on the other cases: show the answer if Find is picked, else
// solve what a loaded sample asks for, or E or F when only one of them can be found.
function solveOnEnter(box) {
  if (practicing()) return;
  if (state.target) {
    if (window.matchMedia('(pointer: coarse)').matches) box.blur();
    bringAnswerIntoView();
    return;
  }
  const example = tab.examples[state.exampleIndex];
  const findable = example ? [example.asks] : findableForSuperposition(lastKnown);
  if (findable.length === 1) {
    if (window.matchMedia('(pointer: coarse)').matches) box.blur();
    chooseTarget(findable[0], 'enter');
  } else {
    solutionEl.innerHTML = findable.length
      ? messageBox('hint', 'Pick one to find', 'Both <i>E</i> and <i>F</i> can be found from what you typed. Tap <b>Find</b> next to the one you want.')
      : messageBox('hint', 'Need more information', 'Enter at least one charge with its x and y position, and the position of P. Then press Enter or tap <b>Find</b>.');
  }
}

// Reads the boxes, marks unreadable ones, and redraws the answer and steps.
function update() {
  onChange?.();
  if (practicing()) {
    setSolution(practice ? '' : messageBox('hint', 'Choose a level', 'Pick <b>Easy</b> (two charges in a line), <b>Medium</b> (P off the line, so x and y parts) or <b>Hard</b> (three charges, field or force) to get a practice problem.'));
    return;
  }
  const unreadable = [];
  const read = (id, text) => {
    const number = parseNumber(text);
    panelEl.querySelector(`#${id}`).classList.toggle('is-bad', Number.isNaN(number));
    if (Number.isNaN(number)) unreadable.push(id);
    return number;
  };
  const toMeters = (value) => toSI(value, 'length', state.positionUnit);

  panelEl.querySelectorAll('.sp-find').forEach((row) => {
    const isTarget = row.dataset.target === state.target;
    row.classList.toggle('is-target', isTarget);
    const button = row.querySelector('.find');
    button.setAttribute('aria-pressed', String(isTarget));
    button.textContent = isTarget ? 'Finding' : 'Find';
  });

  const charges = [];
  state.charges.forEach((charge, i) => {
    const value = read(`sp-q${i}`, charge.value);
    const x = read(`sp-q${i}-x`, charge.x);
    const y = read(`sp-q${i}-y`, charge.y);
    if ([value, x, y].every(Number.isFinite)) {
      charges.push({ number: i + 1, typed: charge, q: toSI(value, 'charge', charge.unit), x: toMeters(x), y: toMeters(y) });
    }
  });
  const px = read('sp-px', state.point.x);
  const py = read('sp-py', state.point.y);
  const pointCharge = read('sp-pq', state.pointCharge.value);

  let html = '';
  if (unreadable.length) {
    html += messageBox('error', "Can't read a number", 'Check the boxes outlined in red. Type numbers like 12.5, -3, 2e6 or 2×10^6.');
  }
  lastKnown = {
    charges: charges.length > 0,
    point: Number.isFinite(px) && Number.isFinite(py),
    pointCharge: Number.isFinite(pointCharge),
  };
  if (!state.target) {
    const example = tab.examples[state.exampleIndex];
    html += example
      ? messageBox('hint', 'Next step', `This sample asks for <i>${example.asks}</i>. Tap <b>Find</b> next to it.`)
      : messageBox('hint', 'Get started', 'Enter the charges and the position of P, then tap <b>Find</b> on the field or the force, or press Enter. Or try a sample problem.');
    setSolution(html);
    return;
  }
  const missing = missingForSuperposition(state.target, lastKnown);
  if (missing.length) {
    const list = missing.length > 1 ? `${missing.slice(0, -1).join(', ')} and ${missing.at(-1)}` : missing[0];
    html += messageBox('hint', 'Need more information', `To find <i>${state.target}</i>, also enter ${list}.`);
    setSolution(html);
    return;
  }

  const result = superpose(charges, { x: toMeters(px), y: toMeters(py) });
  if (result.error) {
    setSolution(html + messageBox('error', "Can't find the field here", escapeHtml(result.error)));
    return;
  }
  // The force needs the field first, so its steps end with one more stage.
  const q = state.target === 'F' ? toSI(pointCharge, 'charge', state.pointCharge.unit) : null;
  const fewest = fewestSigFigs(typedGivens(charges, q !== null));
  // The answer is marked so Try it first can hold it back until the last step.
  html += `<div data-reveal="answer">${
    q === null ? answerCard(TARGETS.E, 'E', result.Ex, result.Ey, 'N/C', fewest) : answerCard(TARGETS.F, 'F', q * result.Ex, q * result.Ey, 'N', fewest)
  }</div>`;
  if (startProblem(JSON.stringify([tab.id, state])) && tryFirstOn()) openCheckYours();
  // Check yours compares the size of the net field or force (the direction isn't checked).
  if (!practice) {
    const magnitude = q === null ? result.magnitude : Math.abs(q) * result.magnitude;
    html += checkYoursHtml({
      key: `${tab.id}:${state.target}`,
      symbol: `|<i>${state.target}</i>|`,
      category: q === null ? 'efield' : 'force',
      problem: { values: {}, asks: state.target, answerSI: magnitude },
    });
  }
  html += stepsCard(charges, result, q);
  setSolution(html);
  if (!practice) {
    wireCheckYours({
      log: (checked) => logEvent('check-yours', { tab: TAB_ID, situation: tab.id, target: state.target, verdict: checked.verdict, mistake: false }),
      revealAll: () => {
        revealAll();
        update();
      },
    });
  }
  if (tryFirstOn() && !practice) {
    holdBackSteps(solutionEl, { redraw: update, log: (action, details) => logEvent('try-first', { action, tab: TAB_ID, situation: tab.id, ...details }) });
  }
  if (!practice) {
    // How Recent problems lists it, in plain text: "find E at P = (0, 30) cm from 2 charges".
    const magnitude = q === null ? result.magnitude : Math.abs(q) * result.magnitude;
    onSolved?.({
      target: state.target,
      summary: `find ${state.target} at P = (${state.point.x.trim()}, ${state.point.y.trim()}) ${state.positionUnit} from ${charges.length} charge${charges.length === 1 ? '' : 's'}`,
      answer: `|${state.target}| = ${formatNumber(magnitude)} ${q === null ? 'N/C' : 'N'}`,
    });
  }
}

function messageBox(kind, title, body) {
  return `<div class="message ${kind}"><h3>${title}</h3><p>${body}</p></div>`;
}

const degrees = (radians) => (radians * 180) / Math.PI;
// Wraps negative numbers and scientific notation in parentheses inside a formula.
const term = (x) => {
  const shown = formatNumber(x);
  return x < 0 || shown.includes('×') ? `(${shown})` : shown;
};

// Every typed number the answer used, for significant figures. A coordinate of 0 is left out:
// it's where the axes were put, not a measurement.
function typedGivens(charges, withPointCharge) {
  const length = (text) => ({ text, number: parseNumber(text), category: 'length', unit: state.positionUnit, shown: `${text.trim()} ${state.positionUnit}` });
  const givens = [];
  charges.forEach(({ typed }) => {
    givens.push({ text: typed.value, number: parseNumber(typed.value), category: 'charge', unit: typed.unit, shown: `${typed.value.trim()} ${typed.unit}` });
    givens.push(length(typed.x), length(typed.y));
  });
  givens.push(length(state.point.x), length(state.point.y));
  if (withPointCharge) {
    const { value, unit } = state.pointCharge;
    givens.push({ text: value, number: parseNumber(value), category: 'charge', unit, shown: `${value.trim()} ${unit}` });
  }
  return givens.filter(({ category, number }) => !(category === 'length' && number === 0));
}

function answerCard(heading, symbol, x, y, unit, fewest) {
  const magnitude = Math.hypot(x, y);
  return `<div class="answer"><p class="eyebrow">${heading}</p>
    <div class="big"><i>${symbol}</i> = <span class="val">${formatNumber(magnitude)} ${unit}</span></div>
    <span class="alt">at ${formatNumber(degrees(Math.atan2(y, x)))}° from +x</span>${sigFigLine(fewest, magnitude, unit)}
    <p class="answer-note">Components: <i>${symbol}<sub>x</sub></i> = ${formatNumber(x)} ${unit}, <i>${symbol}<sub>y</sub></i> = ${formatNumber(y)} ${unit}</p></div>`;
}

const stage = (number, label, body) =>
  `<div class="stage"><span class="num">${number}</span><span class="lbl">${label}</span><div class="body">${body}</div></div>`;

function stepsCard(charges, result, q) {
  const unit = state.positionUnit;
  const chargeStages = result.contributions.map((part, i) => {
    const { number, typed } = charges[i];
    const sub = `<sub>${number}</sub>`;
    return stage(
      i + 1,
      `Field from q${sub} = ${escapeHtml(formatNumber(parseNumber(typed.value)))} ${typed.unit} at (${escapeHtml(typed.x)}, ${escapeHtml(typed.y)}) ${unit}`,
      `<div class="alg">
        <div class="eq"><i>r</i>${sub} = √(Δ<i>x</i>² + Δ<i>y</i>²) = √(${term(part.dx)}² + ${term(part.dy)}²) = ${formatNumber(part.r)} m</div>
        <div class="note">Distance from the charge to P, in meters</div>
        <div class="eq">|<i>E</i>${sub}| = <i>k</i>·|<i>q</i>${sub}| / <i>r</i>${sub}² = (8.988×10⁹)·${term(Math.abs(part.q))} / ${term(part.r)}² = ${formatNumber(part.magnitude)} N/C</div>
        <div class="note">Size of this charge’s field at P</div>
        <div class="eq">(<i>E</i>${sub}<sub>x</sub>, <i>E</i>${sub}<sub>y</sub>) = ${part.q < 0 ? '−' : ''}|<i>E</i>${sub}|·(Δ<i>x</i>, Δ<i>y</i>) / <i>r</i>${sub} = (${formatNumber(part.Ex)}, ${formatNumber(part.Ey)}) N/C</div>
        <div class="note">${part.q < 0 ? 'Negative charge: the field points from P toward the charge' : 'Positive charge: the field points away from the charge, toward P and beyond'}</div>
      </div>`,
    );
  });

  const sum = (key) => result.contributions.map((part) => term(part[key])).join(' + ');
  const total = stage(
    result.contributions.length + 1,
    'Add the components',
    `<div class="alg">
      <div class="eq"><i>E<sub>x</sub></i> = ${sum('Ex')} = ${formatNumber(result.Ex)} N/C</div><div class="note">Add the x parts</div>
      <div class="eq"><i>E<sub>y</sub></i> = ${sum('Ey')} = ${formatNumber(result.Ey)} N/C</div><div class="note">Add the y parts</div>
      <div class="eq">|<i>E</i>| = √(<i>E<sub>x</sub></i>² + <i>E<sub>y</sub></i>²) = ${formatNumber(result.magnitude)} N/C</div><div class="note">Size of the net field</div>
      <div class="eq"><i>θ</i> = atan2(<i>E<sub>y</sub></i>, <i>E<sub>x</sub></i>) = ${formatNumber(degrees(result.angle))}°</div><div class="note">Direction, measured counterclockwise from +x</div>
    </div>`,
  );

  const force =
    q === null
      ? ''
      : stage(
          result.contributions.length + 2,
          'Force on the charge at P',
          `<div class="alg">
            <div class="eq">(<i>F<sub>x</sub></i>, <i>F<sub>y</sub></i>) = <i>q</i>·(<i>E<sub>x</sub></i>, <i>E<sub>y</sub></i>) = ${term(q)}·(${formatNumber(result.Ex)}, ${formatNumber(result.Ey)}) = (${formatNumber(q * result.Ex)}, ${formatNumber(q * result.Ey)}) N</div>
            <div class="note">${q < 0 ? 'A negative charge feels a force opposite to E' : 'A positive charge feels a force along E'}</div>
          </div>`,
        );

  return `<div class="card block">${chargeStages.join('')}${total}${force}</div>`;
}
