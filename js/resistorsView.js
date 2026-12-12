// The Series & parallel case of Circuits: resistors on the shared series/parallel screen, with
// Find for R_eq, the total current, or each resistor's current, voltage and power.

import { circuits } from './topics.js';
import { formatNumber, readable } from './units.js';
import { combineResistors, MAX_RESISTORS, missingForResistors } from './resistors.js';
import { sigFigLineReadable, sigFigTableLine } from './sigFigs.js';
import { answerBox, createCombinationView, eachTable, stage, sub, term } from './combinationView.js';

const TARGETS = {
  Req: { symbol: '<i>R</i><sub>eq</sub>', name: 'Equivalent resistance' },
  I: { symbol: '<i>I</i>', name: 'Total current from the battery' },
  each: { symbol: '<i>P<sub>i</sub></i>', name: 'Current, voltage and power of each resistor' },
};

function answerCard(result, { typed, target, fewest }) {
  if (target === 'Req') return answerBox(TARGETS.Req.name, `<div class="big"><i>R</i><sub>eq</sub> = <span class="val">${readable(result.Req, 'resistance')}</span></div>${sigFigLineReadable(fewest, result.Req, 'resistance')}`);
  if (target === 'I') return answerBox(TARGETS.I.name, `<div class="big"><i>I</i> = <span class="val">${readable(result.I, 'current')}</span></div>${sigFigLineReadable(fewest, result.I, 'current')}`);
  const rows = result.each
    .map(({ I, V, P }, i) => `<tr><th scope="row"><i>R</i>${sub(typed[i].number)}</th><td>${readable(I, 'current')}</td><td>${readable(V, 'voltage')}</td><td>${readable(P, 'power')}</td></tr>`)
    .join('');
  return answerBox(TARGETS.each.name, eachTable(['Current', 'Voltage', 'Power'], rows) + sigFigTableLine(fewest));
}

function stepsCard(result, { typed, volts, target, mode }) {
  const symbols = typed.map(({ number }) => `<i>R</i>${sub(number)}`);
  const values = typed.map(({ si }) => term(si));
  const stages = [];
  if (mode === 'series') {
    stages.push(
      stage(1, 'Add the resistances', `<div class="alg">
        <div class="eq"><i>R</i><sub>eq</sub> = ${symbols.join(' + ')}</div>
        <div class="eq">= ${values.join(' + ')} = ${formatNumber(result.Req)} Ω</div>
        <div class="note">In series the current goes through each resistor in turn, so their resistances add</div>
      </div>`),
    );
  } else {
    const inverse = 1 / result.Req;
    stages.push(
      stage(1, 'Add the inverses, then flip', `<div class="alg">
        <div class="eq">1/<i>R</i><sub>eq</sub> = ${symbols.map((symbol) => `1/${symbol}`).join(' + ')}</div>
        <div class="eq">= ${values.map((value) => `1/${value}`).join(' + ')}</div>
        <div class="eq">= ${formatNumber(inverse)} Ω⁻¹</div>
        <div class="note">In parallel each resistor is another path for the current, so the inverses add</div>
        <div class="eq"><i>R</i><sub>eq</sub> = 1 / ${term(inverse)} = ${formatNumber(result.Req)} Ω</div>
        <div class="note">Smaller than the smallest resistor, since more paths let more current through</div>
      </div>`),
    );
  }
  if (volts !== null) {
    stages.push(
      stage(2, 'Total current from Ohm’s law', `<div class="alg">
        <div class="eq"><i>I</i> = <i>V</i> / <i>R</i><sub>eq</sub> = ${term(volts)} / ${term(result.Req)} = ${formatNumber(result.I)} A</div>
        <div class="note">The battery sees the whole combination as one resistor R<sub>eq</sub></div>
      </div>`),
    );
  }
  if (target === 'each') stages.push(stage(3, 'Each resistor', eachResistorSteps(result, typed, volts, mode)));
  return `<div class="card block">${stages.join('')}</div>`;
}

function eachResistorSteps(result, typed, volts, mode) {
  const rows = result.each
    .map(({ R, I, V, P }, i) => {
      const n = sub(typed[i].number);
      // One quantity per line, so each fits on a phone.
      const lines =
        mode === 'series'
          ? [`<i>I</i>${n} = <i>I</i> = ${formatNumber(I)} A`, `<i>V</i>${n} = <i>I</i>·<i>R</i>${n} = ${term(result.I)} × ${term(R)} = ${formatNumber(V)} V`]
          : [`<i>V</i>${n} = <i>V</i> = ${formatNumber(volts)} V`, `<i>I</i>${n} = <i>V</i> / <i>R</i>${n} = ${term(volts)} / ${term(R)} = ${formatNumber(I)} A`];
      lines.push(`<i>P</i>${n} = <i>I</i>${n}·<i>V</i>${n} = ${term(I)} × ${term(V)} = ${formatNumber(P)} W`);
      return lines.map((line) => `<div class="eq">${line}</div>`).join('');
    })
    .join('');
  const check =
    mode === 'series'
      ? `Check: the voltages add up to the battery’s, ${result.each.map(({ V }) => formatNumber(V)).join(' + ')} = ${formatNumber(volts)} V`
      : `Check: the currents add up to the total, ${result.each.map(({ I }) => formatNumber(I)).join(' + ')} = ${formatNumber(result.I)} A`;
  const why =
    mode === 'series'
      ? 'In series the same current flows through every resistor, and the battery’s voltage is shared'
      : 'In parallel every resistor has the battery’s full voltage, and the current is shared';
  return `<div class="alg"><div class="note">${why}</div>${rows}<div class="note">${check}</div></div>`;
}

// Exported for tests, which make practice problems from it.
export const resistorsConfig = {
  topic: circuits.cases.find((candidate) => candidate.kind === 'resistors'),
  tabId: circuits.id,
  idPrefix: 'rs',
  part: { letter: 'R', noun: 'resistor', plural: 'Resistors', category: 'resistance', defaultUnit: 'Ω', max: MAX_RESISTORS },
  targets: TARGETS,
  withoutBattery: 'Req',
  combine: combineResistors,
  missing: missingForResistors,
  answerCard,
  stepsCard,
  practice: {
    values: [2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 24, 30, 40, 60],
    batteries: [3, 6, 9, 12, 24],
    equivalent: { key: 'Req', symbol: TARGETS.Req.symbol, name: 'equivalent resistance', category: 'resistance' },
    total: { key: 'I', symbol: TARGETS.I.symbol, name: 'total current from the battery', category: 'current' },
    each: [
      { key: 'I', letter: 'I', name: 'current through', category: 'current' },
      { key: 'V', letter: 'V', name: 'voltage across', category: 'voltage' },
      { key: 'P', letter: 'P', name: 'power used by', category: 'power' },
    ],
    levels: { easy: 'equivalent resistance', medium: 'total current', hard: 'one resistor’s current, voltage or power' },
  },
  mixed: {
    adds: 'series',
    flow: { letter: 'I', name: 'current', category: 'current' },
    voltageOf: (current, resistance) => current * resistance,
    flowOf: (volts, resistance) => volts / resistance,
    voltageExpr: (current, resistance) => `${current} × ${resistance}`,
    flowExpr: (volts, resistance) => `${volts} / ${resistance}`,
    totalStep: ({ equivalent, flow }, volts) =>
      `<div class="eq"><i>I</i> = <i>V</i> / <i>R</i><sub>eq</sub> = ${readable(volts, 'voltage')} / ${readable(equivalent, 'resistance')}</div><div class="eq">= ${readable(flow, 'current')}</div>`,
    result: ({ equivalent, flow, parts }, typed) => ({
      Req: equivalent,
      I: flow,
      each: parts && typed.map(({ number }) => ({ R: parts[number].value, I: parts[number].flow, V: parts[number].volts, P: parts[number].flow * parts[number].volts })),
    }),
  },
};

export const resistorsView = createCombinationView(resistorsConfig);
