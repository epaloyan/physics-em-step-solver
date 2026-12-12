// Finds the shortest chain of equations that connects what the user knows to what they want,
// then solves it one equation at a time. `known` maps variable keys to SI values.
//
// Returns one of:
//   { steps, equation, value, note }   solved; each step is { equation, target, algebra, value, known }
//   { equation, error }                a step fits but these values don't work in it
//   { error }                          an input is impossible, like a negative length
//   { missing: [{ equation, needs }] } no chain exists yet; `needs` lists the values to add
export function solve(topic, known, target) {
  const impossible = Object.keys(known).find((key) => mustBePositive(topic.variables[key]) && known[key] < 0);
  if (impossible) {
    return { error: `${topic.variables[impossible].name} can’t be negative. Check the value, and leave out minus signs for sizes like lengths, areas and times.` };
  }

  const plan = planSteps(topic, new Set(Object.keys(known)), target, new Set([target]), MAX_DEPTH);
  if (!plan) {
    const missing = topic.equations
      .filter((equation) => equation.solveFor[target])
      .map((equation) => ({ equation, needs: equation.variables.filter((key) => key !== target && !(key in known)) }));
    return { missing };
  }

  const values = { ...known };
  const steps = [];
  for (const { equation, target: stepTarget } of plan) {
    const { steps: algebra, compute } = equation.solveFor[stepTarget];
    let value;
    try {
      value = compute(values);
    } catch (error) {
      return { equation, error: error.message };
    }
    const problem = valueProblem(topic, equation, stepTarget, value, values);
    if (problem) return { equation, error: problem };
    steps.push({ equation, target: stepTarget, algebra, value, known: { ...values } });
    values[stepTarget] = value;
  }

  const last = steps.at(-1);
  // An equation's note can depend on the answer and on every value known or found along the way.
  return { steps, equation: last.equation, value: last.value, note: last.equation.note?.(target, last.value, values) ?? null };
}

// Sizes that can only be positive. A variable marked `signed` (a position along an axis) is the exception.
const POSITIVE_CATEGORIES = new Set(['length', 'area', 'time', 'mass', 'count', 'electrons', 'turnDensity', 'resistance', 'resistivity', 'capacitance', 'inductance', 'frequency', 'wavelength', 'intensity', 'pressure']);
const mustBePositive = (variable) => POSITIVE_CATEGORIES.has(variable?.category) && !variable.signed;

// Explains why a computed value can't be shown, or returns null when it's fine.
function valueProblem(topic, equation, target, value, values) {
  const inputs = equation.variables.filter((key) => key !== target).map((key) => values[key]);
  const usedZero = inputs.includes(0);
  if (Number.isNaN(value)) {
    return usedZero
      ? 'This divides by zero: one of the values in a denominator is 0. Change it and try again.'
      : 'These values don’t give a real answer (for example, the square root of a negative number). Check the signs of the values.';
  }
  if (!Number.isFinite(value)) {
    return usedZero
      ? 'This divides by zero: one of the values in a denominator is 0. Change it and try again.'
      : 'The answer is too large for the app to work with (beyond 10^308). Check each power of ten for a typo, like 3e40 instead of 3e-40.';
  }
  // A real 0 (like E inside a shell) is fine; a 0 that came from extreme powers of ten is not.
  const extremeInput = inputs.some((input) => Math.abs(input) < 1e-150 || Math.abs(input) > 1e150);
  if (value === 0 && !usedZero && extremeInput) {
    return 'The answer is too small for the app to work with (below 10^-308). Check each power of ten for a typo.';
  }
  if (value < 0 && mustBePositive(topic.variables[target])) {
    return `These values give a negative ${topic.variables[target].name.toLowerCase()}, which isn’t possible. Check the signs of the values you entered.`;
  }
  return null;
}

// How many equations deep to look for in-between quantities. Textbook problems rarely need more.
const MAX_DEPTH = 3;

// Returns the shortest list of { equation, target } that reaches `target` from `knownKeys`, or null.
// `visiting` holds the quantities already being looked for, so the search never goes in circles.
function planSteps(topic, knownKeys, target, visiting, depth) {
  if (knownKeys.has(target)) return [];
  let best = null;
  for (const equation of topic.equations) {
    if (!equation.solveFor[target]) continue;
    const missing = equation.variables.filter((key) => key !== target && !knownKeys.has(key));
    if (missing.some((key) => visiting.has(key)) || (missing.length > 0 && depth === 0)) continue;

    const steps = [];
    const have = new Set(knownKeys);
    let reachable = true;
    for (const key of missing) {
      const subSteps = planSteps(topic, have, key, new Set([...visiting, key]), depth - 1);
      if (!subSteps) {
        reachable = false;
        break;
      }
      steps.push(...subSteps);
      subSteps.forEach((step) => have.add(step.target));
    }
    if (!reachable) continue;
    steps.push({ equation, target });
    if (!best || isSimpler(steps, best)) best = steps;
  }
  return best;
}

// Fewer equations wins; on a tie, the one with fewer variables to follow.
function isSimpler(steps, other) {
  if (steps.length !== other.length) return steps.length < other.length;
  const size = (list) => list.reduce((total, step) => total + step.equation.variables.length, 0);
  return size(steps) < size(other);
}

// The blank quantities that a chain of equations connects to what's typed, in the order the
// topic lists them. Pressing Enter solves the one when there's exactly one.
export function findableTargets(topic, known) {
  return Object.keys(topic.variables).filter((key) => {
    if (key in known) return false;
    const result = solve(topic, known, key);
    return Boolean(result.steps || result.equation);
  });
}
