// Practice problems for the series/parallel screens: random parts, a random connection, and one
// number to find. The level sets how many steps it takes:
//   easy    the equivalent resistance or capacitance of two parts (one formula)
//   medium  the total current or charge from a battery (equivalent first, then one more equation)
//   hard    one part's value, like V₂ or U₁ (equivalent, total, then that part)
// Medium and hard problems are in series, in parallel or mixed, a third of the time each.

import { bestUnit, formatNumber, toSI } from './units.js';
import { parseConnection, solveMixed } from './mixedCircuit.js';

// The mixed layouts practice uses, the common textbook ones. `words` describes the layout with
// each part's name from `name(n)`.
const MIXED_LAYOUTS = [
  { connection: '(#1 || #2) + #3', words: (name) => `${name(1)} and ${name(2)} are in parallel, and that pair is in series with ${name(3)}` },
  { connection: '#1 || (#2 + #3)', words: (name) => `${name(2)} and ${name(3)} are in series, and that pair is in parallel with ${name(1)}` },
  { connection: '(#1 || #2) + (#3 || #4)', words: (name) => `${name(1)} and ${name(2)} are in parallel, ${name(3)} and ${name(4)} are in parallel, and the two pairs are in series` },
  { connection: '(#1 + #2) || (#3 + #4)', words: (name) => `${name(1)} and ${name(2)} are in series, ${name(3)} and ${name(4)} are in series, and the two branches are in parallel` },
];
const partCount = (layout) => layout.connection.match(/#/g).length;

// `practice` (from the view's config):
//   values, batteries  the part values (in the part's default unit) and battery volts to pick from
//   equivalent, total  { key, symbol, name, category } for R_eq / C_eq and I / Q, named to follow
//                      "Find the" ("equivalent resistance")
//   each               [{ key, letter, name, category }]: what can be asked of one part, named to
//                      go before the part ("voltage across")
//   levels             { easy, medium, hard }: a few words on what each level asks for

const pick = (list, random) => list[Math.floor(random() * list.length)];

// `count` different values from the list, in a random order.
function pickDistinct(list, count, random) {
  const left = [...list];
  return Array.from({ length: count }, () => left.splice(Math.floor(random() * left.length), 1)[0]);
}

// Returns { level, mode, connection, words, parts: [[value, unit]], battery: [value, 'V'] or null,
// target, partIndex, symbol, name, category, answerSI, answerUnit } where target is the Find row
// that shows the answer (equivalent, total or 'each'), and partIndex is the part asked about on
// hard problems. connection (like "(R1 || R2) + R3") and words are '' unless mode is 'mixed'.
export function makeCombinationProblem(config, level, random = Math.random) {
  const { part, practice } = config;
  const roll = random();
  const mode = level === 'easy' ? (roll < 0.5 ? 'series' : 'parallel') : ['series', 'parallel', 'mixed'][Math.floor(roll * 3)];
  const layout = mode === 'mixed' ? pick(MIXED_LAYOUTS, random) : null;
  const count = level === 'easy' ? 2 : layout ? partCount(layout) : 2 + Math.floor(random() * 2);
  const parts = pickDistinct(practice.values, count, random).map((value) => [String(value), part.defaultUnit]);
  const battery = level === 'easy' ? null : [String(pick(practice.batteries, random)), 'V'];
  const values = parts.map(([value, unit]) => toSI(Number(value), part.category, unit));
  const volts = battery && Number(battery[0]);
  const connection = layout ? layout.connection.replace(/#/g, part.letter) : '';
  const result = layout ? solveMixedProblem(config, connection, values, volts) : config.combine(values, mode, volts);

  let asked;
  let partIndex = null;
  let answerSI;
  if (level === 'easy') {
    asked = { ...practice.equivalent, target: practice.equivalent.key };
    answerSI = result[practice.equivalent.key];
  } else if (level === 'medium') {
    asked = { ...practice.total, target: practice.total.key };
    answerSI = result[practice.total.key];
  } else {
    partIndex = Math.floor(random() * count);
    const quantity = pick(practice.each, random);
    const n = partIndex + 1;
    asked = { ...quantity, target: 'each', symbol: `<i>${quantity.letter}</i><sub>${n}</sub>`, name: `${quantity.name} <i>${part.letter}</i><sub>${n}</sub>` };
    answerSI = result.each[partIndex][quantity.key];
  }
  return {
    level,
    mode,
    connection,
    words: layout ? layout.words((n) => `<i>${part.letter}</i><sub>${n}</sub>`) : '',
    parts,
    battery,
    target: asked.target,
    partIndex,
    symbol: asked.symbol,
    name: asked.name,
    category: asked.category,
    answerSI,
    answerUnit: bestUnit(answerSI, asked.category)[0],
  };
}

// A mixed circuit's results, in the same shape as config.combine's.
function solveMixedProblem(config, connection, values, volts) {
  const { tree } = parseConnection(connection, values.length, config.part.letter);
  const solution = solveMixed(tree, Object.fromEntries(values.map((value, i) => [i + 1, value])), config.mixed, volts);
  return config.mixed.result(solution, values.map((_, i) => ({ number: i + 1 })));
}

// The Hint for a practice problem: how many steps it takes and how to do the first, combining the
// parts into one, with no numbers. Resistors add in series and capacitors in parallel
// (`config.mixed.adds`); the other connection adds inverses.
export function combinationHintHtml(problem, config) {
  const { plural } = config.part;
  const quantities = `${config.practice.equivalent.name.replace('equivalent ', '')}s`; // "resistances"
  const rule =
    problem.mode === 'mixed'
      ? 'innermost group first, using the series and parallel rules'
      : problem.mode === config.mixed.adds
        ? `these are in ${problem.mode}, so the ${quantities} simply add`
        : `these are in ${problem.mode}, so add the inverses, then flip`;
  const steps = { easy: 1, medium: 2, hard: 3 }[problem.level];
  if (steps === 1) return `<p class="practice-hint"><b>Hint:</b> ${rule.charAt(0).toUpperCase()}${rule.slice(1)}.</p>`;
  const combine = `combine the ${plural.toLowerCase()} into one${problem.mode === 'mixed' ? ',' : ':'} ${rule}`;
  return `<p class="practice-hint"><b>Hint:</b> this takes ${steps} steps. First ${combine}.</p>`;
}

// A sentence like "R₁ = 4 Ω, R₂ = 6 Ω and R₃ = 12 Ω are connected in parallel to a 12 V battery.
// Find the voltage across R₂, V₂."
export function describeCombinationProblem(problem, part) {
  const values = problem.parts.map(([value, unit], i) => `<i>${part.letter}</i><sub>${i + 1}</sub> = ${formatNumber(Number(value))} ${unit}`);
  const list = `${values.slice(0, -1).join(', ')} and ${values.at(-1)}`;
  const battery = problem.battery ? ` to a ${problem.battery[0]} ${problem.battery[1]} battery` : '';
  const find = `Find the ${problem.name}, ${problem.symbol}.`;
  if (problem.mode === 'mixed') return `${list} are connected${battery} as ${problem.connection}: ${problem.words}. ${find}`;
  return `${list} are connected in ${problem.mode}${battery}. ${find}`;
}

