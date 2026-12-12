// Practice problems for Several charges: random charges on a centimeter grid and a point P. The
// level sets how much vector work it takes:
//   easy    two charges on the x-axis and P on the axis too: one direction, with signs
//   medium  two charges on the x-axis and P off it: x and y components
//   hard    three charges anywhere: the net field, or the force on a charge placed at P
// The answer is the size, |E| or |F|; the direction is in the solution.

import { bestUnit, formatNumber, toSI } from './units.js';
import { superpose } from './superposition.js';

const POSITIONS = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5]; // cm
const CHARGE_SIZES = [1, 2, 3, 4, 5, 6, 8, 9]; // µC
const TRIES = 50;
// The net field must be at least this share of the biggest single field, so the charges don't
// nearly cancel, where a small slip would look like a big error.
const MIN_SHARE = 0.1;

const pick = (list, random) => list[Math.floor(random() * list.length)];
const randomCharge = (random) => (random() < 0.5 ? -1 : 1) * pick(CHARGE_SIZES, random);

// Positions for each charge and P, in cm, as [[x, y], …] with P last, all at different spots.
function placeAll(level, random) {
  const spots = [];
  const taken = (spot) => spots.some(([x, y]) => x === spot[0] && y === spot[1]);
  const place = (makeSpot) => {
    let spot = makeSpot();
    while (taken(spot)) spot = makeSpot();
    spots.push(spot);
  };
  const onAxis = () => [pick(POSITIONS, random), 0];
  const anywhere = () => [pick(POSITIONS, random), pick(POSITIONS, random)];
  if (level === 'hard') {
    for (let i = 0; i < 4; i++) place(anywhere);
  } else {
    place(onAxis);
    place(onAxis);
    place(level === 'easy' ? onAxis : () => [pick(POSITIONS, random), pick(POSITIONS.filter((y) => y !== 0), random)]);
  }
  return spots;
}

// Returns { level, positionUnit, charges: [[value, 'µC', x, y]], point: [x, y], pointCharge:
// [value, 'µC'] (value '' unless the force is asked), target ('E' or 'F'), symbol, name, category,
// answerSI, answerUnit }, shaped like a Several charges sample so Show solution can fill it in.
export function makeChargesProblem(level, random = Math.random) {
  for (let attempt = 0; ; attempt++) {
    const spots = placeAll(level, random);
    const point = spots.pop();
    const charges = spots.map(([x, y]) => [String(randomCharge(random)), 'µC', String(x), String(y)]);
    const asksForce = level === 'hard' && random() < 0.5;
    const pointCharge = asksForce ? [String(randomCharge(random)), 'µC'] : ['', 'µC'];

    const cm = (value) => toSI(Number(value), 'length', 'cm');
    const result = superpose(
      charges.map(([q, unit, x, y]) => ({ q: toSI(Number(q), 'charge', unit), x: cm(x), y: cm(y) })),
      { x: cm(point[0]), y: cm(point[1]) },
    );
    const biggest = Math.max(...result.contributions.map((part) => part.magnitude));
    if (result.magnitude < MIN_SHARE * biggest && attempt < TRIES) continue;

    const answerSI = asksForce ? Math.abs(toSI(Number(pointCharge[0]), 'charge', 'µC')) * result.magnitude : result.magnitude;
    const category = asksForce ? 'force' : 'efield';
    return {
      level,
      positionUnit: 'cm',
      charges,
      point: point.map(String),
      pointCharge,
      target: asksForce ? 'F' : 'E',
      symbol: asksForce ? '|<i>F</i>|' : '|<i>E</i>|',
      name: asksForce ? 'size of the net force on the charge at P' : 'size of the net electric field',
      category,
      answerSI,
      answerUnit: bestUnit(answerSI, category)[0],
    };
  }
}

// The Hint for a practice problem, with no numbers: how many steps, how to find one charge's field,
// and that the fields add as vectors, which is the point of this screen.
export function chargesHintHtml(problem) {
  const force = problem.target === 'F';
  const steps = problem.charges.length + 1 + (force ? 1 : 0);
  const then =
    problem.level === 'easy'
      ? 'Then do the same for <i>q</i><sub>2</sub> and add them along the line, with a sign for each direction.'
      : 'Then do the same for each charge and add the x parts and the y parts.';
  return `<p class="practice-hint"><b>Hint:</b> this takes ${steps} steps. First find <i>q</i><sub>1</sub>’s field at P on its own with <span class="hint-eq"><i>E</i> = <i>k</i>·|<i>q</i>| / <i>r</i>²</span>, pointing away from a positive charge and toward a negative one. ${then}${
    force ? ' Last, multiply by the charge at P: <span class="hint-eq"><i>F</i> = <i>q</i>·<i>E</i></span>.' : ''
  }</p>`;
}

// A sentence like "q₁ = +3 µC at (−2, 0) cm and q₂ = −5 µC at (4, 0) cm. Find the size of the net
// electric field at P = (1, 3) cm, |E|."
export function describeChargesProblem(problem) {
  const signed = (value) => (Number(value) > 0 ? `+${value}` : formatNumber(Number(value)));
  const at = ([x, y]) => `(${formatNumber(Number(x))}, ${formatNumber(Number(y))}) cm`;
  const charges = problem.charges.map(([q, unit, x, y], i) => `<i>q</i><sub>${i + 1}</sub> = ${signed(q)} ${unit} at ${at([x, y])}`);
  const list = charges.length > 1 ? `${charges.slice(0, -1).join(', ')} and ${charges.at(-1)}` : charges[0];
  const atP = problem.target === 'F' ? ` A ${signed(problem.pointCharge[0])} ${problem.pointCharge[1]} charge sits at P = ${at(problem.point)}.` : '';
  const where = problem.target === 'F' ? '' : ` at P = ${at(problem.point)}`;
  return `${list}.${atP} Find the ${problem.name}${where}, ${problem.symbol}.`;
}
