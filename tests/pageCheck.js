// Opens the real app in a hidden frame and walks through it like a person would: every branch, tab
// and case, every sample (tapping Find on what it asks for), practice at each level, and the Study sections.
// Returns a list of problems: a wrong or empty screen, an error box where an answer should be, or
// a JavaScript error. An empty list means every screen worked.

import { BRANCHES, TOPICS } from '../js/topics.js';

const caseById = (tabId, caseId) => TOPICS.find((tab) => tab.id === tabId)?.cases?.find((candidate) => candidate.id === caseId);

// The app saves inputs in the same browser storage as the app on this server, so put back
// whatever was there before the walk-through.
const STORAGE_KEYS = ['em-step-solver-inputs', 'em-step-solver-welcome-dismissed', 'em-step-solver-theme', 'em-step-solver-practice-record', 'em-step-solver-study', 'em-step-solver-recent', 'em-step-solver-try-first'];

const nextFrame = () => new Promise((resolve) => setTimeout(resolve, 0));

function openApp() {
  return new Promise((resolve, reject) => {
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:absolute; left:-10000px; width:390px; height:800px;';
    frame.src = '../index.html';
    frame.addEventListener('load', () => resolve(frame));
    frame.addEventListener('error', () => reject(new Error('the app page did not load')));
    document.body.append(frame);
  });
}

export async function checkEveryScreen() {
  const saved = Object.fromEntries(STORAGE_KEYS.map((key) => [key, localStorage.getItem(key)]));
  STORAGE_KEYS.forEach((key) => localStorage.removeItem(key)); // start like a first-time visitor
  const problems = [];
  const frame = await openApp();
  try {
    const app = frame.contentWindow;
    const doc = frame.contentDocument;
    app.addEventListener('error', (event) => problems.push(`JavaScript error: ${event.message}`));
    app.addEventListener('unhandledrejection', (event) => problems.push(`Unhandled error: ${event.reason?.message ?? event.reason}`));
    await nextFrame(); // the app builds its first screen as the page loads

    const $ = (selector) => doc.querySelector(selector);
    const click = async (selector, where) => {
      const element = $(selector);
      if (!element) return problems.push(`${where}: couldn't find ${selector}`) && false;
      element.click();
      await nextFrame();
      return true;
    };
    const solution = () => $('#solution');

    for (const tab of TOPICS) {
      for (const topic of tab.cases ?? [tab]) {
        const where = `${tab.label}${tab.cases ? ` → ${tab.shapes.find((shape) => shape.id === topic.shape)?.label}` : ''}${topic.region ? ` (${topic.region})` : ''}`;
        await click(`.branch[data-branch="${tab.branch}"]`, where);
        await click(`.tab[data-topic="${tab.id}"]`, where);
        if (tab.cases) {
          await click(`[data-shape="${topic.shape}"]`, where);
          if (topic.region) await click(`[data-region="${topic.region}"]`, where);
        }
        if ($('#topic-title').textContent !== topic.title) {
          problems.push(`${where}: shows "${$('#topic-title').textContent}" instead of its own title`);
          continue;
        }
        const ownScreen = Boolean(topic.kind);
        const inputs = ownScreen ? $('#list-inputs') : $('#variables');
        if (inputs.hidden || !inputs.children.length) problems.push(`${where}: no input boxes`);
        if (!solution().textContent.trim()) problems.push(`${where}: the answer area is empty`);

        // Each sample, solved the way a person would: tap it, then Find on what it asks for.
        for (const [index, example] of topic.examples.entries()) {
          const label = `${where}, sample "${example.title}"`;
          const chips = ownScreen ? '#list-inputs .chip[data-example]' : '#examples .chip[data-example]';
          const chip = doc.querySelectorAll(chips)[index];
          if (!chip) {
            problems.push(`${label}: no button for it`);
            continue;
          }
          chip.click();
          await nextFrame();
          const find = ownScreen ? `#list-inputs .find[data-target="${example.asks}"]` : `.find[data-key="${example.asks}"]`;
          if (!(await click(find, label))) continue;
          const error = solution().querySelector('.message.error, .message.hint');
          if (!solution().querySelector('.answer')) {
            problems.push(`${label}: no answer${error ? ` ("${error.textContent.trim().slice(0, 120)}")` : ''}`);
          } else if (topic.graph && !solution().querySelector('.time-graph svg')) {
            problems.push(`${label}: no graph under the answer`);
          }
          // Angles found along the way show in degrees, like the numbers plugged in after them.
          const radianStep = [...solution().querySelectorAll('.res')].find((result) => result.textContent.trim().endsWith(' rad'));
          if (radianStep) problems.push(`${label}: a step shows an angle in radians (${radianStep.textContent.trim()})`);
          // Tap Find again to clear it, so the next sample starts with nothing picked.
          await click(find, label);
        }

        if (!ownScreen && (await click('#practice-start', `${where}, practice`))) {
          if (!$('#problem').textContent.includes('Practice problem')) problems.push(`${where}: Practice problem didn't open`);
        }
        // Practice on the screens with their own inputs: each level gives a problem, and Show
        // solution gives an answer. On Several charges, a right answer is also checked as right.
        if (ownScreen) {
          for (const level of ['easy', 'medium', 'hard']) {
            const label = `${where}, ${level} practice`;
            if (!(await click('#list-inputs .practice-chip', label))) break;
            if (!(await click(`#list-inputs [data-level="${level}"]`, label))) continue;
            if (!$('#practice-input')) problems.push(`${label}: no answer box`);
            if (!(await click('#practice-reveal', label))) continue;
            if (!solution().querySelector('.answer')) {
              problems.push(`${label}: Show solution gave no answer`);
            } else if (topic.kind === 'superposition') {
              const [number, unit] = solution().querySelector('.answer .val').textContent.trim().split(' ');
              $('#practice-input').value = number;
              $('#practice-unit').value = unit;
              await click('#practice-check', label);
              if (!$('#practice-feedback .practice-result.good')) problems.push(`${label}: typing the shown answer ${number} ${unit} wasn't marked right`);
            }
          }
          await click(topic.kind === 'superposition' ? '#sp-clear' : '#list-inputs .clear-parts', where);
        }
      }
    }

    // A value plugged straight in on the way to the answer (τ = RC before t) is one short step.
    await click('.branch[data-branch="electricity"]', 'RC folding');
    await click('.tab[data-topic="circuits"]', 'RC folding');
    await click('[data-shape="rc"]', 'RC folding');
    await click('[data-region="charging"]', 'RC folding');
    const ninety = [...doc.querySelectorAll('#examples .chip[data-example]')].find((chip) => chip.textContent.includes('90%'));
    ninety?.click();
    await nextFrame();
    await click('.find[data-key="t"]', 'RC folding');
    const firstPart = solution().querySelector('.card.block');
    if (firstPart?.querySelectorAll('.stage').length !== 1 || !firstPart.textContent.includes('0.5 s')) {
      problems.push('RC "Time to reach 90%": finding τ first should be one short step ending in 0.5 s');
    }

    // Magnetic force directions: the electron sample shows the force down the page, picking new
    // directions updates it, and a direction question can be answered.
    await click('.branch[data-branch="magnetism"]', 'Directions');
    await click('.tab[data-topic="magnetic-force"]', 'Directions');
    [...doc.querySelectorAll('#examples .chip[data-example]')].find((chip) => chip.textContent.includes('Electron'))?.click();
    await nextFrame();
    await click('.find[data-key="F"]', 'Directions');
    const directionText = () => solution().querySelector('.direction-card')?.textContent ?? '';
    if (!directionText().includes('opposite your thumb: down the page (−y)')) problems.push(`Directions: the electron sample should give a force down the page, shows "${directionText().slice(0, 160)}"`);
    if (!$('[data-along="+x"][aria-pressed="true"]') || !$('[data-field="in"][aria-pressed="true"]')) problems.push('Directions: the electron sample should press → and ⊗');
    // Significant figures: the sample's 3e6 m/s and 0.2 T have 1 figure (−1 e and 90° are exact),
    // and typing more figures changes the rounded line to match.
    const sigFigText = () => solution().querySelector('.answer .sig-figs')?.textContent ?? '';
    if (!sigFigText().includes('To 1 significant figure') || !sigFigText().includes('−1×10⁻¹³ N')) problems.push(`Significant figures: the electron sample should round to 1 figure, −1×10⁻¹³ N, shows "${sigFigText()}"`);
    for (const [key, text] of [['v', '3.00e6'], ['B', '0.200']]) {
      $(`#input-${key}`).value = text;
      $(`#input-${key}`).dispatchEvent(new app.Event('input', { bubbles: true }));
    }
    await nextFrame();
    if (!sigFigText().includes('To 3 significant figures') || !sigFigText().includes('−9.61×10⁻¹⁴ N')) problems.push(`Significant figures: with 3.00e6 and 0.200 it should round to 3 figures, −9.61×10⁻¹⁴ N, shows "${sigFigText()}"`);
    await click('[data-field="out"]', 'Directions');
    if (!directionText().includes('opposite your thumb: up the page (+y)')) problems.push('Directions: flipping B to out of the page should flip the force to up the page');
    await click('#direction-practice-start', 'Directions');
    await click('#direction-practice [data-answer="none"]', 'Directions');
    if (!$('#direction-practice .practice-result') || !$('#direction-next')) problems.push('Directions: answering a direction question gave no feedback');

    // The field around a wire: the sample shows B into the page to the right of an upward current,
    // and turning the current out of the page makes it point up the page there.
    await click('.tab[data-topic="ampere"]', 'Wire field');
    await click('[data-shape="wire"]', 'Wire field');
    await click('[data-region="outside"]', 'Wire field');
    [...doc.querySelectorAll('#examples .chip[data-example]')].find((chip) => chip.textContent.includes('direction'))?.click();
    await nextFrame();
    await click('.find[data-key="B"]', 'Wire field');
    if (!directionText().includes('your fingers point into the page')) problems.push(`Wire field: the sample should give B into the page, shows "${directionText().slice(0, 160)}"`);
    await click('[data-along="out"]', 'Wire field');
    if (!directionText().includes('counterclockwise') || !directionText().includes('point up the page')) problems.push('Wire field: a current out of the page should curl counterclockwise, up the page at P');
    await click('.find[data-key="B"]', 'Wire field'); // leave nothing picked

    // Lenz's law: the sample (field into the page, growing) gives a counterclockwise current, and
    // switching to a shrinking flux makes it clockwise.
    await click('.tab[data-topic="faraday"]', 'Lenz');
    await click('[data-shape="flux"]', 'Lenz');
    [...doc.querySelectorAll('#examples .chip[data-example]')].find((chip) => chip.textContent.includes('Which way'))?.click();
    await nextFrame();
    await click('.find[data-key="emf"]', 'Lenz');
    if (!directionText().includes('flows counterclockwise')) problems.push(`Lenz: the sample should give a counterclockwise current, shows "${directionText().slice(0, 160)}"`);
    await click('[data-change="down"]', 'Lenz');
    if (!directionText().includes('flows clockwise')) problems.push('Lenz: a shrinking flux into the page should give a clockwise current');
    await click('#direction-practice-start', 'Lenz');
    if (!$('#direction-practice [data-answer="counterclockwise"]')) problems.push('Lenz: the direction drill should offer clockwise and counterclockwise');
    await click('.find[data-key="emf"]', 'Lenz'); // leave nothing picked

    // The moving rod: the sample (moving right, B into the page) pushes current up the rod, and the
    // force on it points left, against the motion; moving down flips the current to the right.
    await click('[data-shape="rod"]', 'Moving rod');
    [...doc.querySelectorAll('#examples .chip[data-example]')].find((chip) => chip.textContent.includes('Sliding'))?.click();
    await nextFrame();
    await click('.find[data-key="emf"]', 'Moving rod');
    if (!directionText().includes('the current flows up the page (+y) through the rod') || !directionText().includes('to the left (−x), against the motion')) problems.push(`Moving rod: the sample should give current up the rod and a force to the left, shows "${directionText().slice(0, 200)}"`);
    await click('[data-along="-y"]', 'Moving rod');
    if (!directionText().includes('the current flows to the right (+x) through the rod')) problems.push('Moving rod: moving down through B into the page should push current to the right');
    await click('.find[data-key="emf"]', 'Moving rod'); // leave nothing picked

    // Check your own answer: under a solved sample, an answer with r left in cm names r, and the
    // right answer matches. It starts closed so it doesn't crowd the solution.
    await click('.branch[data-branch="electricity"]', 'Check your answer');
    await click('.tab[data-topic="electric"]', 'Check your answer');
    await click('[data-shape="one"]', 'Check your answer');
    [...doc.querySelectorAll('#examples .chip[data-example]')].find((chip) => chip.textContent.includes('Field near a charge'))?.click();
    await nextFrame();
    await click('.find[data-key="E"]', 'Check your answer');
    const myAnswer = $('#my-answer');
    if (!myAnswer || myAnswer.open) problems.push('Check your answer: a solved sample should show a closed "Got a different answer?" card');
    if (myAnswer) {
      myAnswer.open = true;
      const checkMine = async (typed) => {
        $('#my-answer-input').value = typed;
        await click('#my-answer-check', 'Check your answer');
        return $('#my-answer-feedback').textContent;
      };
      const leftInCm = await checkMine(String((8.988e9 * 2e-9) / 50 ** 2));
      if (!leftInCm.includes('r = 50 cm as if it were 50 m')) problems.push(`Check your answer: r left in cm should be named, shows "${leftInCm}"`);
      const right = await checkMine('71.9');
      if (!right.includes('That matches')) problems.push(`Check your answer: 71.9 N/C should match, shows "${right}"`);
      // Changing a value redoes the check against the new answer.
      $('#input-r').value = '25 cm';
      $('#input-r').dispatchEvent(new app.Event('input', { bubbles: true }));
      await nextFrame();
      if (!$('#my-answer')?.open || $('#my-answer-feedback')?.textContent.includes('That matches')) problems.push('Check your answer: after changing r, the card should stay open and 71.9 should no longer match');
    }
    await click('.branch[data-branch="magnetism"]', 'Check your answer');

    // Recent problems: two solved problems on one tab are both listed, newest first, once each
    // answer has settled, and tapping the older one puts its values back and solves it.
    await click('.branch[data-branch="electricity"]', 'Recent problems');
    await click('.tab[data-topic="electric"]', 'Recent problems');
    await click('[data-shape="one"]', 'Recent problems');
    [...doc.querySelectorAll('#examples .chip[data-example]')].find((chip) => chip.textContent.includes('Field near a charge'))?.click();
    await nextFrame();
    await click('.find[data-key="E"]', 'Recent problems');
    await new Promise((resolve) => setTimeout(resolve, 3300));
    $('#input-r').value = '25 cm';
    $('#input-r').dispatchEvent(new app.Event('input', { bubbles: true }));
    await nextFrame();
    await new Promise((resolve) => setTimeout(resolve, 3300));
    const recentItems = [...doc.querySelectorAll('#recent-list .recent-problem')].map((item) => item.textContent.replace(/\s+/g, ' ').trim());
    if ($('#recent-problems').hidden || recentItems.length < 2 || !recentItems[0].includes('r = 25 cm') || !recentItems[1].includes('r = 50 cm')) {
      problems.push(`Recent problems: should list r = 25 cm then r = 50 cm, shows ${JSON.stringify(recentItems.slice(0, 2))}`);
    } else {
      doc.querySelectorAll('#recent-list .recent-problem')[1].click();
      await nextFrame();
      const answer = solution().querySelector('.answer .val')?.textContent ?? '';
      if ($('#input-r').value !== '50' || !answer.includes('71.9')) problems.push(`Recent problems: reopening should put r = 50 back and give 71.9 N/C, shows r = "${$('#input-r').value}", "${answer}"`);
    }
    // Leaving a solved problem right away (here by a tab link) saves it without the 3-second wait.
    $('#input-r').value = '40 cm';
    $('#input-r').dispatchEvent(new app.Event('input', { bubbles: true }));
    await nextFrame();
    await click('.related-link', 'Recent problems, leaving at once');
    const newestRecent = $('#recent-list .recent-problem')?.textContent ?? '';
    if (!newestRecent.includes('r = 40 cm')) problems.push(`Recent problems: leaving a solved problem at once should still list it, newest is "${newestRecent.replace(/\s+/g, ' ').trim()}"`);

    // Practice hint: one tap names the equation (no numbers), the button goes away, and a wrong
    // answer can still be checked afterwards.
    await click('.branch[data-branch="electricity"]', 'Practice hint');
    await click('.tab[data-topic="electric"]', 'Practice hint');
    await click('[data-shape="one"]', 'Practice hint');
    await click('#practice-start', 'Practice hint');
    await click('[data-level="medium"]', 'Practice hint');
    await click('#practice-hint', 'Practice hint');
    const hintText = $('#practice-hint-box')?.textContent ?? '';
    if (!hintText.startsWith('Hint: use') || $('#practice-hint')) problems.push(`Practice hint: should show the equation once and hide the button, shows "${hintText}"`);
    if (/[0-9]/.test(hintText)) problems.push(`Practice hint: shouldn't show numbers, shows "${hintText}"`);
    $('#practice-input').value = '1';
    await click('#practice-check', 'Practice hint');
    if (!$('#practice-feedback')?.textContent.trim() || !$('#practice-hint-box')?.textContent.startsWith('Hint')) problems.push('Practice hint: checking an answer after the hint should give feedback and keep the hint');
    await click('#practice-start', 'Practice hint'); // back to choosing a level

    // Try it first: Find shows only the first step, Next step shows the rest and then the answer, a
    // changed value starts over, and a matching "Check yours" answer reveals everything.
    await click('.branch[data-branch="electricity"]', 'Try it first');
    await click('.tab[data-topic="electric"]', 'Try it first');
    await click('[data-shape="one"]', 'Try it first');
    await click('#try-first', 'Try it first');
    [...doc.querySelectorAll('#examples .chip[data-example]')].find((chip) => chip.textContent.includes('Field near a charge'))?.click();
    await nextFrame();
    if ($('.find[data-key="E"]')?.getAttribute('aria-pressed') !== 'true') await click('.find[data-key="E"]', 'Try it first');
    const shownStages = () => [...solution().querySelectorAll('.stage')].filter((stage) => !stage.closest('[hidden]')).map((stage) => stage.querySelector('.lbl').textContent);
    const answerHidden = () => Boolean(solution().querySelector('.answer')?.closest('[hidden]'));
    if (shownStages().join() !== 'Pick the equation' || !answerHidden() || $('#input-E').value !== '') {
      problems.push(`Try it first: Find should show only "Pick the equation" and no answer, shows ${JSON.stringify(shownStages())}, answer hidden ${answerHidden()}, E box "${$('#input-E').value}"`);
    }
    if (!$('#my-answer')?.open) problems.push('Try it first: "Check yours" should start open');
    await click('#next-step', 'Try it first');
    if (shownStages().length !== 2 || answerHidden() || !$('#input-E').value.startsWith('71.9') || $('.try-first-bar')) problems.push('Try it first: after the last step the answer 71.9 N/C should show and the step bar go away');
    $('#input-r').value = '25 cm';
    $('#input-r').dispatchEvent(new app.Event('input', { bubbles: true }));
    await nextFrame();
    if (shownStages().length !== 1 || !answerHidden()) problems.push('Try it first: changing r should start over at step 1');
    $('#my-answer-input').value = '287.6';
    await click('#my-answer-check', 'Try it first');
    if (answerHidden() || shownStages().length !== 2 || !$('#my-answer-feedback').textContent.includes('That matches')) problems.push('Try it first: a matching answer should reveal every step and the answer');
    // Practice hides the switch, since it does nothing there, and leaving practice brings it back on.
    const switchLabel = () => $('.try-first-switch');
    await click('#practice-start', 'Try it first in practice');
    if (!switchLabel().hidden) problems.push('Try it first: the switch should be hidden in practice');
    const levelText = `${$('.level-note')?.textContent ?? ''} | ${solution().textContent.replace(/\s+/g, ' ')}`;
    if (!levelText.startsWith('Hard is greyed out') || levelText.includes('<b>Hard') || /or Hard/.test(levelText)) problems.push(`Practice levels: Electric fields has no Hard problems, so it should say why and not offer Hard, shows "${levelText}"`);
    [...doc.querySelectorAll('#examples .chip[data-example]')].find((chip) => chip.textContent.includes('Field near a charge'))?.click();
    await nextFrame();
    if (switchLabel().hidden || !$('#try-first').checked) problems.push('Try it first: after practice the switch should be back and still on');
    await click('#try-first', 'Try it first'); // back off, as a first-time visitor has it

    // Try it first on Series & parallel: the mixed sample's each-resistor answer comes one step at
    // a time, with the table only after the last step, and the setting is shared with other tabs.
    await click('.branch[data-branch="electricity"]', 'Try it first, Series & parallel');
    await click('.tab[data-topic="circuits"]', 'Try it first, Series & parallel');
    await click('[data-shape="combo"]', 'Try it first, Series & parallel');
    await click('#rs-try-first', 'Try it first, Series & parallel');
    [...doc.querySelectorAll('#list-inputs .chip[data-example]')].find((chip) => chip.textContent.includes('Two in parallel, one in series'))?.click();
    await nextFrame();
    await click('#list-inputs .find[data-target="each"]', 'Try it first, Series & parallel');
    const comboBar = $('.try-first-bar')?.textContent.replace(/\s+/g, ' ') ?? '';
    if (shownStages().join() !== 'Combine, innermost group first' || !answerHidden() || !comboBar.includes('Step 1 of 3')) {
      problems.push(`Try it first, Series & parallel: Find should show only the first of 3 steps, shows ${JSON.stringify(shownStages())}, answer hidden ${answerHidden()}, bar "${comboBar}"`);
    }
    await click('#next-step', 'Try it first, Series & parallel');
    await click('#next-step', 'Try it first, Series & parallel');
    if (shownStages().length !== 3 || answerHidden() || $('.try-first-bar') || !solution().querySelector('.resistor-table')) problems.push('Try it first, Series & parallel: after the last step the table should show and the bar go away');
    await click('#rs-try-first', 'Try it first, Series & parallel'); // back off
    if (!solution().querySelector('.resistor-table') || answerHidden()) problems.push('Try it first, Series & parallel: turning it off should show everything');

    // Try it first on Several charges: the force on a third charge comes one charge at a time, then
    // the sum, then the force, with the answer only after the last step.
    await click('.tab[data-topic="electric"]', 'Try it first, Several charges');
    await click('[data-shape="several"]', 'Try it first, Several charges');
    await click('#sp-try-first', 'Try it first, Several charges');
    [...doc.querySelectorAll('#list-inputs .chip[data-example]')].find((chip) => chip.textContent.includes('Force on a third charge'))?.click();
    await nextFrame();
    if ($('#list-inputs .find[data-target="F"]')?.getAttribute('aria-pressed') !== 'true') await click('#list-inputs .find[data-target="F"]', 'Try it first, Several charges');
    const chargesBar = $('.try-first-bar')?.textContent.replace(/\s+/g, ' ') ?? '';
    if (shownStages().length !== 1 || !shownStages()[0].startsWith('Field from q') || !answerHidden() || !chargesBar.includes('Step 1 of 4')) {
      problems.push(`Try it first, Several charges: Find should show only the first of 4 steps, shows ${JSON.stringify(shownStages())}, answer hidden ${answerHidden()}, bar "${chargesBar}"`);
    }
    for (let i = 0; i < 3; i += 1) await click('#next-step', 'Try it first, Several charges');
    if (shownStages().length !== 4 || answerHidden() || $('.try-first-bar')) problems.push('Try it first, Several charges: after the last step the net force should show and the bar go away');
    // Check yours on Several charges: under Try it first a matching size of E reveals every step.
    [...doc.querySelectorAll('#list-inputs .chip[data-example]')].find((chip) => chip.textContent.includes('Two charges on a line'))?.click();
    await nextFrame();
    if ($('#list-inputs .find[data-target="E"]')?.getAttribute('aria-pressed') !== 'true') await click('#list-inputs .find[data-target="E"]', 'Check yours, Several charges');
    const heldBack = solution().querySelector('.answer .val')?.textContent ?? '';
    if (!answerHidden() || !$('#my-answer')?.open || !$('#my-answer label')?.textContent.includes('|E|')) problems.push('Check yours, Several charges: with Try it first on, the |E| card should start open and the answer stay hidden');
    if ($('#my-answer-input')) $('#my-answer-input').value = heldBack.split(' ')[0];
    await click('#my-answer-check', 'Check yours, Several charges');
    if (answerHidden() || !$('#my-answer-feedback')?.textContent.includes('That matches')) problems.push(`Check yours, Several charges: typing |E| = ${heldBack} should match and reveal the answer`);
    await click('#sp-try-first', 'Try it first, Several charges'); // back off

    // Check yours on Series & parallel: Req for two in parallel (1.2 Ω) names a power of ten when
    // it's 10× too big and matches when right; the each-resistor table has no card.
    await click('.tab[data-topic="circuits"]', 'Check yours, Series & parallel');
    await click('[data-shape="combo"]', 'Check yours, Series & parallel');
    [...doc.querySelectorAll('#list-inputs .chip[data-example]')].find((chip) => chip.textContent.trim() === 'Two in parallel')?.click();
    await nextFrame();
    if ($('#list-inputs .find[data-target="Req"]')?.getAttribute('aria-pressed') !== 'true') await click('#list-inputs .find[data-target="Req"]', 'Check yours, Series & parallel');
    if ($('#my-answer-input')) $('#my-answer-input').value = '12';
    await click('#my-answer-check', 'Check yours, Series & parallel');
    if (!$('#my-answer-feedback')?.textContent.includes('factor of 10')) problems.push(`Check yours, Series & parallel: 12 Ω for 1.2 Ω should name a power of ten, shows "${$('#my-answer-feedback')?.textContent.trim()}"`);
    if ($('#my-answer-input')) $('#my-answer-input').value = '1.2';
    await click('#my-answer-check', 'Check yours, Series & parallel');
    if (!$('#my-answer-feedback')?.textContent.includes('That matches')) problems.push('Check yours, Series & parallel: 1.2 Ω should match');
    await click('#list-inputs .find[data-target="each"]', 'Check yours, Series & parallel');
    if ($('#my-answer')) problems.push('Check yours, Series & parallel: the each-resistor table should have no Check yours card');

    // Hints in practice on Series & parallel (hard: 3 steps) and Several charges (medium).
    await click('#list-inputs .practice-chip', 'Hint, Series & parallel');
    await click('#list-inputs [data-level="hard"]', 'Hint, Series & parallel');
    await click('#practice-hint', 'Hint, Series & parallel');
    const comboHint = $('#practice-hint-box')?.textContent ?? '';
    if (!comboHint.startsWith('Hint: this takes 3 steps. First combine the resistors into one') || $('#practice-hint')) problems.push(`Hint, Series & parallel: should name the first of 3 steps once, shows "${comboHint}"`);
    await click('.tab[data-topic="electric"]', 'Hint, Several charges');
    await click('[data-shape="several"]', 'Hint, Several charges');
    await click('#list-inputs .practice-chip', 'Hint, Several charges');
    await click('#list-inputs [data-level="medium"]', 'Hint, Several charges');
    await click('#practice-hint', 'Hint, Several charges');
    const chargesHint = $('#practice-hint-box')?.textContent ?? '';
    if (!chargesHint.startsWith('Hint: this takes 3 steps. First find q1’s field at P') || !chargesHint.includes('x parts and the y parts')) problems.push(`Hint, Several charges: should explain the first step and adding components, shows "${chargesHint}"`);

    // Recent problems on the list screens: a solved circuit and charge layout are saved when left,
    // and reopening one puts the whole screen back and solves it.
    const newestRecentText = () => $('#recent-list .recent-problem')?.textContent.replace(/\s+/g, ' ').trim() ?? '';
    await click('.tab[data-topic="circuits"]', 'Recent, Series & parallel');
    await click('[data-shape="combo"]', 'Recent, Series & parallel');
    [...doc.querySelectorAll('#list-inputs .chip[data-example]')].find((chip) => chip.textContent.trim() === 'Two in parallel')?.click();
    await nextFrame();
    if ($('#list-inputs .find[data-target="Req"]')?.getAttribute('aria-pressed') !== 'true') await click('#list-inputs .find[data-target="Req"]', 'Recent, Series & parallel');
    await click('.tab[data-topic="electric"]', 'Recent, Series & parallel'); // leaving saves it
    if (!newestRecentText().includes('find Req from R1 = 2 Ω, R2 = 3 Ω in parallel → 1.2 Ω')) problems.push(`Recent, Series & parallel: should list the solved circuit, newest is "${newestRecentText()}"`);
    await click('[data-shape="several"]', 'Recent, Several charges');
    [...doc.querySelectorAll('#list-inputs .chip[data-example]')].find((chip) => chip.textContent.includes('Dipole'))?.click();
    await nextFrame();
    if ($('#list-inputs .find[data-target="E"]')?.getAttribute('aria-pressed') !== 'true') await click('#list-inputs .find[data-target="E"]', 'Recent, Several charges');
    await click('.tab[data-topic="circuits"]', 'Recent, Several charges');
    if (!/^Superposition of point charges find E at P = .* from 2 charges → \|E\| = /.test(newestRecentText())) problems.push(`Recent, Several charges: should list the dipole, newest is "${newestRecentText()}"`);
    if ($('#rs-p0')) {
      $('#rs-p0').value = '9';
      $('#rs-p0').dispatchEvent(new app.Event('input', { bubbles: true }));
      await nextFrame();
    }
    [...doc.querySelectorAll('#recent-list .recent-problem')].find((item) => item.textContent.includes('find Req'))?.click();
    await nextFrame();
    if ($('#rs-p0')?.value !== '2' || !solution().querySelector('.answer .val')?.textContent.includes('1.2')) problems.push(`Recent, Series & parallel: reopening should put R1 = 2 back and give 1.2 Ω, shows R1 = "${$('#rs-p0')?.value}"`);
    [...doc.querySelectorAll('#recent-list .recent-problem')].find((item) => item.textContent.includes('find E at P'))?.click();
    await nextFrame();
    if ($('#topic-title').textContent !== 'Superposition of point charges' || $('#sp-q0')?.value !== '5' || !solution().querySelector('.answer .val')) problems.push('Recent, Several charges: reopening should put the dipole back and solve it');

    // Not quite? links: Electric fields → Gauss's law sphere (outside) → back to Electric fields.
    await click('.branch[data-branch="electricity"]', 'Related links');
    await click('.tab[data-topic="electric"]', 'Related links');
    await click('[data-shape="one"]', 'Related links');
    if (!$('#topic-related')?.textContent.includes('Gauss’s law: sphere')) problems.push('Related links: Electric fields should offer Gauss’s law for a sphere');
    await click('#topic-related .related-link', 'Related links');
    const gaussOutside = caseById('gauss', 'gauss-solid-outside');
    if ($('#topic-title').textContent !== gaussOutside.title) problems.push(`Related links: the link should open "${gaussOutside.title}", opened "${$('#topic-title').textContent}"`);
    if (!$('#topic-related')?.textContent.includes('Electric fields: point charge')) problems.push('Related links: Gauss’s law outside a sphere should link back to Electric fields');
    await click('#topic-related .related-link', 'Related links');
    if ($('#topic-title').textContent !== caseById('electric', 'electric-point').title) problems.push('Related links: the link back should open Electric fields');
    await click('.branch[data-branch="magnetism"]', 'Related links');

    // A solenoid: counterclockwise current gives B out of the page, clockwise into it. A toroid's
    // sample (out of the page on the inner edge) gives B circling counterclockwise.
    await click('.tab[data-topic="ampere"]', 'Solenoid');
    await click('[data-shape="solenoid"]', 'Solenoid');
    await click('[data-current="counterclockwise"]', 'Solenoid');
    if (!solution().textContent.includes('Your thumb points along B inside the coil: out of the page')) problems.push(`Solenoid: counterclockwise should give B out of the page, shows "${directionText().slice(0, 200)}"`);
    await click('[data-current="clockwise"]', 'Solenoid');
    if (!directionText().includes('inside the coil: into the page')) problems.push('Solenoid: clockwise should give B into the page');
    await click('[data-shape="toroid"]', 'Toroid');
    [...doc.querySelectorAll('#examples .chip[data-example]')].find((chip) => chip.textContent.includes('core'))?.click();
    await nextFrame();
    if (!directionText().includes('B circles counterclockwise around the ring')) problems.push(`Toroid: the sample should give B circling counterclockwise, shows "${directionText().slice(0, 200)}"`);
    await click('#direction-practice-start', 'Toroid');
    if (!$('#direction-practice [data-answer="clockwise"]')) problems.push('Toroid: the direction drill should offer clockwise');

    // The Study page and each of its sections.
    await click('.branch[data-branch="study"]', 'Study');
    // Showing the solution to the Series & parallel practice problems above counted as misses, so
    // the page should suggest Circuits needs work.
    const summary = $('.practice-suggestion')?.textContent ?? '';
    // The quiz's levels say what they mean, so Easy isn't read as an easy topic.
    const meanings = $('#quiz-level-meanings')?.textContent ?? '';
    if (!['Easy: plug straight in', 'Medium: rearrange one equation', 'Hard: two or more equations', 'Any mixes all three'].every((part) => meanings.includes(part))) {
      problems.push(`Study: the quiz levels should say what each means, shows "${meanings}"`);
    }
    await click('#review-start', 'Study review');
    if (!$('.quiz-card')?.textContent.includes('Review quiz · Question 1 of 5')) problems.push('Study: Review weak spots didn’t start a review quiz');
    if (!summary.includes('Circuits: 0 of 3 right · needs work') || !$('#mark-suggested')) problems.push(`Study: should suggest Circuits needs work after missed practice, shows "${summary.trim().slice(0, 160)}"`);
    // Reset practice record asks first; Cancel keeps the results, and Yes clears them.
    await click('#reset-record', 'Study reset');
    await click('#reset-cancel', 'Study reset');
    if (!$('.practice-summary')) problems.push('Study: Cancel on Reset practice record should keep the results');
    await click('#reset-record', 'Study reset');
    await click('#reset-yes', 'Study reset');
    if (!$('.practice-suggestion')?.textContent.includes('No practice answers yet')) problems.push('Study: Reset practice record should clear the results');
    if (localStorage.getItem('em-step-solver-practice-record') !== null) problems.push('Study: the reset should remove the saved practice record');
    // Questions: 10 makes a 10-question quiz, and the choice is remembered.
    await click('#quiz-end', 'Study quiz length');
    await click('#quiz-settings', 'Study quiz length'); // back from the finished review to the settings
    await click('[data-quiz-length="10"]', 'Study quiz length');
    if (!$('.quiz-card')?.textContent.includes('10 practice problems')) problems.push('Study: picking 10 questions should say "10 practice problems"');
    if (JSON.parse(localStorage.getItem('em-step-solver-study') ?? '{}').quizLength !== 10) problems.push('Study: the number of questions should be remembered');
    await click('#study-select-intro', 'Study quiz length');
    // "All intro" picks every intro topic and no advanced one; "All advanced" adds the advanced ones.
    const pickedTopics = () => [...doc.querySelectorAll('#study-page .chip[data-topic][aria-pressed="true"]')].map((chip) => chip.dataset.topic);
    const advancedIds = TOPICS.filter((tab) => tab.level === 'advanced').map((tab) => tab.id);
    if (pickedTopics().some((id) => advancedIds.includes(id))) problems.push('Study: All intro should leave out the advanced topics');
    if (pickedTopics().length !== doc.querySelectorAll('#study-page .chip[data-topic]').length - advancedIds.length) problems.push('Study: All intro should pick every intro topic');
    if (!$('#study-page .study-advanced-label')?.textContent.includes('Advanced')) problems.push('Study: the advanced topics should have their own heading');
    await click('#study-select-advanced', 'Study select advanced');
    if (!advancedIds.every((id) => pickedTopics().includes(id))) problems.push('Study: All advanced should add the advanced topics');
    await click('#study-select-intro', 'Study quiz length');
    await click('#quiz-start', 'Study quiz length');
    if (!$('.quiz-card')?.textContent.includes('Question 1 of 10')) problems.push(`Study: a 10-question quiz should start at "Question 1 of 10", shows "${$('.quiz-card')?.textContent.replace(/\s+/g, ' ').slice(0, 80)}"`);
    await click('#quiz-end', 'Study quiz length');

    // A Circuits quiz includes Series & parallel: skip to one (a few quizzes at most, since cases
    // are picked at random), use its hint, and See the steps opens the circuit solved.
    await click('#quiz-settings', 'Study quiz, Series & parallel');
    await click('#study-clear', 'Study quiz, Series & parallel');
    await click('#study-page .chip[data-topic="circuits"]', 'Study quiz, Series & parallel');
    await click('[data-quiz-length="20"]', 'Study quiz, Series & parallel');
    const onCombination = () => $('.quiz-card h3')?.textContent.includes('Series & parallel');
    for (let round = 0; round < 6 && !onCombination(); round += 1) {
      await click(round ? '#quiz-again' : '#quiz-start', 'Study quiz, Series & parallel');
      for (let i = 0; i < 20 && $('#quiz-next') && !onCombination(); i += 1) await click('#quiz-next', 'Study quiz, Series & parallel');
    }
    if (!onCombination()) {
      problems.push('Study quiz: 120 Circuits questions never included Series & parallel');
    } else {
      await click('#quiz-hint', 'Study quiz, Series & parallel');
      const quizHint = $('.quiz-card .practice-hint')?.textContent ?? '';
      if (!/combine the resistors|simply add|add the inverses/.test(quizHint)) problems.push(`Study quiz: the Series & parallel hint should give the combining rule, shows "${quizHint}"`);
      $('#quiz-input').value = '1';
      await click('#quiz-check', 'Study quiz, Series & parallel');
      await click('#quiz-steps', 'Study quiz, Series & parallel');
      if ($('#topic-title').textContent !== 'Series and parallel resistors' || !$('#back-to-quiz') || !solution().querySelector('.answer')) {
        problems.push(`Study quiz: See the steps should open Series & parallel solved with Back to quiz, shows "${$('#topic-title').textContent}"`);
      }
      await click('#back-to-quiz', 'Study quiz, Series & parallel');
      if (!$('.quiz-card')) problems.push('Study quiz: Back to quiz should return to the quiz');
      await click('#quiz-end', 'Study quiz, Series & parallel');
    }
    for (const button of doc.querySelectorAll('#study-sections [data-section]')) {
      button.click();
      await nextFrame();
      const page = [$('#formula-sheet'), $('#study-page')].find((element) => !element.hidden);
      if (!page?.textContent.trim()) problems.push(`Study → ${button.textContent}: empty`);
    }
    if (doc.querySelectorAll('.branch').length !== BRANCHES.length + 1) problems.push('the top switch is missing a branch or Study');

    // Advanced (Griffiths) tabs come after the intro ones, under their own heading, only in a
    // branch that has them.
    for (const branch of BRANCHES) {
      await click(`.branch[data-branch="${branch.id}"]`, `${branch.label} tabs`);
      const items = [...$('#topic-tabs').children];
      const headingAt = items.findIndex((item) => item.classList.contains('tab-group-label'));
      const isAdvanced = (item) => TOPICS.find((tab) => tab.id === item.dataset.topic)?.level === 'advanced';
      const tabs = items.filter((item) => item.classList.contains('tab'));
      const hasAdvanced = tabs.some(isAdvanced);
      if (hasAdvanced !== (headingAt >= 0)) problems.push(`${branch.label} tabs: the Advanced heading should show only when there are advanced tabs`);
      const misplaced = items.filter((item, index) => item.classList.contains('tab') && headingAt >= 0 && isAdvanced(item) !== index > headingAt);
      if (misplaced.length) problems.push(`${branch.label} tabs: ${misplaced.map((item) => item.textContent).join(', ')} on the wrong side of the Advanced heading`);
    }
    // Searching still reaches an advanced tab.
    const search = $('#quick-search-input');
    search.value = 'image charge';
    search.dispatchEvent(new app.Event('input'));
    $('#quick-results .quick-result')?.click();
    await nextFrame();
    if (!$('#topic-title').textContent.includes('Method of images')) problems.push(`Search "image charge" opened "${$('#topic-title').textContent}" instead of an Images case`);
  } finally {
    frame.remove();
    for (const [key, value] of Object.entries(saved)) {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    }
  }
  return problems;
}

// Pastes a word problem into the real app, with a stand-in for Claude that replies the way Claude
// should, and checks the app opens the right screen, fills in the values and solves it. Returns a
// list of problems, like checkEveryScreen.
export async function checkWordProblem() {
  const saved = Object.fromEntries(STORAGE_KEYS.map((key) => [key, localStorage.getItem(key)]));
  STORAGE_KEYS.forEach((key) => localStorage.removeItem(key));
  const problems = [];
  const text = 'A 5 µF capacitor charged to 100 V discharges through a 200 kΩ resistor. How long until its charge falls to 100 µC?';
  const reply = { caseId: 'circuits-rc-discharging', values: { C: ['5', 'µF'], V0: ['100', 'V'], R: ['200', 'kΩ'], q: ['100', 'µC'] }, asks: 't' };
  // The app's page, with the stand-in added before the app's script runs.
  const html = (await (await fetch('../index.html')).text()).replace(
    '<script type="module"',
    '<base href="../"><script>window.wordProblemPrompts = []; window.claude = { use: async (name) => (name === "sample" ? Object.assign(async () => ({ text: "" }), { json: async (prompt) => { window.wordProblemPrompts.push(prompt); return window.fakeReply; } }) : null) };</script><script type="module"',
  );
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:absolute; left:-10000px; width:390px; height:800px;';
  const loaded = new Promise((resolve) => frame.addEventListener('load', resolve));
  frame.srcdoc = html;
  document.body.append(frame);
  await loaded;
  try {
    const app = frame.contentWindow;
    const doc = frame.contentDocument;
    app.fakeReply = reply;
    await new Promise((resolve) => setTimeout(resolve, 300)); // the app loads and asks for `sample`
    const box = doc.querySelector('#quick-search-input');
    box.value = text;
    box.dispatchEvent(new app.Event('input'));
    const solve = doc.querySelector('.quick-result.word-problem');
    if (!solve) {
      problems.push('Word problem: pasting a problem doesn’t offer "Solve this word problem"');
      return problems;
    }
    solve.click();
    await new Promise((resolve) => setTimeout(resolve, 100));
    if (!doc.getElementById('welcome-text')?.textContent.includes('word problem')) problems.push('Word problem: the welcome note doesn’t mention pasting a word problem');
    if (!app.wordProblemPrompts[0]?.includes(text)) problems.push('Word problem: the problem text wasn’t sent to Claude');
    if (doc.querySelector('#topic-title').textContent !== 'A discharging capacitor') problems.push(`Word problem: opened "${doc.querySelector('#topic-title').textContent}" instead of the discharging capacitor`);
    const box0 = (key) => [doc.querySelector(`#input-${key}`)?.value, doc.querySelector(`#unit-${key}`)?.value].join(' ');
    for (const [key, [raw, unit]] of Object.entries(reply.values)) {
      if (box0(key) !== `${raw} ${unit}`) problems.push(`Word problem: ${key} shows "${box0(key)}" instead of "${raw} ${unit}"`);
    }
    const answer = doc.querySelector('#solution .answer')?.textContent ?? '';
    if (!answer.includes('1.609 s')) problems.push(`Word problem: answer "${answer.replace(/\s+/g, ' ').trim()}" instead of t = 1.609 s`);
    if (!doc.querySelector('#problem')?.textContent.includes('Your problem')) problems.push('Word problem: the problem text isn’t shown above the inputs');
    // A mixed resistor problem fills in the list screen, its connection, and solves for each part.
    app.fakeReply = { caseId: 'circuits-combo', mode: 'mixed', parts: [['6', 'Ω'], ['3', 'Ω'], ['2', 'Ω']], connection: '(R1 || R2) + R3', battery: ['12', 'V'], asks: 'each' };
    box.value = 'A 6 Ω and a 3 Ω resistor are in parallel, in series with a 2 Ω resistor across 12 V. Find each current.';
    box.dispatchEvent(new app.Event('input'));
    doc.querySelector('.quick-result.word-problem').click();
    await new Promise((resolve) => setTimeout(resolve, 100));
    if (doc.querySelector('#rs-connection')?.value !== '(R1 || R2) + R3') problems.push('Word problem: the mixed connection wasn’t filled in');
    if (!doc.querySelector('#list-inputs .problem')?.textContent.includes('Your problem')) problems.push('Word problem: the pasted problem isn’t shown on the list screen');
    const table = doc.querySelector('#solution .answer')?.textContent.replace(/\s+/g, ' ') ?? '';
    if (!table.includes('1 A') || !table.includes('2 A')) problems.push(`Word problem: mixed circuit answer "${table.trim().slice(0, 120)}" should give 1 A and 2 A`);
    // The steps say plainly that R3, in series with the battery, carries the whole current.
    const steps = doc.querySelector('#solution').textContent.replace(/\s+/g, ' ');
    if (!steps.includes('in series with the battery, so the whole current from step 2 goes through each one') || !steps.includes('I3 = I = 3 A')) problems.push('Mixed circuit steps: should say R3 is in series with the battery and show I3 = I = 3 A');
    if (!table.includes('Round each to 1 significant figure')) problems.push(`Mixed circuit: 6, 3, 2 Ω and 12 V should say to round to 1 significant figure, shows "${table.trim().slice(0, 200)}"`);
    // A reply naming a topic the app doesn't have is explained, not used.
    app.fakeReply = { caseId: 'made-up', values: {}, asks: null };
    box.value = text;
    box.dispatchEvent(new app.Event('input'));
    doc.querySelector('.quick-result.word-problem').click();
    await new Promise((resolve) => setTimeout(resolve, 100));
    if (!doc.querySelector('#solution').textContent.includes('Couldn’t match the problem')) problems.push('Word problem: an unknown topic isn’t explained');
  } finally {
    frame.remove();
    for (const [key, value] of Object.entries(saved)) {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    }
  }
  return problems;
}
