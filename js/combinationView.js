// The shared screen for parts in series or in parallel on a battery (resistors in Circuits,
// capacitors in Capacitors & dielectrics): a list of parts, an In series | In parallel switch, the
// battery voltage, and Find rows. Each kind of part supplies its own math, answer and steps.
//
// `config`:
//   topic, tabId   the case this screen shows, and its tab (for logging)
//   idPrefix       prefix for element ids, so two screens never share an id
//   part           { letter, noun, plural, category, defaultUnit, max }
//   targets        { key: { symbol, name } }, in the order the Find rows appear
//   withoutBattery the target key that needs no battery (R_eq or C_eq)
//   combine(values, mode, volts)      the math, with SI values; volts is null for withoutBattery
//   missing(target, { parts, voltage }) what still has to be typed
//   answerCard(result, view), stepsCard(result, view)   HTML; view = { typed, volts, target, mode,
//                      fewest } where fewest is the given with the fewest significant figures
//   practice       what practice problems use (see combinationPractice.js)
//   mixed          for mixed circuits like (R1 ∥ R2) + R3 (see mixedCircuit.js): { adds, flow:
//                  { letter, name, category }, voltageOf, flowOf, voltageExpr(flow, value),
//                  flowExpr(volts, value), totalStep(solution, volts), result(solution) }

import { formatNumber, parseNumber, readable, toSI, UNITS } from './units.js';
import { logEvent } from './usageLog.js';
import { combinationHintHtml, describeCombinationProblem, makeCombinationProblem } from './combinationPractice.js';
import { LEVELS, levelPickerHtml, practiceCardHtml, wirePracticeCard } from './practice.js';
import { trackProblem } from './practiceRecord.js';
import { parseConnection, partNumbers, solveMixed } from './mixedCircuit.js';
import { pastedProblemHtml } from './wordProblem.js';
import { fewestSigFigs } from './sigFigs.js';
import { holdBackSteps, revealAll, setTryFirst, startProblem, tryFirstOn, tryFirstSwitchHtml } from './tryFirst.js';
import { checkYoursHtml, openCheckYours, wireCheckYours } from './checkYours.js';

const MODES = [
  ['series', 'In series'],
  ['parallel', 'In parallel'],
  ['mixed', 'Mixed'],
];
const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const messageBox = (kind, title, body) => `<div class="message ${kind}"><h3>${title}</h3><p>${body}</p></div>`;
const unitOptions = (category, selected) =>
  UNITS[category].map(([unit]) => `<option${unit === selected ? ' selected' : ''}>${unit}</option>`).join('');
const input = (id, value, label) =>
  `<input id="${id}" value="${escapeHtml(value)}" aria-label="${label}" autocomplete="off" spellcheck="false" enterkeyhint="go">`;

export function createCombinationView(config) {
  const { topic, tabId, idPrefix, part, targets, withoutBattery } = config;
  const emptyPart = () => ({ value: '', unit: part.defaultUnit });
  const freshInputs = () => ({ mode: 'series', connection: '', parts: [emptyPart(), emptyPart()], battery: { value: '', unit: 'V' }, exampleIndex: null, target: null });
  // practiceMode: the Practice problem button is on; practice: the current problem, with what's
  // been typed as an answer. Neither is saved.
  const freshState = () => ({ ...freshInputs(), practiceMode: false, practice: null });

  // What the user has typed. Kept while they visit other tabs.
  const state = freshState();
  let panelEl;
  let solutionEl;
  let onChange; // called whenever what's typed changes, so the app can remember it
  let onSolved; // called with { target, summary, answer } after a problem is solved, for Recent problems
  let lastKnown = { parts: false, voltage: false }; // what the last update could read, for Enter
  let pasted = null; // a pasted word problem's { text, note }, shown above the inputs; not saved

  function show(panel, solution, changed, solved) {
    panelEl = panel;
    solutionEl = solution;
    onChange = changed;
    onSolved = solved;
    renderPanel();
    update();
  }

  function applyProblem(example) {
    state.mode = example.mode;
    state.connection = example.connection ?? '';
    state.parts = example.parts.map(([value, unit]) => ({ value, unit }));
    state.battery = { value: example.battery[0], unit: example.battery[1] };
  }

  // Fills in a word problem Claude read (shaped like a sample) and finds what it asks for.
  function loadWordProblem(problem, text, note) {
    Object.assign(state, freshState());
    applyProblem(problem);
    state.target = problem.asks;
    pasted = { text, note };
    redraw();
  }

  function loadExample(index) {
    const example = topic.examples[index];
    applyProblem(example);
    pasted = null;
    state.exampleIndex = index;
    state.target = null;
    state.practiceMode = false;
    state.practice = null;
  }

  function openPractice() {
    pasted = null;
    Object.assign(state, freshState(), { practiceMode: true });
    redraw();
  }

  function startPractice(level) {
    const problem = makeCombinationProblem(config, level);
    logEvent('practice', { tab: tabId, situation: topic.id, level, found: true });
    Object.assign(state, freshState(), {
      practiceMode: true,
      practice: { ...problem, typed: '', unit: problem.answerUnit, feedback: '', revealed: false, track: trackProblem(tabId) },
    });
    redraw();
    document.getElementById('practice-input').focus();
  }

  // Fills the screen with the practice problem's values and shows its steps.
  function revealPractice() {
    const { practice } = state;
    practice.track.revealed();
    state.mode = practice.mode;
    state.connection = practice.connection;
    state.parts = practice.parts.map(([value, unit]) => ({ value, unit }));
    state.battery = practice.battery ? { value: practice.battery[0], unit: practice.battery[1] } : { value: '', unit: 'V' };
    state.target = practice.target;
    practice.revealed = true;
    redraw();
  }

  function practiceBox() {
    const { practice } = state;
    const level = LEVELS.find(({ id }) => id === practice?.level);
    return `<p class="problem"><b>Practice problem${level ? ` · ${level.label}` : ''}</b>${levelPickerHtml(LEVELS.map(({ id }) => id), practice?.level)}${
      practice ? `${describeCombinationProblem(practice, part)} Work it out on paper, then enter your answer below.` : ''
    }</p>`;
  }

  // Where a mixed circuit is described, like (R1 || R2) + R3, with buttons that type each piece,
  // since | and parentheses are hard to reach on a phone keyboard.
  function connectionBox() {
    const names = state.parts.map((_, i) => `${part.letter}${i + 1}`);
    const keys = [...names.map((name) => [name, name]), ['+', ' + '], ['||', ' || '], ['(', '('], [')', ')']];
    return `<h3 class="sp-heading">How they’re connected</h3>
      <div class="connection-row">${input(`${idPrefix}-connection`, state.connection, `How the ${part.plural.toLowerCase()} are connected`)}</div>
      <div class="connection-keys" role="group" aria-label="Type into the connection">
        ${keys.map(([label, text]) => `<button type="button" class="chip connection-key" data-insert="${escapeHtml(text)}">${label}</button>`).join('')}
        <button type="button" class="chip connection-key" data-backspace aria-label="Delete the last piece">⌫</button>
      </div>
      <p class="connection-hint">+ means in series (one after another), || means in parallel (side by side). Group with parentheses, like (${names[0] ?? `${part.letter}1`} || ${names[1] ?? `${part.letter}2`}) + ${names[2] ?? `${part.letter}3`}.</p>`;
  }

  // Draws the inputs. Typing only updates the solution, so the box being typed in keeps focus.
  function renderPanel() {
    const example = topic.examples[state.exampleIndex];
    const rows = state.parts
      .map(
        (entry, i) => `<div class="charge-row part-row" data-index="${i}">
          <span class="vsym">${part.letter}<sub>${i + 1}</sub></span>
          ${input(`${idPrefix}-p${i}`, entry.value, `${part.noun} ${i + 1}`)}
          <select id="${idPrefix}-p${i}-unit" aria-label="${part.noun} ${i + 1} unit">${unitOptions(part.category, entry.unit)}</select>
          <button type="button" class="remove-charge" aria-label="Remove ${part.noun} ${i + 1}" ${state.parts.length === 1 ? 'disabled' : ''}>×</button>
        </div>`,
      )
      .join('');

    panelEl.innerHTML = `
      <div class="examples" role="group" aria-label="Sample problems"><span class="examples-label">Sample problems</span>${topic.examples
        .map((sample, i) => `<button type="button" class="chip" data-example="${i}" aria-pressed="${i === state.exampleIndex}">${escapeHtml(sample.title)}</button>`)
        .join('')}<span class="examples-label">Practice with new numbers</span><button type="button" class="chip practice-chip" aria-pressed="${state.practiceMode}">Practice problem</button></div>
      ${example ? `<p class="problem"><b>Sample problem</b>${escapeHtml(example.text)}</p>` : pasted && !state.practiceMode ? pastedProblemHtml(pasted) : ''}
      ${state.practiceMode ? practiceBox() : ''}
      <div class="combination-inputs" ${practicing() ? 'hidden' : ''}>
      <div class="picker-row">
        <span class="picker-label">Connected</span>
        <div class="segmented" role="group" aria-label="How the ${part.plural.toLowerCase()} are connected">
          ${MODES.map(([mode, label]) => `<button type="button" data-mode="${mode}" aria-pressed="${mode === state.mode}">${label}</button>`).join('')}
        </div>
      </div>
      <h3 class="sp-heading">${part.plural}</h3>
      <div class="charge-list">${rows}</div>
      <button type="button" class="ghost add-part" ${state.parts.length >= part.max ? 'disabled' : ''}>+ Add ${part.noun}</button>
      ${state.mode === 'mixed' ? connectionBox() : ''}
      <h3 class="sp-heading">Battery</h3>
      <div class="charge-row point-charge-row">
        <label class="point-charge-label" for="${idPrefix}-v">Voltage <span>(not needed for ${targets[withoutBattery].symbol})</span></label>
        ${input(`${idPrefix}-v`, state.battery.value, 'Battery voltage')}
        <select id="${idPrefix}-v-unit" aria-label="Battery voltage unit">${unitOptions('voltage', state.battery.unit)}</select>
      </div>
      <h3 class="sp-heading">Find</h3>
      ${Object.entries(targets)
        .map(
          ([key, { symbol, name }]) => `<div class="vrow sp-find" data-target="${key}">
            <span class="vsym" aria-hidden="true">${symbol}</span>
            <span class="sp-find-name">${name}</span>
            <button type="button" class="find" data-target="${key}" aria-pressed="false" aria-label="Solve for ${name}">Find</button>
          </div>`,
        )
        .join('')}
      <div class="row-actions">
        <button type="button" class="ghost clear-parts">Clear all</button>
        ${state.practiceMode ? '' : tryFirstSwitchHtml(`${idPrefix}-try-first`)}
      </div>
      </div>`;

    panelEl.querySelector('.practice-chip').addEventListener('click', openPractice);
    panelEl.querySelectorAll('[data-level]').forEach((button) => button.addEventListener('click', () => startPractice(button.dataset.level)));
    panelEl.querySelectorAll('.chip[data-example]').forEach((chip) =>
      chip.addEventListener('click', () => {
        loadExample(Number(chip.dataset.example));
        logEvent('sample', { tab: tabId, situation: topic.id, title: topic.examples[state.exampleIndex].title });
        redraw();
      }),
    );
    panelEl.querySelectorAll('[data-mode]').forEach((button) =>
      button.addEventListener('click', () => {
        state.mode = button.dataset.mode;
        redraw();
      }),
    );
    panelEl.querySelectorAll('.part-row').forEach((row) => {
      const entry = state.parts[Number(row.dataset.index)];
      row.querySelector('input').addEventListener('input', (event) => {
        entry.value = event.target.value;
        update();
      });
      row.querySelector('select').addEventListener('change', (event) => {
        entry.unit = event.target.value;
        update();
      });
      row.querySelector('.remove-charge').addEventListener('click', () => {
        state.parts.splice(Number(row.dataset.index), 1);
        redraw();
      });
    });
    panelEl.querySelector(`#${idPrefix}-v`).addEventListener('input', (event) => {
      state.battery.value = event.target.value;
      update();
    });
    panelEl.querySelector(`#${idPrefix}-v-unit`).addEventListener('change', (event) => {
      state.battery.unit = event.target.value;
      update();
    });
    const connectionInput = panelEl.querySelector(`#${idPrefix}-connection`);
    if (connectionInput) {
      connectionInput.addEventListener('input', () => {
        state.connection = connectionInput.value;
        update();
      });
      // The buttons add at the end, or delete the last piece (a name, a symbol or a space).
      panelEl.querySelectorAll('.connection-key').forEach((key) =>
        key.addEventListener('click', () => {
          state.connection = key.hasAttribute('data-backspace')
            ? state.connection.replace(/\s*([A-Za-z]\d+|\|\||\S)\s*$/, '')
            : `${state.connection}${key.dataset.insert}`.replace(/\s{2,}/g, ' ').replace(/^\s+/, '');
          connectionInput.value = state.connection;
          update();
        }),
      );
    }
    panelEl.querySelector('.add-part').addEventListener('click', () => {
      state.parts.push(emptyPart());
      redraw();
      panelEl.querySelector(`#${idPrefix}-p${state.parts.length - 1}`).focus();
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
    panelEl.querySelector(`#${idPrefix}-try-first`)?.addEventListener('change', (event) => {
      setTryFirst(event.target.checked);
      if (event.target.checked) openCheckYours();
      logEvent('try-first', { action: event.target.checked ? 'on' : 'off', tab: tabId, situation: topic.id });
      update();
    });
    panelEl.querySelector('.clear-parts').addEventListener('click', () => {
      pasted = null;
      Object.assign(state, freshState());
      redraw();
    });
  }

  // Working a practice problem on paper: the inputs aren't used until the solution is shown.
  const practicing = () => state.practiceMode && !state.practice?.revealed;

  // Puts `html` in the answer area, under the practice answer box while there's a problem.
  function showSolution(html) {
    const { practice } = state;
    solutionEl.innerHTML = (practice ? practiceCardHtml(practice, practice.symbol, practice.category, true) : '') + html;
    if (practice) {
      wirePracticeCard(practice, practice.symbol, practice.category, {
        reveal: revealPractice,
        next: () => startPractice(practice.level),
        answered: practice.track.answered,
        hint: () => combinationHintHtml(practice, config),
        hinted: () => logEvent('hint', { where: 'practice', tab: tabId, situation: topic.id }),
      });
    }
  }

  function redraw() {
    renderPanel();
    update();
  }

  // A solved problem: the answer, marked so Try it first can hold it back, then Check yours (for a
  // single answer like R_eq or the total current, not the each-part table), then the steps.
  function showWorked(answerHtml, stepsHtml, result) {
    if (startProblem(JSON.stringify([topic.id, state.target, state.mode, state.connection, state.parts, state.battery])) && tryFirstOn()) openCheckYours();
    const single = state.practice ? null : [config.practice.equivalent, config.practice.total].find(({ key }) => key === state.target);
    const checkCard = single
      ? checkYoursHtml({ key: `${topic.id}:${single.key}`, symbol: single.symbol, category: single.category, problem: { values: {}, asks: single.key, answerSI: result[single.key] } })
      : '';
    showSolution(`<div data-reveal="answer">${answerHtml}</div>${checkCard}${stepsHtml}`);
    if (single) {
      wireCheckYours({
        log: (checked) => logEvent('check-yours', { tab: tabId, situation: topic.id, target: state.target, verdict: checked.verdict, mistake: false }),
        revealAll: () => {
          revealAll();
          update();
        },
      });
    }
    if (tryFirstOn() && !state.practice) {
      holdBackSteps(solutionEl, { redraw: update, log: (action, details) => logEvent('try-first', { action, tab: tabId, situation: topic.id, ...details }) });
    }
    if (!state.practice) onSolved?.(recentSummary(result));
  }

  // How Recent problems lists this problem, in plain text: "find Req from R1 = 2 Ω, R2 = 3 Ω in
  // parallel" → "1.2 Ω".
  function recentSummary(result) {
    const plain = (html) => html.replace(/<[^>]+>/g, '');
    const parts = state.parts.map(({ value, unit }, i) => `${part.letter}${i + 1} = ${value.trim()} ${unit}`).join(', ');
    const how = state.mode === 'mixed' ? `connected as ${state.connection.trim()}` : `in ${state.mode}`;
    const battery = state.target === withoutBattery ? '' : `, V = ${state.battery.value.trim()} ${state.battery.unit}`;
    const single = [config.practice.equivalent, config.practice.total].find(({ key }) => key === state.target);
    const letters = config.practice.each.map(({ letter }) => letter);
    return {
      target: state.target,
      summary: `find ${single ? plain(single.symbol) : `each ${part.noun}`} from ${parts} ${how}${battery}`,
      answer: single ? readable(result[single.key], single.category) : `each ${part.noun}’s ${letters.slice(0, -1).join(', ')} and ${letters.at(-1)}`,
    };
  }

  const bringAnswerIntoView = () => {
    if (solutionEl.getBoundingClientRect().top > window.innerHeight * 0.7) solutionEl.scrollIntoView({ block: 'start' });
  };

  function chooseTarget(key, via) {
    state.target = key;
    logEvent('find', { tab: tabId, situation: topic.id, target: key, via });
    update();
    bringAnswerIntoView();
  }

  const describeTarget = (key) => (key === 'each' ? targets.each.name.toLowerCase() : targets[key].symbol);

  // Enter in a box works like it does everywhere else: show the answer if Find is picked, else solve
  // what a loaded sample asks for, or the battery-free target when that's all the values allow.
  function solveOnEnter(box) {
    if (state.practiceMode) return;
    if (window.matchMedia('(pointer: coarse)').matches) box.blur();
    if (state.target) return bringAnswerIntoView();
    const example = topic.examples[state.exampleIndex];
    if (example) return chooseTarget(example.asks, 'enter');
    if (!lastKnown.parts) {
      solutionEl.innerHTML = messageBox('hint', 'Need more information', `Enter at least one ${part.noun}. Then press Enter or tap <b>Find</b>.`);
    } else if (!lastKnown.voltage) {
      chooseTarget(withoutBattery, 'enter');
    } else {
      solutionEl.innerHTML = messageBox('hint', 'Pick one to find', 'Everything here can be found from what you typed. Tap <b>Find</b> next to the one you want.');
    }
  }

  // Reads the boxes, marks unreadable ones, and redraws the answer and steps.
  function update() {
    onChange?.();
    if (state.practiceMode && !state.practice) {
      showSolution(messageBox('hint', 'Choose a level', `Pick <b>Easy</b> (${config.practice.levels.easy}), <b>Medium</b> (${config.practice.levels.medium}) or <b>Hard</b> (${config.practice.levels.hard}) to get a practice problem.`));
      return;
    }
    if (practicing()) return showSolution('');
    panelEl.querySelectorAll('.sp-find').forEach((row) => {
      const isTarget = row.dataset.target === state.target;
      row.classList.toggle('is-target', isTarget);
      const button = row.querySelector('.find');
      button.setAttribute('aria-pressed', String(isTarget));
      button.textContent = isTarget ? 'Finding' : 'Find';
    });

    let unreadable = false;
    const read = (id, text) => {
      const number = parseNumber(text);
      panelEl.querySelector(`#${id}`).classList.toggle('is-bad', Number.isNaN(number));
      if (Number.isNaN(number)) unreadable = true;
      return number;
    };
    const typed = state.parts
      .map((entry, i) => ({ number: i + 1, value: read(`${idPrefix}-p${i}`, entry.value), unit: entry.unit }))
      .filter(({ value }) => Number.isFinite(value))
      .map((entry) => ({ ...entry, si: toSI(entry.value, part.category, entry.unit) }));
    const voltage = read(`${idPrefix}-v`, state.battery.value);
    lastKnown = { parts: typed.length > 0, voltage: Number.isFinite(voltage) };

    // An unreadable value would quietly leave that part out of the answer, so stop here.
    if (unreadable) {
      showSolution(messageBox('error', "Can't read a number", 'Check the boxes outlined in red. Type numbers like 12.5, 2e3 or 2×10^3.'));
      return;
    }
    if (!state.target) {
      const example = topic.examples[state.exampleIndex];
      showSolution(
        example
          ? messageBox('hint', 'Next step', `This sample asks for ${describeTarget(example.asks)}. Tap <b>Find</b> next to it.`)
          : messageBox('hint', 'Get started', `Pick in series, in parallel or mixed, enter the ${part.plural.toLowerCase()} and the battery voltage, then tap <b>Find</b> or press Enter. Or try a sample problem.`),
      );
      return;
    }
    const missing = config.missing(state.target, lastKnown);
    if (missing.length) {
      showSolution(messageBox('hint', 'Need more information', `To find this, also enter ${missing.join(' and ')}.`));
      return;
    }

    const volts = state.target === withoutBattery ? null : toSI(voltage, 'voltage', state.battery.unit);
    const givens = typed.map(({ number, value, unit }) => ({ text: state.parts[number - 1].value, number: value, category: part.category, unit, shown: `${state.parts[number - 1].value.trim()} ${unit}` }));
    if (volts !== null) givens.push({ text: state.battery.value, number: voltage, category: 'voltage', unit: state.battery.unit, shown: `${state.battery.value.trim()} ${state.battery.unit}` });
    const fewest = fewestSigFigs(givens);
    if (state.mode === 'mixed') return showMixed(typed, volts, fewest);
    const result = config.combine(typed.map(({ si }) => si), state.mode, volts);
    if (result.error) {
      showSolution(messageBox('error', "Can't solve with these values", escapeHtml(result.error)));
      return;
    }
    const view = { typed, volts, target: state.target, mode: state.mode, fewest };
    showWorked(config.answerCard(result, view), config.stepsCard(result, view), result);
  }

  // A mixed circuit: every listed part must have a value and appear once in the connection.
  function showMixed(typed, volts, fewest) {
    const blank = state.parts.findIndex((entry, i) => !typed.some(({ number }) => number === i + 1));
    if (blank !== -1) {
      showSolution(messageBox('hint', 'Need more information', `Enter a value for ${part.letter}${blank + 1}, or remove it with ×.`));
      return;
    }
    const { tree, error } = parseConnection(state.connection, state.parts.length, part.letter);
    if (error) {
      showSolution(messageBox('hint', 'How are they connected?', escapeHtml(error)));
      return;
    }
    const bad = typed.find(({ si }) => !(si > 0));
    if (bad) {
      showSolution(messageBox('error', "Can't solve with these values", `${part.letter}${bad.number} must be greater than zero.`));
      return;
    }
    const values = Object.fromEntries(typed.map(({ number, si }) => [number, si]));
    const solution = solveMixed(tree, values, config.mixed, volts);
    const view = { typed, volts, target: state.target, mode: 'mixed', fewest };
    const mixedResult = config.mixed.result(solution, typed);
    showWorked(config.answerCard(mixedResult, view), mixedStepsCard(solution, tree, view), mixedResult);
  }

  // Steps for a mixed circuit: combine the innermost groups first, find the total from the battery,
  // then work back out, sharing the flow (in series) or the voltage (in parallel) at each group.
  function mixedStepsCard(solution, tree, { volts, target }) {
    const { mixed } = config;
    const value = (number) => readable(number, part.category);
    const groupSub = (node) => sub(partNumbers(node).join(''));
    const nameOf = (node) => (node === tree ? targets[withoutBattery].symbol : `<i>${part.letter}</i>${groupSub(node)}`);
    const lines = (...rows) => rows.map((row) => `<div class="eq">${row}</div>`).join('');

    const combineRows = solution.reductions.map(({ node, children, value: result }) => {
      const names = children.map((child) => nameOf(child.node));
      const numbers = children.map((child) => value(child.value));
      const how = node.type === 'series' ? 'In series' : 'In parallel';
      if (node.type === mixed.adds) {
        return `${lines(`${nameOf(node)} = ${names.join(' + ')}`, `= ${numbers.join(' + ')}`, `= ${value(result)}`)}<div class="note">${how}, so they add</div>`;
      }
      return `${lines(`1/${nameOf(node)} = ${names.map((name) => `1/${name}`).join(' + ')}`, `= ${numbers.map((number) => `1/(${number})`).join(' + ')}`, `${nameOf(node)} = ${value(result)}`)}<div class="note">${how}, so the inverses add</div>`;
    });
    const stages = [
      stage(1, 'Combine, innermost group first', `<div class="alg">${combineRows.join('') || lines(`${nameOf(tree)} = ${value(solution.equivalent)}`)}</div>`),
    ];
    if (volts !== null) stages.push(stage(2, `Total ${mixed.flow.name} from the battery`, `<div class="alg">${mixed.totalStep(solution, volts)}</div>`));
    if (target === 'each' && volts !== null) {
      const flowSym = (node) => `<i>${mixed.flow.letter}</i>${node === tree ? '' : groupSub(node)}`;
      const voltSym = (node) => `<i>V</i>${node === tree ? '' : groupSub(node)}`;
      const flowValue = (number) => readable(number, mixed.flow.category);
      const shareRows = solution.shares.map(({ node, flow, volts: groupVolts, children }) => {
        const names = children.map((child) => nameOf(child.node)).join(' and ');
        if (node.type === 'series') {
          // The outermost series group is in series with the battery, so the whole total from step 2
          // goes through each piece: say so, since it's the step students most often miss.
          const why = node === tree
            ? `${names} are in series with the battery, so the whole ${mixed.flow.name} from step 2 goes through each one`
            : `${names} are in series, so each carries the same ${mixed.flow.name} as their group`;
          return `<div class="note">${why}</div>${children
            .map((child) =>
              lines(
                `${flowSym(child.node)} = ${flowSym(node)} = ${flowValue(flow)}`,
                `${voltSym(child.node)} = ${mixed.voltageExpr(flowSym(child.node), nameOf(child.node))} = ${mixed.voltageExpr(flowValue(flow), value(child.value))}`,
                `= ${readable(child.volts, 'voltage')}`,
              ),
            )
            .join('')}`;
        }
        return `<div class="note">${names} are in parallel, so each has the same voltage, ${readable(groupVolts, 'voltage')}</div>${children
          .map((child) => lines(`${flowSym(child.node)} = ${mixed.flowExpr(voltSym(node), nameOf(child.node))} = ${mixed.flowExpr(readable(groupVolts, 'voltage'), value(child.value))}`, `= ${flowValue(child.flow)}`))
          .join('')}`;
      });
      stages.push(stage(3, `Work back out to each ${part.noun}`, `<div class="alg">${shareRows.join('')}</div>`));
    }
    return `<div class="card block">${stages.join('')}</div>`;
  }

  return {
    show,
    loadWordProblem,
    // What's typed, for saving, and putting a saved copy back (already checked by savedInputs.js).
    inputs: () => structuredClone(Object.fromEntries(Object.keys(freshInputs()).map((key) => [key, state[key]]))),
    // A practice or quiz problem filled in and solved, for a quiz question's "See the steps".
    showProblem: (problem) => {
      pasted = null;
      Object.assign(state, freshState(), {
        mode: problem.mode,
        connection: problem.connection,
        parts: problem.parts.map(([value, unit]) => ({ value, unit })),
        battery: problem.battery ? { value: problem.battery[0], unit: problem.battery[1] } : { value: '', unit: 'V' },
        target: problem.target,
      });
    },
    // Putting inputs back (a reload, or reopening a recent problem) also leaves practice.
    restore: (saved) => {
      pasted = null;
      Object.assign(state, freshState(), structuredClone(saved));
    },
    // What's typed, with units, for "Ask about this step".
    givens: () => {
      const givens = [state.mode === 'mixed' ? `Connected as ${state.connection.trim() || '(not described yet)'}` : `Connected in ${state.mode}`];
      state.parts.forEach(({ value, unit }, i) => value.trim() && givens.push(`${part.letter}${i + 1} = ${value.trim()} ${unit}`));
      if (state.battery.value.trim()) givens.push(`Battery voltage V = ${state.battery.value.trim()} ${state.battery.unit}`);
      return givens;
    },
  };
}

// Pieces both kinds of steps use.

// A value in steps, in parentheses when it's written with a power of ten, so 1/(2×10⁻⁶) can't be
// misread as (1/2)×10⁻⁶.
export const term = (value) => {
  const shown = formatNumber(value);
  return shown.includes('×') ? `(${shown})` : shown;
};

export const sub = (number) => `<sub>${number}</sub>`;
export const stage = (number, label, body) =>
  `<div class="stage"><span class="num">${number}</span><span class="lbl">${label}</span><div class="body">${body}</div></div>`;
export const answerBox = (eyebrow, inner) => `<div class="answer"><p class="eyebrow">${eyebrow}</p>${inner}</div>`;
export const eachTable = (headings, rows) =>
  `<table class="resistor-table"><thead><tr><th></th>${headings.map((heading) => `<th>${heading}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>`;
