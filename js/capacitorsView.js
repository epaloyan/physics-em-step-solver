// The Series & parallel case of Capacitors & dielectrics: capacitors on the shared series/parallel
// screen, with Find for C_eq, the total charge, or each capacitor's charge, voltage and energy.

import { capacitorsTab } from './topics.js';
import { formatNumber, readable } from './units.js';
import { combineCapacitors, MAX_CAPACITORS, missingForCapacitors } from './capacitors.js';
import { sigFigLineReadable, sigFigTableLine } from './sigFigs.js';
import { answerBox, createCombinationView, eachTable, stage, sub } from './combinationView.js';

const TARGETS = {
  Ceq: { symbol: '<i>C</i><sub>eq</sub>', name: 'Equivalent capacitance' },
  Q: { symbol: '<i>Q</i>', name: 'Total charge from the battery' },
  each: { symbol: '<i>U<sub>i</sub></i>', name: 'Charge, voltage and energy of each capacitor' },
};

function answerCard(result, { typed, target, fewest }) {
  if (target === 'Ceq') return answerBox(TARGETS.Ceq.name, `<div class="big"><i>C</i><sub>eq</sub> = <span class="val">${readable(result.Ceq, 'capacitance')}</span></div>${sigFigLineReadable(fewest, result.Ceq, 'capacitance')}`);
  if (target === 'Q') return answerBox(TARGETS.Q.name, `<div class="big"><i>Q</i> = <span class="val">${readable(result.Q, 'charge')}</span></div>${sigFigLineReadable(fewest, result.Q, 'charge')}`);
  const rows = result.each
    .map(({ Q, V, U }, i) => `<tr><th scope="row"><i>C</i>${sub(typed[i].number)}</th><td>${readable(Q, 'charge')}</td><td>${readable(V, 'voltage')}</td><td>${readable(U, 'energy')}</td></tr>`)
    .join('');
  return answerBox(TARGETS.each.name, eachTable(['Charge', 'Voltage', 'Energy'], rows) + sigFigTableLine(fewest));
}

// Steps use prefixed values with units (7.2 µC / 2 µF = 3.6 V), as students work them by hand;
// written as powers of ten they'd run off a phone screen. Each result gets its own line.
const F = (value) => readable(value, 'capacitance');
const C = (value) => readable(value, 'charge');
const V = (value) => readable(value, 'voltage');
const J = (value) => readable(value, 'energy');
const lines = (...rows) => rows.map((row) => `<div class="eq">${row}</div>`).join('');

function stepsCard(result, { typed, volts, target, mode }) {
  const symbols = typed.map(({ number }) => `<i>C</i>${sub(number)}`);
  const values = typed.map(({ si }) => F(si));
  const stages = [];
  if (mode === 'parallel') {
    stages.push(
      stage(1, 'Add the capacitances', `<div class="alg">
        ${lines(`<i>C</i><sub>eq</sub> = ${symbols.join(' + ')}`, `= ${values.join(' + ')}`, `= ${F(result.Ceq)}`)}
        <div class="note">Side by side, the plates act like one capacitor with more plate area, so capacitances add. That’s the reverse of resistors.</div>
      </div>`),
    );
  } else {
    const inverse = formatNumber(1 / result.Ceq);
    stages.push(
      stage(1, 'Add the inverses, then flip', `<div class="alg">
        ${lines(`1/<i>C</i><sub>eq</sub> = ${symbols.map((symbol) => `1/${symbol}`).join(' + ')}`, `= ${values.map((value) => `1/(${value})`).join(' + ')}`, `= ${inverse} F⁻¹`)}
        <div class="note">In series each capacitor holds the same charge and their voltages add, so the inverses add. That’s the reverse of resistors.</div>
        ${lines(`<i>C</i><sub>eq</sub> = 1 / (${inverse} F⁻¹)`, `= ${F(result.Ceq)}`)}
        <div class="note">Smaller than the smallest capacitor</div>
      </div>`),
    );
  }
  if (volts !== null) {
    stages.push(
      stage(2, 'Total charge', `<div class="alg">
        ${lines(`<i>Q</i> = <i>C</i><sub>eq</sub>·<i>V</i> = ${F(result.Ceq)} × ${V(volts)}`, `= ${C(result.Q)}`)}
        <div class="note">The battery sees the whole combination as one capacitor C<sub>eq</sub></div>
      </div>`),
    );
  }
  if (target === 'each') stages.push(stage(3, 'Each capacitor', eachCapacitorSteps(result, typed, volts, mode)));
  return `<div class="card block">${stages.join('')}</div>`;
}

function eachCapacitorSteps(result, typed, volts, mode) {
  const rows = result.each
    .map(({ C: capacitance, Q, V: drop, U }, i) => {
      const n = sub(typed[i].number);
      const chargeAndVoltage =
        mode === 'series'
          ? [`<i>Q</i>${n} = <i>Q</i> = ${C(Q)}`, `<i>V</i>${n} = <i>Q</i> / <i>C</i>${n} = ${C(result.Q)} / ${F(capacitance)}`, `= ${V(drop)}`]
          : [`<i>V</i>${n} = <i>V</i> = ${V(volts)}`, `<i>Q</i>${n} = <i>C</i>${n}·<i>V</i> = ${F(capacitance)} × ${V(volts)}`, `= ${C(Q)}`];
      return lines(...chargeAndVoltage, `<i>U</i>${n} = ½·<i>Q</i>${n}·<i>V</i>${n}`, `= ½ × ${C(Q)} × ${V(drop)}`, `= ${J(U)}`);
    })
    .join('');
  const check =
    mode === 'series'
      ? `Check: the voltages add up to the battery’s, ${result.each.map(({ V: drop }) => V(drop)).join(' + ')} = ${V(volts)}`
      : `Check: the charges add up to the total, ${result.each.map(({ Q }) => C(Q)).join(' + ')} = ${C(result.Q)}`;
  const why =
    mode === 'series'
      ? 'In series every capacitor holds the same charge, and the battery’s voltage is shared, with the smallest capacitor taking the most'
      : 'In parallel every capacitor has the battery’s full voltage, and the charge is shared';
  return `<div class="alg"><div class="note">${why}</div>${rows}<div class="note">${check}</div></div>`;
}

// Exported for tests, which make practice problems from it.
export const capacitorsConfig = {
  topic: capacitorsTab.cases.find((candidate) => candidate.kind === 'capacitors'),
  tabId: capacitorsTab.id,
  idPrefix: 'cs',
  part: { letter: 'C', noun: 'capacitor', plural: 'Capacitors', category: 'capacitance', defaultUnit: 'µF', max: MAX_CAPACITORS },
  targets: TARGETS,
  withoutBattery: 'Ceq',
  combine: combineCapacitors,
  missing: missingForCapacitors,
  answerCard,
  stepsCard,
  practice: {
    values: [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 30],
    batteries: [6, 9, 12, 24, 50, 100],
    equivalent: { key: 'Ceq', symbol: TARGETS.Ceq.symbol, name: 'equivalent capacitance', category: 'capacitance' },
    total: { key: 'Q', symbol: TARGETS.Q.symbol, name: 'total charge from the battery', category: 'charge' },
    each: [
      { key: 'Q', letter: 'Q', name: 'charge on', category: 'charge' },
      { key: 'V', letter: 'V', name: 'voltage across', category: 'voltage' },
      { key: 'U', letter: 'U', name: 'energy stored in', category: 'energy' },
    ],
    levels: { easy: 'equivalent capacitance', medium: 'total charge', hard: 'one capacitor’s charge, voltage or energy' },
  },
  mixed: {
    adds: 'parallel',
    flow: { letter: 'Q', name: 'charge', category: 'charge' },
    voltageOf: (charge, capacitance) => charge / capacitance,
    flowOf: (volts, capacitance) => capacitance * volts,
    voltageExpr: (charge, capacitance) => `${charge} / ${capacitance}`,
    flowExpr: (volts, capacitance) => `${capacitance} × ${volts}`,
    totalStep: ({ equivalent, flow }, volts) =>
      `<div class="eq"><i>Q</i> = <i>C</i><sub>eq</sub>·<i>V</i> = ${readable(equivalent, 'capacitance')} × ${readable(volts, 'voltage')}</div><div class="eq">= ${readable(flow, 'charge')}</div>`,
    result: ({ equivalent, flow, parts }, typed) => ({
      Ceq: equivalent,
      Q: flow,
      each: parts && typed.map(({ number }) => ({ C: parts[number].value, Q: parts[number].flow, V: parts[number].volts, U: 0.5 * parts[number].flow * parts[number].volts })),
    }),
  },
};

export const capacitorsView = createCombinationView(capacitorsConfig);
