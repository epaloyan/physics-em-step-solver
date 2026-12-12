// The Study page: pick topics to review, mark the ones that need work (with suggestions from recent
// practice answers), take a mixed quiz, and see each topic's key formulas with when to use them.

import { formulaGroups } from './formulaSheet.js';
import { checkAnswer, describeProblem, feedbackHtml, hintHtml, LEVELS, makePracticeProblem, practiceLevels } from './practice.js';
import { ADVANCED_LABEL, BRANCHES, CONSTANTS, isAdvanced, TOPICS } from './topics.js';
import { UNITS } from './units.js';
import { logEvent } from './usageLog.js';
import { clearRecord, loadRecord, MIN_TRIES, recordAnswer, RECENT, topicResults } from './practiceRecord.js';
import { combinationHintHtml, describeCombinationProblem, makeCombinationProblem } from './combinationPractice.js';
import { chargesHintHtml, describeChargesProblem, makeChargesProblem } from './superpositionPractice.js';
import { resistorsConfig } from './resistorsView.js';
import { capacitorsConfig } from './capacitorsView.js';

const STORAGE_KEY = 'em-step-solver-study';

// What someone picked: the topics (tab ids) to study, which of them need work, and the filter.
// Saved in this browser as a convenience, so the page still works if storage is unavailable.
function loadChoices() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (saved && Array.isArray(saved.selected) && Array.isArray(saved.needsWork)) {
      // Forget topics that no longer exist (Magnetic fields was merged into other tabs).
      const exists = (id) => TOPICS.some((tab) => tab.id === id);
      return { filter: 'all', ...saved, selected: saved.selected.filter(exists), needsWork: saved.needsWork.filter(exists) };
    }
  } catch {
    // Storage unavailable or unreadable: start fresh.
  }
  return { selected: [], needsWork: [], filter: 'all' };
}

function saveChoices(choices) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(choices));
  } catch {
    // Storage unavailable: choices last until the page is closed.
  }
}

// The topic groups to show, in tab order: the selected ones, or only those needing work.
export function visibleStudyGroups(groups, { selected, needsWork, filter }) {
  return groups.filter(({ tab }) => selected.includes(tab.id) && (filter !== 'needs-work' || needsWork.includes(tab.id)));
}

// How many questions a quiz can have; the first is the default.
export const QUIZ_LENGTHS = [5, 10, 15, 20];

// The situations a topic tab can quiz on: its cases (Gauss's law shapes and the like) or the tab
// itself, including the cases with their own screen (Several charges, Series & parallel), which
// make their own practice problems at every level.
const quizSituations = (tab) => (tab.cases ?? [tab]).filter((situation) => situation.equations || situation.kind);
const COMBINATION_CONFIGS = { resistors: resistorsConfig, capacitors: capacitorsConfig };
const levelsOf = (situation) => (situation.kind ? LEVELS.map(({ id }) => id) : practiceLevels(situation));

function makeSituationProblem(situation, random, level) {
  if (situation.kind === 'superposition') return makeChargesProblem(level, random);
  if (situation.kind) return makeCombinationProblem(COMBINATION_CONFIGS[situation.kind], level, random);
  return makePracticeProblem(situation, random, level);
}

// How a quiz question is shown, checked and hinted: { text, symbol, category, hint(), solving }.
// Equation cases go through the solver (which can name the exact value behind a slip); the
// screens with their own practice describe and hint their problems themselves.
export function questionParts({ topic, problem }) {
  if (topic.kind === 'superposition') {
    return { text: describeChargesProblem(problem), symbol: problem.symbol, category: problem.category, hint: () => chargesHintHtml(problem), solving: null };
  }
  if (topic.kind) {
    const config = COMBINATION_CONFIGS[topic.kind];
    return { text: describeCombinationProblem(problem, config.part), symbol: problem.symbol, category: problem.category, hint: () => combinationHintHtml(problem, config), solving: null };
  }
  const symbolOf = (key) => CONSTANTS[key]?.symbol ?? topic.variables[key].symbol;
  return {
    text: describeProblem(problem, symbolOf),
    symbol: symbolOf(problem.asks),
    category: topic.variables[problem.asks].category,
    hint: () => hintHtml(topic, problem, symbolOf),
    solving: { topic, symbolOf },
  };
}

// Questions for a mixed quiz: `count` problems drawn at random from the topics in `tabIds`, at
// `level` ('easy', 'medium', 'hard', or 'any'). Each is { tabId, caseId, label, topic, problem }.
// Returns fewer (or none) when the topics can't supply that many at that level.
export function makeQuiz(tabIds, level, count = QUIZ_LENGTHS[0], random = Math.random) {
  const options = TOPICS.filter((tab) => tabIds.includes(tab.id)).flatMap((tab) =>
    quizSituations(tab)
      .filter((situation) => level === 'any' || levelsOf(situation).includes(level))
      .map((situation) => ({ tab, situation })),
  );
  const questions = [];
  for (let tries = 0; questions.length < count && options.length && tries < count * 10; tries++) {
    const { tab, situation } = options[Math.floor(random() * options.length)];
    const question = quizQuestion(tab, situation, level, random);
    if (question) questions.push(question);
  }
  return questions;
}

// One quiz question from a situation, at `level` or (for 'any') a random level it offers, or null.
function quizQuestion(tab, situation, level, random) {
  const available = levelsOf(situation);
  const chosenLevel = level === 'any' ? available[Math.floor(random() * available.length)] : level;
  const problem = makeSituationProblem(situation, random, chosenLevel);
  if (!problem) return null;
  const where = tab.cases ? tab.shapes.find((shape) => shape.id === situation.shape)?.label : '';
  const region = situation.region ? ` · ${situation.region}` : '';
  return { tabId: tab.id, caseId: tab.cases ? situation.id : null, label: `${tab.label}${where ? ` · ${where}${region}` : ''}`, topic: situation, problem };
}

// How many times as often a topic that needs work comes up in a review, compared with one that's fine.
export const REVIEW_WEIGHT = 3;

// A review quiz: `count` questions from the topics you've practiced (`record`, from practiceRecord.js)
// or marked, with topics that need work (under 70%, or in `needsWork`) REVIEW_WEIGHT times as likely.
// Since quiz answers are recorded too, a topic comes up less once it's back above 70%.
export function makeReviewQuiz(record, needsWork, count = QUIZ_LENGTHS[0], random = Math.random) {
  const weighted = TOPICS.filter((tab) => (record[tab.id] || needsWork.includes(tab.id)) && quizSituations(tab).length).map((tab) => ({
    tab,
    weight: topicResults(record[tab.id]).needsWork || needsWork.includes(tab.id) ? REVIEW_WEIGHT : 1,
  }));
  const total = weighted.reduce((sum, { weight }) => sum + weight, 0);
  const questions = [];
  for (let tries = 0; questions.length < count && total && tries < count * 10; tries++) {
    let pick = random() * total;
    const { tab } = weighted.find(({ weight }) => (pick -= weight) < 0) ?? weighted.at(-1);
    const situations = quizSituations(tab);
    const question = quizQuestion(tab, situations[Math.floor(random() * situations.length)], 'any', random);
    if (question) questions.push(question);
  }
  return questions;
}

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// The quiz in progress: its questions, which one is showing, and each answer's verdict (null until
// checked). It survives leaving the Study page (for example to see a question's steps on its tab),
// and is only replaced by starting a new quiz or reloading the page.
let quiz = null;
let confirmingReset = false; // Reset practice record was tapped, waiting for Yes or Cancel

// Where the quiz is up to, for the "Back to quiz" button on a tab, or null when there's no quiz.
export const quizProgress = () =>
  quiz && quiz.index < quiz.questions.length ? { number: quiz.index + 1, total: quiz.questions.length } : null;

// Draws the page into `container`. `openTopic(tabId)` is called by a topic's "Open tab" button, and
// `openProblem(question)` by a quiz question's "See the steps".
export function showStudy(container, openTopic, openProblem) {
  const groups = formulaGroups();
  const choices = loadChoices();

  // The chosen number of questions, or the default if nothing (or something odd) was saved.
  const quizLength = () => (QUIZ_LENGTHS.includes(choices.quizLength) ? choices.quizLength : QUIZ_LENGTHS[0]);
  const quizTopics = () => (choices.filter === 'needs-work' ? choices.selected.filter((id) => choices.needsWork.includes(id)) : choices.selected);

  const quizCard = () => {
    if (!quiz) {
      const topics = quizTopics();
      const from = choices.filter === 'needs-work' ? 'the topics that need work' : 'your selected topics';
      return `<section class="card quiz-card">
        <h3>Mixed quiz</h3>
        <p class="sheet-when">${quizLength()} practice problems drawn from ${from}, mixed together like an exam.</p>
        <div class="segmented quiz-level" role="group" aria-label="Quiz difficulty">
          ${[{ id: 'any', label: 'Any' }, ...LEVELS].map(({ id, label }) => `<button type="button" data-quiz-level="${id}" aria-pressed="${(choices.quizLevel ?? 'any') === id}">${label}</button>`).join('')}
        </div>
        <p class="level-note" id="quiz-level-meanings">${LEVELS.map(({ label, meaning }) => `${label}: ${meaning}`).join(' · ')}. Any mixes all three.</p>
        <div class="picker-row">
          <span class="picker-label">Questions</span>
          <div class="segmented quiz-length" role="group" aria-label="Number of questions">
            ${QUIZ_LENGTHS.map((count) => `<button type="button" data-quiz-length="${count}" aria-pressed="${quizLength() === count}">${count}</button>`).join('')}
          </div>
        </div>
        <button type="button" class="find quiz-start" id="quiz-start" ${topics.length ? '' : 'disabled'}>Start quiz</button>
        ${topics.length ? '' : '<p class="sheet-when">Pick at least one topic below to start a quiz.</p>'}
        ${quiz === false ? '<p class="practice-result bad">These topics have no problems at that level. Try another level or add topics.</p>' : ''}
      </section>`;
    }
    const answered = quiz.verdicts.filter((verdict) => verdict !== null);
    if (quiz.index >= quiz.questions.length) {
      const score = quiz.verdicts.filter((verdict) => verdict === 'correct').length;
      const missed = [...new Set(quiz.questions.filter((_, i) => quiz.verdicts[i] !== 'correct').map((question) => question.tabId))];
      const label = (id) => TOPICS.find((tab) => tab.id === id).label;
      return `<section class="card quiz-card">
        <h3>${quiz.review ? 'Review' : 'Quiz'} done: ${score} of ${quiz.questions.length} correct</h3>
        ${missed.length ? `<p class="sheet-when">Missed on: ${missed.map(label).join(', ')}.</p>
          <button type="button" class="ghost" id="quiz-mark">Mark these as needs work</button>` : '<p class="sheet-when">Every question right. Nice work.</p>'}
        <button type="button" class="find quiz-start" id="quiz-again">${quiz.review ? 'Review again' : 'New quiz'}</button>
        <button type="button" class="ghost quiz-start" id="quiz-settings">Change topics, level or length</button>
      </section>`;
    }
    const question = quiz.questions[quiz.index];
    const { text, symbol, category } = questionParts(question);
    const checked = quiz.verdicts[quiz.index] !== null;
    const options = UNITS[category].map(([unit]) => `<option${unit === quiz.unit ? ' selected' : ''}>${unit}</option>`).join('');
    return `<section class="card quiz-card">
      <p class="eyebrow">${quiz.review ? 'Review quiz · ' : ''}Question ${quiz.index + 1} of ${quiz.questions.length} · ${answered.filter((verdict) => verdict === 'correct').length} correct so far</p>
      <h3>${question.label}</h3>
      <p>${text}</p>
      ${quiz.hint ?? ''}
      <div class="practice-answer">
        <label class="vsym" for="quiz-input">${symbol} =</label>
        <input id="quiz-input" value="${escapeHtml(quiz.typed)}" autocomplete="off" spellcheck="false" ${checked ? 'disabled' : ''}>
        <select id="quiz-unit" aria-label="Answer unit" ${checked ? 'disabled' : ''}>${options}</select>
        <button type="button" class="find" id="quiz-check" ${checked ? 'disabled' : ''}>Check</button>
      </div>
      <div aria-live="polite">${quiz.feedback}</div>
      <div class="practice-actions">
        <button type="button" class="find" id="quiz-next">${checked ? 'Next question' : 'Skip'}</button>
        ${checked ? '<button type="button" class="ghost" id="quiz-steps">See the steps</button>' : ''}
        ${checked || quiz.hint ? '' : '<button type="button" class="ghost" id="quiz-hint">Hint</button>'}
        <button type="button" class="ghost" id="quiz-end">End quiz</button>
      </div>
    </section>`;
  };

  // Topics whose recent practice is under 70% right and that aren't marked yet, for a suggestion.
  const suggestedTopics = (record) =>
    TOPICS.filter((tab) => topicResults(record[tab.id]).needsWork && !choices.needsWork.includes(tab.id)).map((tab) => tab.id);

  // Every practiced topic with its recent score, so it's always clear what's been recorded, plus
  // a button to mark the ones under 70% that aren't marked yet.
  const practiceSummaryCard = (record) => {
    const practiced = TOPICS.filter((tab) => record[tab.id]);
    if (!practiced.length) {
      return `<section class="card practice-suggestion">
        <h3>From your practice</h3>
        <p class="sheet-when">No practice answers yet. Do practice problems on any tab (Check an answer or Show solution), and how each topic went shows up here.</p>
      </section>`;
    }
    const rows = practiced.map((tab) => {
      const { right, tries, needsWork } = topicResults(record[tab.id]);
      let status = '';
      if (needsWork) status = choices.needsWork.includes(tab.id) ? ' · needs work (marked)' : ' · <b>needs work</b>';
      else if (tries < MIN_TRIES) status = ` · ${MIN_TRIES - tries} more ${MIN_TRIES - tries === 1 ? 'try' : 'tries'} to judge`;
      return `<li><b>${tab.label}</b>: ${right} of ${tries} right${status}</li>`;
    });
    const suggested = suggestedTopics(record);
    return `<section class="card practice-suggestion">
      <h3>From your practice</h3>
      <ul class="practice-summary">${rows.join('')}</ul>
      <p class="sheet-when">From your first answer to each problem, last ${RECENT} per topic. Under 70% right needs work. <b>Review weak spots</b> gives ${quizLength()} questions, mostly from topics that need work.</p>
      <div class="practice-actions">
        <button type="button" class="find" id="review-start">Review weak spots</button>
        ${suggested.length ? `<button type="button" class="ghost" id="mark-suggested">Mark ${suggested.length === 1 ? 'it' : 'them'} as needs work</button>` : ''}
        ${confirmingReset ? '' : '<button type="button" class="ghost" id="reset-record">Reset practice record</button>'}
      </div>
      ${
        confirmingReset
          ? `<div class="reset-confirm" role="group" aria-label="Confirm reset">
        <p class="sheet-when">Clear every practice result on this device and start over? This can’t be undone. Topics you marked as needs work stay marked.</p>
        <div class="practice-actions">
          <button type="button" class="find danger" id="reset-yes">Yes, clear them</button>
          <button type="button" class="ghost" id="reset-cancel">Cancel</button>
        </div>
      </div>`
          : ''
      }
    </section>`;
  };

  // "3 of 5 right in your last 5", from first answers in practice and quizzes.
  const resultsLine = (results) => {
    const { right, tries } = topicResults(results);
    if (!tries) return 'No practice yet.';
    const span = tries < RECENT ? 'so far' : `in your last ${RECENT}`;
    const tooFew = tries < MIN_TRIES ? ` A few more and the app can suggest whether it needs work.` : '';
    return `Practice: ${right} of ${tries} right ${span}.${tooFew}`;
  };

  const render = () => {
    const record = loadRecord();
    // Each branch's topic chips: intro first, then any advanced ones under their own heading.
    const chip = ({ tab }) =>
      `<button type="button" class="chip" data-topic="${tab.id}" aria-pressed="${choices.selected.includes(tab.id)}">${tab.label}</button>`;
    const chips = BRANCHES.map((branch) => {
      const inBranch = groups.filter(({ tab }) => tab.branch === branch.id);
      const advanced = inBranch.filter(({ tab }) => isAdvanced(tab));
      return `<div class="study-branch">
        <span class="picker-label">${branch.label}</span>
        <div class="examples">${inBranch.filter(({ tab }) => !isAdvanced(tab)).map(chip).join('')}</div>
        ${advanced.length ? `<span class="picker-label study-advanced-label">${ADVANCED_LABEL}</span><div class="examples">${advanced.map(chip).join('')}</div>` : ''}
      </div>`;
    }).join('');

    const needsWorkCount = choices.needsWork.filter((id) => choices.selected.includes(id)).length;
    const visible = visibleStudyGroups(groups, choices);
    let list;
    if (choices.selected.length === 0) {
      list = '<div class="message hint"><h3>Pick your topics</h3><p>Tap one or more topics above to see what to review for each.</p></div>';
    } else if (visible.length === 0) {
      list = '<div class="message hint"><h3>Nothing marked yet</h3><p>Tap <b>Needs work</b> on a topic to add it here, or switch back to <b>All selected</b>.</p></div>';
    } else {
      list = visible
        .map(
          ({ tab, entries }) => `<section class="card sheet-group study-topic">
            <div class="study-topic-head">
              <h3>${tab.label}</h3>
              <div class="study-topic-actions">
                <button type="button" class="ghost needs-work" data-needs-work="${tab.id}" aria-pressed="${choices.needsWork.includes(tab.id)}">Needs work</button>
                <button type="button" class="ghost" data-open="${tab.id}">Open tab</button>
              </div>
            </div>
            <p class="sheet-when practice-results">${resultsLine(record[tab.id])}</p>
            <ul class="study-formulas">${entries
              .map(
                (entry) => `<li><span class="sheet-form">${entry.formHtml}</span>
                  <span class="sheet-name">${capitalize(entry.name)}${entry.where ? ` <span class="sheet-where">${entry.where}</span>` : ''}</span>
                  <span class="sheet-when"><b>Use when:</b> ${entry.when}</span></li>`,
              )
              .join('')}</ul>
          </section>`,
        )
        .join('');
    }

    // How practice has gone comes first, since it's what to act on; topics and the quiz follow.
    container.innerHTML = `${practiceSummaryCard(record)}<div class="card sheet-intro">
        <h2>Study</h2>
        <p class="blurb">Pick the topics you want to review. Mark the ones that need work (your practice answers suggest which), then show just those before a test.</p>
        ${chips}
        <div class="study-tools">
          <div class="segmented study-filter" role="group" aria-label="Show">
            <button type="button" data-filter="all" aria-pressed="${choices.filter === 'all'}">All selected (${choices.selected.length})</button>
            <button type="button" data-filter="needs-work" aria-pressed="${choices.filter === 'needs-work'}">Needs work (${needsWorkCount})</button>
          </div>
          <button type="button" class="ghost" id="study-select-intro">All intro</button>
          ${groups.some(({ tab }) => isAdvanced(tab)) ? '<button type="button" class="ghost" id="study-select-advanced">All advanced</button>' : ''}
          <button type="button" class="ghost" id="study-clear">Clear</button>
        </div>
      </div>
      <div class="sheet-groups">${quizCard()}${list}</div>`;

    const update = (change) => {
      change();
      saveChoices(choices);
      render();
    };
    const toggle = (list, id) => (list.includes(id) ? list.filter((other) => other !== id) : [...list, id]);
    container.querySelectorAll('[data-topic]').forEach((chip) =>
      chip.addEventListener('click', () => update(() => (choices.selected = toggle(choices.selected, chip.dataset.topic)))),
    );
    container.querySelectorAll('[data-needs-work]').forEach((button) =>
      button.addEventListener('click', () => update(() => (choices.needsWork = toggle(choices.needsWork, button.dataset.needsWork)))),
    );
    container.querySelectorAll('[data-filter]').forEach((button) =>
      button.addEventListener('click', () => update(() => (choices.filter = button.dataset.filter))),
    );
    container.querySelector('#mark-suggested')?.addEventListener('click', () =>
      update(() => {
        const suggested = suggestedTopics(record);
        choices.needsWork = [...new Set([...choices.needsWork, ...suggested])];
        choices.selected = [...new Set([...choices.selected, ...suggested])];
      }),
    );
    container.querySelector('#reset-record')?.addEventListener('click', () => update(() => (confirmingReset = true)));
    container.querySelector('#reset-cancel')?.addEventListener('click', () => update(() => (confirmingReset = false)));
    container.querySelector('#reset-yes')?.addEventListener('click', () =>
      update(() => {
        clearRecord();
        confirmingReset = false;
        logEvent('reset-practice');
      }),
    );
    // "All intro" leaves out the Griffiths topics, so an intro quiz has none of them; "All advanced"
    // adds those on top of whatever is already picked.
    container.querySelector('#study-select-intro').addEventListener('click', () =>
      update(() => (choices.selected = groups.filter(({ tab }) => !isAdvanced(tab)).map(({ tab }) => tab.id))),
    );
    container.querySelector('#study-select-advanced')?.addEventListener('click', () =>
      update(() => (choices.selected = [...new Set([...choices.selected, ...groups.filter(({ tab }) => isAdvanced(tab)).map(({ tab }) => tab.id)])])),
    );
    container.querySelector('#study-clear').addEventListener('click', () => update(() => Object.assign(choices, { selected: [], needsWork: [], filter: 'all' })));
    container.querySelectorAll('[data-open]').forEach((button) => button.addEventListener('click', () => openTopic(button.dataset.open)));
    wireQuiz(update);
  };

  const startQuiz = () => {
    const questions = makeQuiz(quizTopics(), choices.quizLevel ?? 'any', quizLength());
    logEvent('quiz', { tabs: quizTopics(), level: choices.quizLevel ?? 'any', questions: questions.length });
    quiz = questions.length ? { questions, index: 0, verdicts: questions.map(() => null), typed: '', feedback: '', unit: questions[0].problem.answerUnit } : false;
  };

  // A review quiz from the practice record, weighted toward topics that need work.
  const startReview = () => {
    const questions = makeReviewQuiz(loadRecord(), choices.needsWork, quizLength());
    logEvent('quiz', { review: true, questions: questions.length });
    quiz = questions.length ? { questions, index: 0, verdicts: questions.map(() => null), typed: '', feedback: '', unit: questions[0].problem.answerUnit, review: true } : false;
  };

  const nextQuestion = () => {
    quiz.index += 1;
    quiz.typed = '';
    quiz.feedback = '';
    quiz.hint = '';
    quiz.unit = quiz.questions[quiz.index]?.problem.answerUnit;
  };

  function wireQuiz(update) {
    const on = (id, handler) => container.querySelector(`#${id}`)?.addEventListener('click', handler);
    container.querySelectorAll('[data-quiz-level]').forEach((button) =>
      button.addEventListener('click', () => update(() => (choices.quizLevel = button.dataset.quizLevel))),
    );
    container.querySelectorAll('[data-quiz-length]').forEach((button) =>
      button.addEventListener('click', () => update(() => (choices.quizLength = Number(button.dataset.quizLength)))),
    );
    on('quiz-start', () => update(startQuiz));
    on('quiz-again', () => update(quiz?.review ? startReview : startQuiz));
    on('review-start', () => {
      update(startReview);
      container.querySelector('.quiz-card')?.scrollIntoView({ block: 'start' });
    });
    on('quiz-end', () => update(() => (quiz.index = quiz.questions.length)));
    on('quiz-settings', () => update(() => (quiz = null)));
    on('quiz-mark', () =>
      update(() => {
        const missed = quiz.questions.filter((_, i) => quiz.verdicts[i] !== 'correct').map((question) => question.tabId);
        choices.needsWork = [...new Set([...choices.needsWork, ...missed])];
      }),
    );
    on('quiz-next', () =>
      update(() => {
        if (quiz.verdicts[quiz.index] === null) quiz.verdicts[quiz.index] = 'skipped';
        nextQuestion();
      }),
    );
    on('quiz-steps', () => openProblem(quiz.questions[quiz.index]));
    on('quiz-hint', () =>
      update(() => {
        const question = quiz.questions[quiz.index];
        quiz.hint = questionParts(question).hint();
        logEvent('hint', { where: 'quiz', situation: question.topic.id });
      }),
    );
    const check = () =>
      update(() => {
        const question = quiz.questions[quiz.index];
        const { symbol, category, solving } = questionParts(question);
        quiz.typed = container.querySelector('#quiz-input').value;
        quiz.unit = container.querySelector('#quiz-unit').value;
        const checked = checkAnswer(quiz.typed, quiz.unit, question.problem, category, solving);
        quiz.feedback = feedbackHtml(checked, symbol, quiz.unit);
        // An unreadable answer can be fixed and checked again; anything else is final, and counts
        // toward the topic's practice results.
        if (checked.verdict !== 'unreadable') {
          quiz.verdicts[quiz.index] = checked.verdict;
          recordAnswer(question.tabId, checked.verdict === 'correct');
        }
      });
    on('quiz-check', check);
    container.querySelector('#quiz-input')?.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') check();
    });
  }

  render();
}
