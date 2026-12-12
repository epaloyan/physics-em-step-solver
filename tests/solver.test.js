import { formatNumber, fromSI, NO_UNIT, parseNumber, parseQuantity, readable, toSI, UNITS } from '../js/units.js';
import { findableTargets, solve } from '../js/solver.js';
import { findableForSuperposition, missingForSuperposition, superpose } from '../js/superposition.js';
import { formulaGroups, matchesSearch, searchFormulas, WHEN_TO_USE } from '../js/formulaSheet.js';
import { checkAnswer, difficultyOf, feedbackHtml, hintHtml, levelPickerHtml, makePracticeProblem, practiceLevels } from '../js/practice.js';
import { conversionsHtml, METRIC_PREFIXES, toBaseUnit } from '../js/unitConversions.js';
import { makeQuiz, makeReviewQuiz, questionParts, QUIZ_LENGTHS, REVIEW_WEIGHT, visibleStudyGroups } from '../js/studyView.js';
import { CONSTANTS, TOPICS } from '../js/topics.js';
import { logEvent } from '../js/usageLog.js';
import { SKETCHES } from '../js/sketches.js';
import { packInputs, unpackInputs, unpackScreen } from '../js/savedInputs.js';
import { askErrorMessage, buildStepPrompt } from '../js/askStep.js';
import { findGivens } from '../js/givens.js';
import { combineResistors, missingForResistors } from '../js/resistors.js';
import { combineCapacitors, missingForCapacitors } from '../js/capacitors.js';
import { term } from '../js/combinationView.js';
import { parseConnection, solveMixed } from '../js/mixedCircuit.js';
import { checkEveryScreen, checkWordProblem } from './pageCheck.js';
import { buildProblemPrompt, looksLikeWordProblem, MAX_PROBLEM, readProblemReply } from '../js/wordProblem.js';
import { combinationHintHtml, describeCombinationProblem, makeCombinationProblem } from '../js/combinationPractice.js';
import { chargesHintHtml, describeChargesProblem, makeChargesProblem } from '../js/superpositionPractice.js';
import { coilSteps, DIRECTION_KINDS, DIRECTIONS, directionQuestionHtml, directionSteps, forceDirection, makeCoilQuestion, makeDirectionQuestion, makeLenzQuestion, makeRodQuestion, makeToroidQuestion, makeWireFieldQuestion, lenzSteps, rodSteps, toroidSteps, wireFieldDirection, wireFieldSteps } from '../js/direction.js';
import { resistorsConfig } from '../js/resistorsView.js';
import { capacitorsConfig } from '../js/capacitorsView.js';
import { circuitGraphHtml, CURVES, graphedQuantity } from '../js/circuitGraph.js';
import { loadRecord, recordAnswer, topicResults, trackProblem } from '../js/practiceRecord.js';
import { addRecent, MAX_RECENT, recentListHtml, sameProblem } from '../js/recentProblems.js';
import { countSigFigs, fewestSigFigs, formatSigFigs, isExact, sigFigLine, sigFigTableLine } from '../js/sigFigs.js';
import { ampereLaw, biotSavart, capacitors, chargeIntegrals, circuits, dipolesTab, electricFields, electricPotential, emWaves, faradayLaw, gaussLaw, imagesTab, magneticForce, polarizationTab } from '../js/topics.js';

const results = [];

function test(name, body) {
  try {
    body();
    results.push({ name, passed: true });
  } catch (error) {
    results.push({ name, passed: false, message: error.message });
  }
}

// A test that takes time, like walking through the app's screens. The summary waits for it. They
// run one after another, since each saves and restores the browser's storage around itself.
const slowTests = [];
let lastSlowTest = Promise.resolve();
function slowTest(name, body) {
  lastSlowTest = lastSlowTest.then(() =>
    body().then(
      () => results.push({ name, passed: true }),
      (error) => results.push({ name, passed: false, message: error.message }),
    ),
  );
  slowTests.push(lastSlowTest);
}

function assertEqual(actual, expected) {
  if (actual !== expected) throw new Error(`expected ${expected}, got ${actual}`);
}

function assertClose(actual, expected) {
  if (!(Math.abs(actual - expected) <= Math.abs(expected) * 1e-3)) throw new Error(`expected about ${expected}, got ${actual}`);
}

// Converts { key: [number, unit] } to the SI values the solver expects.
function knownSI(values, topic = electricFields) {
  const known = {};
  for (const [key, [number, unit]] of Object.entries(values)) {
    known[key] = toSI(number, topic.variables[key].category, unit);
  }
  return known;
}

test('reads plain, negative and scientific numbers', () => {
  assertEqual(parseNumber('12.5'), 12.5);
  assertEqual(parseNumber('−3'), -3);
  assertEqual(parseNumber('2e6'), 2e6);
  assertEqual(parseNumber('2×10^6'), 2e6);
  assertEqual(parseNumber('2x10^-6'), 2e-6);
});

test('treats a blank box as empty and text as unreadable', () => {
  assertEqual(parseNumber('  '), null);
  assertEqual(Number.isNaN(parseNumber('abc')), true);
});

test('formats small numbers in scientific notation', () => {
  assertEqual(formatNumber(-0.000003), '−3×10⁻⁶');
  assertEqual(formatNumber(-3.3703), '−3.37');
});

test('Coulomb force between +3 µC and −5 µC at 20 cm is about −3.37 N and attractive', () => {
  const result = solve(electricFields, knownSI({ Q: [3, 'µC'], q: [-5, 'µC'], r: [20, 'cm'] }), 'F');
  assertEqual(result.equation.name, "Coulomb's law");
  assertClose(result.value, -3.3703);
  assertEqual(result.note.includes('attract'), true);
});

test('field 50 cm from a 2 nC charge is about 71.9 N/C', () => {
  const result = solve(electricFields, knownSI({ Q: [2, 'nC'], r: [50, 'cm'] }), 'E');
  assertClose(result.value, 71.9);
});

test('uses F = qE for an electron in a field, and the force points against the field', () => {
  const result = solve(electricFields, knownSI({ q: [-1, 'e'], E: [2.5, 'kN/C'] }), 'F');
  assertEqual(result.equation.name, 'the force-on-a-charge formula');
  assertClose(result.value, -4.005e-16);
  assertEqual(result.note.includes('opposite'), true);
});

test('solves for distance with the positive square root', () => {
  const result = solve(electricFields, knownSI({ Q: [4, 'µC'], q: [4, 'µC'], F: [9, 'N'] }), 'r');
  assertClose(result.value, 0.12642);
});

test('explains a sign mismatch instead of giving an imaginary distance', () => {
  const result = solve(electricFields, knownSI({ Q: [4, 'µC'], q: [4, 'µC'], F: [-9, 'N'] }), 'r');
  assertEqual(result.error.includes('same sign'), true);
});

test('explains division by zero', () => {
  const result = solve(electricFields, knownSI({ Q: [3, 'µC'], q: [-5, 'µC'], r: [0, 'm'] }), 'F');
  assertEqual(result.error.includes('divides by zero'), true);
});

test('lists what is missing when there is not enough information', () => {
  const result = solve(electricFields, knownSI({ Q: [3, 'µC'] }), 'F');
  assertEqual(result.missing.length, 2);
  assertEqual(result.missing[0].needs.join(','), 'q,r');
});

test('force on a proton at 2×10⁶ m/s, 90° to a 0.5 T field is about 1.602×10⁻¹³ N', () => {
  const result = solve(magneticForce, knownSI({ q: [1, 'e'], v: [2e6, 'm/s'], B: [0.5, 'T'], th: [90, '°'] }, magneticForce), 'F');
  assertEqual(result.equation.name, 'the magnetic force on a moving charge');
  assertClose(result.value, 1.602e-13);
  assertEqual(result.note.includes('right-hand rule'), true);
});

test('converts degrees: a 5 A, 0.8 m wire at 30° to 0.2 T feels 0.4 N', () => {
  const result = solve(magneticForce, knownSI({ I: [5, 'A'], L: [0.8, 'm'], B: [0.2, 'T'], th: [30, '°'] }, magneticForce), 'F');
  assertEqual(result.equation.name, 'the force on a current-carrying wire');
  assertClose(result.value, 0.4);
});

test('solves for the angle with the inverse sine', () => {
  const result = solve(magneticForce, knownSI({ F: [0.4, 'N'], I: [5, 'A'], L: [0.8, 'm'], B: [0.2, 'T'] }, magneticForce), 'th');
  assertClose(result.value, Math.PI / 6);
});

test('explains a force too large for any angle', () => {
  const result = solve(magneticForce, knownSI({ F: [5, 'N'], I: [5, 'A'], L: [0.8, 'm'], B: [0.2, 'T'] }, magneticForce), 'th');
  assertEqual(result.error.includes('never be more than 1'), true);
});


test('energy in a 470 µF capacitor at 12 V is about 33.8 mJ, in one step', () => {
  const result = solve(capacitors, knownSI({ C: [470, 'µF'], V: [12, 'V'] }, capacitors), 'U');
  assertEqual(result.steps.length, 1);
  assertClose(result.value, 0.03384);
});

test('chains two equations: finds C from the plates, then Q = CV', () => {
  const values = { A: [200, 'cm²'], d: [1, 'mm'], kappa: [1, NO_UNIT], V: [12, 'V'] };
  const result = solve(capacitors, knownSI(values, capacitors), 'Q');
  assertEqual(result.steps.map((step) => step.target).join(','), 'C,Q');
  assertClose(result.steps[0].value, 1.7708e-10);
  assertClose(result.value, 2.125e-9);
});

test('a dielectric multiplies C before the energy is found', () => {
  const values = { C0: [5, 'nF'], kappa: [4.7, NO_UNIT], V: [9, 'V'] };
  const result = solve(capacitors, knownSI(values, capacitors), 'U');
  assertEqual(result.steps[0].equation.name, 'the dielectric formula');
  assertClose(result.value, 9.5175e-7);
});

test('uses one equation when one is enough, even if a longer chain exists', () => {
  const values = { C: [10, 'µF'], V: [5, 'V'], kappa: [1, NO_UNIT], A: [1, 'm²'], d: [1, 'mm'] };
  const result = solve(capacitors, knownSI(values, capacitors), 'Q');
  assertEqual(result.steps.length, 1);
  assertEqual(result.equation.name, 'the definition of capacitance');
});

test('asks for more information when no chain reaches the unknown', () => {
  const result = solve(capacitors, knownSI({ A: [200, 'cm²'], d: [1, 'mm'], V: [12, 'V'] }, capacitors), 'Q');
  assertEqual(Boolean(result.missing), true);
});

const gaussCase = (id) => gaussLaw.cases.find((candidate) => candidate.id === `gauss-${id}`);

test('outside a 5 µC solid sphere, 30 cm from the center, E is about 4.99×10⁵ N/C', () => {
  const topic = gaussCase('solid-outside');
  const result = solve(topic, knownSI({ Q: [5, 'µC'], R: [10, 'cm'], r: [30, 'cm'] }, topic), 'E');
  assertClose(result.value, 4.9931e5);
});

test('inside a solid sphere, E = Qr / 4πε₀R³ (about 1.80×10⁶ N/C at 4 cm of 10 cm)', () => {
  const topic = gaussCase('solid-inside');
  const result = solve(topic, knownSI({ Q: [5, 'µC'], R: [10, 'cm'], r: [4, 'cm'] }, topic), 'E');
  assertClose(result.value, 1.7975e6);
});

test('inside a solid sphere from ρ: finds Q first, and matches ρr / 3ε₀', () => {
  const topic = gaussCase('solid-inside');
  const result = solve(topic, knownSI({ rho: [2, 'µC/m³'], R: [5, 'cm'], r: [2, 'cm'] }, topic), 'E');
  assertEqual(result.steps.map((step) => step.target).join(','), 'Q,E');
  assertClose(result.value, (2e-6 * 0.02) / (3 * 8.8541878e-12));
});

test('refuses the inside formula when r is larger than R', () => {
  const topic = gaussCase('solid-inside');
  const result = solve(topic, knownSI({ Q: [5, 'µC'], R: [10, 'cm'], r: [30, 'cm'] }, topic), 'E');
  assertEqual(result.error.includes('Switch'), true);
});

test('outside a −3 nC shell the field is negative (points inward)', () => {
  const topic = gaussCase('shell-outside');
  const result = solve(topic, knownSI({ Q: [-3, 'nC'], R: [20, 'cm'], r: [50, 'cm'] }, topic), 'E');
  assertClose(result.value, -107.85);
  assertEqual(result.note.includes('inward'), true);
});

test('inside a shell the field is zero, and the charge is not needed', () => {
  const topic = gaussCase('shell-inside');
  const result = solve(topic, knownSI({ Q: [8, 'µC'], R: [20, 'cm'], r: [5, 'cm'] }, topic), 'E');
  assertEqual(result.value, 0);
  assertEqual(result.equation.variables.includes('Q'), false);
});

test('an infinite plane with σ = 3 µC/m² makes about 1.69×10⁵ N/C', () => {
  const topic = gaussCase('plane');
  const result = solve(topic, knownSI({ sigma: [3, 'µC/m²'] }, topic), 'E');
  assertClose(result.value, 1.6941e5);
});

test('a plane from total charge and area: finds σ first', () => {
  const topic = gaussCase('plane');
  const result = solve(topic, knownSI({ Q: [10, 'µC'], As: [2, 'm²'] }, topic), 'E');
  assertEqual(result.steps.length, 2);
  assertClose(result.value, 2.8235e5);
});

test('inside ρ = k·r (k = 3 µC/m⁴), E = k·r² / 4ε₀: about 212 N/C at 5 cm', () => {
  const topic = gaussCase('power-inside');
  const result = solve(topic, knownSI({ coef: [3, 'µC/m³⁺ⁿ'], n: [1, NO_UNIT], R: [10, 'cm'], r: [5, 'cm'] }, topic), 'E');
  assertClose(result.value, (3e-6 * 0.05 ** 2) / (4 * 8.8541878e-12));
});

test('inside ρ = k / r the field is the same at every r: k / 2ε₀', () => {
  const topic = gaussCase('power-inside');
  const atRadius = (cm) =>
    solve(topic, knownSI({ coef: [2, 'nC/m³⁺ⁿ'], n: [-1, NO_UNIT], R: [20, 'cm'], r: [cm, 'cm'] }, topic), 'E').value;
  assertClose(atRadius(5), 2e-9 / (2 * 8.8541878e-12));
  assertClose(atRadius(15), 2e-9 / (2 * 8.8541878e-12));
});

test('outside ρ = k·r: integrates to the total charge first, then uses the point-charge form', () => {
  const topic = gaussCase('power-outside');
  const result = solve(topic, knownSI({ coef: [3, 'µC/m³⁺ⁿ'], n: [1, NO_UNIT], R: [10, 'cm'], r: [30, 'cm'] }, topic), 'E');
  assertEqual(result.steps.map((step) => step.target).join(','), 'Q,E');
  assertClose(result.steps[0].value, Math.PI * 3e-6 * 0.1 ** 4);
  assertClose(result.value, 94.119);
});

test('explains why n must be greater than −3', () => {
  const topic = gaussCase('power-inside');
  const result = solve(topic, knownSI({ coef: [1, 'µC/m³⁺ⁿ'], n: [-3, NO_UNIT], R: [10, 'cm'], r: [5, 'cm'] }, topic), 'E');
  assertEqual(result.error.includes('greater than −3'), true);
});

test('a wire with 5 nC/m makes about 899 N/C at 10 cm', () => {
  const topic = gaussCase('line');
  const result = solve(topic, knownSI({ lambda: [5, 'nC/m'], r: [10, 'cm'] }, topic), 'E');
  assertClose(result.value, 898.75);
});

test('a line from total charge and length: finds λ first', () => {
  const topic = gaussCase('line');
  const result = solve(topic, knownSI({ Q: [6, 'µC'], len: [3, 'm'], r: [2, 'cm'] }, topic), 'E');
  assertEqual(result.steps.map((step) => step.target).join(','), 'lambda,E');
  assertClose(result.value, 1.7975e6);
});

test('outside a solid cylinder it acts like a line charge', () => {
  const topic = gaussCase('cylinder-outside');
  const result = solve(topic, knownSI({ lambda: [4, 'µC/m'], R: [2, 'cm'], r: [5, 'cm'] }, topic), 'E');
  assertClose(result.value, 4e-6 / (2 * Math.PI * 8.8541878e-12 * 0.05));
});

test('inside a solid cylinder from ρ: finds λ, then matches ρr / 2ε₀', () => {
  const topic = gaussCase('cylinder-inside');
  const result = solve(topic, knownSI({ rho: [5, 'µC/m³'], R: [3, 'cm'], r: [1, 'cm'] }, topic), 'E');
  assertEqual(result.steps.map((step) => step.target).join(','), 'lambda,E');
  assertClose(result.value, (5e-6 * 0.01) / (2 * 8.8541878e-12));
});

test('refuses the inside cylinder formula when r is larger than R', () => {
  const topic = gaussCase('cylinder-inside');
  const result = solve(topic, knownSI({ lambda: [4, 'µC/m'], R: [2, 'cm'], r: [5, 'cm'] }, topic), 'E');
  assertEqual(result.error.includes('Switch'), true);
});

test('superposition: halfway between +2 µC and −3 µC both fields point right, adding to about 1.80×10⁷ N/C', () => {
  const result = superpose([{ q: 2e-6, x: 0, y: 0 }, { q: -3e-6, x: 0.1, y: 0 }], { x: 0.05, y: 0 });
  assertClose(result.Ex, 1.7975e7);
  assertEqual(Math.abs(result.Ey) < 1e-6, true);
});

test('superposition: a dipole’s y-components cancel above its center', () => {
  const result = superpose([{ q: 5e-9, x: -0.01, y: 0 }, { q: -5e-9, x: 0.01, y: 0 }], { x: 0, y: 0.03 });
  assertClose(result.contributions[0].Ey, -result.contributions[1].Ey);
  assertClose(result.magnitude, 2.8421e4);
  assertEqual(Math.abs(result.angle) < 1e-9, true);
});

test('superposition: force on +1 µC at (40, 0) cm from +4 µC and −2 µC is about 0.173 N at 14.5°', () => {
  const result = superpose([{ q: 4e-6, x: 0, y: 0 }, { q: -2e-6, x: 0, y: 0.3 }], { x: 0.4, y: 0 });
  assertClose(1e-6 * result.magnitude, 0.17264);
  assertClose((result.angle * 180) / Math.PI, 14.47);
});

test('superposition: explains when P sits on a charge', () => {
  const result = superpose([{ q: 1e-6, x: 0.1, y: 0.2 }], { x: 0.1, y: 0.2 });
  assertEqual(result.error.includes('same spot as charge 1'), true);
});

const potentialCase = (id) => electricPotential.cases.find((candidate) => candidate.id === `potential-${id}`);

test('potential 20 cm from a 4 nC charge is about 180 V', () => {
  const topic = potentialCase('charges');
  const result = solve(topic, knownSI({ Q: [4, 'nC'], r: [20, 'cm'] }, topic), 'V');
  assertClose(result.value, 179.75);
});

test('+3 µC and −2 µC at 5 cm have negative potential energy (they attract)', () => {
  const topic = potentialCase('charges');
  const result = solve(topic, knownSI({ Q: [3, 'µC'], q: [-2, 'µC'], r: [5, 'cm'] }, topic), 'U');
  assertEqual(result.steps.length, 1);
  assertClose(result.value, -1.0785);
  assertEqual(result.note.includes('attract'), true);
});

test('a proton from rest through −1000 V: ΔU, then K, then v ≈ 4.38×10⁵ m/s', () => {
  const topic = potentialCase('moving');
  const result = solve(topic, knownSI({ q: [1, 'e'], dV: [-1000, 'V'], m: [1, 'mₚ'] }, topic), 'v');
  assertEqual(result.steps.map((step) => step.target).join(','), 'dU,K,v');
  assertClose(result.value, 4.3769e5);
});

test('an electron through +100 V gains 100 eV', () => {
  const topic = potentialCase('moving');
  const result = solve(topic, knownSI({ q: [-1, 'e'], dV: [100, 'V'] }, topic), 'K');
  assertClose(result.value / 1.602176634e-19, 100);
});

test('explains when a charge from rest could not move through that ΔV on its own', () => {
  const topic = potentialCase('moving');
  const result = solve(topic, knownSI({ q: [1, 'e'], dV: [100, 'V'] }, topic), 'K');
  assertEqual(result.error.includes('won’t move this way'), true);
});

test('potential inside a solid sphere: Q(3R² − r²) / 8πε₀R³, about 6.38×10⁵ V at 4 cm of 10 cm', () => {
  const topic = gaussCase('solid-inside');
  const result = solve(topic, knownSI({ Q: [5, 'µC'], R: [10, 'cm'], r: [4, 'cm'] }, topic), 'V');
  assertClose(result.value, 6.3811e5);
});

test('potential is continuous at the surface of a solid sphere', () => {
  const values = knownSI({ Q: [5, 'µC'], R: [10, 'cm'], r: [10, 'cm'] }, gaussCase('solid-inside'));
  const inside = solve(gaussCase('solid-inside'), values, 'V').value;
  const outside = solve(gaussCase('solid-outside'), values, 'V').value;
  assertClose(inside, outside);
});

test('inside a shell the potential is kQ/R at every r', () => {
  const topic = gaussCase('shell-inside');
  const at = (cm) => solve(topic, knownSI({ Q: [8, 'µC'], R: [20, 'cm'], r: [cm, 'cm'] }, topic), 'V').value;
  assertClose(at(5), (8.9875e9 * 8e-6) / 0.2);
  assertClose(at(15), (8.9875e9 * 8e-6) / 0.2);
});

test('potential outside from a charge density: finds Q first', () => {
  const topic = gaussCase('solid-outside');
  const result = solve(topic, knownSI({ rho: [2, 'µC/m³'], R: [5, 'cm'], r: [20, 'cm'] }, topic), 'V');
  assertEqual(result.steps.map((step) => step.target).join(','), 'Q,V');
});

test('formula sheet: every equation has a "Use when" line', () => {
  const missing = formulaGroups()
    .flatMap(({ entries }) => entries)
    .filter((entry) => !entry.when)
    .map((entry) => entry.name);
  assertEqual(missing.join(', '), '');
});

test('formula sheet: lists each equation once, even when several Gauss cases share it', () => {
  const gauss = formulaGroups().find(({ tab }) => tab.id === 'gauss');
  const names = gauss.entries.map((entry) => entry.name);
  assertEqual(new Set(names).size, names.length);
  assertEqual(names.filter((name) => name === "Gauss's law outside a sphere").length, 1);
});

test('formula sheet: has no "Use when" lines for equations that no longer exist', () => {
  const listed = new Set(formulaGroups().flatMap(({ entries }) => entries.map((entry) => entry.name)));
  const unused = Object.keys(WHEN_TO_USE).filter((name) => !listed.has(name));
  assertEqual(unused.join(', '), '');
});

const biotSavartCase = (id) => biotSavart.cases.find((candidate) => candidate.id === `biot-savart-${id}`);

test('on a loop’s axis: R = 5 cm, I = 2 A, z = 5 cm gives about 8.89 µT', () => {
  const topic = biotSavartCase('loop-axis');
  const result = solve(topic, knownSI({ R: [5, 'cm'], I: [2, 'A'], z: [5, 'cm'] }, topic), 'B');
  assertClose(result.value, 8.8858e-6);
});

test('on a loop’s axis at z = 0 it matches the loop-center formula μ₀I / 2R', () => {
  const topic = biotSavartCase('loop-axis');
  const result = solve(topic, knownSI({ R: [10, 'cm'], I: [5, 'A'], z: [0, 'cm'] }, topic), 'B');
  assertClose(result.value, (4e-7 * Math.PI * 5) / 0.2);
});

test('on a loop’s axis: solving for z gives back the distance', () => {
  const topic = biotSavartCase('loop-axis');
  const result = solve(topic, knownSI({ R: [5, 'cm'], I: [2, 'A'], B: [8.8858, 'µT'] }, topic), 'z');
  assertClose(result.value, 0.05);
});

test('finite wire: 3 A, 4 cm away, ends at ±30° gives 7.5 µT', () => {
  const topic = biotSavartCase('finite-wire');
  const values = { I: [3, 'A'], d: [4, 'cm'], th1: [-30, '°'], th2: [30, '°'] };
  assertClose(solve(topic, knownSI(values, topic), 'B').value, 7.5e-6);
});

test('finite wire with ends at ±90° matches the infinite-wire formula μ₀I / 2πd', () => {
  const topic = biotSavartCase('finite-wire');
  const values = { I: [2, 'A'], d: [5, 'cm'], th1: [-90, '°'], th2: [90, '°'] };
  assertClose(solve(topic, knownSI(values, topic), 'B').value, (4e-7 * Math.PI * 2) / (2 * Math.PI * 0.05));
});

test('finite wire by lengths: 3 A, 4 cm from a 10 cm wire, level with one end, gives 6.96 µT', () => {
  const topic = biotSavartCase('finite-wire');
  const values = { I: [3, 'A'], d: [4, 'cm'], L: [10, 'cm'], s: [0, 'cm'] };
  const result = solve(topic, knownSI(values, topic), 'B');
  // μ₀I / 4πd = 7.5 µT, times sin(arctan 2.5) = 2.5 / √7.25.
  assertClose(result.value, 7.5e-6 * (2.5 / Math.sqrt(7.25)));
});

test('finite wire by lengths gives the same B as typing the matching angles, even with P past one end', () => {
  const topic = biotSavartCase('finite-wire');
  for (const [L, s, d] of [[10, 0, 4], [10, 5, 4], [8, -3, 2], [6, 9, 5]]) {
    const byLengths = solve(topic, knownSI({ I: [2, 'A'], d: [d, 'cm'], L: [L, 'cm'], s: [s, 'cm'] }, topic), 'B');
    const th1 = (Math.atan(-s / d) * 180) / Math.PI;
    const th2 = (Math.atan((L - s) / d) * 180) / Math.PI;
    const byAngles = solve(topic, knownSI({ I: [2, 'A'], d: [d, 'cm'], th1: [th1, '°'], th2: [th2, '°'] }, topic), 'B');
    assertClose(byLengths.value, byAngles.value);
  }
});

test('finite wire: the sketch labels every length and angle you can type, and the starting end', () => {
  const sketch = SKETCHES[biotSavartCase('finite-wire').setup.sketch];
  const labels = [...sketch.matchAll(/<text[^>]*>([^<]+)<\/text>/g)].map((match) => match[1]);
  for (const label of ['d', 'θ₁', 'θ₂', 'L', 's', 'start']) assertEqual(labels.includes(label), true);
});

test('arc center: a 2 A semicircle of radius 5 cm gives μ₀I / 4R = 12.57 µT', () => {
  const topic = biotSavartCase('arc');
  const result = solve(topic, knownSI({ I: [2, 'A'], R: [5, 'cm'], th: [180, '°'] }, topic), 'B');
  assertClose(result.value, (4e-7 * Math.PI * 2) / (4 * 0.05));
});

test('arc center: a full 360° circle matches the loop-center formula μ₀I / 2R', () => {
  const topic = biotSavartCase('arc');
  const result = solve(topic, knownSI({ I: [5, 'A'], R: [10, 'cm'], th: [360, '°'] }, topic), 'B');
  assertClose(result.value, (4e-7 * Math.PI * 5) / (2 * 0.1));
});

test('arc center: solving back for θ, I and R gives the inputs again', () => {
  const topic = biotSavartCase('arc');
  const given = { I: [3, 'A'], R: [7, 'cm'], th: [75, '°'] };
  const B = solve(topic, knownSI(given, topic), 'B').value;
  const withB = (values) => ({ ...knownSI(values, topic), B });
  assertClose(solve(topic, withB({ I: given.I, R: given.R }), 'th').value, (75 * Math.PI) / 180);
  assertClose(solve(topic, withB({ R: given.R, th: given.th }), 'I').value, 3);
  assertClose(solve(topic, withB({ I: given.I, th: given.th }), 'R').value, 0.07);
});

test('arc center: more than 360° is refused, whether typed or worked out', () => {
  const topic = biotSavartCase('arc');
  const typed = solve(topic, knownSI({ I: [2, 'A'], R: [5, 'cm'], th: [400, '°'] }, topic), 'B');
  assertEqual(typed.error.includes('at most 360°'), true);
  const found = solve(topic, knownSI({ I: [2, 'A'], R: [5, 'cm'], B: [100, 'µT'] }, topic), 'th');
  assertEqual(found.error.includes('at most 360°'), true);
});

const imagesCase = (shape) => imagesTab.cases.find((candidate) => candidate.shape === shape);
const COULOMB = 8.9875517923e9;

test('images: a tab under Electricity with a grounded plane and a grounded sphere, each with its own sketch', () => {
  assertEqual(TOPICS.includes(imagesTab), true);
  assertEqual(imagesTab.branch, 'electricity');
  assertEqual(imagesTab.shapes.map((shape) => shape.id).join(','), 'plane,sphere');
  for (const topic of imagesTab.cases) assertEqual(Boolean(SKETCHES[topic.setup.sketch]), true);
});

test('images, plane: 2 nC at 3 cm feels kq² / (2d)² ≈ 9.99 µN, and W = −kq² / 4d is half the two-real-charge energy', () => {
  const topic = imagesCase('plane');
  const known = knownSI({ q: [2, 'nC'], d: [3, 'cm'] }, topic);
  assertClose(solve(topic, known, 'F').value, (COULOMB * 4e-18) / 0.06 ** 2);
  const twoRealCharges = (-COULOMB * 4e-18) / 0.06;
  assertClose(solve(topic, known, 'W').value, twoRealCharges / 2);
});

test('images, plane: the induced charge, added up over the whole plane, is −q', () => {
  const topic = imagesCase('plane');
  const d = 0.03;
  const q = 2e-9;
  // Add σ·2πρ dρ over rings from 10⁻⁴ d out to 10⁴ d, spaced evenly in log ρ.
  const steps = 20000;
  const [low, high] = [Math.log(1e-4 * d), Math.log(1e4 * d)];
  let total = 0;
  for (let i = 0; i < steps; i++) {
    const rho = Math.exp(low + ((i + 0.5) * (high - low)) / steps);
    const width = rho * ((high - low) / steps);
    total += solve(topic, { q, d, rho }, 'sigma').value * 2 * Math.PI * rho * width;
  }
  assertClose(total, -q);
});

test('images, sphere: 5 nC, 10 cm from a 4 cm sphere gives q′ = −2 nC at b = 1.6 cm, then F ≈ 12.7 µN', () => {
  const topic = imagesCase('sphere');
  const known = knownSI({ q: [5, 'nC'], R: [4, 'cm'], a: [10, 'cm'] }, topic);
  assertClose(solve(topic, known, 'qi').value, -2e-9);
  assertClose(solve(topic, known, 'b').value, 0.016);
  assertClose(solve(topic, known, 'F').value, (COULOMB * 5e-9 * 2e-9) / (0.1 - 0.016) ** 2);
});

test('images, sphere: with the image in place, V = 0 all over the sphere', () => {
  const topic = imagesCase('sphere');
  const [q, R, a] = [3e-9, 0.05, 0.12];
  const qi = solve(topic, { q, R, a }, 'qi').value;
  const b = solve(topic, { q, R, a }, 'b').value;
  for (let angle = 0; angle <= Math.PI; angle += Math.PI / 12) {
    const [x, y] = [R * Math.cos(angle), R * Math.sin(angle)];
    const V = (COULOMB * q) / Math.hypot(x - a, y) + (COULOMB * qi) / Math.hypot(x - b, y);
    if (Math.abs(V) > 1e-6 * ((COULOMB * q) / (a - R))) throw new Error(`V = ${V} at ${((angle * 180) / Math.PI).toFixed(0)}° on the sphere`);
  }
});

test('images, sphere: a charge inside the sphere (a ≤ R) is refused with a reason', () => {
  const topic = imagesCase('sphere');
  const result = solve(topic, knownSI({ q: [5, 'nC'], R: [4, 'cm'], a: [3, 'cm'] }, topic), 'F');
  assertEqual(result.error.includes('outside the sphere'), true);
});

const dipoleCase = (shape) => dipolesTab.cases.find((candidate) => candidate.shape === shape);

test('dipoles: a tab under Electricity with the far field and a dipole in a uniform field, each with its own sketch', () => {
  assertEqual(TOPICS.includes(dipolesTab), true);
  assertEqual(dipolesTab.branch, 'electricity');
  assertEqual(dipolesTab.shapes.map((shape) => shape.id).join(','), 'field,in-field');
  for (const topic of dipolesTab.cases) assertEqual(Boolean(SKETCHES[topic.setup.sketch]), true);
});

test('dipole field: ±2 nC, 1 mm apart, 5 cm away at 60° finds p = qd first, then |E| ≈ 190 N/C and V ≈ 3.60 V', () => {
  const topic = dipoleCase('field');
  const known = knownSI({ q: [2, 'nC'], d: [1, 'mm'], r: [5, 'cm'], th: [60, '°'] }, topic);
  const field = solve(topic, known, 'E');
  assertEqual(field.steps[0].target, 'p');
  assertClose(field.steps[0].value, 2e-12);
  const kpOverR3 = (COULOMB * 2e-12) / 0.05 ** 3;
  assertClose(field.value, kpOverR3 * Math.sqrt(3 * 0.25 + 1));
  assertClose(solve(topic, known, 'V').value, (COULOMB * 2e-12 * 0.5) / 0.05 ** 2);
});

test('dipole field: far away, the formulas match two real charges added up exactly', () => {
  const topic = dipoleCase('field');
  const [q, d, r] = [3e-9, 1e-4, 0.5]; // r = 5000 d
  for (const degrees of [0, 30, 75, 120, 180]) {
    const th = (degrees * Math.PI) / 180;
    const [x, y] = [r * Math.sin(th), r * Math.cos(th)]; // p points along +y
    // Each charge's field at P, added as vectors.
    let [Ex, Ey, V] = [0, 0, 0];
    for (const [charge, cy] of [[q, d / 2], [-q, -d / 2]]) {
      const dist = Math.hypot(x, y - cy);
      Ex += (COULOMB * charge * x) / dist ** 3;
      Ey += (COULOMB * charge * (y - cy)) / dist ** 3;
      V += (COULOMB * charge) / dist;
    }
    const known = { q, d, r, th };
    const radial = Ex * Math.sin(th) + Ey * Math.cos(th);
    const around = Ex * Math.cos(th) - Ey * Math.sin(th);
    assertClose(solve(topic, known, 'E').value, Math.hypot(Ex, Ey));
    assertClose(solve(topic, known, 'V').value, V);
    assertClose(solve(topic, known, 'Er').value, radial);
    if (degrees % 180 !== 0) assertClose(solve(topic, known, 'Eth').value, around);
  }
});

test('dipole field: the answer warns that it is only rough when r is under 10 d', () => {
  const topic = dipoleCase('field');
  const near = solve(topic, knownSI({ q: [2, 'nC'], d: [1, 'cm'], r: [5, 'cm'], th: [0, '°'] }, topic), 'E');
  assertEqual(near.note.includes('only rough'), true);
  const far = solve(topic, knownSI({ q: [2, 'nC'], d: [1, 'mm'], r: [5, 'cm'], th: [0, '°'] }, topic), 'E');
  assertEqual(far.note.includes('only rough'), false);
});

test('dipole field: finding p from E_θ on the axis, where E_θ is always 0, is refused with a reason', () => {
  const topic = dipoleCase('field');
  const result = solve(topic, knownSI({ Eth: [5, 'N/C'], r: [5, 'cm'], th: [0, '°'] }, topic), 'p');
  assertEqual(result.error.includes('0 at this angle'), true);
});

test('dipole in a field: 2 pC·m at 30° to 5000 N/C gives τ = 5 nN·m and U = −pE cos θ ≈ −8.66 nJ', () => {
  const topic = dipoleCase('in-field');
  const known = knownSI({ p: [2, 'pC·m'], E: [5000, 'N/C'], th: [30, '°'] }, topic);
  assertClose(solve(topic, known, 'tau').value, 5e-9);
  assertClose(solve(topic, known, 'U').value, -1e-8 * Math.cos(Math.PI / 6));
});

test('dipole in a field: the energy is lowest lined up with E, the torque is largest at 90°, and turning it around takes 2pE', () => {
  const topic = dipoleCase('in-field');
  const at = (degrees, target) => solve(topic, knownSI({ p: [2, 'pC·m'], E: [5000, 'N/C'], th: [degrees, '°'] }, topic), target).value;
  const angles = [0, 30, 60, 90, 120, 150, 180];
  assertEqual(Math.min(...angles.map((a) => at(a, 'U'))), at(0, 'U'));
  assertEqual(Math.max(...angles.map((a) => at(a, 'tau'))), at(90, 'tau'));
  const turn = solve(topic, knownSI({ p: [2, 'pC·m'], E: [5000, 'N/C'], th1: [0, '°'], th2: [180, '°'] }, topic), 'W');
  assertClose(turn.value, 2 * 2e-12 * 5000);
});

const polarizationCase = (shape) => polarizationTab.cases.find((candidate) => candidate.shape === shape);
const VACUUM_PERMITTIVITY = 8.8541878e-12;

test('polarization: a tab under Electricity with a uniform sphere, a sphere with P = kr and a linear dielectric, each with a sketch', () => {
  assertEqual(TOPICS.includes(polarizationTab), true);
  assertEqual(polarizationTab.branch, 'electricity');
  assertEqual(polarizationTab.shapes.map((shape) => shape.id).join(','), 'uniform-sphere,radial-sphere,linear');
  for (const topic of polarizationTab.cases) assertEqual(Boolean(SKETCHES[topic.setup.sketch]), true);
});

test('uniformly polarized sphere: P = 2 µC/m² gives E inside = P / 3ε₀ ≈ 7.53×10⁴ N/C, and σ_b = P cos 60° = 1 µC/m²', () => {
  const topic = polarizationCase('uniform-sphere');
  assertClose(solve(topic, knownSI({ P: [2, 'µC/m²'] }, topic), 'Ein').value, 2e-6 / (3 * VACUUM_PERMITTIVITY));
  assertClose(solve(topic, knownSI({ P: [2, 'µC/m²'], th: [60, '°'] }, topic), 'sigmab').value, 1e-6);
});

test('uniformly polarized sphere: adding up σ_b over the surface gives 0 total charge and a dipole moment of (4/3)πR³P', () => {
  const topic = polarizationCase('uniform-sphere');
  const [P, R] = [2e-6, 0.05];
  let [charge, moment] = [0, 0];
  const steps = 2000;
  for (let i = 0; i < steps; i++) {
    const th = ((i + 0.5) * Math.PI) / steps;
    const ringArea = 2 * Math.PI * R ** 2 * Math.sin(th) * (Math.PI / steps);
    const sigma = solve(topic, { P, th }, 'sigmab').value;
    charge += sigma * ringArea;
    moment += sigma * ringArea * R * Math.cos(th); // each ring's charge times its height along P
  }
  if (Math.abs(charge) > 1e-6 * P * 4 * Math.PI * R ** 2) throw new Error(`total bound charge ${charge}, expected 0`);
  assertClose(moment, solve(topic, { P, R }, 'p').value);
});

test('sphere with P = kr: the bound charges cancel, and E inside matches Gauss’s law with ρ_b', () => {
  const topic = polarizationCase('radial-sphere');
  const [k, R, r] = [5e-6, 0.1, 0.04];
  const rhob = solve(topic, { k }, 'rhob').value;
  const sigmab = solve(topic, { k, R }, 'sigmab').value;
  assertClose(rhob, -15e-6);
  assertClose(sigmab, 0.5e-6);
  const total = rhob * (4 / 3) * Math.PI * R ** 3 + sigmab * 4 * Math.PI * R ** 2;
  if (Math.abs(total) > 1e-9 * sigmab * 4 * Math.PI * R ** 2) throw new Error(`total bound charge ${total}, expected 0`);
  // Gauss’s law: E·4πr² = ρ_b·(4/3)πr³ / ε₀.
  assertClose(solve(topic, { k, r }, 'E').value, (rhob * r) / (3 * VACUUM_PERMITTIVITY));
});

test('linear dielectric: 3 µC/m² free with εᵣ = 4 gives E ≈ 8.47×10⁴ N/C and σ_b = −2.25 µC/m², the same as −P and D − ε₀E', () => {
  const topic = polarizationCase('linear');
  const known = knownSI({ sigmaf: [3, 'µC/m²'], er: [4, 'no unit'] }, topic);
  const E = solve(topic, known, 'E').value;
  assertClose(E, 3e-6 / (VACUUM_PERMITTIVITY * 4));
  const sigmab = solve(topic, known, 'sigmab').value;
  assertClose(sigmab, -2.25e-6);
  assertClose(solve(topic, known, 'P').value, -sigmab);
  assertClose(solve(topic, known, 'D').value - VACUUM_PERMITTIVITY * E, -sigmab);
});

test('finite wire: an end angle past 90° is refused instead of giving a quiet wrong answer', () => {
  const topic = biotSavartCase('finite-wire');
  const values = { I: [3, 'A'], d: [4, 'cm'], th1: [-30, '°'], th2: [120, '°'] };
  const result = solve(topic, knownSI(values, topic), 'B');
  assertEqual(result.value, undefined);
  assertEqual(result.error.includes('between −90° and 90°'), true);
});

test('finite wire: angles entered backwards (θ₂ below θ₁) are refused for B, I and d', () => {
  const topic = biotSavartCase('finite-wire');
  const angles = { th1: [30, '°'], th2: [-30, '°'] };
  const cases = [
    ['B', { I: [3, 'A'], d: [4, 'cm'] }],
    ['I', { B: [7.5, 'µT'], d: [4, 'cm'] }],
    ['d', { B: [7.5, 'µT'], I: [3, 'A'] }],
  ];
  for (const [target, known] of cases) {
    const result = solve(topic, knownSI({ ...known, ...angles }, topic), target);
    assertEqual(result.error.includes('must be larger than θ₁'), true);
  }
});

// A repeatable stand-in for Math.random, so practice tests give the same numbers every run.
function seededRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

const equationTopics = () =>
  [electricFields, electricPotential, capacitors, circuits, gaussLaw, magneticForce, ampereLaw, biotSavart, faradayLaw]
    .flatMap((tab) => tab.cases ?? [tab])
    .filter((topic) => topic.equations); // cases with their own screen have no equations

test('practice: every tab and case can make a solvable problem, many times over', () => {
  const failures = [];
  for (const topic of equationTopics()) {
    const random = seededRandom(7);
    for (let i = 0; i < 25; i++) {
      if (!makePracticeProblem(topic, random)) failures.push(topic.id ?? topic.title);
    }
  }
  assertEqual([...new Set(failures)].join(', '), '');
});

test('practice: keeps an electron’s charge and κ fixed while varying the rest', () => {
  const random = seededRandom(3);
  const electron = electricFields.examples[2];
  for (let i = 0; i < 20; i++) {
    const problem = makePracticeProblem({ ...electricFields, examples: [electron] }, random);
    assertEqual(problem.values.q.join(' '), '-1 e');
  }
  const dielectric = capacitors.examples[2];
  const problem = makePracticeProblem({ ...capacitors, examples: [dielectric] }, random);
  assertEqual(problem.values.kappa[0], '4.7');
});

test('practice: checks answers, including wrong sign and powers of ten', () => {
  const problem = { answerSI: 1.8e6 };
  assertEqual(checkAnswer('1.79e6', 'N/C', problem, 'efield').verdict, 'correct');
  assertEqual(checkAnswer('1.8', 'MN/C', problem, 'efield').verdict, 'correct');
  const sign = checkAnswer('-1.8e6', 'N/C', problem, 'efield');
  assertEqual(`${sign.verdict} ${sign.slip.sign} ${sign.slip.power}`, 'wrong true 0');
  const power = checkAnswer('1.8e4', 'N/C', problem, 'efield');
  assertEqual(`${power.slip.sign} ${power.slip.power}`, 'false -2');
  assertEqual(checkAnswer('2.5e6', 'N/C', problem, 'efield').slip, null);
  assertEqual(checkAnswer('abc', 'N/C', problem, 'efield').verdict, 'unreadable');
});

// Feedback text for an answer typed against a right answer of 1.8×10⁶ N/C.
const feedbackFor = (typed) => feedbackHtml(checkAnswer(typed, 'N/C', { answerSI: 1.8e6 }, 'efield'), '<i>E</i>', 'N/C');

test('practice feedback: twice or half the answer points to a missing ½ or 2', () => {
  assertEqual(feedbackFor('3.6e6').includes('twice'), true);
  assertEqual(feedbackFor('3.6e6').includes('½'), true);
  assertEqual(feedbackFor('9e5').includes('half'), true);
});

test('practice feedback: a factor of 4 or 2π is named, even combined with a power of ten', () => {
  assertEqual(feedbackFor('7.2e6').includes('4 times'), true);
  assertEqual(feedbackFor(String(1.8e6 * 2 * Math.PI)).includes('2π'), true);
  const both = feedbackFor(String(1.8e3 * 2));
  assertEqual(both.includes('twice') && both.includes('10<sup>−3</sup>'), true);
});

test('practice feedback: wrong sign and a power of ten are both reported', () => {
  const html = feedbackFor('-1.8e3');
  assertEqual(html.includes('sign') && html.includes('10<sup>−3</sup>'), true);
});

test('practice feedback: random wrong answers rarely match a slip pattern by coincidence', () => {
  let slips = 0;
  const tries = 20000;
  for (let i = 0; i < tries; i += 1) {
    const ratio = 10 ** ((4 * (i + 0.5)) / tries - 2); // evenly from 1/100 to 100 times the answer
    if (Math.abs(ratio - 1) > 0.03 && checkAnswer(String(1.8e6 * ratio), 'N/C', { answerSI: 1.8e6 }, 'efield').slip) slips += 1;
  }
  if (slips / tries > 0.05) throw new Error(`${((100 * slips) / tries).toFixed(1)}% of random wrong answers got a slip hint`);
});

// A practice problem built by hand, so its answer comes from the solver: E from Q = 3 µC, r = 5 cm.
const symbolFor = (topic) => (key) => topic.variables[key]?.symbol ?? CONSTANTS[key].symbol;
const fieldProblem = () => {
  const values = { Q: ['3', 'µC'], r: ['5', 'cm'] };
  const answerSI = solve(electricFields, { Q: toSI(3, 'charge', 'µC'), r: 0.05 }, 'E').value;
  return { values, asks: 'E', answerUnit: 'N/C', answerSI };
};
const fieldFeedback = (typedSI) => {
  const problem = fieldProblem();
  const solving = { topic: electricFields, symbolOf: symbolFor(electricFields) };
  return feedbackHtml(checkAnswer(String(typedSI), 'N/C', problem, 'efield', solving), '<i>E</i>', 'N/C');
};

test('practice feedback: names the given that was left in cm or µC', () => {
  const k = 8.988e9;
  // r = 5 used as 5 m: the hint names r and the conversion, not just "unit prefixes".
  const leftInCm = fieldFeedback((k * 3e-6) / 5 ** 2);
  assertEqual(leftInCm.includes('<i>r</i> = 5 cm as if it were 5 m'), true);
  assertEqual(leftInCm.includes('0.05 m'), true);
  // Q = 3 used as 3 C.
  assertEqual(fieldFeedback((k * 3) / 0.05 ** 2).includes('<i>Q</i> = 3 µC as if it were 3 C'), true);
  // A diameter where the radius goes (r doubled), with the sign flipped too.
  const doubled = fieldFeedback((-k * 3e-6) / 0.1 ** 2);
  assertEqual(doubled.includes('twice <i>r</i>') && doubled.includes('sign is flipped'), true);
  // The right answer is still right, and an unrelated wrong answer gets no specific hint.
  assertEqual(fieldFeedback(fieldProblem().answerSI).includes('Correct'), true);
  assertEqual(fieldFeedback(fieldProblem().answerSI * 2.7).includes('matches'), false);
});

test('practice hint: names the first equation and the givens, never the numbers or the answer', () => {
  // How far apart: r from F, Q and q, one equation to rearrange.
  const values = { F: ['9', 'N'], Q: ['4', 'µC'], q: ['4', 'µC'] };
  const answerSI = solve(electricFields, { F: 9, Q: 4e-6, q: 4e-6 }, 'r').value;
  const hint = hintHtml(electricFields, { values, asks: 'r', answerSI }, symbolFor(electricFields));
  assertEqual(hint.includes('Coulomb'), true);
  assertEqual(hint.includes('You want <i>r</i>, and you know <i>F</i>, <i>Q</i> and <i>q</i>'), true);
  // No digits from the givens or the answer (0.12 m); the form's ² is a superscript, not a digit.
  assertEqual(/[0-9]/.test(hint.replace(/<[^>]+>/g, '')), false);
  // A problem that needs two equations says so and names only the first.
  const hard = TOPICS.flatMap((tab) => tab.cases ?? [tab])
    .filter((topic) => !topic.kind && practiceLevels(topic).includes('hard'))
    .map((topic) => ({ topic, problem: makePracticeProblem(topic, () => 0.4, 'hard') }))
    .find(({ problem }) => problem);
  assertEqual(hintHtml(hard.topic, hard.problem, symbolFor(hard.topic)).includes('equations. First find'), true);
});

test('practice feedback: spots sin-for-cos and a calculator in radians mode', () => {
  const values = { q: ['2', 'µC'], v: ['300', 'm/s'], B: ['0.5', 'T'], th: ['30', '°'] };
  const known = { q: 2e-6, v: 300, B: 0.5, th: Math.PI / 6 };
  const answerSI = solve(magneticForce, known, 'F').value;
  const problem = { values, asks: 'F', answerUnit: 'N', answerSI };
  const solving = { topic: magneticForce, symbolOf: symbolFor(magneticForce) };
  const feedback = (wrongTh) => {
    const typed = solve(magneticForce, { ...known, th: wrongTh }, 'F').value;
    return feedbackHtml(checkAnswer(String(typed), 'N', problem, 'force', solving), '<i>F</i>', 'N');
  };
  assertEqual(feedback(Math.PI / 3).includes('60° for <i>θ</i>'), true);
  assertEqual(feedback(30).includes('degrees mode'), true);
});

test('practice feedback: specific hints rarely fit a random wrong answer by coincidence', () => {
  const problem = fieldProblem();
  const solving = { topic: electricFields, symbolOf: symbolFor(electricFields) };
  let named = 0;
  const tries = 4000;
  for (let i = 0; i < tries; i += 1) {
    const ratio = 10 ** ((8 * (i + 0.5)) / tries - 4); // evenly from 10⁻⁴ to 10⁴ times the answer
    if (Math.abs(ratio - 1) > 0.03 && checkAnswer(String(problem.answerSI * ratio), 'N/C', problem, 'efield', solving).mistake) named += 1;
  }
  if (named / tries > 0.02) throw new Error(`${((100 * named) / tries).toFixed(1)}% of random wrong answers got a specific hint`);
});

test('practice feedback: anything else says how far too high or too low', () => {
  assertEqual(feedbackFor('5.4e6').includes('3× too high'), true);
  assertEqual(feedbackFor('1.44e6').includes('20% too low'), true);
});

const ampereCase = (id) => ampereLaw.cases.find((candidate) => candidate.id === `ampere-${id}`);

test('Ampère: inside a 5 mm wire carrying 20 A, B = 0.32 mT at 2 mm', () => {
  const topic = ampereCase('wire-inside');
  const result = solve(topic, knownSI({ I: [20, 'A'], R: [5, 'mm'], r: [2, 'mm'] }, topic), 'B');
  assertClose(result.value, 3.2e-4);
});

test('Ampère: B has no jump at the surface of a thick wire', () => {
  const values = knownSI({ I: [20, 'A'], R: [5, 'mm'], r: [5, 'mm'] }, ampereCase('wire-inside'));
  assertClose(solve(ampereCase('wire-inside'), values, 'B').value, solve(ampereCase('wire-outside'), values, 'B').value);
});

test('Ampère: refuses the inside-wire formula when r is larger than R', () => {
  const topic = ampereCase('wire-inside');
  const result = solve(topic, knownSI({ I: [20, 'A'], R: [5, 'mm'], r: [8, 'mm'] }, topic), 'B');
  assertEqual(result.error.includes('Switch'), true);
});

test('Ampère: a solenoid from N and L finds n first, then B ≈ 3.77 mT', () => {
  const topic = ampereCase('solenoid');
  const result = solve(topic, knownSI({ N: [400, 'turns'], L: [20, 'cm'], I: [1.5, 'A'] }, topic), 'B');
  assertEqual(result.steps.map((step) => step.target).join(','), 'n,B');
  assertClose(result.value, 3.7699e-3);
});

test('wires & coils: field 4 cm from a wire carrying 10 A is 50 µT', () => {
  const topic = ampereCase('wire-outside');
  const result = solve(topic, knownSI({ I: [10, 'A'], r: [4, 'cm'] }, topic), 'B');
  assertClose(result.value, 5e-5);
});

test('wires & coils: a 500-turn, 25 cm solenoid with 2 A gives μ₀NI / L, about 5.03 mT', () => {
  const values = { N: [500, 'turns'], L: [25, 'cm'], I: [2, 'A'] };
  const result = solve(ampereCase('solenoid'), knownSI(values, ampereCase('solenoid')), 'B');
  assertClose(result.value, (4e-7 * Math.PI * 500 * 2) / 0.25);
});

test('Magnetism has no Magnetic fields tab (merged), and Ampère’s law is renamed Wires & coils', () => {
  const magnetism = TOPICS.filter((tab) => tab.branch === 'magnetism');
  assertEqual(magnetism.map((tab) => tab.id).join(','), 'magnetic-force,ampere,biot-savart,faraday,waves');
  assertEqual(ampereLaw.label, 'Wires & coils (Ampère)');
});

test('merged tabs: the old Magnetic fields samples now live under Wires & coils', () => {
  const titles = ampereLaw.cases.flatMap((topic) => topic.examples.map((example) => example.title));
  assertEqual(['Near a power line', 'Match Earth’s field', 'Solenoid'].every((title) => titles.includes(title)), true);
});

test('merged tabs: everyday searches still find the wire, solenoid and loop formulas', () => {
  const firstTab = (query) => searchFormulas(query)[0]?.tabId;
  assertEqual(firstTab('field near a wire'), 'ampere');
  assertEqual(firstTab('solenoid'), 'ampere');
  assertEqual(searchFormulas('loop').some((entry) => entry.tabId === 'biot-savart'), true);
});

test('Ampère: a 500-turn toroid with 2 A makes 2 mT at 10 cm', () => {
  const topic = ampereCase('toroid');
  const result = solve(topic, knownSI({ N: [500, 'turns'], I: [2, 'A'], r: [10, 'cm'] }, topic), 'B');
  assertClose(result.value, 2e-3);
});

test('formula sheet search ignores accents and apostrophe styles', () => {
  assertEqual(matchesSearch('Ampère’s law outside a long wire', 'ampere'), true);
  assertEqual(matchesSearch('Ampère’s law outside a long wire', "ampere's law"), true);
  assertEqual(matchesSearch('Ampère’s law outside a long wire', 'ampère wire'), true);
  assertEqual(matchesSearch('Ampère’s law outside a long wire', 'solenoid'), false);
  assertEqual(matchesSearch("Ohm's law", 'ohms law'), true);
});

test('formula sheet lists the general laws in their tab’s group, under the right category', () => {
  const groups = formulaGroups();
  const lawIn = (tabId, name) => groups.find(({ tab }) => tab.id === tabId).entries.some((entry) => entry.name === name);
  assertEqual(lawIn('gauss', "Gauss's law (integral form)"), true);
  assertEqual(lawIn('gauss', 'potential from the field'), true);
  assertEqual(lawIn('ampere', "Ampère's law (integral form)"), true);
  assertEqual(lawIn('biot-savart', 'the Biot–Savart law'), true);
  assertEqual(groups.find(({ tab }) => tab.id === 'ampere').tab.branch, 'magnetism');
});

test('search understands everyday phrasing a student might type', () => {
  const firstNames = (query) => searchFormulas(query).map((entry) => entry.name);
  assertEqual(firstNames('field inside a sphere').includes("Gauss's law inside a solid sphere"), true);
  assertEqual(firstNames('find the capacitor energy').includes('the capacitor energy formula'), true);
  assertEqual(firstNames('force on a wire').includes('the force on a current-carrying wire'), true);
  assertEqual(firstNames('several charges').includes('superposition of point charges'), true);
  assertEqual(firstNames('zzzz').length, 0);
});

const circuitCase = (id) => circuits.cases.find((candidate) => candidate.id === `circuits-${id}`);

test('circuits: a 60 W bulb on 120 V has R = 240 Ω, using P = V²/R directly', () => {
  const topic = circuitCase('ohm');
  const result = solve(topic, knownSI({ P: [60, 'W'], V: [120, 'V'] }, topic), 'R');
  assertEqual(result.steps.length, 1);
  assertEqual(result.equation.name, 'the power formula P = V²/R');
  assertClose(result.value, 240);
});

test('circuits: 9 V across 3 kΩ gives 3 mA, and 2 A through 10 Ω uses 40 W', () => {
  const topic = circuitCase('ohm');
  assertClose(solve(topic, knownSI({ V: [9, 'V'], R: [3, 'kΩ'] }, topic), 'I').value, 3e-3);
  assertClose(solve(topic, knownSI({ I: [2, 'A'], R: [10, 'Ω'] }, topic), 'P').value, 40);
});

test('circuits: 1 A for 1 s is about 6.24×10¹⁸ electrons, finding Q first', () => {
  const topic = circuitCase('charge');
  const result = solve(topic, knownSI({ I: [1, 'A'], t: [1, 's'] }, topic), 'N');
  assertEqual(result.steps.map((step) => step.target).join(','), 'Q,N');
  assertClose(result.value, 6.2415e18);
});

test('circuits: 10 m of 1 mm copper wire is about 0.214 Ω, finding the area first', () => {
  const topic = circuitCase('wire');
  const result = solve(topic, knownSI({ rho: [1.68e-8, 'Ω·m'], L: [10, 'm'], d: [1, 'mm'] }, topic), 'R');
  assertEqual(result.steps.map((step) => step.target).join(','), 'A,R');
  assertClose(result.value, 0.21390);
});

test('circuits: every material in the resistivity menu is a positive value in Ω·m', () => {
  const presets = circuitCase('wire').variables.rho.presets;
  assertEqual(presets.length > 0 && presets.every(([, value]) => value > 1e-9 && value < 1e-5), true);
});

test('units: reads a number typed with its unit', () => {
  const read = (text, category) => {
    const result = parseQuantity(text, category);
    return result.error ? 'error' : `${result.number} ${result.unit}`;
  };
  assertEqual(read('20 cm', 'length'), '20 cm');
  assertEqual(read('20cm', 'length'), '20 cm');
  assertEqual(read('3 uC', 'charge'), '3 µC');
  assertEqual(read('3 μC', 'charge'), '3 µC');
  assertEqual(read('-1 e', 'charge'), '-1 e');
  assertEqual(read('2e6 N/C', 'efield'), '2000000 N/C');
  assertEqual(read('2×10^-6 C', 'charge'), '0.000002 C');
  assertEqual(read('3 kohm', 'resistance'), '3 kΩ');
  assertEqual(read('200 cm2', 'area'), '200 cm²');
  assertEqual(read('30 deg', 'angle'), '30 °');
  assertEqual(read('9 v', 'voltage'), '9 V');
});

test('units: a plain number keeps the unit from the menu, and a blank box is empty', () => {
  const result = parseQuantity('20', 'length');
  assertEqual(result.number, 20);
  assertEqual(result.unit, null);
  assertEqual(parseQuantity('   ', 'length'), null);
});

test('units: explains a unit from the wrong kind of quantity, or an unknown one', () => {
  assertEqual(parseQuantity('20 kg', 'length').error.includes('mass, not length'), true);
  assertEqual(parseQuantity('20 furlongs', 'length').error.includes('isn’t a unit the app knows for length'), true);
  assertEqual(Boolean(parseQuantity('abc', 'length').error), true);
});

test('unit conversions: lists the common prefixes with the right powers of ten', () => {
  const factorOf = (symbol) => METRIC_PREFIXES.find((prefix) => prefix.symbol === symbol)?.factor;
  assertEqual(factorOf('k'), 1e3);
  assertEqual(factorOf('M'), 1e6);
  assertEqual(factorOf('m'), 1e-3);
  assertEqual(factorOf('c'), 1e-2);
  assertEqual(factorOf('µ'), 1e-6);
  assertEqual(factorOf('n'), 1e-9);
});

test('unit conversions: every prefix agrees with how the solver converts units', () => {
  const disagreements = [];
  for (const units of Object.values(UNITS)) {
    const base = units.find(([, factor]) => factor === 1)?.[0];
    for (const [name, factor] of units) {
      const prefix = METRIC_PREFIXES.find((candidate) => name === candidate.symbol + base);
      // When the whole unit is squared or cubed, so is the prefix: 1 cm² = (10⁻² m)². In a unit
      // like µC/m³ the prefix belongs to the C only.
      const isWholeUnitPowered = !base.includes('/');
      const power = isWholeUnitPowered && base.endsWith('²') ? 2 : isWholeUnitPowered && base.endsWith('³') ? 3 : 1;
      if (prefix && Math.abs(prefix.factor ** power - factor) > factor * 1e-9) disagreements.push(name);
    }
  }
  assertEqual(disagreements.join(', '), '');
});

test('unit conversions: 20 cm is 0.2 m, and the page warns about squared units', () => {
  assertClose(toBaseUnit(20, 'c'), 0.2);
  const html = conversionsHtml();
  assertEqual(['kilo', 'mega', 'milli', 'centi', 'micro'].every((word) => html.includes(word)), true);
  assertEqual(html.includes('cm²'), true);
});

test('difficulty: plug-in is easy, rearranging is medium, two or more equations is hard', () => {
  const coulomb = (target, values) => difficultyOf(solve(electricFields, knownSI(values), target));
  assertEqual(coulomb('F', { Q: [3, 'µC'], q: [-5, 'µC'], r: [20, 'cm'] }), 'easy');
  assertEqual(coulomb('r', { Q: [4, 'µC'], q: [4, 'µC'], F: [9, 'N'] }), 'medium');
  const plates = { A: [200, 'cm²'], d: [1, 'mm'], kappa: [1, NO_UNIT], V: [12, 'V'] };
  assertEqual(difficultyOf(solve(capacitors, knownSI(plates, capacitors), 'Q')), 'hard');
});

test('practice by level: capacitors offer all three levels, and every problem is really at its level', () => {
  assertEqual(practiceLevels(capacitors).join(','), 'easy,medium,hard');
  const random = seededRandom(11);
  for (const level of ['easy', 'medium', 'hard']) {
    for (let i = 0; i < 15; i++) {
      const problem = makePracticeProblem(capacitors, random, level);
      const known = Object.fromEntries(
        Object.entries(problem.values).map(([key, [raw, unit]]) => [key, toSI(parseNumber(raw), capacitors.variables[key].category, unit)]),
      );
      const result = solve(capacitors, known, problem.asks);
      assertEqual(difficultyOf(result), level);
      assertClose(result.value, problem.answerSI);
    }
  }
});

test('practice by level: every offered level on every tab can actually make a problem', () => {
  const failures = [];
  for (const topic of equationTopics()) {
    const random = seededRandom(5);
    for (const level of practiceLevels(topic)) {
      if (!makePracticeProblem(topic, random, level)) failures.push(`${topic.id} ${level}`);
    }
  }
  assertEqual(failures.join(', '), '');
});

test('search ranks formulas whose name matches above ones that only mention the words', () => {
  const firstName = (query) => searchFormulas(query)[0].name.toLowerCase();
  assertEqual(firstName('sphere').includes('sphere'), true);
  assertEqual(firstName('solenoid').includes('solenoid'), true);
  assertEqual(firstName('energy').includes('energy'), true);
  assertEqual(firstName('ohms law'), "ohm's law");
});

test('practice: situations that had only one level now offer at least two', () => {
  const levelsFor = (tab, id) => practiceLevels(tab.cases.find((candidate) => candidate.id === id)).join(',');
  assertEqual(levelsFor(circuits, 'circuits-wire'), 'easy,medium,hard');
  assertEqual(levelsFor(electricPotential, 'potential-moving'), 'easy,medium,hard');
  assertEqual(levelsFor(gaussLaw, 'gauss-power-outside'), 'easy,medium,hard');
  assertEqual(levelsFor(gaussLaw, 'gauss-shell-inside'), 'easy,medium');
});

test('study: every topic tab can be studied, each with at least one formula', () => {
  const groups = formulaGroups();
  const all = visibleStudyGroups(groups, { selected: TOPICS.map((tab) => tab.id), needsWork: [], filter: 'all' });
  assertEqual(all.map(({ tab }) => tab.id).join(','), TOPICS.map((tab) => tab.id).join(','));
  assertEqual(all.every(({ entries }) => entries.length > 0), true);
});

test('study: shows only the selected topics, and "needs work" narrows to the marked ones', () => {
  const groups = formulaGroups();
  const choices = { selected: ['gauss', 'capacitors', 'ampere'], needsWork: ['ampere'], filter: 'all' };
  assertEqual(visibleStudyGroups(groups, choices).map(({ tab }) => tab.id).join(','), 'capacitors,gauss,ampere');
  assertEqual(visibleStudyGroups(groups, { ...choices, filter: 'needs-work' }).map(({ tab }) => tab.id).join(','), 'ampere');
  assertEqual(visibleStudyGroups(groups, { ...choices, selected: [] }).length, 0);
});

test('quiz: 5 questions, all from the chosen topics, each at the chosen level', () => {
  const random = seededRandom(21);
  const quiz = makeQuiz(['gauss', 'capacitors'], 'hard', 5, random);
  assertEqual(quiz.length, 5);
  assertEqual(quiz.every((question) => ['gauss', 'capacitors'].includes(question.tabId)), true);
  for (const { topic, problem } of quiz) {
    const known = Object.fromEntries(
      Object.entries(problem.values).map(([key, [raw, unit]]) => [key, toSI(parseNumber(raw), topic.variables[key].category, unit)]),
    );
    assertEqual(difficultyOf(solve(topic, known, problem.asks)), 'hard');
  }
});

test('quiz: "any" mixes levels, and a level a case lacks is drawn from the other cases', () => {
  const random = seededRandom(4);
  assertEqual(makeQuiz(['electric', 'circuits', 'ampere'], 'any', 5, random).length, 5);
  assertEqual(makeQuiz(['electric'], 'any', 20, random).every((question) => ['electric-point', 'superposition'].includes(question.caseId)), true);
  // Point charges have no Hard problems, so a Hard Electric fields quiz is all Several charges.
  assertEqual(makeQuiz(['electric'], 'hard', 5, random).every((question) => question.caseId === 'superposition'), true);
});

test('quiz: every advanced (Griffiths) case gives questions at each level it offers, and each one solves', () => {
  const random = seededRandom(9);
  const advancedTabs = TOPICS.filter((tab) => tab.level === 'advanced');
  assertEqual(advancedTabs.map((tab) => tab.id).join(','), 'images,dipoles,polarization');
  for (const tab of advancedTabs) {
    for (const situation of tab.cases) {
      const levels = practiceLevels(situation);
      if (!levels.length) throw new Error(`${situation.id} offers no quiz levels`);
      for (const level of levels) {
        const fromThisCase = makeQuiz([tab.id], level, 20, random).filter((question) => question.caseId === situation.id);
        if (!fromThisCase.length) throw new Error(`${situation.id} gave no ${level} question in 20 tries`);
        for (const { topic, problem } of fromThisCase) {
          const known = Object.fromEntries(
            Object.entries(problem.values).map(([key, [raw, unit]]) => [key, toSI(parseNumber(raw), topic.variables[key].category, unit)]),
          );
          const result = solve(topic, known, problem.asks);
          if (!Number.isFinite(result.value)) throw new Error(`${situation.id} ${level}: ${result.error ?? 'no answer'}`);
        }
      }
    }
  }
});

test('quiz: a quiz from the intro topics alone never asks about an advanced topic', () => {
  const introIds = TOPICS.filter((tab) => tab.level !== 'advanced').map((tab) => tab.id);
  const quiz = makeQuiz(introIds, 'any', 20, seededRandom(12));
  assertEqual(quiz.length, 20);
  assertEqual(quiz.some((question) => ['images', 'dipoles', 'polarization'].includes(question.tabId)), false);
});

test('quiz length: the mixed quiz and the review give each choice of 5, 10, 15 or 20 questions', () => {
  const random = seededRandom(9);
  assertEqual(QUIZ_LENGTHS.join(), '5,10,15,20');
  for (const count of QUIZ_LENGTHS) {
    assertEqual(makeQuiz(['electric', 'circuits', 'gauss'], 'any', count, random).length, count);
    assertEqual(makeReviewQuiz({}, ['electric', 'potential'], count, random).length, count);
  }
});

test('quiz: Series & parallel and Several charges problems come up at every level, and each can be shown, hinted and checked', () => {
  const random = seededRandom(11);
  for (const level of ['easy', 'medium', 'hard']) {
    for (const [tabId, caseId] of [['circuits', 'circuits-combo'], ['capacitors', 'capacitors-combo'], ['electric', 'superposition']]) {
      const questions = makeQuiz([tabId], level, 60, random).filter((question) => question.caseId === caseId);
      assertEqual(questions.length > 0, true);
      const question = questions[0];
      assertEqual(question.problem.level, level);
      const parts = questionParts(question);
      assertEqual(parts.text.length > 20 && parts.symbol.length > 0 && parts.hint().startsWith('<p class="practice-hint"><b>Hint:</b>'), true);
      // The right answer, in the answer's own unit, checks as correct.
      const right = fromSI(question.problem.answerSI, parts.category, question.problem.answerUnit);
      assertEqual(checkAnswer(String(right), question.problem.answerUnit, question.problem, parts.category, parts.solving).verdict, 'correct');
    }
  }
});

test('speed check: a slow electron (200 V) gets no caution', () => {
  const topic = potentialCase('moving');
  const result = solve(topic, knownSI({ q: [-1, 'e'], dV: [200, 'V'], m: [1, 'mₑ'] }, topic), 'v');
  assertClose(result.value, 8.3866e6);
  assertEqual(result.note, null);
});

test('speed check: an electron through 200 kV gets a caution with its relativistic speed (about 0.69 c)', () => {
  const topic = potentialCase('moving');
  const result = solve(topic, knownSI({ q: [-1, 'e'], dV: [200, 'kV'], m: [1, 'mₑ'] }, topic), 'v');
  assertEqual(result.note.includes('light'), true);
  assertEqual(result.note.includes('0.695'), true);
});

test('speed check: faster than light is refused, from energy or from a magnetic force', () => {
  const topic = potentialCase('moving');
  const fromEnergy = solve(topic, knownSI({ q: [-1, 'e'], dV: [300, 'kV'], m: [1, 'mₑ'] }, topic), 'v');
  assertEqual(fromEnergy.error.includes('times the speed of light'), true);
  const fromForce = solve(magneticForce, knownSI({ F: [1, 'N'], q: [1, 'e'], B: [1, 'T'], th: [90, '°'] }, magneticForce), 'v');
  assertEqual(fromForce.error.includes('faster than light'), true);
});

test('speed check: Moving through ΔV still offers all three practice levels', () => {
  assertEqual(practiceLevels(potentialCase('moving')).join(','), 'easy,medium,hard');
});

const faradayCase = (id) => faradayLaw.cases.find((candidate) => candidate.id === `faraday-${id}`);

test('Faraday: 200 turns, 100 cm², field up 0.5 T in 0.1 s gives ε = 10 V, finding ΔΦ first', () => {
  const topic = faradayCase('flux');
  const values = { N: [200, 'turns'], A: [100, 'cm²'], dB: [0.5, 'T'], th: [0, '°'], dt: [0.1, 's'] };
  const result = solve(topic, knownSI(values, topic), 'emf');
  assertEqual(result.steps.map((step) => step.target).join(','), 'dPhi,emf');
  assertClose(result.value, 10);
  assertEqual(result.note.includes('Lenz'), true);
});

test('Faraday: 50 turns, 2 mWb change in 20 ms gives 5 V', () => {
  const topic = faradayCase('flux');
  const result = solve(topic, knownSI({ N: [50, 'turns'], dPhi: [2, 'mWb'], dt: [20, 'ms'] }, topic), 'emf');
  assertClose(result.value, 5);
});

test('motional emf: a 50 cm rod at 3 m/s in 0.4 T gives 0.6 V, driving 0.3 A through 2 Ω', () => {
  const topic = faradayCase('rod');
  assertClose(solve(topic, knownSI({ B: [0.4, 'T'], L: [50, 'cm'], v: [3, 'm/s'] }, topic), 'emf').value, 0.6);
  const current = solve(topic, knownSI({ B: [0.4, 'T'], L: [50, 'cm'], v: [3, 'm/s'], R: [2, 'Ω'] }, topic), 'I');
  assertEqual(current.steps.length, 2);
  assertClose(current.value, 0.3);
});

test('motional emf: a rod speed faster than light is refused', () => {
  const topic = faradayCase('rod');
  const result = solve(topic, knownSI({ emf: [1, 'kV'], B: [1, 'µT'], L: [1, 'cm'] }, topic), 'v');
  assertEqual(result.error.includes('faster than light'), true);
});

// From the 2026-11-11 breaker run: bad inputs must be refused, not turned into confident answers.

test('breaker: a negative plate area is refused instead of giving a negative capacitance', () => {
  const result = solve(capacitors, knownSI({ A: [-0.01, 'm²'], d: [1, 'mm'] }, capacitors), 'C0');
  assertEqual(result.steps, undefined);
  assertEqual(result.error.includes('Plate area can’t be negative'), true);
});

test('breaker: values that give a negative distance are refused, naming the distance', () => {
  const topic = ampereCase('wire-outside');
  const result = solve(topic, knownSI({ I: [-10, 'A'], B: [20, 'µT'] }, topic), 'r');
  assertEqual(result.steps, undefined);
  assertEqual(result.error.includes('negative distance'), true);
});

test('breaker: a point below the loop (negative z) still solves', () => {
  const topic = biotSavartCase('loop-axis');
  const above = solve(topic, knownSI({ I: [2, 'A'], R: [5, 'cm'], z: [5, 'cm'] }, topic), 'B');
  const below = solve(topic, knownSI({ I: [2, 'A'], R: [5, 'cm'], z: [-5, 'cm'] }, topic), 'B');
  assertClose(below.value, above.value);
});

test('breaker: numbers written the way the app shows them (3×10⁶, 2×10⁻⁶) can be typed back in', () => {
  assertEqual(parseNumber('3×10⁶'), 3e6);
  assertEqual(parseNumber('2×10⁻⁶'), 2e-6);
  const parsed = parseQuantity('−1.771×10⁻¹⁰ F', 'capacitance');
  assertClose(parsed.number, -1.771e-10);
  assertEqual(parsed.unit, 'F');
});

test('breaker: numbers beyond 10^±308 are refused with a message about the power of ten', () => {
  assertEqual(parseQuantity('3e400', 'length').error.includes('power of ten'), true);
  assertEqual(parseQuantity('1e-400', 'length').error.includes('power of ten'), true);
  assertEqual(Number.isNaN(parseNumber('3e400')), true);
});

test('breaker: an answer too big to compute is not blamed on dividing by zero', () => {
  const result = solve(electricFields, { Q: 1e300, r: 1e-10 }, 'E');
  assertEqual(result.error.includes('divides by zero'), false);
  assertEqual(result.error.includes('power of ten'), true);
});

test('search: "energy stored in a capacitor" finds ½CV² first, not only the charge version', () => {
  assertEqual(searchFormulas('energy stored in a capacitor')[0].name, 'the capacitor energy formula');
});

test('usage log: off claude.ai, logging an event does nothing and never throws', () => {
  for (let i = 0; i < 400; i += 1) logEvent('test', { i });
});

test('review: an angle from sin⁻¹ notes that 180° − θ gives the same force', () => {
  const result = solve(magneticForce, { F: 0.5, q: 1, v: 1, B: 1 }, 'th');
  assertClose((result.value * 180) / Math.PI, 30);
  assertEqual(result.note.includes('150°'), true);
});

test('review: opposite signs of Q and E inside a sphere get "negative radius", not "the point is outside"', () => {
  const result = solve(gaussCase('solid-inside'), { Q: 1e-6, r: 0.05, E: -1e5 }, 'R');
  assertEqual(result.steps, undefined);
  assertEqual(result.error.includes('negative sphere radius'), true);
});

test('review: E = 0 inside a shell says it needs an empty hollow, on the tab and the formula sheet', () => {
  assertEqual(solve(gaussCase('shell-inside'), { Q: 1e-6, R: 0.1, r: 0.05 }, 'E').note.includes('no charge in the hollow'), true);
  assertEqual(WHEN_TO_USE["Gauss's law inside a shell"].includes('no charge inside'), true);
});

test('review: the Faraday blurb says a turning or resizing coil is not solved here', () => {
  assertEqual(faradayCase('flux').blurb.includes('turning or resizing coil isn’t solved here'), true);
});

// Round trips: for every sample, solve for each blank quantity, then hide each original input,
// give the answer instead, and solve back for that input. Getting the starting value back checks
// every rearranged equation against its forward form, without a hand-worked answer.
function roundTripFailures() {
  const failures = [];
  let checks = 0;
  for (const topic of TOPICS.flatMap((tab) => tab.cases ?? [tab]).filter((candidate) => candidate.equations)) {
    for (const example of topic.examples) {
      const given = {};
      for (const [key, [raw, unit]] of Object.entries(example.values)) given[key] = toSI(parseNumber(raw), topic.variables[key].category, unit);
      for (const target of Object.keys(topic.variables).filter((key) => !(key in given))) {
        const forward = solve(topic, given, target);
        if (!forward.steps) continue;
        for (const [key, original] of Object.entries(given)) {
          if (original === 0) continue;
          const known = { ...given, [target]: forward.value };
          delete known[key];
          const back = solve(topic, known, key);
          if (!back.steps) continue;
          checks += 1;
          if (Math.abs(back.value - original) > Math.abs(original) * 1e-6) {
            failures.push(`${topic.id} “${example.title}”: ${target} → back to ${key} gave ${back.value}, expected ${original}`);
          }
        }
      }
    }
  }
  return { failures, checks };
}

test('round trips: every sample solved forward and back returns its starting values', () => {
  const { failures, checks } = roundTripFailures();
  if (checks < 100) throw new Error(`only ${checks} round trips ran; samples may have stopped solving`);
  if (failures.length) throw new Error(`${failures.length} of ${checks} failed, first: ${failures[0]}`);
});

// From the 2026-11-11 physics review: confident answers or reasons that would mislead a student.

test('review: a 1 MeV electron is a relativity problem, not a unit typo, and the real speed is given', () => {
  const topic = potentialCase('moving');
  const result = solve(topic, { K: 1.602e-13, m: 9.109e-31 }, 'v');
  assertEqual(result.steps, undefined);
  assertEqual(result.error.includes('½mv²'), true);
  assertEqual(result.error.includes('0.94'), true);
});

test('review: a decreasing flux gives a positive emf size, described as an average', () => {
  const result = solve(faradayCase('flux'), { N: 10, dPhi: -0.002, dt: 0.01 }, 'emf');
  assertClose(result.value, 2);
  assertEqual(result.note.includes('average'), true);
});

test('review: the infinite plane says it is a non-conducting sheet, and how a conductor differs', () => {
  assertEqual(gaussCase('plane').title.includes('non-conducting'), true);
  assertEqual(WHEN_TO_USE["Gauss's law for an infinite plane"].includes('conduct'), true);
  const note = solve(gaussCase('plane'), { sigma: 3e-6 }, 'E').note;
  assertEqual(note.includes('σ / ε₀'), true);
});

test('review: at θ = 90° no flux goes through the coil, so ΔB is refused instead of huge', () => {
  const result = solve(faradayCase('flux'), { dPhi: 0.01, A: 0.01, th: Math.PI / 2 }, 'dB');
  assertEqual(result.steps, undefined);
  assertEqual(result.error.includes('cos θ = 0'), true);
});

test('review: at θ = 180° the magnetic force is exactly 0, and the charge cannot be found from it', () => {
  assertEqual(solve(magneticForce, { q: 1e-6, v: 100, B: 1, th: Math.PI }, 'F').value, 0);
  const result = solve(magneticForce, { F: 1e-3, v: 100, B: 1, th: Math.PI }, 'q');
  assertEqual(result.steps, undefined);
  assertEqual(result.error.includes('sin θ = 0'), true);
});

const ringOnAxis = () => chargeIntegrals.cases.find((candidate) => candidate.id === 'integral-ring-axis');

test('ring on its axis: R = 5 cm, Q = 2 nC, z = 5 cm gives about 2.54×10³ N/C', () => {
  const topic = ringOnAxis();
  const result = solve(topic, knownSI({ R: [5, 'cm'], Q: [2, 'nC'], z: [5, 'cm'] }, topic), 'E');
  assertClose(result.value, 2542.1);
});

test('ring on its axis: E is 0 at the center and like a point charge far away', () => {
  const topic = ringOnAxis();
  assertEqual(solve(topic, { R: 0.05, Q: 2e-9, z: 0 }, 'E').value, 0);
  const far = solve(topic, { R: 0.05, Q: 2e-9, z: 50 }, 'E').value;
  assertClose(far, (8.9875e9 * 2e-9) / 50 ** 2);
});

test('ring on its axis: from λ it finds Q = 2πRλ first, then E', () => {
  const topic = ringOnAxis();
  const result = solve(topic, knownSI({ lambda: [10, 'nC/m'], R: [5, 'cm'], z: [12, 'cm'] }, topic), 'E');
  assertClose(result.value, 1542.2);
  assertEqual(result.steps.map((step) => step.target).join(','), 'Q,E');
});

test('ring on its axis: finding Q from E gives back the charge, and z = 0 is refused', () => {
  const topic = ringOnAxis();
  assertClose(solve(topic, { R: 0.05, E: 2542.1, z: 0.05 }, 'Q').value, 2e-9);
  const center = solve(topic, { R: 0.05, E: 100, z: 0 }, 'Q');
  assertEqual(center.steps, undefined);
  assertEqual(center.error.includes('center'), true);
});

test('ring on its axis: an Electricity tab whose setup builds the integral step by step', () => {
  assertEqual(TOPICS.includes(chargeIntegrals), true);
  assertEqual(chargeIntegrals.branch, 'electricity');
  const steps = ringOnAxis().setup.steps.map(([form]) => form).join(' ');
  assertEqual(steps.includes('d<i>q</i>'), true);
  assertEqual(steps.includes('∫'), true);
  assertEqual(Boolean(SKETCHES[ringOnAxis().setup.sketch]), true);
});

const diskOnAxis = () => chargeIntegrals.cases.find((candidate) => candidate.id === 'integral-disk-axis');
const EPS0 = 8.8541878e-12;

test('disk on its axis: R = 10 cm, Q = 5 nC, z = 5 cm finds σ first, then E ≈ 4.97×10³ N/C', () => {
  const topic = diskOnAxis();
  const result = solve(topic, knownSI({ R: [10, 'cm'], Q: [5, 'nC'], z: [5, 'cm'] }, topic), 'E');
  assertClose(result.value, 4968.2);
  assertEqual(result.steps.map((step) => step.target).join(','), 'sigma,E');
});

test('disk on its axis: a huge disk acts like an infinite plane, and far away like a point charge', () => {
  const topic = diskOnAxis();
  assertClose(solve(topic, { sigma: 3e-6, R: 1e4, z: 0.01 }, 'E').value, 3e-6 / (2 * EPS0));
  const sigma = 1e-9 / (Math.PI * 0.01 ** 2);
  assertClose(solve(topic, { sigma, R: 0.01, z: 1000 }, 'E').value, (8.9875e9 * 1e-9) / 1000 ** 2);
});

test('disk on its axis: solving for z or R gives back the distance', () => {
  const topic = diskOnAxis();
  const sigma = 5e-9 / (Math.PI * 0.1 ** 2);
  assertClose(solve(topic, { sigma, R: 0.1, E: 4968.2 }, 'z').value, 0.05);
  assertClose(solve(topic, { sigma, z: 0.05, E: 4968.2 }, 'R').value, 0.1);
});

test('disk on its axis: a field stronger than σ/2ε₀ is refused, since no point on the axis has it', () => {
  const result = solve(diskOnAxis(), { sigma: 1e-9, R: 0.1, E: 1000 }, 'z');
  assertEqual(result.steps, undefined);
  assertEqual(result.error.includes('σ / 2ε₀'), true);
});

test('disk on its axis: the setup slices the disk into rings and has its own sketch', () => {
  const steps = diskOnAxis().setup.steps.map(([form]) => form).join(' ');
  assertEqual(steps.includes('2·{pi}·<i>s</i>'), true);
  assertEqual(Boolean(SKETCHES[diskOnAxis().setup.sketch]), true);
});

const rodCase = (region) => chargeIntegrals.cases.find((candidate) => candidate.shape === 'rod' && candidate.region === region);

test('rod, beside its middle: L = 20 cm, Q = 4 nC, d = 5 cm gives about 6.43×10³ N/C', () => {
  const topic = rodCase('middle');
  assertClose(solve(topic, knownSI({ L: [20, 'cm'], Q: [4, 'nC'], d: [5, 'cm'] }, topic), 'E').value, 6431.1);
});

test('rod, beside its middle: a very long rod matches the infinite line 2kλ / d, and far away a point charge', () => {
  const topic = rodCase('middle');
  assertClose(solve(topic, { lambda: 5e-9, L: 1e5, d: 0.1 }, 'E').value, (2 * 8.9875e9 * 5e-9) / 0.1);
  assertClose(solve(topic, { Q: 1e-9, L: 0.01, d: 100 }, 'E').value, (8.9875e9 * 1e-9) / 100 ** 2);
});

test('rod, beside its middle: solving for d or L gives back the distance', () => {
  const topic = rodCase('middle');
  assertClose(solve(topic, { Q: 4e-9, L: 0.2, E: 6431.1 }, 'd').value, 0.05);
  assertClose(solve(topic, { Q: 4e-9, d: 0.05, E: 6431.1 }, 'L').value, 0.2);
});

test('rod, past one end: L = 20 cm, Q = 4 nC, d = 5 cm gives kQ / d(d + L) ≈ 2.88×10³ N/C', () => {
  const topic = rodCase('end');
  assertClose(solve(topic, knownSI({ L: [20, 'cm'], Q: [4, 'nC'], d: [5, 'cm'] }, topic), 'E').value, 2876.0);
});

test('rod, past one end: solving for d or L gives back the distance, and an impossible L is refused', () => {
  const topic = rodCase('end');
  assertClose(solve(topic, { Q: 4e-9, L: 0.2, E: 2876.0 }, 'd').value, 0.05);
  assertClose(solve(topic, { Q: 4e-9, d: 0.05, E: 2876.0 }, 'L').value, 0.2);
  const tooWeak = solve(topic, { Q: 4e-9, d: 0.05, E: 1e6 }, 'L');
  assertEqual(tooWeak.steps, undefined);
  assertEqual(tooWeak.error.includes('point charge'), true);
});

test('rod: from λ it finds Q = λL first, and each point has its own setup and sketch', () => {
  const topic = rodCase('end');
  const result = solve(topic, knownSI({ lambda: [20, 'nC/m'], L: [20, 'cm'], d: [5, 'cm'] }, topic), 'E');
  assertEqual(result.steps.map((step) => step.target).join(','), 'Q,E');
  assertEqual(chargeIntegrals.regions.map((region) => region.id).join(','), 'middle,end,any');
  for (const region of ['middle', 'end', 'any']) {
    assertEqual(rodCase(region).setup.steps.map(([form]) => form).join(' ').includes('∫'), true);
    assertEqual(Boolean(SKETCHES[rodCase(region).setup.sketch]), true);
  }
});

const caseById = (tabId, caseId) => TOPICS.find((tab) => tab.id === tabId)?.cases?.find((candidate) => candidate.id === caseId);

test('Gauss or integral: each related link opens a real case', () => {
  const links = TOPICS.flatMap((tab) => tab.cases ?? []).filter((topic) => topic.related?.link);
  assertEqual(links.length >= 4, true);
  for (const topic of links) assertEqual(Boolean(caseById(topic.related.link.tabId, topic.related.link.caseId)), true);
});

test('Gauss or integral: the rod and line point to each other, and so do the disk and plane', () => {
  const linkOf = (tabId, caseId) => caseById(tabId, caseId).related.link.caseId;
  assertEqual(linkOf('charge-integrals', 'integral-rod-middle'), 'gauss-line');
  assertEqual(linkOf('gauss', 'gauss-line'), 'integral-rod-middle');
  assertEqual(linkOf('charge-integrals', 'integral-disk-axis'), 'gauss-plane');
  assertEqual(linkOf('gauss', 'gauss-plane'), 'integral-disk-axis');
});

test('recent problems: newest first, a repeat moves up instead of doubling, and the list is capped', () => {
  const problem = (r) => ({ tabId: 'electric', caseId: 'electric-point', title: 'Electric fields', values: { Q: ['2', 'nC'], r: [r, 'cm'] }, target: 'E', targetUnit: 'N/C', direction: {}, summary: `find E from r = ${r} cm`, answer: '' });
  let list = addRecent([], problem('50'));
  list = addRecent(list, problem('25'));
  assertEqual(list.map((entry) => entry.values.r[0]).join(','), '25,50');
  list = addRecent(list, problem('50'));
  assertEqual(list.map((entry) => entry.values.r[0]).join(','), '50,25');
  for (let r = 1; r <= 20; r += 1) list = addRecent(list, problem(String(r)));
  assertEqual(list.length, MAX_RECENT);
  assertEqual(list[0].values.r[0], '20');
  // Typed text is shown as text, never as HTML.
  assertEqual(recentListHtml([{ ...problem('<b>5</b>'), summary: '<b>5</b>' }]).includes('<b>5</b>'), false);
});

test('easy-to-mix-up tabs link to each other', () => {
  const linkOf = (tabId, caseId) => caseById(tabId, caseId).related?.link?.caseId;
  const pairs = [
    [['electric', 'electric-point'], ['gauss', 'gauss-solid-outside']],
    [['ampere', 'ampere-wire-outside'], ['biot-savart', 'biot-savart-finite-wire']],
    [['ampere', 'ampere-solenoid'], ['biot-savart', 'biot-savart-loop-axis']],
    [['faraday', 'faraday-flux'], ['faraday', 'faraday-rod']],
  ];
  for (const [[tabA, caseA], [tabB, caseB]] of pairs) {
    assertEqual(`${caseA} → ${linkOf(tabA, caseA)}`, `${caseA} → ${caseB}`);
    assertEqual(`${caseB} → ${linkOf(tabB, caseB)}`, `${caseB} → ${caseA}`);
  }
  // One-way links: a shell from outside and the potential both send you to the point charge.
  assertEqual(linkOf('gauss', 'gauss-shell-outside'), 'electric-point');
  assertEqual(linkOf('potential', 'potential-charges'), 'electric-point');
});

test('Gauss or integral: the ring and the rod past its end say why Gauss’s law can’t help', () => {
  for (const id of ['integral-ring-axis', 'integral-rod-end']) {
    const related = caseById('charge-integrals', id).related;
    assertEqual(related.text.includes('Gauss'), true);
    assertEqual(related.link, undefined);
  }
});

test('Gauss or integral: a big disk close up matches the infinite plane', () => {
  const disk = solve(caseById('charge-integrals', 'integral-disk-axis'), { sigma: 2e-6, R: 5, z: 0.001 }, 'E').value;
  const plane = solve(caseById('gauss', 'gauss-plane'), { sigma: 2e-6 }, 'E').value;
  assertEqual(Math.abs(disk - plane) / plane < 0.001, true);
});

const electricTab = () => TOPICS.find((tab) => tab.id === 'electric');

test('Superposition lives inside Electric fields as "Several charges", not as its own tab', () => {
  assertEqual(TOPICS.some((tab) => tab.id === 'superposition'), false);
  assertEqual(electricTab().cases.map((topic) => topic.id).join(','), 'electric-point,superposition');
  assertEqual(electricTab().shapes.map((shape) => shape.label).join(','), 'One or two charges,Several charges');
  assertEqual(TOPICS.filter((tab) => tab.branch === 'electricity').length, 9);
});

test('the formula sheet lists superposition under Electric fields, opening the Several charges case', () => {
  const group = formulaGroups().find(({ tab }) => tab.id === 'electric');
  const entry = group.entries.find((candidate) => candidate.name === 'superposition of point charges');
  assertEqual(entry.caseId, 'superposition');
  assertEqual(entry.where, 'Several charges');
  assertEqual(group.entries.find((candidate) => candidate.name === "Coulomb's law").caseId, 'electric-point');
});

const superpositionCase = () => electricTab().cases.find((topic) => topic.id === 'superposition');

test('Several charges samples say which quantity to Find, like every other case', () => {
  assertEqual(superpositionCase().examples.map((example) => example.asks).join(','), 'E,E,F');
});

test('Several charges: finding the force asks for the charge at P, finding the field does not', () => {
  const known = { charges: true, point: true, pointCharge: false };
  assertEqual(missingForSuperposition('F', known).join(','), 'the charge at P');
  assertEqual(missingForSuperposition('E', known).length, 0);
  assertEqual(missingForSuperposition('F', { charges: false, point: false, pointCharge: true }).join(' | '), 'at least one charge with its x and y position | the position of P');
});

test('Enter: with Q and r typed, the only thing that can be found is E', () => {
  const point = caseById('electric', 'electric-point');
  assertEqual(findableTargets(point, { Q: 2e-6, r: 0.1 }).join(','), 'E');
});

test('Enter: with Q, q and r typed, both F and E can be found, so Enter has to ask', () => {
  const point = caseById('electric', 'electric-point');
  assertEqual(findableTargets(point, { Q: 2e-6, q: 1e-6, r: 0.1 }).join(','), 'F,E');
  assertEqual(findableTargets(point, { Q: 2e-6 }).length, 0);
});

test('Enter on Several charges: E alone without a charge at P, both E and F with one', () => {
  assertEqual(findableForSuperposition({ charges: true, point: true, pointCharge: false }).join(','), 'E');
  assertEqual(findableForSuperposition({ charges: true, point: true, pointCharge: true }).join(','), 'E,F');
  assertEqual(findableForSuperposition({ charges: true, point: false, pointCharge: true }).length, 0);
});

const savedExample = () => ({
  tab: 'gauss',
  cases: { gauss: 'gauss-plane', electric: 'superposition' },
  regions: { gauss: 'inside' },
  branchTabs: { electricity: 'gauss', magnetism: 'ampere' },
  tabs: {
    electric: { topicId: 'electric-point', target: 'E', exampleIndex: null, values: { Q: { raw: '2', unit: 'µC' }, r: { raw: '10 cm', unit: 'cm' } } },
  },
  several: {
    positionUnit: 'cm',
    charges: [{ value: '5', unit: 'nC', x: '-1', y: '0' }, { value: '-5', unit: 'nC', x: '1', y: '0' }],
    point: { x: '0', y: '3' },
    pointCharge: { value: '', unit: 'nC' },
    exampleIndex: 1,
    target: 'E',
  },
  resistors: {
    mode: 'mixed',
    connection: 'R1 ∥ R2',
    parts: [{ value: '2', unit: 'Ω' }, { value: '3', unit: 'kΩ' }],
    battery: { value: '6', unit: 'V' },
    exampleIndex: null,
    target: 'each',
  },
  capacitors: {
    mode: 'series',
    connection: '',
    parts: [{ value: '2', unit: 'µF' }, { value: '3', unit: 'nF' }],
    battery: { value: '6', unit: 'V' },
    exampleIndex: 2,
    target: 'Ceq',
  },
});

test('saved inputs come back exactly as they were after a refresh', () => {
  const saved = savedExample();
  const restored = unpackInputs(JSON.parse(JSON.stringify(packInputs(saved))));
  assertEqual(JSON.stringify(restored), JSON.stringify(saved));
});

test('a broken or missing save starts the app fresh instead of crashing', () => {
  for (const junk of [null, 'oops', 42, [], { tab: 'nope', tabs: 'x', several: { charges: 'x' } }]) {
    const restored = unpackInputs(junk);
    assertEqual(restored.tab, null);
    assertEqual(Object.keys(restored.tabs).length, 0);
    assertEqual(restored.several, null);
    assertEqual(restored.resistors, null);
    assertEqual(restored.capacitors, null);
  }
});

test('a save is checked piece by piece: unknown tabs, cases, units and targets are dropped', () => {
  const saved = savedExample();
  saved.cases.gauss = 'gauss-donut';
  saved.tabs.made_up = { topicId: 'x', target: null, exampleIndex: null, values: {} };
  saved.tabs.electric.target = 'zzz';
  saved.tabs.electric.values.Q.unit = 'furlongs';
  saved.tabs.electric.values.notAVariable = { raw: '1', unit: 'm' };
  saved.several.charges = Array.from({ length: 9 }, () => ({ value: '1', unit: 'µC', x: '0', y: '0' }));
  const restored = unpackInputs(saved);
  assertEqual('gauss' in restored.cases, false);
  assertEqual('made_up' in restored.tabs, false);
  assertEqual(restored.tabs.electric.target, null);
  assertEqual(restored.tabs.electric.values.Q.unit, 'C');
  assertEqual(restored.tabs.electric.values.Q.raw, '2');
  assertEqual('notAVariable' in restored.tabs.electric.values, false);
  assertEqual(restored.several.charges.length, 6);
});

test('a saved Series & parallel screen is checked too: unknown modes, units and targets are dropped', () => {
  const saved = savedExample();
  saved.resistors = { mode: 'sideways', parts: [{ value: '2', unit: 'parsec' }], battery: { value: '6', unit: 'V' }, exampleIndex: 99, target: 'zzz' };
  const restored = unpackInputs(saved).resistors;
  assertEqual(`${restored.mode} ${restored.parts[0].unit} ${restored.exampleIndex} ${restored.target}`, 'series Ω null null');
  saved.capacitors.target = 'Req'; // a resistor target isn't a capacitor target
  assertEqual(unpackInputs(saved).capacitors.target, null);
});


const stepPrompt = (question) =>
  buildStepPrompt({ topicTitle: 'Electric force and fields', givens: ['Source charge Q = 2 C', 'Distance between them r = 10 m'], solutionText: 'E = kQ/r² = 1.798×10⁸ N/C', stepText: 'Plug in the SI values: E = (8.988×10⁹)(2)/(0.1)²', stepNumber: 3, question });

test('Ask about this step: the prompt carries the step, the question and the whole solution', () => {
  const prompt = stepPrompt('Why is r squared?');
  assertEqual(prompt.includes('Plug in the SI values: E = (8.988×10⁹)(2)/(0.1)²'), true);
  assertEqual(prompt.includes('Why is r squared?'), true);
  assertEqual(prompt.includes('1.798×10⁸ N/C'), true);
  assertEqual(prompt.includes('step 3'), true);
});

test('Ask about this step: the prompt lists what the student typed, with units, so Claude knows 10 m from 10 cm', () => {
  assertEqual(stepPrompt('Why?').includes('Distance between them r = 10 m'), true);
});

test('Ask about this step: Claude is told to stay on this step, and a blank question asks for an explanation', () => {
  assertEqual(stepPrompt('Why?').includes('only help with this step'), true);
  assertEqual(stepPrompt('   ').includes('Explain this step'), true);
  assertEqual(stepPrompt('x'.repeat(2000)).includes('x'.repeat(301)), false);
});

test('Ask about this step: a refusal to allow Claude hides the feature; a rate limit only asks to wait', () => {
  assertEqual(askErrorMessage('not_granted').hide, true);
  assertEqual(askErrorMessage('rate_limited').hide, false);
  assertEqual(askErrorMessage('rate_limited').message.includes('Wait'), true);
  assertEqual(askErrorMessage('something_new').message.includes('try again'), true);
});

const givenTexts = (example) => {
  const found = findGivens(example);
  return found.givens.map(({ start, end, keys }) => `${keys.join('+')}:${example.text.slice(start, end)}`).join(' | ');
};

test('Highlight givens: each value is found in the words with its unit, and the question is marked', () => {
  const example = caseById('electric', 'electric-point').examples[0];
  assertEqual(givenTexts(example), 'Q:+3 µC | q:−5 µC | r:20 cm');
  const { question } = findGivens(example);
  assertEqual(example.text.slice(question.start, question.end), 'What force does each feel?');
});

test('Highlight givens: one phrase that gives two values is tagged with both', () => {
  const example = caseById('electric', 'electric-point').examples[3];
  assertEqual(givenTexts(example).startsWith('Q+q:+4 µC'), true);
});

test('Highlight givens: values that are only in the words ("a proton") are listed as hidden givens', () => {
  const example = caseById('potential', 'potential-moving').examples.find((candidate) => candidate.title === 'Proton accelerated');
  const { hidden } = findGivens(example);
  assertEqual(hidden.join(','), 'q,m');
  assertEqual(givenTexts(example), 'dV:−1000 V');
});

test('Highlight givens: a value stored as 2e6 is found where the problem writes 2×10^6', () => {
  const proton = { text: 'A proton (q = 1 e) moves at 2×10^6 m/s at 90° to a 0.5 T field. What force acts on it?', values: { q: ['1', 'e'], v: ['2e6', 'm/s'] } };
  assertEqual(givenTexts(proton), 'q:1 e | v:2×10^6 m/s');
});

test('Highlight givens: across every sample problem, nearly every written value is found', () => {
  let total = 0;
  let found = 0;
  for (const tab of TOPICS) {
    for (const topic of tab.cases ?? [tab]) {
      for (const example of topic.examples ?? []) {
        if (!example.values) continue;
        const result = findGivens(example);
        total += Object.keys(example.values).length;
        found += Object.keys(example.values).length - result.hidden.length;
        for (const { start, end } of result.givens) assertEqual(start < end && end <= example.text.length, true);
      }
    }
  }
  assertEqual(found / total > 0.85, true);
});

const near = (actual, expected) => Math.abs(actual - expected) < 1e-9 * Math.max(1, Math.abs(expected));

test('series: 2 Ω and 3 Ω on 6 V make 5 Ω and 1.2 A, splitting the voltage 2.4 V and 3.6 V', () => {
  const result = combineResistors([2, 3], 'series', 6);
  assertEqual(near(result.Req, 5) && near(result.I, 1.2), true);
  assertEqual(result.each.map((r) => `${r.I.toFixed(2)}A ${r.V.toFixed(2)}V ${r.P.toFixed(2)}W`).join(' | '), '1.20A 2.40V 2.88W | 1.20A 3.60V 4.32W');
});

test('parallel: 2 Ω and 3 Ω on 6 V make 1.2 Ω and 5 A, splitting the current 3 A and 2 A', () => {
  const result = combineResistors([2, 3], 'parallel', 6);
  assertEqual(near(result.Req, 1.2) && near(result.I, 5), true);
  assertEqual(result.each.map((r) => `${r.I.toFixed(2)}A ${r.V.toFixed(2)}V ${r.P.toFixed(2)}W`).join(' | '), '3.00A 6.00V 18.00W | 2.00A 6.00V 12.00W');
});

test('series and parallel: the resistors’ powers add up to the battery’s power V·I', () => {
  for (const mode of ['series', 'parallel']) {
    const result = combineResistors([4, 10, 22], mode, 9);
    assertEqual(near(result.each.reduce((total, r) => total + r.P, 0), 9 * result.I), true);
  }
});

test('series and parallel: R_eq needs no battery, and a zero or negative resistance is refused', () => {
  const noBattery = combineResistors([2, 3], 'parallel', null);
  assertEqual(near(noBattery.Req, 1.2) && noBattery.I === undefined, true);
  assertEqual(typeof combineResistors([2, 0], 'series', 6).error, 'string');
  assertEqual(missingForResistors('Req', { parts: true, voltage: false }).length, 0);
  assertEqual(missingForResistors('I', { parts: true, voltage: false }).join(','), 'the battery voltage');
  assertEqual(missingForResistors('each', { parts: false, voltage: true }).join(','), 'at least one resistance');
});

const micro = (x) => Math.round(x * 1e8) / 100; // SI value shown in micro-units, to 2 decimals

test('capacitors in series: 2 µF and 3 µF on 6 V make 1.2 µF holding 7.2 µC, with the bigger one at less voltage', () => {
  const result = combineCapacitors([2e-6, 3e-6], 'series', 6);
  assertEqual(`${micro(result.Ceq)} ${micro(result.Q)}`, '1.2 7.2');
  assertEqual(result.each.map((c) => `${micro(c.Q)}µC ${c.V.toFixed(2)}V ${micro(c.U)}µJ`).join(' | '), '7.2µC 3.60V 12.96µJ | 7.2µC 2.40V 8.64µJ');
});

test('capacitors in parallel: 2 µF and 3 µF on 6 V make 5 µF holding 30 µC, split 12 µC and 18 µC', () => {
  const result = combineCapacitors([2e-6, 3e-6], 'parallel', 6);
  assertEqual(`${micro(result.Ceq)} ${micro(result.Q)}`, '5 30');
  assertEqual(result.each.map((c) => `${micro(c.Q)}µC ${c.V.toFixed(2)}V ${micro(c.U)}µJ`).join(' | '), '12µC 6.00V 36µJ | 18µC 6.00V 54µJ');
});

test('capacitors: the stored energies add up to ½·C_eq·V², and the rules are the reverse of resistors', () => {
  for (const mode of ['series', 'parallel']) {
    const result = combineCapacitors([1e-6, 4.7e-6, 10e-6], mode, 12);
    assertEqual(near(result.each.reduce((total, c) => total + c.U, 0), 0.5 * result.Ceq * 12 ** 2), true);
  }
  assertEqual(near(combineCapacitors([2, 3], 'parallel', null).Ceq, combineResistors([2, 3], 'series', null).Req), true);
  assertEqual(typeof combineCapacitors([2e-6, 0], 'series', 6).error, 'string');
  assertEqual(missingForCapacitors('Ceq', { parts: true, voltage: false }).length, 0);
  assertEqual(missingForCapacitors('Q', { parts: true, voltage: false }).join(','), 'the battery voltage');
});

test('series & parallel answers read with a prefix (7.2 µC, not 7.2×10⁻⁶ C), and steps keep powers of ten in parentheses', () => {
  assertEqual([readable(7.2e-6, 'charge'), readable(0.03, 'charge'), readable(4.5, 'energy'), readable(1200, 'resistance'), readable(5e-6, 'capacitance')].join(' | '), '7.2 µC | 30 mC | 4.5 J | 1.2 kΩ | 5 µF');
  assertEqual(`1/${term(2e-6)} + 1/${term(3)}`, '1/(2×10⁻⁶) + 1/3');
});

const rcCase = (region) => circuits.cases.find((topic) => topic.id === `circuits-rc-${region}`);

test('RC circuits: each sample gives the textbook answer', () => {
  const answer = (region, title) => {
    const topic = rcCase(region);
    const example = topic.examples.find((candidate) => candidate.title === title);
    return solve(topic, knownSI(example.values, topic), example.asks).value;
  };
  assertClose(answer('charging', 'Camera flash'), 0.2); // τ = RC = 2 kΩ × 100 µF
  assertClose(answer('charging', 'Time to reach 90%'), 0.5 * Math.log(10)); // about 2.3τ
  assertClose(answer('charging', 'Current after one τ'), (9 / 1e6) * Math.exp(-1));
  assertClose(answer('discharging', 'Voltage after half a second'), 20 * Math.exp(-0.5 / 0.47));
  assertClose(answer('discharging', 'Time for the charge to drop'), Math.log(5)); // 500 µC → 100 µC with τ = 1 s
});

test('RC circuits: solving for t or the battery voltage undoes solving for q, V or I, both charging and discharging', () => {
  for (const [region, battery] of [['charging', 'emf'], ['discharging', 'V0']]) {
    const topic = rcCase(region);
    const start = { R: 3000, C: 2e-4, [battery]: 12, t: 0.4 };
    for (const quantity of ['q', 'VC', 'I']) {
      const value = solve(topic, start, quantity).value;
      assertClose(solve(topic, { R: 3000, C: 2e-4, [battery]: 12, [quantity]: value }, 't').value, 0.4);
      assertClose(solve(topic, { R: 3000, C: 2e-4, t: 0.4, [quantity]: value }, battery).value, 12);
    }
  }
});

test('RC circuits: a charging capacitor never reaches the battery voltage, and a discharging one only loses charge', () => {
  const charging = solve(rcCase('charging'), { R: 1000, C: 1e-6, emf: 12, VC: 12 }, 't');
  assertEqual(charging.error?.includes('as far as it ever gets'), true);
  const discharging = solve(rcCase('discharging'), { R: 1000, C: 1e-6, V0: 12, VC: 15 }, 't');
  assertEqual(discharging.error?.includes('only falls'), true);
});

test('RC graph: draws what was asked or given, marks 63% or 37% at one τ, and says how far along t is', () => {
  // Time to reach 90%: finding t from V_C draws V_C rising toward ε.
  const charging = circuitGraphHtml(CURVES.rcCharging, { R: 5e4, C: 1e-5, emf: 12, VC: 10.8, tau: 0.5, t: 0.5 * Math.log(10) }, 't');
  for (const piece of ['<svg', 'Capacitor voltage over time', 'rises toward ε = 12 V', '63%', 'it’s 90% of ε']) {
    if (!charging.includes(piece)) throw new Error(`missing "${piece}"`);
  }
  // Discharging current falls from V₀/R, with 37% left at one τ.
  const discharging = circuitGraphHtml(CURVES.rcDischarging, { R: 1000, C: 1e-3, V0: 10, tau: 1, t: 3, I: 10 / 1000 * Math.exp(-3) }, 'I');
  for (const piece of ['Current over time', 'falls from V₀/R = 10 mA', '37%', 'it’s 5% of V₀/R']) {
    if (!discharging.includes(piece)) throw new Error(`missing "${piece}"`);
  }
  assertEqual(graphedQuantity(CURVES.rcCharging, { q: 1e-4 }, 't'), 'q');
  assertEqual(graphedQuantity(CURVES.rcCharging, {}, 'tau'), 'VC');
  // Without a battery voltage there's no curve to draw, so no graph.
  assertEqual(circuitGraphHtml(CURVES.rcCharging, { R: 1000, C: 1e-6, tau: 1e-3 }, 'tau'), '');
  // An inductor's current rises toward ε/R.
  const inductor = circuitGraphHtml(CURVES.rlRising, { L: 0.05, R: 10, emf: 12, tau: 0.005, t: 0.005, I: 1.2 * (1 - Math.exp(-1)) }, 'I');
  if (!inductor.includes('rises toward ε/R = 1.2 A') || !inductor.includes('it’s 63% of ε/R')) throw new Error(inductor);
});

const rlCase = (region) => circuits.cases.find((topic) => topic.id === `circuits-rl-${region}`);

test('RL circuits: each sample gives the textbook answer', () => {
  const answer = (region, title) => {
    const topic = rlCase(region);
    const example = topic.examples.find((candidate) => candidate.title === title);
    return solve(topic, knownSI(example.values, topic), example.asks).value;
  };
  assertClose(answer('rising', 'Time constant of a coil'), 0.005); // τ = L/R = 50 mH / 10 Ω
  assertClose(answer('rising', 'Current after 5 ms'), 1.2 * (1 - Math.exp(-1)));
  assertClose(answer('rising', 'Time to reach half current'), 0.02 * Math.log(2)); // half-way at τ·ln 2
  assertClose(answer('decaying', 'Current after the battery is removed'), 3 * Math.exp(-1.5));
  assertClose(answer('decaying', 'Energy left'), 0.5 * 0.4 * (3 * Math.exp(-1)) ** 2); // ½LI², with I at t = τ
});

test('RL circuits: solving for t undoes solving for I or V_L, and the current never passes ε/R', () => {
  for (const [region, start] of [['rising', { emf: 12 }], ['decaying', { I0: 2 }]]) {
    const topic = rlCase(region);
    for (const quantity of ['I', 'VL']) {
      const value = solve(topic, { L: 0.3, R: 15, t: 0.01, ...start }, quantity).value;
      assertClose(solve(topic, { L: 0.3, R: 15, ...start, [quantity]: value }, 't').value, 0.01);
    }
  }
  const tooMuch = solve(rlCase('rising'), { L: 0.3, R: 15, emf: 12, I: 0.8 }, 't');
  assertEqual(tooMuch.error?.includes('the final current ε/R is as far as it ever gets'), true);
});

// Runs `body` with an empty practice record, then puts back whatever was saved in this browser.
function withEmptyPracticeRecord(body) {
  const key = 'em-step-solver-practice-record';
  const saved = localStorage.getItem(key);
  localStorage.removeItem(key);
  try {
    body();
  } finally {
    if (saved === null) localStorage.removeItem(key);
    else localStorage.setItem(key, saved);
  }
}

test('practice levels: a greyed-out level says why in words a phone shows, and a full picker adds nothing', () => {
  const missingHard = levelPickerHtml(['easy', 'medium'], null);
  assertEqual(missingHard.includes('data-level="hard" aria-pressed="false" disabled'), true);
  assertEqual(missingHard.includes('Hard is greyed out: no problem on this tab takes two or more equations.'), true);
  assertEqual(missingHard.includes('Medium is greyed out'), false);
  assertEqual(levelPickerHtml(['easy', 'medium', 'hard'], 'easy').includes('level-note'), false);
  assertEqual(levelPickerHtml(['hard'], null).includes('Easy and Medium are greyed out: every problem on this tab takes two or more equations.'), true);
});

test('hints on Series & parallel and Several charges: the right rule and step count, and no numbers from the problem', () => {
  const text = (html) => html.replace(/<[^>]+>/g, '');
  const hint = (config, fields) => text(combinationHintHtml({ level: 'easy', mode: 'series', ...fields }, config));
  assertEqual(hint(resistorsConfig, { mode: 'series' }), 'Hint: These are in series, so the resistances simply add.');
  assertEqual(hint(resistorsConfig, { mode: 'parallel' }), 'Hint: These are in parallel, so add the inverses, then flip.');
  assertEqual(hint(capacitorsConfig, { mode: 'parallel' }), 'Hint: These are in parallel, so the capacitances simply add.');
  assertEqual(hint(capacitorsConfig, { mode: 'series' }), 'Hint: These are in series, so add the inverses, then flip.');
  assertEqual(hint(resistorsConfig, { level: 'hard', mode: 'mixed' }), 'Hint: this takes 3 steps. First combine the resistors into one, innermost group first, using the series and parallel rules.');
  assertEqual(hint(resistorsConfig, { level: 'medium', mode: 'parallel' }), 'Hint: this takes 2 steps. First combine the resistors into one: these are in parallel, so add the inverses, then flip.');

  const random = seededRandom(5);
  for (const level of ['easy', 'medium', 'hard']) {
    const problem = makeChargesProblem(level, random);
    const words = text(chargesHintHtml(problem));
    const steps = problem.charges.length + 1 + (problem.target === 'F' ? 1 : 0);
    assertEqual(words.startsWith(`Hint: this takes ${steps} steps. First find q1’s field at P`), true);
    assertEqual(words.includes(level === 'easy' ? 'add them along the line' : 'add the x parts and the y parts'), true);
    // None of the problem's values appear, so the arithmetic is still the student's. (The hint's own
    // labels, q1, q2 and the step count, are taken out first.)
    const plain = words.replace(/q\d/g, 'q').replace(`${steps} steps`, '');
    const numbers = [...problem.charges.flat(), ...problem.point, problem.pointCharge[0]].filter((value) => /\d/.test(value) && value !== '0');
    assertEqual(numbers.some((value) => plain.includes(String(Math.abs(Number(value))))), false);
  }
});

test('recent problems on list screens: different circuits are different problems, and a damaged save is refused', () => {
  const circuit = (r1) => ({ tabId: 'circuits', caseId: 'circuits-combo', target: 'Req', values: {}, inputs: { mode: 'parallel', parts: [{ value: r1, unit: 'Ω' }, { value: '3', unit: 'Ω' }] } });
  assertEqual(sameProblem(circuit('2'), circuit('2')), true);
  assertEqual(sameProblem(circuit('2'), circuit('9')), false);
  const good = unpackScreen('resistors', { mode: 'parallel', connection: '', parts: [{ value: '2', unit: 'Ω' }], battery: { value: '6', unit: 'V' }, target: 'Req' });
  assertEqual(good.parts[0].value, '2');
  assertEqual(good.target, 'Req');
  assertEqual(unpackScreen('resistors', { parts: 'not a list' }), null);
  assertEqual(unpackScreen('superposition', null), null);
  assertEqual(unpackScreen('superposition', { charges: [{ value: '5', unit: 'nC', x: '-1', y: '0' }], point: { x: '0', y: '1' }, target: 'E' }).charges.length, 1);
});

test('rod at any point: E⊥, E∥, |E| and θ match adding up 20,000 small pieces of the rod', () => {
  const rodAny = chargeIntegrals.cases.find((candidate) => candidate.id === 'integral-rod-any');
  const k = 8.9875517923e9;
  // Brute force: the rod on the x-axis from 0 to L, P at (s, d); each piece is a point charge.
  const bruteForce = ({ Q, L, s, d }) => {
    const pieces = 20000;
    let along = 0;
    let out = 0;
    for (let i = 0; i < pieces; i += 1) {
      const x = ((i + 0.5) / pieces) * L;
      const r = Math.hypot(s - x, d);
      const field = (k * (Q / pieces)) / r ** 2;
      along += (field * (s - x)) / r;
      out += (field * d) / r;
    }
    return { along, out };
  };
  for (const known of [
    { Q: 4e-9, L: 0.2, s: 0, d: 0.05 }, // beside the starting end
    { Q: 4e-9, L: 0.2, s: 0.06, d: 0.03 }, // beside a point off-center
    { Q: -3e-9, L: 0.1, s: 0.15, d: 0.04 }, // past the far end, negative charge
    { Q: 2e-9, L: 0.1, s: -0.05, d: 0.02 }, // before the starting end
  ]) {
    const { along, out } = bruteForce(known);
    assertClose(solve(rodAny, known, 'Eperp').value, out);
    assertClose(solve(rodAny, known, 'Epar').value, along);
    assertClose(solve(rodAny, known, 'E').value, Math.hypot(out, along));
    assertClose(solve(rodAny, known, 'th').value, Math.atan2(out, along));
  }
  // Beside the middle it matches the beside-the-middle case, and E∥ is 0 there.
  const rodMiddle = chargeIntegrals.cases.find((candidate) => candidate.id === 'integral-rod-middle');
  assertClose(solve(rodAny, { Q: 4e-9, L: 0.2, s: 0.1, d: 0.05 }, 'E').value, solve(rodMiddle, { Q: 4e-9, L: 0.2, d: 0.05 }, 'E').value);
  assertEqual(Math.abs(solve(rodAny, { Q: 4e-9, L: 0.2, s: 0.1, d: 0.05 }, 'Epar').value) < 1e-9, true);
  // Far away it looks like a point charge.
  assertClose(solve(rodAny, { Q: 4e-9, L: 0.01, s: 0.005, d: 100 }, 'E').value, (k * 4e-9) / 100 ** 2);
  // P on the rod's line, and λ from E∥ beside the middle, explain themselves.
  assertEqual(solve(rodAny, { Q: 4e-9, L: 0.2, s: 0.3, d: 0 }, 'E').error.includes('Past one end'), true);
  assertEqual(solve(rodAny, { Epar: 100, L: 0.2, s: 0.1, d: 0.05 }, 'lambda').error.includes('beside the middle'), true);
  // A position of 0 doesn't count toward significant figures.
  assertEqual(isExact('length', 'cm', 0), true);
});

test('rod at any point: V matches adding up k·dq / r over 20,000 pieces, on and off the rod’s line', () => {
  const rodAny = chargeIntegrals.cases.find((candidate) => candidate.id === 'integral-rod-any');
  const k = 8.9875517923e9;
  const bruteForce = ({ Q, L, s, d }) => {
    const pieces = 20000;
    let total = 0;
    for (let i = 0; i < pieces; i += 1) total += (k * (Q / pieces)) / Math.hypot(s - ((i + 0.5) / pieces) * L, d);
    return total;
  };
  for (const known of [
    { Q: 4e-9, L: 0.2, s: 0, d: 0.05 }, // beside the starting end
    { Q: -3e-9, L: 0.1, s: 0.15, d: 0.04 }, // past the far end, negative charge
    { Q: 2e-9, L: 0.1, s: -0.05, d: 0.02 }, // before the starting end
    { Q: 4e-9, L: 0.2, s: 0.3, d: 0 }, // on the rod's line, past the far end
    { Q: 4e-9, L: 0.2, s: -0.1, d: 0 }, // on the rod's line, before the start
  ]) {
    assertClose(solve(rodAny, known, 'V').value, bruteForce(known));
  }
  // Beside the middle, V = 2kλ·asinh(L / 2d); far away it looks like a point charge, kQ / r.
  assertClose(solve(rodAny, { lambda: 2e-8, L: 0.2, s: 0.1, d: 0.05 }, 'V').value, 2 * k * 2e-8 * Math.asinh(0.2 / 0.1));
  assertClose(solve(rodAny, { Q: 4e-9, L: 0.01, s: 0.005, d: 100 }, 'V').value, (k * 4e-9) / 100);
  // Back from V to Q (through λ), and P on the rod itself explains itself.
  assertClose(solve(rodAny, { V: 376.5, L: 0.2, s: 0, d: 0.05 }, 'Q').value, 4e-9);
  assertEqual(solve(rodAny, { Q: 4e-9, L: 0.2, s: 0.1, d: 0 }, 'V').error.includes('on the rod itself'), true);
});

test('practice record: a topic needs work under 70% right, only after 3 tries, using the last 5', () => {
  const needsWork = (results) => topicResults(results).needsWork;
  assertEqual(needsWork([false, false]), false); // too few to judge
  assertEqual(needsWork([true, true, false]), true); // 67%
  assertEqual(needsWork([true, true, true, false]), false); // 75%
  assertEqual(needsWork([true, true, false, true, false]), true); // 60%
  withEmptyPracticeRecord(() => {
    [false, false, false, true, true, true, true].forEach((right) => recordAnswer('circuits', right));
    // Only the last 5 are kept, so early misses stop counting: 4 of 5 right.
    assertEqual(loadRecord().circuits.join(','), 'false,true,true,true,true');
    assertEqual(topicResults(loadRecord().circuits).needsWork, false);
  });
});

test('practice record: only the first answer counts, an unreadable one doesn’t, and showing the solution first is a miss', () => {
  withEmptyPracticeRecord(() => {
    const fixedTypo = trackProblem('gauss');
    fixedTypo.answered('unreadable');
    fixedTypo.answered('correct');
    fixedTypo.answered('wrong'); // a second check doesn't count
    fixedTypo.revealed();
    const peeked = trackProblem('gauss');
    peeked.revealed();
    peeked.answered('correct');
    assertEqual(loadRecord().gauss.join(','), 'true,false');
  });
});

test('practice record: unreadable saved data is ignored instead of breaking the page', () => {
  withEmptyPracticeRecord(() => {
    localStorage.setItem('em-step-solver-practice-record', JSON.stringify({ circuits: [true, 'yes', false], gauss: 'oops', '': [] }));
    assertEqual(JSON.stringify(loadRecord()), '{"circuits":[true,false]}');
    localStorage.setItem('em-step-solver-practice-record', '{not json');
    assertEqual(JSON.stringify(loadRecord()), '{}');
  });
});

const integralCaseById = (id) => chargeIntegrals.cases.find((topic) => topic.id === id);
const sampleAnswer = (topic, title) => {
  const example = topic.examples.find((candidate) => candidate.title === title);
  return solve(topic, knownSI(example.values, topic), example.asks).value;
};
// Adds up a function over [from, to] in many thin slices (the midpoint rule).
function addUpPieces(from, to, piece, slices = 20000) {
  const width = (to - from) / slices;
  let total = 0;
  for (let i = 0; i < slices; i++) total += piece(from + (i + 0.5) * width) * width;
  return total;
}
const K = 8.9875e9;

test('charge integrals: the semicircle’s formula matches adding up the field of every piece', () => {
  const arc = integralCaseById('integral-arc');
  // 5 nC on a 10 cm semicircle: each piece at angle θ pushes the center along (−cos θ, −sin θ).
  const lambda = 5e-9 / (Math.PI * 0.1);
  const Ex = addUpPieces(0, Math.PI, (theta) => (K * lambda * 0.1 * -Math.cos(theta)) / 0.1 ** 2);
  const Ey = addUpPieces(0, Math.PI, (theta) => (K * lambda * 0.1 * -Math.sin(theta)) / 0.1 ** 2);
  if (Math.abs(Ex) > 1e-6 * Math.abs(Ey)) throw new Error(`sideways parts should cancel, left ${Ex}`);
  assertClose(sampleAnswer(arc, 'Field at the center'), Math.hypot(Ex, Ey));
  assertClose(sampleAnswer(arc, 'From charge per length'), (2 * K * 3e-9) / 0.04);
});

test('charge integrals: the λ = Ax rod’s formula matches adding up the field of every piece', () => {
  const rod = integralCaseById('integral-rod-ramp');
  const brute = (A, L, d) => addUpPieces(0, L, (x) => (K * A * x) / (x + d) ** 2);
  assertClose(sampleAnswer(rod, 'Field past the thin end'), brute(50e-9, 0.2, 0.05));
  assertClose(sampleAnswer(rod, 'From the total charge'), brute((2 * 2e-9) / 0.2 ** 2, 0.2, 0.1)); // A = 2Q / L²
  // Far away it looks like a point charge Q = AL²/2.
  assertClose(solve(rod, { A: 1e-6, L: 0.01, d: 100 }, 'E').value / ((K * 1e-6 * 0.01 ** 2) / 2 / 100 ** 2), 1);
});

test('charge integrals: the hemisphere’s formula matches adding up the field of every ring, and the radius drops out', () => {
  const dome = integralCaseById('integral-hemisphere');
  const brute = (sigma, R) => addUpPieces(0, Math.PI / 2, (theta) => (K * sigma * 2 * Math.PI * R ** 2 * Math.sin(theta) * Math.cos(theta)) / R ** 2);
  assertClose(sampleAnswer(dome, 'Field at the center'), brute(5e-9, 1));
  assertClose(sampleAnswer(dome, 'From the total charge'), brute(3e-9 / (2 * Math.PI * 0.1 ** 2), 0.1));
  assertClose(brute(5e-9, 0.01), brute(5e-9, 3)); // any size gives the same field
});

const waveCaseById = (id) => emWaves.cases.find((topic) => topic.id === id);

test('EM waves: each sample gives the textbook answer', () => {
  const c = 299792458;
  assertClose(sampleAnswer(waveCaseById('waves-basics'), 'FM radio'), c / 100e6); // about 3 m
  assertClose(sampleAnswer(waveCaseById('waves-basics'), 'Green light'), c / 550e-9); // about 5.45×10¹⁴ Hz
  assertClose(sampleAnswer(waveCaseById('waves-basics'), 'Magnetic field of a wave'), 300 / c); // 1 µT
  assertClose(sampleAnswer(waveCaseById('waves-intensity'), 'Sunlight'), Math.sqrt(2 * 4e-7 * Math.PI * c * 1360)); // about 1012 V/m
  assertClose(sampleAnswer(waveCaseById('waves-intensity'), 'A light bulb'), 100 / (4 * Math.PI * 4));
  assertClose(sampleAnswer(waveCaseById('waves-intensity'), 'Radio station'), Math.sqrt(2 * 4e-7 * Math.PI * c * (50e3 / (4 * Math.PI * 1e8))));
  assertClose(sampleAnswer(waveCaseById('waves-pressure-absorbed'), 'Sunlight on a solar panel'), (1360 / c) * 2);
  assertClose(sampleAnswer(waveCaseById('waves-pressure-reflected'), 'Solar sail'), ((2 * 1360) / c) * 10);
  assertClose(sampleAnswer(waveCaseById('waves-pressure-reflected'), 'Laser on a mirror'), (20e-6 * c) / 2);
});

test('EM waves: a mirror feels twice the push of an absorbing surface', () => {
  const absorbed = solve(waveCaseById('waves-pressure-absorbed'), { I: 1000, A: 1 }, 'F').value;
  const reflected = solve(waveCaseById('waves-pressure-reflected'), { I: 1000, A: 1 }, 'F').value;
  assertClose(reflected / absorbed, 2);
});

test('review quiz: topics that need work come up about 3 times as often, and only practiced or marked topics come up', () => {
  const record = { circuits: [false, false, false], gauss: [true, true, true, true, true] };
  const questions = makeReviewQuiz(record, [], 400, seededRandom(21));
  assertEqual(questions.length, 400);
  assertEqual(questions.every(({ tabId }) => tabId === 'circuits' || tabId === 'gauss'), true);
  const share = questions.filter(({ tabId }) => tabId === 'circuits').length / questions.length;
  const expected = REVIEW_WEIGHT / (REVIEW_WEIGHT + 1); // 75%
  if (Math.abs(share - expected) > 0.06) throw new Error(`circuits came up ${Math.round(share * 100)}% of the time, expected about ${expected * 100}%`);
  // A topic marked needs work counts even with no practice yet; with nothing practiced or marked, no quiz.
  assertEqual(makeReviewQuiz({}, ['waves'], 3, seededRandom(2)).every(({ tabId }) => tabId === 'waves'), true);
  assertEqual(makeReviewQuiz({}, [], 5, seededRandom(2)).length, 0);
});

// Describes a parsed connection back as text, to compare: (1|2)+3.
const shape = (node) => (node.type === 'part' ? String(node.number) : `(${node.children.map(shape).join(node.type === 'series' ? '+' : '|')})`);

test('mixed circuits: connections are read with ∥ before +, in any spelling of parallel', () => {
  assertEqual(shape(parseConnection('(R1 ∥ R2) + R3', 3, 'R').tree), '((1|2)+3)');
  assertEqual(shape(parseConnection('R1 + R2 | R3', 3, 'R').tree), '(1+(2|3))');
  assertEqual(shape(parseConnection('(r1 || r2) // (r3 + r4)', 4, 'R').tree), '(1|2|(3+4))'); // nested parallel is one parallel
  assertEqual(shape(parseConnection('(C1 + C2) + C3', 3, 'C').tree), '(1+2+3)'); // nested series is one series
});

test('mixed circuits: typos get a plain explanation', () => {
  const error = (text, count = 3) => parseConnection(text, count, 'R').error ?? '';
  for (const [text, words] of [
    ['', 'Describe how'],
    ['(R1 ∥ R2 + R3', 'missing its “)”'],
    ['R1 ∥ R2) + R3', 'without a “(”'],
    ['R1 + R5 + R2 + R3', 'no R5'],
    ['R1 + R1 + R2 + R3', 'R1 appears twice'],
    ['R1 + R2', 'R3 is in the list but not in the connection'],
    ['R1 + R2 +', 'ends too soon'],
    ['R1 R2 + R3', 'next to each other'],
    ['R1 * R2 + R3', '“*” isn’t part'],
  ]) {
    if (!error(text).includes(words)) throw new Error(`"${text}" gave "${error(text)}", expected it to mention "${words}"`);
  }
});

const RESISTOR_RULES = { adds: 'series', voltageOf: (i, r) => i * r, flowOf: (v, r) => v / r };
const CAPACITOR_RULES = { adds: 'parallel', voltageOf: (q, c) => q / c, flowOf: (v, c) => c * v };

test('mixed circuits: (6 Ω ∥ 3 Ω) + 2 Ω on 12 V reduces to 4 Ω, then shares out 1 A, 2 A and 3 A', () => {
  const { tree } = parseConnection('(R1 ∥ R2) + R3', 3, 'R');
  const result = solveMixed(tree, { 1: 6, 2: 3, 3: 2 }, RESISTOR_RULES, 12);
  assertClose(result.reductions[0].value, 2); // R₁₂
  assertClose(result.equivalent, 4);
  assertClose(result.flow, 3);
  assertClose(result.parts[1].flow, 1);
  assertClose(result.parts[2].flow, 2);
  assertClose(result.parts[3].volts, 6);
  assertClose(result.parts[1].volts, 6);
});

test('mixed circuits: capacitors use the reverse rules, (2 µF ∥ 4 µF) + 3 µF on 12 V', () => {
  const { tree } = parseConnection('(C1 ∥ C2) + C3', 3, 'C');
  const result = solveMixed(tree, { 1: 2e-6, 2: 4e-6, 3: 3e-6 }, CAPACITOR_RULES, 12);
  assertClose(result.equivalent, 2e-6);
  assertClose(result.flow, 24e-6);
  assertClose(result.parts[3].volts, 8);
  assertClose(result.parts[1].flow, 8e-6);
  assertClose(result.parts[2].flow, 16e-6);
});

test('mixed circuits: all-series or all-parallel connections match the series and parallel screens', () => {
  const values = { 1: 4, 2: 12, 3: 6 };
  const asMixed = (text) => solveMixed(parseConnection(text, 3, 'R').tree, values, RESISTOR_RULES, 9);
  const series = combineResistors([4, 12, 6], 'series', 9);
  const parallel = combineResistors([4, 12, 6], 'parallel', 9);
  assertClose(asMixed('R1 + R2 + R3').equivalent, series.Req);
  assertClose(asMixed('R1 ∥ R2 ∥ R3').equivalent, parallel.Req);
  [1, 2, 3].forEach((number) => assertClose(asMixed('R1 ∥ R2 ∥ R3').parts[number].flow, parallel.each[number - 1].I));
});

// Solves a series/parallel practice problem from scratch, as a student would, for comparing.
function solveCombinationProblem(config, problem) {
  const values = problem.parts.map(([value, unit]) => toSI(Number(value), config.part.category, unit));
  const volts = problem.battery && Number(problem.battery[0]);
  const result = problem.mode === 'mixed' ? solveLayoutByHand(config, problem.connection, values, volts) : config.combine(values, problem.mode, volts);
  if (problem.target === 'each') return result.each[problem.partIndex][config.practice.each.find(({ name }) => problem.name.startsWith(name)).key];
  return result[problem.target];
}

test('series & parallel practice: each level asks the right kind of question, and its answer matches solving it by hand', () => {
  const random = seededRandom(17);
  for (const config of [resistorsConfig, capacitorsConfig]) {
    for (const level of ['easy', 'medium', 'hard']) {
      for (let i = 0; i < 40; i++) {
        const problem = makeCombinationProblem(config, level, random);
        const where = `${config.part.noun} ${level} #${i}`;
        const expectedTarget = { easy: config.practice.equivalent.key, medium: config.practice.total.key, hard: 'each' }[level];
        if (problem.target !== expectedTarget) throw new Error(`${where}: asks for ${problem.target}`);
        if ((problem.battery === null) !== (level === 'easy')) throw new Error(`${where}: battery ${problem.battery}`);
        if (problem.parts.length < 2 || problem.parts.length > (level === 'easy' ? 2 : 4)) throw new Error(`${where}: ${problem.parts.length} parts`);
        if (level === 'easy' && problem.mode === 'mixed') throw new Error(`${where}: easy problems should be all series or all parallel`);
        if (new Set(problem.parts.map(([value]) => value)).size !== problem.parts.length) throw new Error(`${where}: two parts are the same`);
        assertClose(problem.answerSI, solveCombinationProblem(config, problem));
        // The answer reads with a sensible prefix, like 2.4 mA rather than 0.0024 A.
        const shown = parseFloat(readable(problem.answerSI, problem.category));
        if (!(shown >= 1 && shown < 1000)) throw new Error(`${where}: answer reads as ${readable(problem.answerSI, problem.category)}`);
      }
    }
  }
});

// The four practice layouts worked out with the plain series and parallel formulas, without the
// mixed-circuit code, so the practice answers are checked independently.
function solveLayoutByHand(config, connection, values, volts) {
  const series = (list) => (config.mixed.adds === 'series' ? list.reduce((a, b) => a + b, 0) : 1 / list.reduce((a, b) => a + 1 / b, 0));
  const parallel = (list) => (config.mixed.adds === 'parallel' ? list.reduce((a, b) => a + b, 0) : 1 / list.reduce((a, b) => a + 1 / b, 0));
  const { voltageOf, flowOf } = config.mixed;
  const [a, b, c, d] = values;
  const flowKey = config.practice.total.key;
  const keys = config.practice.each.map(({ key }) => key);
  // One part's results from the flow through it and the voltage across it: power P = IV for a
  // resistor, energy U = ½QV for a capacitor.
  const part = (flow, voltsAcross) => ({ [keys[0]]: flow, V: voltsAcross, [keys[2]]: flow * voltsAcross * (keys[2] === 'P' ? 1 : 0.5) });
  const layout = connection.replace(/[A-Z]/g, '#');
  let equivalent;
  let each = null;
  if (layout === '(#1 || #2) + #3') {
    const pair = parallel([a, b]);
    equivalent = series([pair, c]);
    if (volts !== null) {
      const flow = flowOf(volts, equivalent);
      const pairVolts = voltageOf(flow, pair);
      each = [part(flowOf(pairVolts, a), pairVolts), part(flowOf(pairVolts, b), pairVolts), part(flow, voltageOf(flow, c))];
    }
  } else if (layout === '#1 || (#2 + #3)') {
    const branch = series([b, c]);
    equivalent = parallel([a, branch]);
    if (volts !== null) {
      const branchFlow = flowOf(volts, branch);
      each = [part(flowOf(volts, a), volts), part(branchFlow, voltageOf(branchFlow, b)), part(branchFlow, voltageOf(branchFlow, c))];
    }
  } else if (layout === '(#1 || #2) + (#3 || #4)') {
    const left = parallel([a, b]);
    const right = parallel([c, d]);
    equivalent = series([left, right]);
    if (volts !== null) {
      const flow = flowOf(volts, equivalent);
      const [leftVolts, rightVolts] = [voltageOf(flow, left), voltageOf(flow, right)];
      each = [part(flowOf(leftVolts, a), leftVolts), part(flowOf(leftVolts, b), leftVolts), part(flowOf(rightVolts, c), rightVolts), part(flowOf(rightVolts, d), rightVolts)];
    }
  } else if (layout === '(#1 + #2) || (#3 + #4)') {
    const [top, bottom] = [series([a, b]), series([c, d])];
    equivalent = parallel([top, bottom]);
    if (volts !== null) {
      const [topFlow, bottomFlow] = [flowOf(volts, top), flowOf(volts, bottom)];
      each = [part(topFlow, voltageOf(topFlow, a)), part(topFlow, voltageOf(topFlow, b)), part(bottomFlow, voltageOf(bottomFlow, c)), part(bottomFlow, voltageOf(bottomFlow, d))];
    }
  } else {
    throw new Error(`unexpected practice layout ${connection}`);
  }
  return { [config.practice.equivalent.key]: equivalent, [flowKey]: volts === null ? null : flowOf(volts, equivalent), each };
}

test('series & parallel practice: medium and hard problems include mixed circuits, described in words and as a connection', () => {
  const random = seededRandom(23);
  const modes = new Set();
  const layouts = new Set();
  for (let i = 0; i < 120; i++) {
    const problem = makeCombinationProblem(resistorsConfig, i % 2 ? 'medium' : 'hard', random);
    modes.add(problem.mode);
    if (problem.mode !== 'mixed') continue;
    layouts.add(problem.connection);
    if (parseConnection(problem.connection, problem.parts.length, 'R').error) throw new Error(`bad connection ${problem.connection}`);
    const text = describeCombinationProblem(problem, resistorsConfig.part);
    if (!text.includes(`battery as ${problem.connection}: `) || !/are in (series|parallel)/.test(text)) throw new Error(text);
  }
  assertEqual([...modes].sort().join(','), 'mixed,parallel,series');
  assertEqual(layouts.size, 4);
});

test('several charges practice: each level sets up the right geometry, and its answer matches adding the fields by hand', () => {
  const random = seededRandom(31);
  const asked = new Set();
  for (const level of ['easy', 'medium', 'hard']) {
    for (let i = 0; i < 60; i++) {
      const problem = makeChargesProblem(level, random);
      const where = `${level} #${i}`;
      const charges = problem.charges.map(([q, unit, x, y]) => ({ q: Number(q) * 1e-6, x: Number(x) / 100, y: Number(y) / 100 }));
      const [px, py] = problem.point.map((value) => Number(value) / 100);
      assertEqual(problem.positionUnit, 'cm');
      if (charges.length !== (level === 'hard' ? 3 : 2)) throw new Error(`${where}: ${charges.length} charges`);
      if (charges.some(({ q }) => q === 0)) throw new Error(`${where}: a zero charge`);
      if (level !== 'hard' && charges.some(({ y }) => y !== 0)) throw new Error(`${where}: charges should sit on the x-axis`);
      if (level !== 'hard' && (level === 'easy') !== (py === 0)) throw new Error(`${where}: P at y = ${py}`);
      if (level !== 'hard' && problem.target !== 'E') throw new Error(`${where}: asks for ${problem.target}`);
      asked.add(problem.target);
      // E = kq/r² from each charge, pointing away from it (toward it when q is negative), added as vectors.
      let [Ex, Ey] = [0, 0];
      for (const { q, x, y } of charges) {
        const r = Math.hypot(px - x, py - y);
        if (r === 0) throw new Error(`${where}: P sits on a charge`);
        Ex += (8.988e9 * q * (px - x)) / r ** 3;
        Ey += (8.988e9 * q * (py - y)) / r ** 3;
      }
      const field = Math.hypot(Ex, Ey);
      const expected = problem.target === 'F' ? Math.abs(Number(problem.pointCharge[0]) * 1e-6) * field : field;
      assertClose(problem.answerSI, expected);
      const text = describeChargesProblem(problem);
      if (!text.includes(`P = (${problem.point.map((value) => formatNumber(Number(value))).join(', ')}) cm`) || !text.includes(problem.symbol)) throw new Error(`${where}: ${text}`);
    }
  }
  assertEqual([...asked].sort().join(','), 'E,F'); // hard problems ask for the force some of the time
});

test('magnetic force direction: the right-hand rule matches textbook cases, and a negative charge flips it', () => {
  // x̂ × ŷ = ẑ (out of the page), and the rest of the cycle.
  const cases = [
    ['+x', '+y', 'out'],
    ['+y', '+x', 'in'],
    ['+x', 'in', '+y'],
    ['+x', 'out', '-y'],
    ['out', '+x', '+y'],
    ['in', '+y', '+x'],
    ['-y', 'in', '+x'],
  ];
  for (const [along, field, expected] of cases) assertEqual(`${along},${field}: ${forceDirection(along, field).force}`, `${along},${field}: ${expected}`);
  assertEqual(forceDirection('+x', 'in', -1).force, '-y'); // an electron
  assertEqual(forceDirection('+x', 'in', null).force, '+y'); // unknown sign: shown for a positive charge
  assertEqual(forceDirection('+y', '-y').force, null); // along one line: no force
  // For every pair at right angles the force is at right angles to both, and swapping v and B flips it.
  const names = Object.keys(DIRECTIONS);
  const dot = (a, b) => a.reduce((sum, part, i) => sum + part * DIRECTIONS[b].vector[i], 0);
  for (const along of names) {
    for (const field of names) {
      const { force } = forceDirection(along, field);
      if (dot(DIRECTIONS[along].vector, field) !== 0) continue;
      if (dot(DIRECTIONS[force].vector, along) !== 0 || dot(DIRECTIONS[force].vector, field) !== 0) throw new Error(`${along} × ${field} gave ${force}`);
      if (dot(DIRECTIONS[force].vector, forceDirection(field, along).force) !== -1) throw new Error(`swapping ${along} and ${field} should flip the force`);
    }
  }
});

test('magnetic force direction: the steps walk through the right-hand rule in words', () => {
  const electron = directionSteps({ along: '+x', field: 'in', sign: -1, mover: 'charge' });
  const text = electron.steps.join(' ');
  for (const piece of ['fingers of your right hand along the velocity', 'Curl your fingers toward <i>B</i>: into the page', 'thumb points along <i>v</i> × <i>B</i>: up the page (+y)', 'negative, so the force points opposite your thumb: <b>down the page (−y)</b>']) {
    if (!text.includes(piece)) throw new Error(`missing "${piece}" in: ${text}`);
  }
  assertEqual(electron.check, 'Check with unit vectors: x̂ × (−ẑ) = ŷ');
  const unknown = directionSteps({ along: '+x', field: 'in', sign: null, mover: 'charge' }).steps.at(-1);
  if (!unknown.includes('up the page (+y)') || !unknown.includes('flips to down the page (−y)')) throw new Error(unknown);
  const wire = directionSteps({ along: '+y', field: 'out', sign: 1, mover: 'wire' }).steps;
  if (!wire[0].includes('the current <i>I</i>') || !wire.at(-1).includes('to the right (+x)')) throw new Error(wire.join(' '));
  if (!directionSteps({ along: '+y', field: '-y', sign: 1, mover: 'charge' }).steps[0].includes('no magnetic force')) throw new Error('parallel should say no force');
});

test('magnetic force direction practice: answers follow the right-hand rule, sometimes no force, and the feedback spots a sign slip', () => {
  const random = seededRandom(41);
  const answers = new Set();
  for (let i = 0; i < 200; i++) {
    const question = makeDirectionQuestion(random);
    assertEqual(question.answer, forceDirection(question.along, question.field, question.sign).force ?? 'none');
    if (!question.text.includes(DIRECTIONS[question.along].words) || !question.text.includes(DIRECTIONS[question.field].words)) throw new Error(question.text);
    if (question.mover === 'wire' && question.sign !== 1) throw new Error('a wire’s current flows like positive charge');
    answers.add(question.answer);
  }
  assertEqual(answers.size, 7); // all six directions and no force come up
  const electron = { kind: 'force', text: 'An electron…', mover: 'charge', along: '+x', field: 'in', sign: -1, answer: '-y' };
  const flipped = directionQuestionHtml(electron, '+y');
  if (!flipped.includes('Not quite.') || !flipped.includes('a negative charge flips the force') || !flipped.includes('is-answer')) throw new Error(flipped);
  if (!directionQuestionHtml(electron, '-y').includes('Right.')) throw new Error('the right answer should say Right.');
});

test('field around a wire: B circles the wire the way the curled right hand says', () => {
  // Current up the page: into the page on the right, out on the left. Current out of the page:
  // counterclockwise, so up on the right side and left above the wire.
  const cases = [
    ['+y', '+x', 'in'],
    ['+y', '-x', 'out'],
    ['out', '+x', '+y'],
    ['out', '+y', '-x'],
    ['in', '+x', '-y'],
    ['+x', '+y', 'out'],
    ['+x', 'out', '-y'],
  ];
  for (const [current, side, expected] of cases) assertEqual(`${current},${side}: ${wireFieldDirection(current, side)}`, `${current},${side}: ${expected}`);
  assertEqual(wireFieldDirection('+y', '-y'), null); // along the wire's own line, not beside it
  // B is at right angles to the current and to the line from the wire to P, and the far side is opposite.
  const names = Object.keys(DIRECTIONS);
  const dot = (a, b) => DIRECTIONS[a].vector.reduce((sum, part, i) => sum + part * DIRECTIONS[b].vector[i], 0);
  for (const current of names) {
    for (const side of names.filter((name) => dot(name, current) === 0)) {
      const field = wireFieldDirection(current, side);
      if (dot(field, current) !== 0 || dot(field, side) !== 0) throw new Error(`${current}, ${side} gave ${field}`);
      const farSide = names.find((name) => dot(name, side) === -1);
      if (dot(field, wireFieldDirection(current, farSide)) !== -1) throw new Error(`the field should point the other way across the wire from ${side}`);
    }
  }
  const steps = wireFieldSteps({ along: 'out', point: '+x' });
  for (const piece of ['thumb along the current: out of the page', 'counterclockwise', 'At P, to the right of the wire, your fingers point <b>up the page (+y)</b>']) {
    if (!steps.steps.join(' ').includes(piece)) throw new Error(`missing "${piece}" in: ${steps.steps.join(' ')}`);
  }
  if (!steps.check.includes('ẑ × x̂ = ŷ')) throw new Error(steps.check);
  if (!wireFieldSteps({ along: '+y', point: '+y' }).steps[0].includes('beside the wire')) throw new Error('P along the wire should be explained');
});

test('field around a wire practice: answers follow the curled right hand, and there’s no "no force" button', () => {
  const random = seededRandom(43);
  const answers = new Set();
  for (let i = 0; i < 150; i++) {
    const question = makeWireFieldQuestion(random);
    assertEqual(question.answer, wireFieldDirection(question.along, question.point));
    if (!question.text.includes(DIRECTIONS[question.along].words)) throw new Error(question.text);
    answers.add(question.answer);
  }
  assertEqual(answers.size, 6);
  const question = { kind: 'wireField', text: 'A long straight wire…', along: '+y', point: '+x', answer: 'in' };
  const html = directionQuestionHtml(question, 'out');
  if (html.includes('data-answer="none"') || !html.includes('thumb points along the current')) throw new Error(html);
});

test('Lenz’s law: the induced current opposes the change in flux', () => {
  // Growing flux: the induced field points against the outside field. Shrinking: with it. A field
  // out of the page comes from a counterclockwise current (thumb out, fingers curl counterclockwise).
  const cases = [
    ['in', 'up', 'out', 'counterclockwise'],
    ['in', 'down', 'in', 'clockwise'],
    ['out', 'up', 'in', 'clockwise'],
    ['out', 'down', 'out', 'counterclockwise'],
  ];
  for (const [field, change, induced, current] of cases) {
    const result = lenzSteps({ field, change });
    assertEqual(`${field} ${change}: ${result.induced} ${result.current}`, `${field} ${change}: ${induced} ${current}`);
  }
  const steady = lenzSteps({ field: 'in', change: 'steady' });
  assertEqual(steady.current, null);
  if (!steady.steps[0].includes('no current flows')) throw new Error(steady.steps[0]);
  const text = lenzSteps({ field: 'in', change: 'up' }).steps.join(' ');
  for (const piece of ['points into the page (⊗), and the flux is growing', 'the other way: out of the page (⊙)', 'flows <b>counterclockwise</b>']) {
    if (!text.includes(piece)) throw new Error(`missing "${piece}" in: ${text}`);
  }
});

test('Lenz’s law practice: answers follow Lenz’s law, including no current when nothing changes', () => {
  const random = seededRandom(47);
  const answers = new Set();
  for (let i = 0; i < 200; i++) {
    const question = makeLenzQuestion(random);
    assertEqual(question.answer, lenzSteps(question).current ?? 'none');
    if (!question.text.includes(`pointing ${DIRECTIONS[question.field].words}`)) throw new Error(question.text);
    answers.add(question.answer);
  }
  assertEqual([...answers].sort().join(','), 'clockwise,counterclockwise,none');
  const growing = { kind: 'lenz', text: 'A wire loop…', field: 'in', change: 'up', answer: 'counterclockwise' };
  const html = directionQuestionHtml(growing, 'clockwise');
  if (!html.includes('Not quite.') || !html.includes('against the outside field') || !html.includes('data-answer="none"')) throw new Error(html);
});

// Unit vectors worked out by hand here, independent of direction.js, for checking its answers.
const HAND_VECTORS = { '+x': [1, 0, 0], '-x': [-1, 0, 0], '+y': [0, 1, 0], '-y': [0, -1, 0], in: [0, 0, -1], out: [0, 0, 1] };
const handCross = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d];
const handName = (vector) => Object.keys(HAND_VECTORS).find((name) => HAND_VECTORS[name].every((part, i) => part === vector[i]));

test('coil directions: B inside follows the curled right hand (counterclockwise gives out of the page)', () => {
  // A loop's field points along r × dl: at the loop's right side (+x), a counterclockwise current
  // runs up the page (+y).
  assertEqual(coilSteps({ current: 'counterclockwise' }).field, handName(handCross(HAND_VECTORS['+x'], HAND_VECTORS['+y'])));
  assertEqual(coilSteps({ current: 'clockwise' }).field, handName(handCross(HAND_VECTORS['+x'], HAND_VECTORS['-y'])));
  const text = coilSteps({ current: 'clockwise' }).steps.join(' ');
  if (!text.includes('into the page') || !text.includes('Curl the fingers')) throw new Error(text);
});

test('toroid directions: B circles like the field of the inner wires', () => {
  // Inner wires out of the page act like one wire there: to the right of it, B points up the page,
  // which is counterclockwise.
  assertEqual(wireFieldDirection('out', '+x'), '+y');
  assertEqual(toroidSteps({ inner: 'out' }).field, 'counterclockwise');
  assertEqual(toroidSteps({ inner: 'in' }).field, 'clockwise');
  if (!toroidSteps({ inner: 'in' }).steps[0].includes('back out of the page (⊙) on its outer edge')) throw new Error(toroidSteps({ inner: 'in' }).steps[0]);
});

test('moving rod directions: the current runs along v × B, across the motion, and the force on it opposes the motion', () => {
  for (const along of ['+x', '-x', '+y', '-y']) {
    for (const field of ['in', 'out']) {
      const { current, steps } = rodSteps({ along, field });
      assertEqual(current, handName(handCross(HAND_VECTORS[along], HAND_VECTORS[field])));
      const drag = handName(handCross(HAND_VECTORS[current], HAND_VECTORS[field]));
      assertEqual(drag, handName(HAND_VECTORS[along].map((part) => -part)));
      if (!steps.at(-1).includes(`${DIRECTIONS[drag].words}, against the motion`)) throw new Error(steps.at(-1));
    }
  }
  // The textbook case: moving right through B into the page pushes current up the rod.
  assertEqual(rodSteps({ along: '+x', field: 'in' }).current, '+y');
});

test('coil, toroid and moving rod practice: every answer is one of the buttons and matches the steps', () => {
  const random = seededRandom(53);
  const makers = { coil: makeCoilQuestion, toroid: makeToroidQuestion, rod: makeRodQuestion };
  for (const [kind, make] of Object.entries(makers)) {
    const seen = new Set();
    for (let i = 0; i < 200; i++) {
      const question = make(random);
      assertEqual(question.kind, kind);
      if (!DIRECTION_KINDS[kind].answers.some(([id]) => id === question.answer)) throw new Error(`${kind}: ${question.answer} isn't a button`);
      seen.add(question.answer);
      const html = directionQuestionHtml(question, question.answer);
      if (!html.includes('Right.')) throw new Error(html);
    }
    // Every button is the right answer sometimes, so none is a giveaway.
    assertEqual(seen.size, DIRECTION_KINDS[kind].answers.length);
  }
  // Coil answers agree with the steps whichever way the question is asked.
  for (let i = 0; i < 50; i++) {
    const question = makeCoilQuestion(random);
    const { field } = coilSteps(question);
    if (question.answer !== field && question.answer !== question.current) throw new Error(question.text);
  }
  const rod = { kind: 'rod', text: 'A metal rod…', along: '+x', field: 'in', answer: '+y' };
  if (!directionQuestionHtml(rod, '+x').includes('across the motion')) throw new Error('rod: picking the motion should say the current runs across it');
  if (!directionQuestionHtml(rod, '-y').includes('opposite direction')) throw new Error('rod: the opposite answer should say so');
});

test('series & parallel practice: the problem text gives every value, and the right answer is marked correct', () => {
  const random = seededRandom(4);
  const problem = makeCombinationProblem(resistorsConfig, 'hard', random);
  const text = describeCombinationProblem(problem, resistorsConfig.part);
  for (const [value] of problem.parts) if (!text.includes(`= ${value} Ω`)) throw new Error(`${value} Ω missing from: ${text}`);
  if (!text.includes(`in ${problem.mode} to a ${problem.battery[0]} V battery`) || !text.includes(`Find the ${problem.name}`)) throw new Error(text);
  const unitFactor = UNITS[problem.category].find(([unit]) => unit === problem.answerUnit)[1];
  const right = String(problem.answerSI / unitFactor);
  assertEqual(checkAnswer(right, problem.answerUnit, problem, problem.category).verdict, 'correct');
  // Leaving out the prefix (typing the number as if it were in base units) is caught as a slip.
  const easy = makeCombinationProblem(capacitorsConfig, 'easy', random);
  const easyFactor = UNITS.capacitance.find(([unit]) => unit === easy.answerUnit)[1];
  assertEqual(Boolean(checkAnswer(String(easy.answerSI / easyFactor), 'F', easy, 'capacitance').slip?.power), true);
});

test('word problems: the request lists every screen with its quantities and units, and fences off the problem', () => {
  const prompt = buildProblemPrompt('A 5 µF capacitor charged to 100 V discharges through a 200 kΩ resistor. How long until its charge falls to 100 µC?');
  for (const tab of TOPICS) for (const topic of tab.cases ?? [tab]) if (!prompt.includes(`id: ${topic.id} |`)) throw new Error(`${topic.id} missing`);
  for (const piece of ['RC circuit (Discharging)', 'V0 = Starting voltage [V, mV, kV]', '<<<\nA 5 µF capacitor', 'Do not solve it']) {
    if (!prompt.includes(piece)) throw new Error(`missing "${piece}"`);
  }
  // A very long paste is cut, so the request stays a sensible size.
  assertEqual(buildProblemPrompt('x'.repeat(5000)).includes('x'.repeat(MAX_PROBLEM + 1)), false);
  assertEqual(looksLikeWordProblem('field inside a sphere'), false);
  assertEqual(looksLikeWordProblem('A 2 µF capacitor charges through a 1 MΩ resistor from a 9 V battery. What current flows?'), true);
});

test('word problems: a reply is checked before use, and values that don’t fit are dropped instead of guessed', () => {
  const good = readProblemReply({
    caseId: 'circuits-rc-discharging',
    values: { C: ['5', 'µF'], V0: ['100', 'volts'], R: ['200', 'kΩ'], zz: ['1', 'V'], q: ['lots', 'µC'] },
    asks: 't',
  });
  assertEqual(good.topic.id, 'circuits-rc-discharging');
  assertEqual(JSON.stringify(good.values), '{"C":["5","µF"],"R":["200","kΩ"]}');
  assertEqual(good.dropped.join(','), 'V0,zz,q'); // a unit the app doesn't list, an unknown quantity, a word for a number
  assertEqual(good.asks, 't');
  assertEqual(readProblemReply({ caseId: 'circuits-rc-discharging', values: { t: ['1', 's'] }, asks: 't' }).asks, null); // can't ask for a given
  assertEqual(Boolean(readProblemReply({ caseId: 'circuits-combo' }).error), true); // a list screen needs its parts
  assertEqual(readProblemReply({ caseId: null, reason: 'It is about optics.' }).error.includes('It is about optics.'), true);
  for (const bad of [null, 'text', [], { caseId: 'made-up' }, { caseId: 'circuits-rc-discharging', values: {} }]) {
    if (!readProblemReply(bad).error) throw new Error(`${JSON.stringify(bad)} should be an error`);
  }
});

test('word problems for list screens: parts, a mixed connection and charges are read strictly', () => {
  const mixed = readProblemReply({
    caseId: 'circuits-combo',
    mode: 'mixed',
    parts: [['6', 'Ω'], ['3', 'Ω'], ['2', 'Ω']],
    connection: '(R1 || R2) + R3',
    battery: ['12', 'V'],
    asks: 'each',
  });
  assertEqual(JSON.stringify(mixed.listProblem), JSON.stringify({ mode: 'mixed', connection: '(R1 || R2) + R3', parts: [['6', 'Ω'], ['3', 'Ω'], ['2', 'Ω']], battery: ['12', 'V'], asks: 'each' }));
  const error = (reply) => readProblemReply(reply).error ?? '';
  if (!error({ caseId: 'circuits-combo', mode: 'mixed', parts: [['6', 'Ω'], ['3', 'Ω']], connection: 'R1 + R3' }).includes('how the parts connect')) throw new Error('a bad connection should be explained');
  if (!error({ caseId: 'circuits-combo', mode: 'series', parts: [['6', 'Ω'], ['3', 'ohmz']] }).includes('R2')) throw new Error('an unknown unit should name the part');
  if (!error({ caseId: 'capacitors-combo', parts: [['2', 'µF']] }).includes('series, in parallel or mixed')) throw new Error('a missing mode should be explained');
  const charges = readProblemReply({ caseId: 'superposition', positionUnit: 'cm', charges: [['2', 'µC', '0', '0'], ['-3', 'µC', '10', '0']], point: ['5', '0'], asks: 'E' });
  assertEqual(JSON.stringify(charges.listProblem), JSON.stringify({ positionUnit: 'cm', charges: [['2', 'µC', '0', '0'], ['-3', 'µC', '10', '0']], point: ['5', '0'], pointCharge: ['', 'µC'], asks: 'E' }));
  if (!error({ caseId: 'superposition', positionUnit: 'cm', charges: [['2', 'µC', '0', '0']] }).includes('point P')) throw new Error('a missing point should be explained');
});

test('counts significant figures the way a physics class does', () => {
  const cases = [
    ['2', 1], ['2.0', 2], ['0.050', 2], ['20', 2], ['1.50', 3], ['3e6', 1], ['3.0e6', 2],
    ['2.5×10^-6', 2], ['-4.00', 3], ['.5', 1], ['1200', 4], ['0', 1], ['0.00', 2], ['x', null],
  ];
  for (const [text, figures] of cases) {
    if (countSigFigs(text) !== figures) throw new Error(`${text}: expected ${figures}, got ${countSigFigs(text)}`);
  }
});

test('exact numbers (turns, whole e, whole unitless numbers, right angles) never limit rounding', () => {
  assertEqual(isExact('count', 'turns', 50), true);
  assertEqual(isExact('charge', 'e', -1), true);
  assertEqual(isExact('charge', 'e', 1.5), false);
  assertEqual(isExact('ratio', NO_UNIT, 1), true);
  assertEqual(isExact('ratio', NO_UNIT, 4.7), false);
  assertEqual(isExact('angle', '°', 90), true);
  assertEqual(isExact('angle', '°', 0), true);
  assertEqual(isExact('angle', 'rad', Math.PI), true);
  assertEqual(isExact('angle', '°', 30), false);
  assertEqual(isExact('length', 'cm', 2), false);
  const given = (text, category, unit) => ({ text, number: Number(text), category, unit, shown: `${text} ${unit}` });
  const fewest = fewestSigFigs([given('50', 'count', 'turns'), given('90', 'angle', '°'), given('2.50', 'length', 'cm'), given('3.0', 'charge', 'µC')]);
  assertEqual(fewest.figures, 2);
  assertEqual(fewest.shown, '3.0 µC');
  assertEqual(fewestSigFigs([given('50', 'count', 'turns')]), null);
});

test('rounds to a number of significant figures, keeping zeros that count', () => {
  assertEqual(formatSigFigs(17975, 2), '1.8×10⁴');
  assertEqual(formatSigFigs(179750, 2), '1.8×10⁵');
  assertEqual(formatSigFigs(3, 2), '3.0');
  assertEqual(formatSigFigs(0.000123456, 3), '1.23×10⁻⁴');
  assertEqual(formatSigFigs(9.96e6, 2), '1.0×10⁷');
  assertEqual(formatSigFigs(-0.0526, 1), '−0.05');
  assertEqual(formatSigFigs(1234, 2), '1.2×10³');
  assertEqual(formatSigFigs(71.9, 1), '7×10¹');
  assertEqual(formatSigFigs(99.7, 2), '1.0×10²');
  assertEqual(formatSigFigs(44.94, 2), '45');
});

test('the significant-figures line appears only when rounding changes the answer', () => {
  const line = sigFigLine({ figures: 2, shown: '2.0 cm' }, 179750, 'N/C');
  if (!line.includes('To 2 significant figures') || !line.includes('2.0 cm') || !line.includes('1.8×10⁵ N/C')) throw new Error(line);
  assertEqual(sigFigLine({ figures: 4, shown: '2.000 cm' }, 179750, 'N/C'), '');
  assertEqual(sigFigLine(null, 179750, 'N/C'), '');
  assertEqual(sigFigLine({ figures: 1, shown: '2 A' }, 0.002, 'T'), ''); // already 0.002 T
  if (!sigFigLine({ figures: 2, shown: '3.0 V' }, 3, 'A').includes('3.0 A')) throw new Error('3 A to 2 figures should show 3.0 A');
  if (!sigFigTableLine({ figures: 1, shown: '6 Ω' }).includes('Round each to 1 significant figure,')) throw new Error('table line');
});

slowTest('word problems in the real app: pasting a problem opens its screen, fills in the values and solves it', async () => {
  const problems = await checkWordProblem();
  assertEqual(problems.length ? `\n${problems.join('\n')}` : 'none', 'none');
});

slowTest('every screen opens: each tab, case, sample (solved with Find), practice and Study section works', async () => {
  const problems = await checkEveryScreen();
  assertEqual(problems.length ? `\n${problems.join('\n')}` : 'none', 'none');
});

document.getElementById('summary').textContent = 'Opening every screen…';
await Promise.all(slowTests);
const passed = results.filter((r) => r.passed).length;
document.title = `${passed}/${results.length} tests passed`;
document.getElementById('summary').textContent = document.title;
document.getElementById('results').innerHTML = results
  .map((r) => `<li class="${r.passed ? 'pass' : 'fail'}">${r.passed ? '✓' : '✗'} ${r.name}${r.passed ? '' : `: ${r.message}`}</li>`)
  .join('');
window.testResults = results;

