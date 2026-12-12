import { ADVANCED_LABEL, BRANCHES, CONSTANTS, isAdvanced, TOPICS } from './topics.js';
import { fewestSigFigs, sigFigLine } from './sigFigs.js';
import { defaultUnit, formatNumber, formatPlain, fromSI, NO_UNIT, parseQuantity, siUnit, toSI, UNITS, withUnit } from './units.js';
import { findableTargets, solve } from './solver.js';
import { SKETCHES } from './sketches.js';
import { loadSuperpositionProblem, loadSuperpositionWordProblem, restoreSuperpositionInputs, showSuperposition, superpositionGivens, superpositionInputs } from './superpositionView.js';
import { resistorsView } from './resistorsView.js';
import { trackProblem } from './practiceRecord.js';
import { capacitorsView } from './capacitorsView.js';
import { showFormulaSheet } from './formulaSheet.js';
import { setupQuickSearch } from './quickSearch.js';
import { quizProgress, showStudy } from './studyView.js';
import { describeProblem, LEVELS, levelPickerHtml, makePracticeProblem, practiceCardHtml, practiceLevels, wirePracticeCard } from './practice.js';
import { logEvent } from './usageLog.js';
import { holdBackSteps, revealAll, setTryFirst, startProblem, tryFirstOn } from './tryFirst.js';
import { loadInputs, saveInputs, unpackScreen } from './savedInputs.js';
import { findGivens } from './givens.js';
import { buildProblemPrompt, readProblemReply } from './wordProblem.js';
import { askErrorMessage, setupAskStep } from './askStep.js';
import { DIRECTION_KINDS, directionPickerHtml, directionQuestionHtml } from './direction.js';
import { addRecent, loadRecent, recentListHtml, sameProblem, saveRecent } from './recentProblems.js';
import { checkYoursHtml, openCheckYours, wireCheckYours } from './checkYours.js';

// What the user has typed and chosen in each topic, so switching tabs doesn't erase anything.
// `target` is the variable being solved for, or null.
// `topic` is what the solver works on: a whole tab, or one case of a tab with cases (Gauss's law).
// State is kept per tab; the cases in a tab share it, so Q, R and r stay filled in when you switch.
const tabStates = {};
let currentTab;
let topic;
let state;
// Whether sample problems show their givens highlighted. Off at first, so you read the problem
// yourself and then check; it stays on while you move between samples once you turn it on.
let showGivens = false;
// The SI values the last update could read, so pressing Enter knows what has been typed.
let lastKnown = {};
// The tab last open in each branch, so switching Electricity ↔ Magnetism returns to it.
const lastTopicInBranch = {};
// The case last picked in each tab that has cases, and the last region picked there
// (so going to the plane and back to a sphere keeps Inside or Outside).
const caseInTab = {};
const regionInTab = {};

const variablesEl = document.getElementById('variables');
const solutionEl = document.getElementById('solution');
const problemEl = document.getElementById('problem');
const examplesEl = document.getElementById('examples');
const tabsEl = document.getElementById('topic-tabs');
const branchesEl = document.getElementById('branches');
const casePickerEl = document.getElementById('case-picker');
const solverEl = document.getElementById('solver');
const formulaSheetEl = document.getElementById('formula-sheet');
const studyEl = document.getElementById('study-page');
const studySectionsEl = document.getElementById('study-sections');
const equationInputsEl = document.getElementById('equation-inputs');
const listInputsEl = document.getElementById('list-inputs');

const SAMPLES_LABEL = '<span class="examples-label">Sample problems</span>';
const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const symbolOf = (key) => CONSTANTS[key]?.symbol ?? topic.variables[key].symbol;
const withSymbols = (text) => text.replace(/\{(\w+)\}/g, (_, key) => symbolOf(key));

// Rows of an equation next to its explanation, for derivations and algebra steps.
// `stacked` puts each explanation under its equation, for equations too long to share a row.
const algebraRows = (steps, stacked = false) =>
  `<div class="alg${stacked ? ' stacked' : ''}">${steps.map(([expression, explanation]) => `<div class="eq">${withSymbols(expression)}</div><div class="note">${explanation}</div>`).join('')}</div>`;

function listSymbols(keys) {
  const symbols = keys.map(symbolOf);
  return symbols.length < 2 ? symbols.join('') : `${symbols.slice(0, -1).join(', ')} and ${symbols.at(-1)}`;
}

// Angles show in degrees in worked steps, the way people type them, unless the equation uses the
// angle itself rather than its sine or cosine (`radians: true`); everything else shows in SI.
const inDegrees = (value) => `${formatNumber((value * 180) / Math.PI)}°`;
const stepNumber = (value, variable) => (variable.category === 'angle' && !variable.radians ? inDegrees(value) : formatNumber(value));
function stepResult(value, variable) {
  if (variable.category !== 'angle') return withUnit(value, siUnit(variable.category));
  return variable.radians ? `${withUnit(value, 'rad')} = ${inDegrees(value)}` : inDegrees(value);
}

// Fills an equation with SI numbers, leaving the target as a symbol.
function withNumbers(text, known) {
  return text.replace(/\{(\w+)\}/g, (_, key) => {
    if (CONSTANTS[key]) return CONSTANTS[key].shown;
    if (!(key in known)) return symbolOf(key);
    const shown = stepNumber(known[key], topic.variables[key]);
    return known[key] < 0 || shown.includes('×') ? `(${shown})` : shown;
  });
}

function resetValues() {
  state.values = {};
  state.direction = {};
  addMissingValues();
}

// Gives each of the current topic's variables an empty box if it doesn't have one yet.
function addMissingValues() {
  for (const [key, { category }] of Object.entries(topic.variables)) {
    state.values[key] ??= { raw: '', unit: defaultUnit(category) };
  }
}

function loadExample(index) {
  saveRecentNow();
  const example = topic.examples[index];
  cameFromQuiz = false;
  resetValues();
  for (const [key, [raw, unit]] of Object.entries(example.values)) state.values[key] = { raw, unit };
  state.values[example.asks].unit = example.answerUnit;
  state.direction = { ...example.direction };
  state.target = null;
  state.exampleIndex = index;
  state.practice = null;
  state.customProblem = null;
  state.practiceMode = false;
}

// Opens practice mode, where you choose Easy, Medium or Hard before getting a problem.
function openPractice() {
  saveRecentNow();
  cameFromQuiz = false;
  resetValues();
  state.target = null;
  state.exampleIndex = null;
  state.practice = null;
  state.customProblem = null;
  state.practiceMode = true;
  showState();
}

// Starts a practice problem at a level: new numbers for one of this tab's samples, solved on paper.
function startPractice(level) {
  const problem = makePracticeProblem(topic, Math.random, level);
  logEvent('practice', { tab: currentTab.id, situation: topic.id, level, found: Boolean(problem) });
  resetValues();
  state.target = null;
  state.exampleIndex = null;
  state.practiceMode = true;
  state.customProblem = null;
  state.practice = problem && { ...problem, typed: '', unit: problem.answerUnit, feedback: '', revealed: false, track: trackProblem(currentTab.id) };
  showState();
  if (state.practice) document.getElementById('practice-input').focus();
}

// Which levels each topic can offer, worked out once per topic.
const levelsByTopic = new Map();
function availableLevels() {
  if (!levelsByTopic.has(topic.id ?? topic.title)) levelsByTopic.set(topic.id ?? topic.title, practiceLevels(topic));
  return levelsByTopic.get(topic.id ?? topic.title);
}

function levelPicker() {
  return levelPickerHtml(availableLevels(), state.practice?.level);
}

// Fills in the practice problem's values and solves it, to compare with your own work.
function revealPractice() {
  const { practice } = state;
  practice.track.revealed();
  for (const [key, [raw, unit]] of Object.entries(practice.values)) state.values[key] = { raw, unit };
  state.values[practice.asks].unit = practice.unit;
  state.target = practice.asks;
  practice.revealed = true;
  showState();
}

function practiceCard() {
  return practiceCardHtml(state.practice, symbolOf(state.practice.asks), topic.variables[state.practice.asks].category, true);
}

function wirePractice() {
  wirePracticeCard(state.practice, symbolOf(state.practice.asks), topic.variables[state.practice.asks].category, {
    reveal: revealPractice,
    next: () => startPractice(state.practice.level),
    answered: (verdict) => state.practice.track.answered(verdict),
    hinted: () => logEvent('hint', { where: 'practice', tab: currentTab.id, situation: topic.id }),
    solving: { topic, symbolOf },
  });
}

// Electricity | Magnetism | Study. Study opens its own page (topics and quiz, formulas, and unit
// conversions) instead of a branch.
function buildBranchSwitch() {
  branchesEl.innerHTML = [...BRANCHES, { id: 'study', label: 'Study' }]
    .map(({ id, label }) => `<button type="button" class="branch" data-branch="${id}" aria-pressed="false">${label}</button>`)
    .join('');
  branchesEl.querySelectorAll('.branch').forEach((button) =>
    button.addEventListener('click', () => {
      const id = button.dataset.branch;
      if (id === 'study') showStudyPage();
      else selectTopic(lastTopicInBranch[id] ?? TOPICS.find((candidate) => candidate.branch === id).id);
    }),
  );
}

const STUDY_SECTIONS = [
  { id: 'topics', label: 'Topics & quiz' },
  { id: 'formulas', label: 'Formulas' },
  { id: 'conversions', label: 'Unit conversions' },
];
// The Study section last open, so coming back to Study returns to it.
let studySection = 'topics';

function showStudyPage(section = studySection) {
  saveRecentNow();
  studySection = section;
  showPage('study');
  studySectionsEl.innerHTML = STUDY_SECTIONS.map(
    ({ id, label }) => `<button type="button" data-section="${id}" aria-pressed="${id === section}">${label}</button>`,
  ).join('');
  studySectionsEl.querySelectorAll('[data-section]').forEach((button) =>
    button.addEventListener('click', () => showStudyPage(button.dataset.section)),
  );
  studyEl.hidden = section !== 'topics';
  formulaSheetEl.hidden = section === 'topics';
  if (section === 'topics') showStudy(studyEl, (tabId) => openFormula({ tabId, caseId: null }), openProblem);
  else showFormulaSheet(formulaSheetEl, openFormula, section);
}

// Shows one page: 'solver' (the topic tabs) or 'study' (whose section decides what's inside). The
// top search box belongs to the solver; the formula sheet has its own.
function showPage(page) {
  solverEl.hidden = page !== 'solver';
  tabsEl.hidden = page !== 'solver';
  document.getElementById('quick-search').hidden = page !== 'solver';
  studySectionsEl.hidden = page !== 'study';
  if (page !== 'study') {
    formulaSheetEl.hidden = true;
    studyEl.hidden = true;
  } else {
    branchesEl.querySelectorAll('.branch').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.branch === 'study')));
  }
}

// Light or dark. Until someone picks, the app follows the device's setting; a pick is remembered in
// this browser (only as a convenience, so it's fine if storage is unavailable).
const THEME_KEY = 'em-step-solver-theme';
const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');

function currentTheme() {
  return document.documentElement.dataset.theme ?? (darkQuery.matches ? 'dark' : 'light');
}

// The button shows a moon when dark mode is on and a sun when it's off.
function showThemeButton() {
  document.getElementById('theme-toggle').setAttribute('aria-checked', String(currentTheme() === 'dark'));
}

function setupThemeToggle() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') document.documentElement.dataset.theme = saved;
  } catch {
    // Storage unavailable: follow the device setting.
  }
  showThemeButton();
  document.getElementById('theme-toggle').addEventListener('click', () => {
    const next = currentTheme() === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // Storage unavailable: the choice lasts until the page is closed.
    }
    showThemeButton();
  });
  // If the device switches while no choice has been made, keep the button's label right.
  darkQuery.addEventListener('change', showThemeButton);
}

// The welcome note shows until it's dismissed. Remembering that is only a convenience, so if the
// browser blocks storage the note just shows again next time.
const WELCOME_KEY = 'em-step-solver-welcome-dismissed';

function setupWelcome() {
  const welcomeEl = document.getElementById('welcome');
  let dismissed = false;
  try {
    dismissed = localStorage.getItem(WELCOME_KEY) === 'yes';
  } catch {
    // Storage unavailable: show the note.
  }
  welcomeEl.hidden = dismissed;
  document.getElementById('welcome-dismiss').addEventListener('click', () => {
    welcomeEl.hidden = true;
    try {
      localStorage.setItem(WELCOME_KEY, 'yes');
    } catch {
      // Storage unavailable: the note comes back on the next visit, which is harmless.
    }
  });
}

// Opens the tab (and Gauss's law shape) a formula on the sheet belongs to.
function openFormula({ tabId, caseId }) {
  openCase(tabId, caseId);
  showOpenedTab();
}

// Opens a tab at one of its cases (or the tab itself when caseId is null).
function openCase(tabId, caseId) {
  if (caseId) {
    const chosen = TOPICS.find((tab) => tab.id === tabId).cases.find((candidate) => candidate.id === caseId);
    caseInTab[tabId] = caseId;
    if (chosen.region) regionInTab[tabId] = chosen.region;
  }
  selectTopic(tabId);
}

// After jumping to a tab, brings its tabs and form into view and briefly outlines the form, so the
// jump is visible even when the tab was already open, then puts the cursor in the first empty box.
function showOpenedTab() {
  tabsEl.scrollIntoView({ block: 'start' });
  const card = document.querySelector('#solver > .card');
  card.classList.remove('just-opened');
  void card.offsetWidth; // restarts the outline animation if it's still running
  card.classList.add('just-opened');
  clearTimeout(showOpenedTab.timer);
  showOpenedTab.timer = setTimeout(() => card.classList.remove('just-opened'), 1200);
  [...variablesEl.querySelectorAll('input')].find((input) => !input.value)?.focus({ preventScroll: true });
}

// Opens a quiz question on its tab, filled in and solved, so its worked steps show.
// Set while a tab is showing a quiz question's steps, so it can offer a way back to the quiz.
let cameFromQuiz = false;

const fromQuizHtml = ({ number, total }) => `<b>From your quiz</b>These are the steps for question ${number} of ${total}.
  <button type="button" class="ghost back-to-quiz" id="back-to-quiz">Back to quiz</button>`;

function openProblem({ tabId, caseId, problem }) {
  openFormula({ tabId, caseId });
  cameFromQuiz = true;
  if (topic.kind) {
    // Series & parallel and Several charges: fill in their own screen, with the way back on top.
    if (topic.kind === 'superposition') loadSuperpositionProblem(problem);
    else ({ resistors: resistorsView, capacitors: capacitorsView })[topic.kind].showProblem(problem);
    showTopic(topic);
    const progress = quizProgress();
    if (progress) {
      listInputsEl.insertAdjacentHTML('afterbegin', `<p class="problem">${fromQuizHtml(progress)}</p>`);
      document.getElementById('back-to-quiz').addEventListener('click', () => showStudyPage('topics'));
    }
    return;
  }
  resetValues();
  for (const [key, [raw, unit]] of Object.entries(problem.values)) state.values[key] = { raw, unit };
  state.values[problem.asks].unit = problem.answerUnit;
  state.target = problem.asks;
  state.practice = null;
  state.customProblem = null;
  state.practiceMode = false;
  showState();
}

// Shows the tabs for the topics in one branch: intro topics first, then any advanced (Griffiths)
// topics under their own small heading, so intro students can tell which tabs to skip.
function buildTopicTabs(branchId) {
  const inBranch = TOPICS.filter((candidate) => candidate.branch === branchId);
  const tabButton = (tab) => {
    const { id, label } = tab;
    const spoken = isAdvanced(tab) ? ` aria-label="${label}, advanced"` : '';
    return `<button type="button" class="tab" role="tab" data-topic="${id}"${spoken}>${label}</button>`;
  };
  const intro = inBranch.filter((candidate) => !isAdvanced(candidate));
  const advanced = inBranch.filter(isAdvanced);
  tabsEl.innerHTML =
    intro.map(tabButton).join('') +
    (advanced.length ? `<span class="tab-group-label" aria-hidden="true">${ADVANCED_LABEL}</span>${advanced.map(tabButton).join('')}` : '');
  tabsEl.querySelectorAll('.tab').forEach((tab) => tab.addEventListener('click', () => selectTopic(tab.dataset.topic)));
}

function selectTopic(id) {
  cameFromQuiz = false;
  showPage('solver');
  currentTab = TOPICS.find((candidate) => candidate.id === id);
  lastTopicInBranch[currentTab.branch] = id;
  branchesEl.querySelectorAll('.branch').forEach((button) =>
    button.setAttribute('aria-pressed', String(button.dataset.branch === currentTab.branch)),
  );
  buildTopicTabs(currentTab.branch);
  tabsEl.querySelectorAll('.tab').forEach((tab) => tab.setAttribute('aria-selected', String(tab.dataset.topic === id)));

  const { cases } = currentTab;
  showTopic(cases ? (cases.find((candidate) => candidate.id === caseInTab[id]) ?? cases[0]) : currentTab);
}

// Makes `next` the topic being solved, keeping the tab's values.
function showTopic(next) {
  saveRecentNow();
  topic = next;
  // Several charges and the two Series & parallel cases have their own screens instead of the
  // equation inputs, since the number of charges, resistors or capacitors varies.
  const showOwnScreen = { superposition: showSuperposition, resistors: resistorsView.show, capacitors: capacitorsView.show }[topic.kind];
  equationInputsEl.hidden = Boolean(showOwnScreen);
  listInputsEl.hidden = !showOwnScreen;
  if (showOwnScreen) {
    // Clear the equation controls so nothing hidden is left listening.
    for (const element of [examplesEl, variablesEl]) element.innerHTML = '';
    buildCasePicker();
    showHeading();
    showOwnScreen(listInputsEl, solutionEl, ownScreenChanged, ownScreenSolved);
    return;
  }
  tabStates[currentTab.id] ??= { values: {}, target: null, exampleIndex: null, topicId: topic.id };
  state = tabStates[currentTab.id];
  addMissingValues();
  if (state.topicId !== topic.id) {
    // Sample problems belong to one case, and the old target may not exist in this one.
    state.topicId = topic.id;
    state.exampleIndex = null;
    state.practice = null;
    state.customProblem = null;
    state.practiceMode = false;
    if (!(state.target in topic.variables)) state.target = null;
  }
  buildCasePicker();
  buildTopic();
  showState();
}

// Shape and region buttons, for tabs that have cases.
function buildCasePicker() {
  casePickerEl.hidden = !currentTab.cases;
  if (!currentTab.cases) {
    casePickerEl.innerHTML = '';
    return;
  }
  const row = (label, name, options, selected) => `<div class="picker-row">
      <span class="picker-label">${label}</span>
      <div class="segmented" role="group" aria-label="${label}">${options
        .map((option) => `<button type="button" data-${name}="${option.id}" aria-pressed="${option.id === selected}">${option.label}</button>`)
        .join('')}</div>
    </div>`;
  casePickerEl.innerHTML =
    row(currentTab.pickerLabel ?? 'Shape', 'shape', currentTab.shapes, topic.shape) +
    (topic.region ? row(topic.regionLabel ?? currentTab.regionLabel ?? 'Point is', 'region', topic.regions ?? currentTab.regions, topic.region) : '');
  casePickerEl.querySelectorAll('[data-shape]').forEach((button) =>
    button.addEventListener('click', () => pickCase(button.dataset.shape, regionInTab[currentTab.id] ?? 'outside')),
  );
  casePickerEl.querySelectorAll('[data-region]').forEach((button) =>
    button.addEventListener('click', () => pickCase(topic.shape, button.dataset.region)),
  );
}

function pickCase(shape, region) {
  // A shape without the remembered region (a rod has no "inside") opens at its first region.
  const ofShape = currentTab.cases.filter((candidate) => candidate.shape === shape);
  const chosen = ofShape.find((candidate) => (candidate.region ?? region) === region) ?? ofShape[0];
  if (chosen === topic) return;
  caseInTab[currentTab.id] = chosen.id;
  if (chosen.region) regionInTab[currentTab.id] = chosen.region;
  showTopic(chosen);
}

// A menu of common values (like materials for ρ) that fills in a variable's box when picked.
function presetPicker(key, name, category, presets) {
  const options = presets
    .map(([label, value]) => `<option value="${formatPlain(value)}">${label} (${withUnit(value, siUnit(category))})</option>`)
    .join('');
  return `<select class="preset" data-key="${key}" aria-label="Pick a common value for ${name}">
    <option value="">Pick a material…</option>${options}</select>`;
}

function showHeading() {
  document.getElementById('topic-title').textContent = topic.title;
  document.getElementById('topic-blurb').textContent = topic.blurb;
  showRelated();
}

// A line on when Gauss's law and a charge integral give the same answer (or why Gauss's law can't
// help), with a button to the other one when there is one.
function showRelated() {
  const relatedEl = document.getElementById('topic-related');
  const related = topic.related;
  relatedEl.hidden = !related;
  if (!related) return;
  relatedEl.innerHTML =
    escapeHtml(related.text) +
    (related.link ? ` <button type="button" class="related-link">${escapeHtml(related.link.label)} →</button>` : '');
  relatedEl.querySelector('.related-link')?.addEventListener('click', () => {
    logEvent('related', { from: topic.id, to: related.link.caseId });
    openFormula(related.link);
  });
}

// Draws the sample-problem chips and input rows for the current topic.
function buildTopic() {
  showHeading();

  // Samples, then practice on its own labeled line, so it doesn't read as one more sample.
  examplesEl.innerHTML = `${SAMPLES_LABEL}${topic.examples
    .map((example, i) => `<button type="button" class="chip" data-example="${i}">${escapeHtml(example.title)}</button>`)
    .join('')}<span class="examples-label">Practice with new numbers</span><button type="button" class="chip practice-chip" id="practice-start">Practice problem</button>`;
  examplesEl.querySelectorAll('.chip[data-example]').forEach((chip) =>
    chip.addEventListener('click', () => {
      loadExample(Number(chip.dataset.example));
      logEvent('sample', { tab: currentTab.id, situation: topic.id, title: topic.examples[state.exampleIndex]?.title ?? '' });
      showState();
    }),
  );
  document.getElementById('practice-start').addEventListener('click', openPractice);

  variablesEl.innerHTML = Object.entries(topic.variables)
    .map(
      ([key, { symbol, name, category, presets }]) => `<div class="vrow" data-key="${key}">
        <span class="vsym" aria-hidden="true">${symbol}</span>
        <div class="vfield"><label for="input-${key}">${name}</label><input id="input-${key}" autocomplete="off" spellcheck="false" enterkeyhint="go"></div>
        <select id="unit-${key}" aria-label="${name} unit">${UNITS[category].map(([unit]) => `<option>${unit}</option>`).join('')}</select>
        <button type="button" class="find" data-key="${key}" aria-pressed="false" aria-label="Solve for ${name}">Find</button>
        <p class="si-hint" id="hint-${key}" aria-live="polite"></p>
        ${presets ? presetPicker(key, name, category, presets) : ''}
      </div>`,
    )
    .join('');

  buildDirectionInputs();

  variablesEl.querySelectorAll('.preset').forEach((picker) =>
    picker.addEventListener('change', () => {
      if (!picker.value) return;
      const { key } = picker.dataset;
      state.values[key] = { raw: picker.value, unit: siUnit(topic.variables[key].category) };
      picker.value = '';
      showState();
    }),
  );

  for (const key of Object.keys(topic.variables)) {
    const input = document.getElementById(`input-${key}`);
    const select = document.getElementById(`unit-${key}`);
    const { category } = topic.variables[key];
    input.addEventListener('input', () => {
      state.values[key].raw = input.value;
      leaveSample();
      // A unit typed with the number ("20 cm") also sets the unit menu, so the two always agree.
      const typedUnit = parseQuantity(input.value, category)?.unit;
      if (typedUnit) {
        state.values[key].unit = typedUnit;
        select.value = typedUnit;
      }
      update();
    });
    input.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' || event.isComposing) return;
      event.preventDefault();
      solveOnEnter(input);
    });
    select.addEventListener('change', () => {
      state.values[key].unit = select.value;
      leaveSample();
      // Picking from the menu replaces a unit typed in the box, so they can't disagree.
      const parsed = parseQuantity(input.value, category);
      if (parsed?.unit) {
        state.values[key].raw = parsed.numberText;
        input.value = parsed.numberText;
      }
      update();
    });
  }

  variablesEl.querySelectorAll('.find').forEach((button) =>
    button.addEventListener('click', () => {
      const key = button.dataset.key;
      if (state.target === key) {
        state.target = null;
        showState();
      } else {
        chooseTarget(key, 'button');
        bringAnswerIntoView();
      }
    }),
  );
}

function chooseTarget(key, via) {
  state.target = key;
  state.values[key].raw = '';
  logEvent('find', { tab: currentTab.id, situation: topic.id, target: key, via });
  showState();
}

// Enter in a box: show the answer if Find is already picked; otherwise solve what a loaded sample
// asks for, or the one blank quantity that can be found. When there are several, or none, say so.
function solveOnEnter(input) {
  if (state.practiceMode) return;
  if (!state.target) {
    const example = topic.examples[state.exampleIndex];
    const findable = example ? [example.asks] : findableTargets(topic, lastKnown);
    if (findable.length !== 1) {
      solutionEl.innerHTML =
        (findable.length
          ? messageBox('hint', 'Pick one to find', `${listSymbols(findable)} can ${findable.length === 2 ? 'both' : 'all'} be found from what you typed. Tap <b>Find</b> next to the one you want.`)
          : messageBox('hint', 'Need more information', 'Nothing can be found from these values yet. Type more of what you know, then press Enter or tap <b>Find</b>.')) + setupCard();
      return;
    }
    chooseTarget(findable[0], 'enter');
  }
  // On a phone, close the keyboard so the answer has room.
  if (window.matchMedia('(pointer: coarse)').matches) input.blur();
  bringAnswerIntoView();
}

// Records how a Find turned out (answered, refused, or missing values) each time that changes, so
// the log shows the errors and dead ends people meet without a record for every keystroke.
let lastOutcome = '';
function logOutcome(result) {
  const outcome = result.steps ? 'answer' : result.error ? 'error' : 'missing';
  const message = result.error ?? (result.missing ? result.missing.map(({ needs }) => needs.join('+')).join(' or ') : '');
  const signature = [topic.id, state.target, outcome, message].join('|');
  if (signature === lastOutcome) return;
  lastOutcome = signature;
  logEvent('outcome', { tab: currentTab.id, situation: topic.id, target: state.target, outcome, message });
}

// Once the numbers are edited, the sample's text describes a different problem, so it's hidden
// and the chip is no longer marked as chosen. The values themselves stay.
function leaveSample() {
  if (state.exampleIndex === null) return;
  state.exampleIndex = null;
  problemEl.hidden = true;
  examplesEl.querySelectorAll('.chip[data-example]').forEach((chip) => chip.setAttribute('aria-pressed', 'false'));
}

// Scrolls to the answer after Find when it starts below the visible part of the screen (on phones,
// and on narrow windows where it sits under the form). Beside the form, nothing moves.
function bringAnswerIntoView() {
  if (solutionEl.getBoundingClientRect().top > window.innerHeight * 0.7) {
    solutionEl.scrollIntoView({ block: 'start' });
  }
}

document.getElementById('clear').addEventListener('click', () => {
  saveRecentNow();
  cameFromQuiz = false;
  resetValues();
  state.target = null;
  state.exampleIndex = null;
  state.practice = null;
  state.customProblem = null;
  state.practiceMode = false;
  showState();
});

// Copies the state into every input box and dropdown, then recomputes.
// Directions from the right-hand rule, for topics with `directions` (a kind in direction.js: the
// magnetic force, or the field around a wire), and the "which way?" drill. Picks aren't saved:
// they're quick to tap again.
let directionQuestion = null; // { ...question, chosen, track } while the drill is open
const directionKind = () => DIRECTION_KINDS[topic.directions];

function buildDirectionInputs() {
  const box = document.getElementById('direction-inputs');
  box.hidden = !topic.directions;
  directionQuestion = null;
  if (!topic.directions) {
    box.innerHTML = '';
    return;
  }
  state.direction ??= {};
  box.innerHTML = directionPickerHtml(directionKind(), state.direction);
  for (const { key } of directionKind().rows) {
    box.querySelectorAll(`[data-${key}]`).forEach((button) =>
      button.addEventListener('click', () => {
        const picked = button.dataset[key];
        state.direction[key] = state.direction[key] === picked ? null : picked;
        leaveSample();
        showDirectionPicks();
        update();
      }),
    );
  }
  document.getElementById('direction-practice-start').addEventListener('click', () => nextDirectionQuestion());
}

function showDirectionPicks() {
  for (const { key } of directionKind().rows) {
    document.querySelectorAll(`#direction-inputs [data-${key}]`).forEach((button) =>
      button.setAttribute('aria-pressed', String(button.dataset[key] === state.direction?.[key])),
    );
  }
}

function nextDirectionQuestion() {
  logEvent('practice', { tab: currentTab.id, situation: topic.id, level: 'direction', found: true });
  directionQuestion = { ...directionKind().question(), chosen: null, track: trackProblem(currentTab.id) };
  showDirectionQuestion();
}

function showDirectionQuestion() {
  const box = document.getElementById('direction-practice');
  document.getElementById('direction-practice-start').hidden = Boolean(directionQuestion);
  box.innerHTML = directionQuestion ? directionQuestionHtml(directionQuestion, directionQuestion.chosen) : '';
  if (!directionQuestion) return;
  box.querySelectorAll('[data-answer]').forEach((button) =>
    button.addEventListener('click', () => {
      directionQuestion.chosen = button.dataset.answer;
      directionQuestion.track.answered(directionQuestion.chosen === directionQuestion.answer ? 'correct' : 'wrong');
      showDirectionQuestion();
      document.getElementById('direction-next')?.focus();
    }),
  );
  document.getElementById('direction-next')?.addEventListener('click', nextDirectionQuestion);
  document.getElementById('direction-practice-stop').addEventListener('click', () => {
    directionQuestion = null;
    showDirectionQuestion();
  });
}

// The Direction card once every direction is picked, else ''.
function directionHtml(known) {
  if (!topic.directions) return '';
  const kind = directionKind();
  if (!kind.rows.every(({ key }) => state.direction?.[key])) return '';
  return kind.card(state.direction, { known, target: state.target });
}

function showState() {
  if (topic.directions) showDirectionPicks();
  for (const key of Object.keys(topic.variables)) {
    const { raw, unit } = state.values[key];
    document.getElementById(`input-${key}`).value = raw;
    document.getElementById(`unit-${key}`).value = unit;
  }
  examplesEl.querySelectorAll('.chip[data-example]').forEach((chip) =>
    chip.setAttribute('aria-pressed', String(Number(chip.dataset.example) === state.exampleIndex)),
  );
  document.getElementById('practice-start').setAttribute('aria-pressed', String(Boolean(state.practiceMode)));
  const example = topic.examples[state.exampleIndex];
  problemEl.hidden = !example && !state.practiceMode && !state.customProblem;
  if (example) showSampleProblem(example);
  else if (state.customProblem) showSampleProblem(state.customProblem);
  // Seeing a quiz question's steps: offer a way back to the quiz, at the same question.
  const progress = cameFromQuiz && !example && !state.practiceMode && quizProgress();
  if (progress) {
    problemEl.hidden = false;
    problemEl.innerHTML = fromQuizHtml(progress);
    document.getElementById('back-to-quiz').addEventListener('click', () => showStudyPage('topics'));
  }
  if (state.practiceMode) {
    const level = LEVELS.find(({ id }) => id === state.practice?.level);
    problemEl.innerHTML = `<b>Practice problem${level ? ` · ${level.label}` : ''}</b>${levelPicker()}${
      state.practice ? `${describeProblem(state.practice, symbolOf)} Work it out on paper, then enter your answer below.` : ''
    }`;
    problemEl.querySelectorAll('[data-level]').forEach((button) =>
      button.addEventListener('click', () => startPractice(button.dataset.level)),
    );
  }
  // The input rows aren't used until the solution is shown, so they'd only push the answer box down.
  const practicing = Boolean(state.practiceMode && !state.practice?.revealed);
  variablesEl.hidden = practicing;
  // Practice already has you work first, and a revealed solution shows every step, so the switch
  // would do nothing here. Hiding it keeps its setting for when practice ends.
  document.querySelector('.try-first-switch').hidden = Boolean(state.practiceMode);
  document.getElementById('try-first').checked = tryFirstOn(); // it may have changed on another screen
  update();
}

// What's typed on the current screen, with units, for "Ask about this step".
function typedGivens() {
  if (topic.kind === 'superposition') return superpositionGivens();
  if (topic.kind === 'resistors') return resistorsView.givens();
  if (topic.kind === 'capacitors') return capacitorsView.givens();
  return Object.entries(topic.variables)
    .filter(([key]) => key !== state.target && state.values[key].raw.trim())
    .map(([key, { name, category }]) => {
      const { raw, unit } = state.values[key];
      const showUnit = siUnit(category) !== NO_UNIT && !parseQuantity(raw, category)?.unit;
      return `${name} ${symbolOf(key).replace(/<[^>]+>/g, '')} = ${raw.trim()}${showUnit ? ` ${unit}` : ''}`;
    });
}

// A sample problem's words (or a pasted word problem's, with `label` and `note`), with a button
// that marks each given and what it asks for.
function showSampleProblem(example) {
  problemEl.innerHTML = `<b>${example.label ?? 'Sample problem'}</b>${showGivens ? highlightedProblem(example) : escapeHtml(example.text)}${
    example.note ? `<span class="read-note">${example.note}</span>` : ''
  }
    <button type="button" class="ghost givens-toggle" aria-pressed="${showGivens}">${showGivens ? 'Hide givens' : 'Highlight givens'}</button>`;
  problemEl.querySelector('.givens-toggle').addEventListener('click', () => {
    showGivens = !showGivens;
    if (showGivens) logEvent('givens', { tab: currentTab.id, situation: topic.id, title: example.title });
    showSampleProblem(example);
  });
}

// Marks each given with its symbol, underlines the question with what it asks for, and lists the
// values that are only in the words ("a proton" means q = 1 e).
function highlightedProblem(example) {
  const { givens, question, hidden } = findGivens(example);
  const { text } = example;
  const tag = (inner, extra = '') => `<span class="given-tag${extra}">${inner}</span>`;
  const marked = (from, to) => {
    let html = '';
    let cursor = from;
    for (const { start, end, keys } of givens.filter(({ start, end }) => start >= from && end <= to)) {
      html += escapeHtml(text.slice(cursor, start));
      html += `<mark class="given">${escapeHtml(text.slice(start, end))}${tag(keys.map(symbolOf).join(', '))}</mark>`;
      cursor = end;
    }
    return html + escapeHtml(text.slice(cursor, to));
  };
  const shownValue = (key) => {
    const [raw, unit] = example.values[key];
    return `${symbolOf(key)} = ${escapeHtml(raw.replace(/^-/, '−'))}${unit === NO_UNIT ? '' : ` ${escapeHtml(unit)}`}`;
  };
  const findTag = example.asks ? tag(`Find ${symbolOf(example.asks)}`, ' find-tag') : '';
  return `<span class="problem-text">${marked(0, question.start)}<span class="asked">${marked(question.start, question.end)}</span>${findTag}${marked(question.end, text.length)}</span>${
    hidden.length ? `<span class="hidden-givens">Read from the words: ${hidden.map(shownValue).join(', ')}</span>` : ''
  }`;
}

// Saves what's typed in every tab, so a refresh brings it back. A practice problem isn't kept:
// its tab comes back empty, as practice starts fresh.
function rememberInputs() {
  const tabs = Object.fromEntries(
    Object.entries(tabStates).map(([id, saved]) => [
      id,
      saved.practiceMode
        ? { topicId: saved.topicId, target: null, exampleIndex: null, values: {} }
        : { topicId: saved.topicId, target: saved.target, exampleIndex: saved.exampleIndex, values: saved.values },
    ]),
  );
  saveInputs({
    tab: currentTab.id,
    cases: caseInTab,
    regions: regionInTab,
    branchTabs: lastTopicInBranch,
    tabs,
    several: superpositionInputs(),
    resistors: resistorsView.inputs(),
    capacitors: capacitorsView.inputs(),
  });
}

// Puts back what was typed before the last refresh, then opens the tab that was open.
function restoreInputs() {
  const saved = loadInputs();
  Object.assign(caseInTab, saved.cases);
  Object.assign(regionInTab, saved.regions);
  Object.assign(lastTopicInBranch, saved.branchTabs);
  Object.assign(tabStates, saved.tabs);
  if (saved.several) restoreSuperpositionInputs(saved.several);
  if (saved.resistors) resistorsView.restore(saved.resistors);
  if (saved.capacitors) capacitorsView.restore(saved.capacitors);
  selectTopic(saved.tab ?? TOPICS[0].id);
}

// Reads every box, marks the target and unreadable numbers, and redraws the solution.
function update() {
  rememberInputs();
  forgetPendingRecent(); // only a problem whose answer stays put is saved (see rememberSolved)
  const known = {};
  const typedAs = {}; // each known value as typed, for significant figures
  const unreadable = [];

  for (const [key, { category }] of Object.entries(topic.variables)) {
    const row = variablesEl.querySelector(`.vrow[data-key="${key}"]`);
    const input = row.querySelector('input');
    const button = row.querySelector('.find');
    const isTarget = key === state.target;
    row.classList.toggle('is-target', isTarget);
    row.classList.remove('is-bad');
    button.setAttribute('aria-pressed', String(isTarget));
    button.textContent = isTarget ? 'Finding' : 'Find';
    input.readOnly = isTarget;
    input.placeholder = isTarget ? '?' : '';
    const hint = document.getElementById(`hint-${key}`);
    hint.textContent = '';
    hint.classList.remove('bad');
    if (isTarget) continue;

    const parsed = parseQuantity(state.values[key].raw, category);
    if (parsed === null) continue;
    if (parsed.error) {
      row.classList.add('is-bad');
      hint.textContent = parsed.error;
      hint.classList.add('bad');
      unreadable.push(key);
      continue;
    }
    const unit = parsed.unit ?? state.values[key].unit;
    known[key] = toSI(parsed.number, category, unit);
    const raw = state.values[key].raw.trim();
    typedAs[key] = { text: parsed.numberText, number: parsed.number, category, unit, shown: parsed.unit || unit === NO_UNIT ? raw : `${raw} ${unit}` };
    // Show what the app understood, in SI units, so a wrong unit is easy to spot.
    if (siUnit(category) !== NO_UNIT) hint.textContent = `= ${withUnit(known[key], siUnit(category))}`;
  }

  lastKnown = known;
  let html = '';
  if (unreadable.length) {
    html += messageBox(
      'error',
      "Can't read a value",
      `Check ${listSymbols(unreadable)}. The note under each red box says what's wrong.`,
    );
  }

  if (state.practiceMode && !state.practice) {
    // Only the levels this tab has, so it never offers a greyed-out one.
    const choices = LEVELS.filter(({ id }) => availableLevels().includes(id)).map(({ label, meaning }) => `<b>${label}</b> (${meaning})`);
    const choiceList = choices.length > 1 ? `${choices.slice(0, -1).join(', ')} or ${choices.at(-1)}` : choices.join('');
    solutionEl.innerHTML = messageBox('hint', 'Choose a level', `Pick ${choiceList} to get a practice problem.`);
    return;
  }
  if (state.practice && !state.practice.revealed) {
    solutionEl.innerHTML = practiceCard();
    wirePractice();
    return;
  }

  if (!state.target) {
    const example = topic.examples[state.exampleIndex];
    html += example
      ? messageBox('hint', 'Next step', `This sample asks for ${listSymbols([example.asks])}. Tap <b>Find</b> next to it.`)
      : messageBox('hint', 'Get started', 'Type the values you know and leave the rest blank. Then tap <b>Find</b> next to the quantity you want, or press Enter. Or try a sample problem.');
    solutionEl.innerHTML = html + directionHtml(known) + setupCard();
    return;
  }

  // A new problem starts Try it first over at step 1, with "Check your own answer" open.
  const problemNow = JSON.stringify([topic.id, state.target, known, state.direction ?? {}]);
  if (startProblem(problemNow) && tryFirstOn()) openCheckYours();
  const result = solve(topic, known, state.target);
  logOutcome(result);
  const targetInput = document.getElementById(`input-${state.target}`);
  targetInput.value = '';

  if (result.missing?.length === 0) {
    html += messageBox('hint', 'Not determined here', `Nothing in this setup depends on ${listSymbols([state.target])}, so it can't be found from it.`);
  } else if (result.missing) {
    const options = result.missing
      .map(({ equation, needs }) => `${listSymbols(needs)} (to use ${equation.name})`)
      .join(', or ');
    html += messageBox('hint', 'Need more information', `To find ${listSymbols([state.target])}, also enter ${options}.`);
  } else if (result.error) {
    html += messageBox('error', "Can't solve with these values", escapeHtml(result.error));
  } else {
    const { category } = topic.variables[state.target];
    const { unit } = state.values[state.target];
    targetInput.value = formatPlain(fromSI(result.value, category, unit));
    // Everything that gives the answer away is marked, so Try it first can hold it back.
    html += `<div data-reveal="answer">${answerCard(result, category, unit, sigFigLine(fewestSigFigs(usedGivens(result.steps, typedAs)), result.value, siUnit(category)))}`;
    // Some cases (RC circuits) also draw a graph from every value the solution used or found.
    if (topic.graph) html += topic.graph({ ...result.steps.at(-1).known, [state.target]: result.value }, state.target);
    html += '</div>';
    if (!state.practice) html += myAnswerCard(result, category, typedAs);
    if (!state.practice) rememberSolved(result, category, unit);
  }

  html += `<div data-reveal="answer">${directionHtml(known)}</div>${setupCard()}`;
  if (result.steps) html += workedSolution(result.steps);
  solutionEl.innerHTML = (state.practice ? practiceCard() : '') + html;
  if (state.practice) wirePractice();
  wireMyAnswer();
  if (tryFirstOn() && !state.practice && result.value !== undefined) {
    const answerText = targetInput.value;
    const allShown = holdBackSteps(solutionEl, {
      redraw: update,
      log: (action, details) => logEvent('try-first', { action, tab: currentTab.id, situation: topic.id, ...details }),
    });
    targetInput.value = allShown ? answerText : '';
  }
}

// Try it first (js/tryFirst.js): the switch next to Clear all on the equation screens.
function setupTryFirst() {
  const box = document.getElementById('try-first');
  box.checked = tryFirstOn();
  box.addEventListener('change', () => {
    setTryFirst(box.checked);
    logEvent('try-first', { action: box.checked ? 'on' : 'off', tab: currentTab.id, situation: topic.id });
    if (box.checked) openCheckYours();
    update();
  });
}

function revealAllSteps() {
  revealAll();
  update();
}

// Recent problems (js/recentProblems.js). A solved problem is saved once its answer has stayed the
// same for RECENT_DELAY, so typing "50" doesn't also save the problem for "5". Leaving it sooner
// (another tab or case, Study, practice, another sample, Clear all, or closing the page) saves it
// at once, since its answer is final.
const RECENT_DELAY = 3000;
let recentProblems = loadRecent();
let recentTimer;
let pendingRecent = null; // the solved problem waiting out RECENT_DELAY

function saveRecentNow() {
  clearTimeout(recentTimer);
  if (!pendingRecent) return;
  recentProblems = addRecent(recentProblems, pendingRecent);
  pendingRecent = null;
  saveRecent(recentProblems);
  showRecent();
}

// Typing changes the problem, so the one waiting isn't final and isn't saved.
function forgetPendingRecent() {
  clearTimeout(recentTimer);
  pendingRecent = null;
}
const plainText = (html) => html.replace(/<[^>]+>/g, '');

function rememberSolved(result, category, unit) {
  const values = {};
  for (const [key, { raw, unit: valueUnit }] of Object.entries(state.values)) {
    if (key !== state.target && key in topic.variables && raw.trim()) values[key] = [raw.trim(), valueUnit];
  }
  const shown = Object.entries(values).map(([key, [raw, valueUnit]]) => {
    const unitTyped = parseQuantity(raw, topic.variables[key].category)?.unit;
    const number = raw.replace(/^-/, '−');
    return `${plainText(symbolOf(key))} = ${unitTyped || valueUnit === NO_UNIT ? number : `${number}${valueUnit === '°' ? '' : ' '}${valueUnit}`}`;
  });
  const entry = {
    tabId: currentTab.id,
    caseId: currentTab.cases ? topic.id : null,
    title: topic.title,
    values,
    target: state.target,
    targetUnit: unit,
    direction: Object.fromEntries(Object.entries(state.direction ?? {}).filter(([, picked]) => picked)),
    summary: `find ${plainText(symbolOf(state.target))}${shown.length ? ` from ${shown.join(', ')}` : ''}`,
    answer: withUnit(fromSI(result.value, category, unit), unit),
  };
  scheduleRecent(entry);
}

// Saves `entry` to Recent problems once its answer settles (or when it's left sooner).
function scheduleRecent(entry) {
  if (sameProblem(entry, recentProblems[0])) return;
  pendingRecent = entry;
  recentTimer = setTimeout(saveRecentNow, RECENT_DELAY);
}

// Series & parallel and Several charges have their own screens. A change there is saved for a
// reload, and means the problem waiting for Recent problems isn't final.
function ownScreenChanged() {
  forgetPendingRecent();
  rememberInputs();
}

// A solved problem on those screens: { target, summary, answer }. The whole screen is kept as
// `inputs`, so reopening puts back every part or charge.
function ownScreenSolved({ target, summary, answer }) {
  const inputs = { superposition: superpositionInputs, resistors: resistorsView.inputs, capacitors: capacitorsView.inputs }[topic.kind]();
  scheduleRecent({ tabId: currentTab.id, caseId: topic.id, title: topic.title, values: {}, target, inputs, summary, answer });
}

function showRecent() {
  const box = document.getElementById('recent-problems');
  box.hidden = !recentProblems.length;
  document.getElementById('recent-list').innerHTML = recentListHtml(recentProblems);
}

// Opens a recent problem on its tab and case, with its values, directions and target, solved.
function openRecent(entry) {
  logEvent('recent-open', { tab: entry.tabId, situation: entry.caseId, target: entry.target });
  openFormula({ tabId: entry.tabId, caseId: entry.caseId });
  if (topic.kind) {
    // A list screen: put the whole screen back (checked first, in case the save is damaged).
    const inputs = unpackScreen(topic.kind, entry.inputs);
    if (!inputs) return;
    ({ superposition: restoreSuperpositionInputs, resistors: resistorsView.restore, capacitors: capacitorsView.restore })[topic.kind](inputs);
    showTopic(topic);
    return;
  }
  if (!(entry.target in topic.variables)) return; // the case no longer works this way
  resetValues();
  for (const [key, [raw, unit]] of Object.entries(entry.values)) if (key in topic.variables) state.values[key] = { raw, unit };
  state.values[entry.target].unit = entry.targetUnit;
  state.direction = { ...entry.direction };
  state.target = entry.target;
  state.exampleIndex = null;
  state.practice = null;
  state.customProblem = null;
  state.practiceMode = false;
  showState();
}

function setupRecent() {
  showRecent();
  document.getElementById('recent-list').addEventListener('click', (event) => {
    const button = event.target.closest('[data-recent]');
    if (!button) return;
    const entry = recentProblems[Number(button.dataset.recent)];
    document.getElementById('recent-problems').open = false;
    if (entry) openRecent(entry);
  });
  document.getElementById('recent-clear').addEventListener('click', () => {
    recentProblems = [];
    saveRecent(recentProblems);
    showRecent();
  });
}

// "Check yours" (js/checkYours.js) for an equation screen's answer: it can name the exact value
// behind a slip, since the solver can redo the problem with that value changed.
function myAnswerCard(result, category, typedAs) {
  return checkYoursHtml({
    key: `${topic.id}:${state.target}`,
    symbol: symbolOf(state.target),
    category,
    problem: {
      values: Object.fromEntries(Object.entries(typedAs).map(([given, { text, unit }]) => [given, [text, unit]])),
      asks: state.target,
      answerSI: result.value,
    },
    solving: { topic, symbolOf },
  });
}

function wireMyAnswer() {
  wireCheckYours({
    log: (checked) => logEvent('check-yours', { tab: currentTab.id, situation: topic.id, target: state.target, verdict: checked.verdict, mistake: Boolean(checked.mistake) }),
    revealAll: revealAllSteps,
  });
}

// The derivation card for a case with a `setup` (Gauss's law, Biot–Savart), with a sketch.
// When finding V, a case's `potentialSteps` follow the field's (Gauss's law: V from E). A case with
// a `potentialSymmetry` finds V by adding up dq directly, so its steps replace the field's instead.
function setupCard() {
  if (!topic.setup) return '';
  const { heading = "Gauss's law setup", surfaceLabel = 'Gaussian surface', sketch, surface, symmetry, steps, potentialSteps, potentialSymmetry } = topic.setup;
  const findingV = state.target === 'V' && Boolean(potentialSteps);
  const replaces = findingV && Boolean(potentialSymmetry);
  const potential = findingV && !replaces ? `<p class="eyebrow">Potential from E</p>${algebraRows(potentialSteps, true)}` : '';
  return `<div class="card block">
    <p class="eyebrow">${replaces ? 'Integral setup for V' : heading}</p>
    <div class="setup-intro">${SKETCHES[sketch]}
      <div><p><b>${surfaceLabel}:</b> ${surface}</p><p class="setup-symmetry">${replaces ? potentialSymmetry : symmetry}</p></div>
    </div>
    ${algebraRows(replaces ? potentialSteps : steps)}
    ${potential}
  </div>`;
}

function messageBox(kind, title, body) {
  return `<div class="message ${kind}"><h3>${title}</h3><p>${body}</p></div>`;
}

// The typed values the solution's equations actually used (not leftover boxes).
function usedGivens(steps, typedAs) {
  const used = new Set(steps.flatMap((step) => step.equation.variables));
  return Object.entries(typedAs)
    .filter(([key]) => used.has(key))
    .map(([, given]) => given);
}

function answerCard(result, category, unit, sigFigs = '') {
  const si = siUnit(category);
  const converted = unit === si ? '' : `<span class="alt">= ${withUnit(fromSI(result.value, category, unit), unit)}</span>`;
  return `<div class="answer"><p class="eyebrow">Answer</p>
    <div class="big">${symbolOf(state.target)} = <span class="val">${withUnit(result.value, si)}</span></div>${converted}
    ${sigFigs}${result.note ? `<p class="answer-note">${result.note}</p>` : ''}</div>`;
}

// A whole part as one step: the equation, the numbers and the result.
function quickPart(equation, target, value, known, index, partCount) {
  const rightSide = equation.form.slice(equation.form.indexOf('=') + 1).trim();
  return `<div class="card block">
    <p class="eyebrow">Part ${index + 1} of ${partCount} · Find ${symbolOf(target)}</p>
    ${stage(
      1,
      `${index === 0 ? 'First' : 'Next'} find ${symbolOf(target)} with ${equation.name}`,
      `<div class="eq hl">${withSymbols(equation.form)}</div>
      <div class="eq">= ${withNumbers(rightSide, known)} = <span class="res">${stepResult(value, topic.variables[target])}</span></div>`,
    )}
  </div>`;
}

// One card per equation used. A one-equation answer gets a single card with no part heading.
function workedSolution(steps) {
  const isMultiPart = steps.length > 1;
  const found = new Set();
  const intro = isMultiPart
    ? `<p class="plan">This takes ${steps.length} equations: ${steps
        .map((step, i) => `${i === 0 ? 'first find' : i === steps.length - 1 ? 'then use it to find' : 'then'} ${symbolOf(step.target)}`)
        .join(', ')}.</p>`
    : '';

  const parts = steps.map((step, i) => {
    const html = solutionPart(step, i, steps.length, found);
    found.add(step.target);
    return html;
  });
  return intro + parts.join('');
}

function solutionPart({ equation, target, algebra, value, known }, index, partCount, found) {
  // An in-between value you plug straight into (like τ = RC before using τ) gets one short step,
  // so the part that answers the question isn't pushed down the page.
  if (index < partCount - 1 && algebra.length === 0) return quickPart(equation, target, value, known, index, partCount);
  const others = equation.variables.filter((key) => key !== target);
  const given = others.filter((key) => !found.has(key));
  const computed = others.filter((key) => found.has(key));
  const isLast = index === partCount - 1;
  let lead = `You want ${symbolOf(target)}`;
  if (!isLast) lead = `${index === 0 ? 'First' : 'Next'} you need ${symbolOf(target)}`;
  let knowText = `you know ${listSymbols(given)}`;
  if (computed.length) {
    knowText = given.length
      ? `you know ${listSymbols(given)} and found ${listSymbols(computed)} above`
      : `you found ${listSymbols(computed)} above`;
  }
  const finalForm = algebra.length ? algebra.at(-1)[0] : equation.form;
  const { category } = topic.variables[target];

  const rearrange = algebra.length ? stage(2, `Solve for ${symbolOf(target)}`, algebraRows(algebra)) : '';

  return `<div class="card block">
    ${partCount > 1 ? `<p class="eyebrow">Part ${index + 1} of ${partCount} · Find ${symbolOf(target)}</p>` : ''}
    ${stage(
      1,
      'Pick the equation',
      `<div class="eq hl">${withSymbols(equation.form)}</div>
      <p class="why">${lead}, and ${knowText}, so use <b>${equation.name}</b>: it connects exactly these.</p>`,
    )}
    ${rearrange}
    ${stage(
      algebra.length ? 3 : 2,
      'Plug in the SI values',
      `<div class="eq">${withNumbers(finalForm, known)}</div>
      <div class="eq">${symbolOf(target)} = <span class="res">${stepResult(value, topic.variables[target])}</span></div>`,
    )}
  </div>`;
}

// Word problems: the `sample` capability (Claude on the viewer's claude.ai account). It's null on
// the local server, and when it isn't allowed, so the search box never offers to solve.
let wordProblemSample = null;
async function setupWordProblems() {
  if (typeof window.claude?.use !== 'function') return;
  wordProblemSample = await window.claude.use('sample');
  if (!wordProblemSample) return;
  document.getElementById('quick-search-input').placeholder = 'e.g. field inside a sphere, or paste a word problem';
  document.getElementById('welcome-text').insertAdjacentHTML('beforeend', ' You can also paste a whole <b>word problem</b> into the search box.');
}

// Claude reads the problem; the app opens its screen, fills in the values, picks what to find and
// shows the problem with its givens highlighted, so a misread value is easy to spot and fix.
async function solveWordProblem(text) {
  selectTopic(currentTab.id);
  solutionEl.innerHTML = messageBox('hint', 'Reading your problem…', 'Claude is reading it. This takes a few seconds.');
  bringAnswerIntoView();
  let reply;
  try {
    reply = await wordProblemSample.json(buildProblemPrompt(text));
  } catch (error) {
    const { hide, message } = askErrorMessage(error?.code);
    if (hide) wordProblemSample = null;
    logEvent('word-problem', { outcome: 'failed', code: error?.code ?? '' });
    solutionEl.innerHTML = messageBox('error', 'Couldn’t read the problem', message);
    return;
  }
  const result = readProblemReply(reply);
  if (result.error) {
    logEvent('word-problem', { outcome: 'unusable', length: text.length });
    solutionEl.innerHTML = messageBox('hint', 'Couldn’t solve that one', escapeHtml(result.error));
    return;
  }
  logEvent('word-problem', { outcome: 'opened', situation: result.topic.id, values: Object.keys(result.values ?? {}).length, dropped: result.dropped?.length ?? 0, asks: Boolean(result.asks ?? result.listProblem?.asks) });
  openCase(result.tab.id, result.tab.cases ? result.topic.id : null);
  if (result.listProblem) {
    const pick = result.listProblem.asks ? '' : ' Tap <b>Find</b> on what it asks for.';
    const load = { resistors: resistorsView.loadWordProblem, capacitors: capacitorsView.loadWordProblem, superposition: loadSuperpositionWordProblem }[result.topic.kind];
    load(result.listProblem, text, `Read by Claude: check the values below match your problem.${pick}`);
    listInputsEl.scrollIntoView({ block: 'start' });
    return;
  }
  resetValues();
  for (const [key, [raw, unit]] of Object.entries(result.values)) state.values[key] = { raw, unit };
  state.target = result.asks;
  const missed = result.dropped.length ? ` Couldn’t read ${listSymbols(result.dropped)}, so type ${result.dropped.length === 1 ? 'it' : 'them'} in.` : '';
  const pick = result.asks ? '' : ' Tap <b>Find</b> on what it asks for.';
  state.customProblem = {
    label: 'Your problem',
    title: 'Your problem',
    text,
    values: result.values,
    asks: result.asks ?? '',
    note: `Read by Claude: check the highlighted values match the boxes below.${missed}${pick}`,
  };
  showGivens = true;
  showState();
  problemEl.scrollIntoView({ block: 'start' });
}

const stage = (number, label, body) =>
  `<div class="stage"><span class="num">${number}</span><span class="lbl">${label}</span><div class="body">${body}</div></div>`;

setupThemeToggle();
setupWelcome();
setupQuickSearch(document.getElementById('quick-search-input'), document.getElementById('quick-results'), openFormula, {
  solveWordProblem,
  canSolveWordProblem: () => Boolean(wordProblemSample),
});
setupWordProblems();
setupRecent();
window.addEventListener('pagehide', saveRecentNow); // a reload or closed tab keeps the last problem
setupTryFirst();
buildBranchSwitch();
restoreInputs();
setupAskStep(solutionEl, typedGivens);
