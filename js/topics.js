import { formatNumber, NO_UNIT } from './units.js';
import { circuitGraphHtml, CURVES } from './circuitGraph.js';

// Physics data for each topic: its variables, the equations that connect them,
// how to rearrange each equation for each variable, and sample problems.
// In equation text, {key} stands for a variable or constant and is filled in when displayed.

export const COULOMB_K = 8.9875e9;
export const MU_0 = 4 * Math.PI * 1e-7;
export const EPSILON_0 = 8.8541878e-12;

export const BRANCHES = [
  { id: 'electricity', label: 'Electricity' },
  { id: 'magnetism', label: 'Magnetism' },
];

// Griffiths-level tabs are marked `level: 'advanced'` and shown in their own group, after the
// intro tabs, wherever topics are listed (the tabs, Study and the formula sheet).
export const ADVANCED_LABEL = 'Advanced (Griffiths)';
export const isAdvanced = (tab) => tab.level === 'advanced';

export const CONSTANTS = {
  k: { symbol: '<i>k</i>', shown: '(8.988×10⁹)' },
  eps0: { symbol: '<i>ε</i><sub>0</sub>', shown: '(8.854×10⁻¹²)' },
  mu0: { symbol: '<i>μ</i><sub>0</sub>', shown: '(4π×10⁻⁷)' },
  pi: { symbol: 'π', shown: 'π' },
  c: { symbol: '<i>c</i>', shown: '(2.998×10⁸)' },
};

function squareRoot(x, message) {
  if (x < 0) throw new Error(message);
  return Math.sqrt(x);
}

// Speeds the app calculates are checked against the speed of light. Faster than c is impossible;
// above about 10% of c, formulas like K = ½mv² (which assume slow speeds) start to be off.
const LIGHT_SPEED = 299792458;

function belowLightSpeed(v) {
  if (Math.abs(v) >= LIGHT_SPEED) {
    throw new Error(
      `That would be ${(Math.abs(v) / LIGHT_SPEED).toFixed(2)} times the speed of light, and nothing moves faster than light. Check the values, especially the units and powers of ten.`,
    );
  }
  return v;
}

// A caution for a speed found from K = ½mv² that's fast enough for relativity to matter, with the
// real speed. Kinetic energy K = ½mv² means K / mc² = v² / 2c², and relativity gives
// v = c·√(1 − 1/γ²) with γ = 1 + K / mc².
const relativisticSpeed = (v) => {
  const gamma = 1 + v ** 2 / (2 * LIGHT_SPEED ** 2);
  const fraction = Math.sqrt(1 - 1 / gamma ** 2);
  return `about ${fraction.toFixed(3)}c (${formatNumber(fraction * LIGHT_SPEED)} m/s)`;
};

function relativityNote(v) {
  if (Math.abs(v) < 0.1 * LIGHT_SPEED) return null;
  return `Caution: that's ${(Math.abs(v) / LIGHT_SPEED).toFixed(2)} times the speed of light, fast enough that K = ½mv² is off. Relativity gives the real speed: ${relativisticSpeed(v)}.`;
}

// A speed from K = ½mv² at or past c means the energy is real but the slow-speed formula has
// broken down, so the message gives the relativistic speed instead of blaming the inputs.
function speedFromKineticEnergy(K, m) {
  const v = squareRoot((2 * K) / m, 'K must be positive to find a speed.');
  if (v >= LIGHT_SPEED) {
    throw new Error(
      `½mv² gives ${(v / LIGHT_SPEED).toFixed(2)} times the speed of light, which means this energy is too high for ½mv² to work. Relativity gives the real speed: ${relativisticSpeed(v)}. If you expected a slow speed, check the units and powers of ten.`,
    );
  }
  return v;
}

// sin θ or cos θ, with the tiny leftovers of rounding (cos 90° comes out as 6×10⁻¹⁷) made exactly 0.
const sine = (th) => (Math.abs(Math.sin(th)) < 1e-12 ? 0 : Math.sin(th));
const cosine = (th) => (Math.abs(Math.cos(th)) < 1e-12 ? 0 : Math.cos(th));

// A sine or cosine that is about to be divided by, refused with `message` when it's 0.
function nonzeroTrig(value, message) {
  if (value === 0) throw new Error(message);
  return value;
}
const SIN_ZERO = 'At this angle sin θ = 0 (the motion or current is along the field), so the magnetic force is 0 whatever the other values are, and they can’t be found from the force.';
const COS_ZERO = 'At this angle cos θ = 0 (the field runs along the coil’s face), so no flux goes through the coil whatever the field or area is, and they can’t be found from the flux.';

function positiveDistance(x, message) {
  if (x <= 0) throw new Error(message);
  return x;
}

function inverseSine(x) {
  if (Math.abs(x) > 1) {
    throw new Error(`sin θ would have to be ${x.toPrecision(3)}, but a sine can never be more than 1. The force is larger than these values can produce.`);
  }
  return Math.asin(x);
}

const variable = (symbol, name, category) => ({ symbol, name, category });

// Electric fields has two cases: one or two point charges (the equation solver), and several
// charges on an x–y grid (superposition, with its own screen).
export const electricFields = {
  id: 'electric-point',
  related: {
    text: 'Charge spread over a sphere, a long line or a big sheet? Gauss’s law handles it with no integral.',
    link: { label: 'Gauss’s law: sphere', tabId: 'gauss', caseId: 'gauss-solid-outside' },
  },
  shape: 'one',
  region: null,
  branch: 'electricity',
  title: 'Electric force and fields',
  blurb:
    "Coulomb's law, the field of a point charge, and the force on a charge in a field. Charges keep their signs, so a negative force means attraction.",
  variables: {
    F: variable('<i>F</i>', 'Electric force', 'force'),
    Q: variable('<i>Q</i>', 'Source charge', 'charge'),
    q: variable('<i>q</i>', 'Test charge', 'charge'),
    r: variable('<i>r</i>', 'Distance between them', 'length'),
    E: variable('<i>E</i>', 'Electric field', 'efield'),
  },
  equations: [
    {
      name: "Coulomb's law",
      form: '{F} = {k}·{Q}·{q} / {r}²',
      variables: ['F', 'Q', 'q', 'r'],
      note: (target, value) => {
        if (target !== 'F' || value === 0) return null;
        return value < 0
          ? 'The force is negative because the charges have opposite signs, so they attract.'
          : 'The force is positive because the charges have the same sign, so they repel.';
      },
      solveFor: {
        F: { steps: [], compute: (V) => (COULOMB_K * V.Q * V.q) / V.r ** 2 },
        Q: {
          steps: [
            ['{F}·{r}² = {k}·{Q}·{q}', 'Multiply both sides by r²'],
            ['{Q} = {F}·{r}² / ({k}·{q})', 'Divide both sides by k·q'],
          ],
          compute: (V) => (V.F * V.r ** 2) / (COULOMB_K * V.q),
        },
        q: {
          steps: [
            ['{F}·{r}² = {k}·{Q}·{q}', 'Multiply both sides by r²'],
            ['{q} = {F}·{r}² / ({k}·{Q})', 'Divide both sides by k·Q'],
          ],
          compute: (V) => (V.F * V.r ** 2) / (COULOMB_K * V.Q),
        },
        r: {
          steps: [
            ['{F}·{r}² = {k}·{Q}·{q}', 'Multiply both sides by r²'],
            ['{r}² = {k}·{Q}·{q} / {F}', 'Divide both sides by F'],
            ['{r} = √({k}·{Q}·{q} / {F})', 'Take the square root (distance is positive)'],
          ],
          compute: (V) =>
            squareRoot(
              (COULOMB_K * V.Q * V.q) / V.F,
              'F must have the same sign as Q·q: positive if the charges repel, negative if they attract. Check the signs.',
            ),
        },
      },
    },
    {
      name: 'the point-charge field formula',
      form: '{E} = {k}·{Q} / {r}²',
      variables: ['E', 'Q', 'r'],
      note: (target, value) =>
        target === 'E' && value < 0 ? 'The field is negative because the source charge is negative: it points toward the charge.' : null,
      solveFor: {
        E: { steps: [], compute: (V) => (COULOMB_K * V.Q) / V.r ** 2 },
        Q: {
          steps: [['{Q} = {E}·{r}² / {k}', 'Multiply both sides by r², then divide by k']],
          compute: (V) => (V.E * V.r ** 2) / COULOMB_K,
        },
        r: {
          steps: [
            ['{r}² = {k}·{Q} / {E}', 'Multiply both sides by r², then divide by E'],
            ['{r} = √({k}·{Q} / {E})', 'Take the square root (distance is positive)'],
          ],
          compute: (V) =>
            squareRoot((COULOMB_K * V.Q) / V.E, 'E must have the same sign as Q. Check the signs.'),
        },
      },
    },
    {
      name: 'the force-on-a-charge formula',
      form: '{F} = {q}·{E}',
      variables: ['F', 'q', 'E'],
      note: (target, value) =>
        target === 'F' && value < 0 ? 'The minus sign means the force points opposite to the field, which happens for a negative charge.' : null,
      solveFor: {
        F: { steps: [], compute: (V) => V.q * V.E },
        q: { steps: [['{q} = {F} / {E}', 'Divide both sides by E']], compute: (V) => V.F / V.E },
        E: { steps: [['{E} = {F} / {q}', 'Divide both sides by q']], compute: (V) => V.F / V.q },
      },
    },
  ],
  examples: [
    {
      title: 'Two point charges',
      text: 'Charges of +3 µC and −5 µC sit 20 cm apart. What force does each feel?',
      values: { Q: ['3', 'µC'], q: ['-5', 'µC'], r: ['20', 'cm'] },
      asks: 'F',
      answerUnit: 'N',
    },
    {
      title: 'Field near a charge',
      text: 'What is the electric field 50 cm from a 2 nC point charge?',
      values: { Q: ['2', 'nC'], r: ['50', 'cm'] },
      asks: 'E',
      answerUnit: 'N/C',
    },
    {
      title: 'Electron in a field',
      text: 'An electron (q = −1 e) sits in a 2.5 kN/C electric field. What force acts on it?',
      values: { q: ['-1', 'e'], E: ['2.5', 'kN/C'] },
      asks: 'F',
      answerUnit: 'N',
    },
    {
      title: 'How far apart?',
      text: 'Two +4 µC charges repel each other with a 9 N force. How far apart are they?',
      values: { Q: ['4', 'µC'], q: ['4', 'µC'], F: ['9', 'N'] },
      asks: 'r',
      answerUnit: 'cm',
    },
  ],
};

// Superposition has its own screen (js/superpositionView.js) instead of the equation solver.
// Each sample lists charges as [value, unit, x, y], with positions in `positionUnit`, and `asks`
// names what it wants found: 'E' (net field at P) or 'F' (net force on the charge at P).
export const superposition = {
  id: 'superposition',
  shape: 'several',
  region: null,
  branch: 'electricity',
  kind: 'superposition',
  title: 'Superposition of point charges',
  blurb:
    'Place charges on an x–y grid, then find the net field at a point P, or the force on a charge there, by adding each charge’s vector.',
  formulas: [
    {
      name: 'superposition of point charges',
      keywords: 'net electric field force several many point charges vector sum',
      formHtml: '<i>E</i> = Σ <i>k</i>·<i>q<sub>i</sub></i> / <i>r<sub>i</sub></i>² (as vectors)',
      when: 'Several point charges sit at different positions and you want the net field or force at a point.',
    },
  ],
  examples: [
    {
      title: 'Two charges on a line',
      text: '+2 µC sits at the origin and −3 µC sits 10 cm to its right. What is the field halfway between them?',
      positionUnit: 'cm',
      charges: [['2', 'µC', '0', '0'], ['-3', 'µC', '10', '0']],
      point: ['5', '0'],
      pointCharge: ['', 'µC'],
      asks: 'E',
    },
    {
      title: 'Dipole',
      text: '+5 nC at (−1, 0) cm and −5 nC at (1, 0) cm form a dipole. What is the field at (0, 3) cm?',
      positionUnit: 'cm',
      charges: [['5', 'nC', '-1', '0'], ['-5', 'nC', '1', '0']],
      point: ['0', '3'],
      pointCharge: ['', 'nC'],
      asks: 'E',
    },
    {
      title: 'Force on a third charge',
      text: '+4 µC sits at the origin and −2 µC at (0, 30) cm. What force acts on a +1 µC charge at (40, 0) cm?',
      positionUnit: 'cm',
      charges: [['4', 'µC', '0', '0'], ['-2', 'µC', '0', '30']],
      point: ['40', '0'],
      pointCharge: ['1', 'µC'],
      asks: 'F',
    },
  ],
};

export const electricFieldsTab = {
  id: 'electric',
  branch: 'electricity',
  label: 'Electric fields',
  pickerLabel: 'Charges',
  shapes: [
    { id: 'one', label: 'One or two charges' },
    { id: 'several', label: 'Several charges' },
  ],
  cases: [electricFields, superposition],
};

// Electric potential: two cases sharing one set of values, picked with buttons like Gauss's law.
const potentialCase = (fields) => ({ branch: 'electricity', ...fields });

export const electricPotential = {
  id: 'potential',
  branch: 'electricity',
  label: 'Electric potential',
  pickerLabel: 'Situation',
  shapes: [
    { id: 'charges', label: 'Point charges' },
    { id: 'moving', label: 'Moving through ΔV' },
  ],
  cases: [
    potentialCase({
      id: 'potential-charges',
      related: {
        text: 'V is a number (no direction) in volts. Need the field E, a vector, or the force instead?',
        link: { label: 'Electric fields: point charge', tabId: 'electric', caseId: 'electric-point' },
      },
      shape: 'charges',
      region: null,
      title: 'Potential and energy near point charges',
      blurb:
        'The potential a charge Q makes at distance r, and the energy of a charge q placed there. A negative U means they attract.',
      variables: {
        V: variable('<i>V</i>', 'Potential at distance r', 'voltage'),
        Q: variable('<i>Q</i>', 'Source charge', 'charge'),
        r: variable('<i>r</i>', 'Distance from Q', 'length'),
        U: variable('<i>U</i>', 'Potential energy of q', 'energy'),
        q: variable('<i>q</i>', 'Second charge', 'charge'),
      },
      equations: [
        {
          name: 'the potential of a point charge',
          form: '{V} = {k}·{Q} / {r}',
          variables: ['V', 'Q', 'r'],
          note: (target, value) =>
            target === 'V' && value < 0 ? 'V is negative because Q is negative. Potential is a number, not a vector, so there is no direction.' : null,
          solveFor: {
            V: { steps: [], compute: (V) => (COULOMB_K * V.Q) / V.r },
            Q: { steps: [['{Q} = {V}·{r} / {k}', 'Multiply both sides by r, then divide by k']], compute: (V) => (V.V * V.r) / COULOMB_K },
            r: {
              steps: [
                ['{V}·{r} = {k}·{Q}', 'Multiply both sides by r'],
                ['{r} = {k}·{Q} / {V}', 'Divide both sides by V'],
              ],
              compute: (V) => positiveDistance((COULOMB_K * V.Q) / V.V, 'V must have the same sign as Q. Check the signs.'),
            },
          },
        },
        {
          name: 'the potential energy of two point charges',
          form: '{U} = {k}·{Q}·{q} / {r}',
          variables: ['U', 'Q', 'q', 'r'],
          note: (target, value) => {
            if (target !== 'U' || value === 0) return null;
            return value < 0
              ? 'U is negative because the charges attract: you would have to add energy to pull them apart.'
              : 'U is positive because the charges repel: they would release this energy flying apart.';
          },
          solveFor: {
            U: { steps: [], compute: (V) => (COULOMB_K * V.Q * V.q) / V.r },
            q: { steps: [['{q} = {U}·{r} / ({k}·{Q})', 'Multiply both sides by r, then divide by k·Q']], compute: (V) => (V.U * V.r) / (COULOMB_K * V.Q) },
            Q: { steps: [['{Q} = {U}·{r} / ({k}·{q})', 'Multiply both sides by r, then divide by k·q']], compute: (V) => (V.U * V.r) / (COULOMB_K * V.q) },
            r: {
              steps: [
                ['{U}·{r} = {k}·{Q}·{q}', 'Multiply both sides by r'],
                ['{r} = {k}·{Q}·{q} / {U}', 'Divide both sides by U'],
              ],
              compute: (V) => positiveDistance((COULOMB_K * V.Q * V.q) / V.U, 'U must be positive if the charges repel and negative if they attract. Check the signs.'),
            },
          },
        },
        {
          name: 'the potential energy of a charge at a potential',
          form: '{U} = {q}·{V}',
          variables: ['U', 'q', 'V'],
          solveFor: {
            U: { steps: [], compute: (V) => V.q * V.V },
            q: { steps: [['{q} = {U} / {V}', 'Divide both sides by V']], compute: (V) => V.U / V.V },
            V: { steps: [['{V} = {U} / {q}', 'Divide both sides by q']], compute: (V) => V.U / V.q },
          },
        },
      ],
      examples: [
        {
          title: 'Potential near a charge',
          text: 'What is the electric potential 20 cm from a 4 nC point charge?',
          values: { Q: ['4', 'nC'], r: ['20', 'cm'] },
          asks: 'V',
          answerUnit: 'V',
        },
        {
          title: 'Energy of two charges',
          text: 'A +3 µC charge and a −2 µC charge are 5 cm apart. What is their potential energy?',
          values: { Q: ['3', 'µC'], q: ['-2', 'µC'], r: ['5', 'cm'] },
          asks: 'U',
          answerUnit: 'J',
        },
        {
          title: 'Charge at a known potential',
          text: 'A 2 nC charge sits at a point where the potential is 500 V. What is its potential energy?',
          values: { q: ['2', 'nC'], V: ['500', 'V'] },
          asks: 'U',
          answerUnit: 'µJ',
        },
      ],
    }),
    potentialCase({
      id: 'potential-moving',
      shape: 'moving',
      region: null,
      title: 'A charge moving through a potential difference',
      blurb:
        'A charge released from rest moves through ΔV (final minus starting potential), and the potential energy it loses becomes kinetic.',
      variables: {
        q: variable('<i>q</i>', 'Charge', 'charge'),
        dV: variable('Δ<i>V</i>', 'Potential difference (end − start)', 'voltage'),
        dU: variable('Δ<i>U</i>', 'Change in potential energy', 'energy'),
        K: variable('<i>K</i>', 'Kinetic energy gained', 'energy'),
        m: variable('<i>m</i>', 'Mass', 'mass'),
        v: variable('<i>v</i>', 'Final speed', 'speed'),
      },
      equations: [
        {
          name: 'the change in potential energy',
          form: '{dU} = {q}·{dV}',
          variables: ['dU', 'q', 'dV'],
          note: (target, value) =>
            target === 'dU' && value < 0 ? 'ΔU is negative: the charge loses potential energy, which turns into kinetic energy.' : null,
          solveFor: {
            dU: { steps: [], compute: (V) => V.q * V.dV },
            q: { steps: [['{q} = {dU} / {dV}', 'Divide both sides by ΔV']], compute: (V) => V.dU / V.dV },
            dV: { steps: [['{dV} = {dU} / {q}', 'Divide both sides by q']], compute: (V) => V.dU / V.q },
          },
        },
        {
          name: 'energy conservation starting from rest',
          form: '{K} = −{dU}',
          variables: ['K', 'dU'],
          note: (target) =>
            target === 'K' ? 'All the potential energy the charge loses becomes kinetic energy. This also equals the work the field does on it.' : null,
          solveFor: {
            K: {
              steps: [],
              compute: (V) => {
                if (V.dU > 0) {
                  throw new Error(
                    'ΔU is positive, so K would be negative: a charge starting from rest won’t move this way on its own. Check the signs of q and ΔV (positive charges move toward lower V, negative charges toward higher V).',
                  );
                }
                return -V.dU;
              },
            },
            dU: { steps: [['{dU} = −{K}', 'Multiply both sides by −1']], compute: (V) => -V.K },
          },
        },
        {
          name: 'the kinetic energy formula',
          form: '{K} = ½·{m}·{v}²',
          variables: ['K', 'm', 'v'],
          note: (target, value) => (target === 'v' ? relativityNote(value) : null),
          solveFor: {
            K: { steps: [], compute: (V) => 0.5 * V.m * V.v ** 2 },
            m: { steps: [['{m} = 2·{K} / {v}²', 'Multiply both sides by 2, then divide by v²']], compute: (V) => (2 * V.K) / V.v ** 2 },
            v: {
              steps: [
                ['{v}² = 2·{K} / {m}', 'Multiply both sides by 2, then divide by m'],
                ['{v} = √(2·{K} / {m})', 'Take the square root'],
              ],
              compute: (V) => speedFromKineticEnergy(V.K, V.m),
            },
          },
        },
      ],
      examples: [
        {
          title: 'Proton accelerated',
          text: 'A proton starts from rest and moves through a potential difference of −1000 V (to lower potential). How fast is it going?',
          values: { q: ['1', 'e'], dV: ['-1000', 'V'], m: ['1', 'mₚ'] },
          asks: 'v',
          answerUnit: 'm/s',
        },
        {
          title: 'Energy change',
          text: 'A 2 µC charge moves through a potential difference of −50 V. How much does its potential energy change?',
          values: { q: ['2', 'µC'], dV: ['-50', 'V'] },
          asks: 'dU',
          answerUnit: 'µJ',
        },
        {
          title: 'Speed from kinetic energy',
          text: 'An electron has 200 eV of kinetic energy. How fast is it moving?',
          values: { K: ['200', 'eV'], m: ['1', 'mₑ'] },
          asks: 'v',
          answerUnit: 'm/s',
        },
        {
          title: 'Electron through 100 V',
          text: 'An electron starts from rest and moves through a potential difference of +100 V. How much kinetic energy does it gain?',
          values: { q: ['-1', 'e'], dV: ['100', 'V'] },
          asks: 'K',
          answerUnit: 'eV',
        },
      ],
    }),
  ],
};

// Circuits: Ohm's law and power, current and charge, and the resistance of a wire.
const ELECTRON_CHARGE = 1.602176634e-19;
const circuitCase = (fields) => ({ branch: 'electricity', ...fields });

// Resistivities near room temperature, in Ω·m, offered as a dropdown so ρ needn't be looked up.
const RESISTIVITIES = [
  ['Silver', 1.59e-8],
  ['Copper', 1.68e-8],
  ['Gold', 2.44e-8],
  ['Aluminum', 2.65e-8],
  ['Tungsten', 5.6e-8],
  ['Iron', 9.7e-8],
  ['Nichrome', 1.1e-6],
];

const powerFormula = (name, form, variables, solveFor) => ({ name, form, variables, solveFor });

// Series & parallel has its own screen (js/resistorsView.js) instead of the equation solver, since
// the number of resistors varies. All in series, all in parallel, or mixed like (R1 ∥ R2) + R3.
// Each sample lists its resistors in `parts` as [value, unit], and `asks` is 'Req', 'I' or 'each'.
// A mixed sample also gives its `connection`, like '(R1 ∥ R2) + R3'.
const seriesParallel = {
  id: 'circuits-combo',
  shape: 'combo',
  region: null,
  branch: 'electricity',
  kind: 'resistors',
  title: 'Series and parallel resistors',
  blurb:
    'Resistors in a row (series) or side by side (parallel) on a battery.',
  formulas: [
    {
      name: 'resistors in series',
      keywords: 'series resistors equivalent resistance add chain row circuit',
      formHtml: '<i>R</i><sub>eq</sub> = <i>R</i><sub>1</sub> + <i>R</i><sub>2</sub> + …',
      when: 'Resistors sit one after another, so the same current goes through each.',
    },
    {
      name: 'resistors in parallel',
      keywords: 'parallel resistors equivalent resistance side by side branches circuit',
      formHtml: '1/<i>R</i><sub>eq</sub> = 1/<i>R</i><sub>1</sub> + 1/<i>R</i><sub>2</sub> + …',
      when: 'Resistors sit side by side across the same two points, so each has the full voltage.',
    },
  ],
  examples: [
    {
      title: 'Two in series',
      text: 'A 2 Ω and a 3 Ω resistor are connected in series to a 6 V battery. What current flows?',
      mode: 'series',
      parts: [['2', 'Ω'], ['3', 'Ω']],
      battery: ['6', 'V'],
      asks: 'I',
    },
    {
      title: 'Two in parallel',
      text: 'The same 2 Ω and 3 Ω resistors are connected in parallel across a 6 V battery. What is their equivalent resistance?',
      mode: 'parallel',
      parts: [['2', 'Ω'], ['3', 'Ω']],
      battery: ['6', 'V'],
      asks: 'Req',
    },
    {
      title: 'Bulbs on an outlet',
      text: 'Three 240 Ω light bulbs are plugged in parallel into a 120 V outlet. What current and power does each one draw?',
      mode: 'parallel',
      parts: [['240', 'Ω'], ['240', 'Ω'], ['240', 'Ω']],
      battery: ['120', 'V'],
      asks: 'each',
    },
    {
      title: 'Two in parallel, one in series',
      text: 'A 6 Ω and a 3 Ω resistor are connected in parallel, and that pair is in series with a 2 Ω resistor across a 12 V battery. What current and voltage does each resistor have?',
      mode: 'mixed',
      connection: '(R1 || R2) + R3',
      parts: [['6', 'Ω'], ['3', 'Ω'], ['2', 'Ω']],
      battery: ['12', 'V'],
      asks: 'each',
    },
  ],
};

// RC circuits: a capacitor charging through a resistor from a battery, or discharging through one.
// Everything changes by the factor e^(−t/τ), with τ = RC. Solving for t or τ takes a natural log.
const EXPONENTIAL = 'e<sup>−{t}/{tau}</sup>';
const decayFactor = (V) => Math.exp(-V.t / V.tau);
// Parentheses around a product or ratio, like (C·V₀), but not around a single symbol like ε.
const grouped = (html) => (/[·/]/.test(html) ? `(${html})` : html);

// ln(x) of a ratio that must be above 1 for the time to be positive, or a plain explanation.
function logAboveOne(ratio, message) {
  if (!(ratio > 1)) throw new Error(message);
  return Math.log(ratio);
}

// out = (amplitude)·e^(−t/τ). `amplitude` is the HTML for the starting value, like '{C}·{V0}', and
// `start(V)` computes it. `factors` solve for each value inside the amplitude.
function decayingEquation({ name, out, amplitude, start, startName, tooBig, factors }) {
  const group = grouped(amplitude);
  // On top of a fraction, a product needs no parentheses (C·V₀ / q), but a ratio does.
  const numerator = amplitude.includes('/') ? group : amplitude;
  return {
    name,
    form: `{${out}} = ${amplitude}·${EXPONENTIAL}`,
    variables: [out, ...Object.keys(factors), 't', 'tau'],
    solveFor: {
      [out]: { steps: [], compute: (V) => start(V) * decayFactor(V) },
      t: {
        steps: [
          [`{${out}} / ${group} = ${EXPONENTIAL}`, `Divide both sides by ${startName}`],
          [`−{t}/{tau} = ln({${out}} / ${group})`, 'Take the natural log of both sides'],
          [`{t} = {tau}·ln(${numerator} / {${out}})`, 'Multiply both sides by −τ, using −ln(x) = ln(1/x)'],
        ],
        compute: (V) => V.tau * logAboveOne(start(V) / V[out], tooBig),
      },
      tau: {
        steps: [
          [`{${out}} / ${group} = ${EXPONENTIAL}`, `Divide both sides by ${startName}`],
          [`−{t}/{tau} = ln({${out}} / ${group})`, 'Take the natural log of both sides'],
          [`{tau} = {t} / ln(${numerator} / {${out}})`, 'Solve for τ, using −ln(x) = ln(1/x)'],
        ],
        compute: (V) => V.t / logAboveOne(start(V) / V[out], tooBig),
      },
      ...factors,
    },
  };
}

// out = (full)·(1 − e^(−t/τ)), for a charging capacitor's charge and voltage, or an inductor's
// current building up.
function chargingEquation({ name, out, full, fullValue, fullName, factors }) {
  const group = grouped(full);
  const tooBig = `${fullName} is as far as it ever gets, and only after a very long time, so the value you entered must be smaller than it.`;
  const toLog = (V) => {
    const fraction = V[out] / fullValue(V);
    if (!(fraction < 1)) throw new Error(tooBig);
    return Math.log(1 - fraction);
  };
  const isolate = [
    [`{${out}} / ${group} = 1 − ${EXPONENTIAL}`, `Divide both sides by ${fullName}`],
    [`${EXPONENTIAL} = 1 − {${out}} / ${group}`, 'Get the exponential by itself'],
    [`−{t}/{tau} = ln(1 − {${out}} / ${group})`, 'Take the natural log of both sides'],
  ];
  return {
    name,
    form: `{${out}} = ${full}·(1 − ${EXPONENTIAL})`,
    variables: [out, ...Object.keys(factors), 't', 'tau'],
    solveFor: {
      [out]: { steps: [], compute: (V) => fullValue(V) * (1 - decayFactor(V)) },
      t: { steps: [...isolate, [`{t} = −{tau}·ln(1 − {${out}} / ${group})`, 'Multiply both sides by −τ']], compute: (V) => -V.tau * toLog(V) },
      tau: { steps: [...isolate, [`{tau} = −{t} / ln(1 − {${out}} / ${group})`, 'Solve for τ']], compute: (V) => -V.t / toLog(V) },
      ...factors,
    },
  };
}

const timeConstant = {
  name: 'the RC time constant',
  form: '{tau} = {R}·{C}',
  variables: ['tau', 'R', 'C'],
  solveFor: {
    tau: { steps: [], compute: (V) => V.R * V.C },
    R: { steps: [['{R} = {tau} / {C}', 'Divide both sides by C']], compute: (V) => V.tau / V.C },
    C: { steps: [['{C} = {tau} / {R}', 'Divide both sides by R']], compute: (V) => V.tau / V.R },
  },
};

const rcVariables = (battery) => ({
  R: variable('<i>R</i>', 'Resistance', 'resistance'),
  C: variable('<i>C</i>', 'Capacitance', 'capacitance'),
  ...battery,
  t: variable('<i>t</i>', 'Time since it started', 'time'),
  tau: variable('<i>τ</i>', 'Time constant', 'time'),
  q: variable('<i>q</i>', 'Charge on the capacitor at t', 'charge'),
  VC: variable('<i>V</i><sub>C</sub>', 'Capacitor’s voltage at t', 'voltage'),
  I: variable('<i>I</i>', 'Current at t', 'current'),
});

const rcCharging = circuitCase({
  id: 'circuits-rc-charging',
  shape: 'rc',
  region: 'charging',
  title: 'A charging capacitor',
  graph: (values, target) => circuitGraphHtml(CURVES.rcCharging, values, target),
  blurb:
    'A battery charges a capacitor through a resistor: charge and voltage rise toward full while the current dies away.',
  variables: rcVariables({ emf: variable('<i>ε</i>', 'Battery voltage (emf)', 'voltage') }),
  equations: [
    timeConstant,
    chargingEquation({
      name: 'charge on a charging capacitor',
      out: 'q',
      full: '{C}·{emf}',
      fullValue: (V) => V.C * V.emf,
      fullName: 'the full charge Cε',
      factors: {
        C: { steps: [['{C} = {q} / ({emf}·(1 − ' + EXPONENTIAL + '))', 'Divide both sides by ε(1 − e^(−t/τ))']], compute: (V) => V.q / (V.emf * (1 - decayFactor(V))) },
        emf: { steps: [['{emf} = {q} / ({C}·(1 − ' + EXPONENTIAL + '))', 'Divide both sides by C(1 − e^(−t/τ))']], compute: (V) => V.q / (V.C * (1 - decayFactor(V))) },
      },
    }),
    chargingEquation({
      name: 'voltage of a charging capacitor',
      out: 'VC',
      full: '{emf}',
      fullValue: (V) => V.emf,
      fullName: 'the battery voltage ε',
      factors: {
        emf: { steps: [['{emf} = {VC} / (1 − ' + EXPONENTIAL + ')', 'Divide both sides by (1 − e^(−t/τ))']], compute: (V) => V.VC / (1 - decayFactor(V)) },
      },
    }),
    decayingEquation({
      name: 'current while charging',
      out: 'I',
      amplitude: '{emf} / {R}',
      start: (V) => V.emf / V.R,
      startName: 'ε/R, the current at the start',
      tooBig: 'The current starts at ε/R and only gets smaller, so it must be less than ε/R.',
      factors: {
        emf: { steps: [['{emf} = {I}·{R}·e<sup>{t}/{tau}</sup>', 'Multiply both sides by R·e^(t/τ)']], compute: (V) => (V.I * V.R) / decayFactor(V) },
        R: { steps: [['{R} = {emf}·' + EXPONENTIAL + ' / {I}', 'Multiply both sides by R, then divide by I']], compute: (V) => (V.emf * decayFactor(V)) / V.I },
      },
    }),
  ],
  examples: [
    {
      title: 'Camera flash',
      text: 'A camera flash charges its 100 µF capacitor through a 2 kΩ resistor from a 6 V battery. What is the time constant?',
      values: { C: ['100', 'µF'], R: ['2', 'kΩ'], emf: ['6', 'V'] },
      asks: 'tau',
      answerUnit: 's',
    },
    {
      title: 'Time to reach 90%',
      text: 'A 10 µF capacitor charges through a 50 kΩ resistor from a 12 V battery. How long until its voltage reaches 10.8 V, 90% of the battery’s?',
      values: { C: ['10', 'µF'], R: ['50', 'kΩ'], emf: ['12', 'V'], VC: ['10.8', 'V'] },
      asks: 't',
      answerUnit: 's',
    },
    {
      title: 'Current after one τ',
      text: 'A 2 µF capacitor charges through a 1 MΩ resistor from a 9 V battery. What current flows after 2 s?',
      values: { C: ['2', 'µF'], R: ['1', 'MΩ'], emf: ['9', 'V'], t: ['2', 's'] },
      asks: 'I',
      answerUnit: 'µA',
    },
  ],
});

const rcDischarging = circuitCase({
  id: 'circuits-rc-discharging',
  shape: 'rc',
  region: 'discharging',
  title: 'A discharging capacitor',
  graph: (values, target) => circuitGraphHtml(CURVES.rcDischarging, values, target),
  blurb:
    'A charged capacitor empties through a resistor, and its charge, voltage and current all die away.',
  variables: rcVariables({ V0: variable('<i>V</i><sub>0</sub>', 'Starting voltage', 'voltage') }),
  equations: [
    timeConstant,
    decayingEquation({
      name: 'charge on a discharging capacitor',
      out: 'q',
      amplitude: '{C}·{V0}',
      start: (V) => V.C * V.V0,
      startName: 'CV₀, the starting charge',
      tooBig: 'A discharging capacitor only loses charge, so q must be less than the starting charge CV₀.',
      factors: {
        C: { steps: [['{C} = {q}·e<sup>{t}/{tau}</sup> / {V0}', 'Multiply both sides by e^(t/τ), then divide by V₀']], compute: (V) => V.q / (V.V0 * decayFactor(V)) },
        V0: { steps: [['{V0} = {q}·e<sup>{t}/{tau}</sup> / {C}', 'Multiply both sides by e^(t/τ), then divide by C']], compute: (V) => V.q / (V.C * decayFactor(V)) },
      },
    }),
    decayingEquation({
      name: 'voltage of a discharging capacitor',
      out: 'VC',
      amplitude: '{V0}',
      start: (V) => V.V0,
      startName: 'V₀, the starting voltage',
      tooBig: 'A discharging capacitor’s voltage only falls, so it must be less than the starting voltage V₀.',
      factors: {
        V0: { steps: [['{V0} = {VC}·e<sup>{t}/{tau}</sup>', 'Multiply both sides by e^(t/τ)']], compute: (V) => V.VC / decayFactor(V) },
      },
    }),
    decayingEquation({
      name: 'current while discharging',
      out: 'I',
      amplitude: '{V0} / {R}',
      start: (V) => V.V0 / V.R,
      startName: 'V₀/R, the current at the start',
      tooBig: 'The current starts at V₀/R and only gets smaller, so it must be less than V₀/R.',
      factors: {
        V0: { steps: [['{V0} = {I}·{R}·e<sup>{t}/{tau}</sup>', 'Multiply both sides by R·e^(t/τ)']], compute: (V) => (V.I * V.R) / decayFactor(V) },
        R: { steps: [['{R} = {V0}·' + EXPONENTIAL + ' / {I}', 'Multiply both sides by R, then divide by I']], compute: (V) => (V.V0 * decayFactor(V)) / V.I },
      },
    }),
  ],
  examples: [
    {
      title: 'Voltage after half a second',
      text: 'A 470 µF capacitor charged to 20 V discharges through a 1 kΩ resistor. What is its voltage after 0.5 s?',
      values: { C: ['470', 'µF'], V0: ['20', 'V'], R: ['1', 'kΩ'], t: ['0.5', 's'] },
      asks: 'VC',
      answerUnit: 'V',
    },
    {
      title: 'Time for the charge to drop',
      text: 'A 5 µF capacitor charged to 100 V discharges through a 200 kΩ resistor. How long until its charge falls to 100 µC?',
      values: { C: ['5', 'µF'], V0: ['100', 'V'], R: ['200', 'kΩ'], q: ['100', 'µC'] },
      asks: 't',
      answerUnit: 's',
    },
  ],
});

// RL circuits: an inductor's current building up when a battery is connected, or dying away
// through a resistor once the battery is taken out. Same exponentials as RC, with τ = L/R.
const inductorTimeConstant = {
  name: 'the RL time constant',
  form: '{tau} = {L} / {R}',
  variables: ['tau', 'L', 'R'],
  solveFor: {
    tau: { steps: [], compute: (V) => V.L / V.R },
    L: { steps: [['{L} = {tau}·{R}', 'Multiply both sides by R']], compute: (V) => V.tau * V.R },
    R: { steps: [['{R} = {L} / {tau}', 'Multiply both sides by R, then divide by τ']], compute: (V) => V.L / V.tau },
  },
};

const inductorEnergy = {
  name: 'energy stored in an inductor',
  form: '{U} = ½·{L}·{I}²',
  variables: ['U', 'L', 'I'],
  solveFor: {
    U: { steps: [], compute: (V) => 0.5 * V.L * V.I ** 2 },
    L: { steps: [['{L} = 2·{U} / {I}²', 'Multiply both sides by 2, then divide by I²']], compute: (V) => (2 * V.U) / V.I ** 2 },
    I: {
      steps: [
        ['{I}² = 2·{U} / {L}', 'Multiply both sides by 2, then divide by L'],
        ['{I} = √(2·{U} / {L})', 'Take the square root'],
      ],
      compute: (V) => squareRoot((2 * V.U) / V.L, 'U and L must both be positive.'),
    },
  },
};

const rlVariables = (start) => ({
  R: variable('<i>R</i>', 'Resistance', 'resistance'),
  L: variable('<i>L</i>', 'Inductance', 'inductance'),
  ...start,
  t: variable('<i>t</i>', 'Time since the switch', 'time'),
  tau: variable('<i>τ</i>', 'Time constant', 'time'),
  I: variable('<i>I</i>', 'Current at t', 'current'),
  VL: variable('<i>V</i><sub>L</sub>', 'Inductor’s voltage at t', 'voltage'),
  U: variable('<i>U</i>', 'Energy in the inductor at t', 'energy'),
});

const RL_REGIONS = [
  { id: 'rising', label: 'Building up' },
  { id: 'decaying', label: 'Dying away' },
];

const rlRising = circuitCase({
  id: 'circuits-rl-rising',
  shape: 'rl',
  region: 'rising',
  regionLabel: 'Current is',
  regions: RL_REGIONS,
  title: 'Current building up in an inductor',
  blurb:
    'A battery is switched on across a resistor and an inductor, and the inductor makes the current climb toward ε/R instead of jumping there.',
  graph: (values, target) => circuitGraphHtml(CURVES.rlRising, values, target),
  variables: rlVariables({ emf: variable('<i>ε</i>', 'Battery voltage (emf)', 'voltage') }),
  equations: [
    inductorTimeConstant,
    chargingEquation({
      name: 'current building up in an RL circuit',
      out: 'I',
      full: '{emf} / {R}',
      fullValue: (V) => V.emf / V.R,
      fullName: 'the final current ε/R',
      factors: {
        emf: { steps: [['{emf} = {I}·{R} / (1 − ' + EXPONENTIAL + ')', 'Multiply both sides by R, then divide by (1 − e^(−t/τ))']], compute: (V) => (V.I * V.R) / (1 - decayFactor(V)) },
      },
    }),
    decayingEquation({
      name: 'inductor voltage while the current builds',
      out: 'VL',
      amplitude: '{emf}',
      start: (V) => V.emf,
      startName: 'ε, the inductor’s voltage at the start',
      tooBig: 'The inductor’s voltage starts at ε and only falls, so it must be less than ε.',
      factors: {
        emf: { steps: [['{emf} = {VL}·e<sup>{t}/{tau}</sup>', 'Multiply both sides by e^(t/τ)']], compute: (V) => V.VL / decayFactor(V) },
      },
    }),
    inductorEnergy,
  ],
  examples: [
    {
      title: 'Time constant of a coil',
      text: 'A 50 mH coil is connected in series with a 10 Ω resistor and a 12 V battery. What is the time constant?',
      values: { L: ['50', 'mH'], R: ['10', 'Ω'], emf: ['12', 'V'] },
      asks: 'tau',
      answerUnit: 'ms',
    },
    {
      title: 'Current after 5 ms',
      text: 'The same 50 mH coil, 10 Ω resistor and 12 V battery: what current flows 5 ms after the switch is closed?',
      values: { L: ['50', 'mH'], R: ['10', 'Ω'], emf: ['12', 'V'], t: ['5', 'ms'] },
      asks: 'I',
      answerUnit: 'A',
    },
    {
      title: 'Time to reach half current',
      text: 'A 2 H inductor and a 100 Ω resistor are connected to a 9 V battery. How long until the current reaches 45 mA, half its final value?',
      values: { L: ['2', 'H'], R: ['100', 'Ω'], emf: ['9', 'V'], I: ['45', 'mA'] },
      asks: 't',
      answerUnit: 'ms',
    },
  ],
});

const rlDecaying = circuitCase({
  id: 'circuits-rl-decaying',
  shape: 'rl',
  region: 'decaying',
  regionLabel: 'Current is',
  regions: RL_REGIONS,
  title: 'Current dying away in an inductor',
  blurb:
    'The battery is taken out, and the inductor keeps the current going through the resistor as it dies away from I₀.',
  graph: (values, target) => circuitGraphHtml(CURVES.rlDecaying, values, target),
  variables: rlVariables({ I0: variable('<i>I</i><sub>0</sub>', 'Starting current', 'current') }),
  equations: [
    inductorTimeConstant,
    decayingEquation({
      name: 'current dying away in an RL circuit',
      out: 'I',
      amplitude: '{I0}',
      start: (V) => V.I0,
      startName: 'I₀, the starting current',
      tooBig: 'Once the battery is out the current only falls, so it must be less than the starting current I₀.',
      factors: {
        I0: { steps: [['{I0} = {I}·e<sup>{t}/{tau}</sup>', 'Multiply both sides by e^(t/τ)']], compute: (V) => V.I / decayFactor(V) },
      },
    }),
    decayingEquation({
      name: 'inductor voltage while the current dies away',
      out: 'VL',
      amplitude: '{I0}·{R}',
      start: (V) => V.I0 * V.R,
      startName: 'I₀R, the inductor’s voltage at the start',
      tooBig: 'The inductor’s voltage starts at I₀R and only falls, so it must be less than I₀R.',
      factors: {
        I0: { steps: [['{I0} = {VL}·e<sup>{t}/{tau}</sup> / {R}', 'Multiply both sides by e^(t/τ), then divide by R']], compute: (V) => V.VL / (V.R * decayFactor(V)) },
      },
    }),
    inductorEnergy,
  ],
  examples: [
    {
      title: 'Current after the battery is removed',
      text: 'A 0.4 H inductor carries 3 A when the battery is taken out, leaving it connected to a 20 Ω resistor. What current flows 30 ms later?',
      values: { L: ['0.4', 'H'], R: ['20', 'Ω'], I0: ['3', 'A'], t: ['30', 'ms'] },
      asks: 'I',
      answerUnit: 'A',
    },
    {
      title: 'Energy left',
      text: 'A 0.4 H inductor carrying 3 A is left connected to a 20 Ω resistor. How much energy does it still store after 20 ms?',
      values: { L: ['0.4', 'H'], R: ['20', 'Ω'], I0: ['3', 'A'], t: ['20', 'ms'] },
      asks: 'U',
      answerUnit: 'J',
    },
  ],
});

export const circuits = {
  id: 'circuits',
  branch: 'electricity',
  label: 'Circuits',
  pickerLabel: 'Situation',
  shapes: [
    { id: 'ohm', label: 'Ohm’s law & power' },
    { id: 'charge', label: 'Current & charge' },
    { id: 'wire', label: 'Wire resistance' },
    { id: 'combo', label: 'Series & parallel' },
    { id: 'rc', label: 'RC circuit' },
    { id: 'rl', label: 'RL circuit' },
  ],
  regionLabel: 'Capacitor is', // RL circuits set their own row
  regions: [
    { id: 'charging', label: 'Charging' },
    { id: 'discharging', label: 'Discharging' },
  ],
  cases: [
    circuitCase({
      id: 'circuits-ohm',
      shape: 'ohm',
      region: null,
      title: 'Ohm’s law and power',
      blurb:
        'Voltage, current, resistance and power for one resistor or device. Any two of them give the other two, so enter two and find the one you want.',
      variables: {
        V: variable('<i>V</i>', 'Voltage across it', 'voltage'),
        I: variable('<i>I</i>', 'Current through it', 'current'),
        R: variable('<i>R</i>', 'Resistance', 'resistance'),
        P: variable('<i>P</i>', 'Power it uses', 'power'),
      },
      equations: [
        {
          name: "Ohm's law",
          form: '{V} = {I}·{R}',
          variables: ['V', 'I', 'R'],
          solveFor: {
            V: { steps: [], compute: (V) => V.I * V.R },
            I: { steps: [['{I} = {V} / {R}', 'Divide both sides by R']], compute: (V) => V.V / V.R },
            R: { steps: [['{R} = {V} / {I}', 'Divide both sides by I']], compute: (V) => V.V / V.I },
          },
        },
        powerFormula('the power formula P = IV', '{P} = {I}·{V}', ['P', 'I', 'V'], {
          P: { steps: [], compute: (V) => V.I * V.V },
          I: { steps: [['{I} = {P} / {V}', 'Divide both sides by V']], compute: (V) => V.P / V.V },
          V: { steps: [['{V} = {P} / {I}', 'Divide both sides by I']], compute: (V) => V.P / V.I },
        }),
        powerFormula('the power formula P = I²R', '{P} = {I}²·{R}', ['P', 'I', 'R'], {
          P: { steps: [], compute: (V) => V.I ** 2 * V.R },
          I: {
            steps: [
              ['{I}² = {P} / {R}', 'Divide both sides by R'],
              ['{I} = √({P} / {R})', 'Take the square root'],
            ],
            compute: (V) => squareRoot(V.P / V.R, 'P and R must both be positive.'),
          },
          R: { steps: [['{R} = {P} / {I}²', 'Divide both sides by I²']], compute: (V) => V.P / V.I ** 2 },
        }),
        powerFormula('the power formula P = V²/R', '{P} = {V}² / {R}', ['P', 'V', 'R'], {
          P: { steps: [], compute: (V) => V.V ** 2 / V.R },
          V: {
            steps: [
              ['{V}² = {P}·{R}', 'Multiply both sides by R'],
              ['{V} = √({P}·{R})', 'Take the square root'],
            ],
            compute: (V) => squareRoot(V.P * V.R, 'P and R must both be positive.'),
          },
          R: {
            steps: [
              ['{P}·{R} = {V}²', 'Multiply both sides by R'],
              ['{R} = {V}² / {P}', 'Divide both sides by P'],
            ],
            compute: (V) => V.V ** 2 / V.P,
          },
        }),
      ],
      examples: [
        {
          title: 'Light bulb',
          text: 'A 60 W light bulb runs on 120 V. What is its resistance while it is lit?',
          values: { P: ['60', 'W'], V: ['120', 'V'] },
          asks: 'R',
          answerUnit: 'Ω',
        },
        {
          title: 'Current through a resistor',
          text: 'A 9 V battery is connected across a 3 kΩ resistor. What current flows?',
          values: { V: ['9', 'V'], R: ['3', 'kΩ'] },
          asks: 'I',
          answerUnit: 'mA',
        },
        {
          title: 'Power in a resistor',
          text: 'A current of 2 A flows through a 10 Ω resistor. How much power does it use?',
          values: { I: ['2', 'A'], R: ['10', 'Ω'] },
          asks: 'P',
          answerUnit: 'W',
        },
      ],
    }),
    circuitCase({
      id: 'circuits-charge',
      shape: 'charge',
      region: null,
      title: 'Current and charge',
      blurb: 'Current is how much charge passes a point each second. One electron carries 1.602×10⁻¹⁹ C.',
      variables: {
        I: variable('<i>I</i>', 'Current', 'current'),
        Q: variable('<i>Q</i>', 'Charge that passes', 'charge'),
        t: variable('<i>t</i>', 'Time', 'time'),
        N: variable('<i>N</i>', 'Number of electrons', 'electrons'),
      },
      equations: [
        {
          name: 'the definition of current',
          form: '{I} = {Q} / {t}',
          variables: ['I', 'Q', 't'],
          solveFor: {
            I: { steps: [], compute: (V) => V.Q / V.t },
            Q: { steps: [['{Q} = {I}·{t}', 'Multiply both sides by t']], compute: (V) => V.I * V.t },
            t: {
              steps: [
                ['{I}·{t} = {Q}', 'Multiply both sides by t'],
                ['{t} = {Q} / {I}', 'Divide both sides by I'],
              ],
              compute: (V) => V.Q / V.I,
            },
          },
        },
        {
          name: 'charge from a number of electrons',
          form: '{Q} = {N}·<i>e</i>',
          variables: ['Q', 'N'],
          note: (target) => (target === 'N' ? 'Each electron carries e = 1.602×10⁻¹⁹ C, so even a small current is a huge number of electrons.' : null),
          solveFor: {
            Q: { steps: [], compute: (V) => V.N * ELECTRON_CHARGE },
            N: { steps: [['{N} = {Q} / <i>e</i>', 'Divide both sides by e = 1.602×10⁻¹⁹ C']], compute: (V) => Math.abs(V.Q) / ELECTRON_CHARGE },
          },
        },
      ],
      examples: [
        {
          title: 'Charge in five minutes',
          text: 'A current of 2 A flows for 5 minutes. How much charge passes?',
          values: { I: ['2', 'A'], t: ['5', 'min'] },
          asks: 'Q',
          answerUnit: 'C',
        },
        {
          title: 'Electrons per second',
          text: 'A wire carries 1 A. How many electrons pass a point in 1 second?',
          values: { I: ['1', 'A'], t: ['1', 's'] },
          asks: 'N',
          answerUnit: 'electrons',
        },
      ],
    }),
    circuitCase({
      id: 'circuits-wire',
      shape: 'wire',
      region: null,
      title: 'The resistance of a wire',
      blurb:
        'Resistance grows with a wire’s length and shrinks with its cross-section. Pick a material for ρ, and enter the diameter or the area.',
      variables: {
        R: variable('<i>R</i>', 'Resistance', 'resistance'),
        rho: { ...variable('<i>ρ</i>', 'Resistivity of the material', 'resistivity'), presets: RESISTIVITIES },
        L: variable('<i>L</i>', 'Length of the wire', 'length'),
        A: variable('<i>A</i>', 'Cross-sectional area', 'area'),
        d: variable('<i>d</i>', 'Diameter of the wire', 'length'),
      },
      equations: [
        {
          name: 'the resistance of a wire',
          form: '{R} = {rho}·{L} / {A}',
          variables: ['R', 'rho', 'L', 'A'],
          solveFor: {
            R: { steps: [], compute: (V) => (V.rho * V.L) / V.A },
            rho: { steps: [['{rho} = {R}·{A} / {L}', 'Multiply both sides by A, then divide by L']], compute: (V) => (V.R * V.A) / V.L },
            L: { steps: [['{L} = {R}·{A} / {rho}', 'Multiply both sides by A, then divide by ρ']], compute: (V) => (V.R * V.A) / V.rho },
            A: { steps: [['{A} = {rho}·{L} / {R}', 'Multiply both sides by A, then divide by R']], compute: (V) => (V.rho * V.L) / V.R },
          },
        },
        {
          name: 'the area of a round wire',
          form: '{A} = {pi}·({d} / 2)²',
          variables: ['A', 'd'],
          solveFor: {
            A: { steps: [], compute: (V) => Math.PI * (V.d / 2) ** 2 },
            d: {
              steps: [['{d} = 2·√({A} / {pi})', 'Divide by π, take the square root, then double']],
              compute: (V) => 2 * squareRoot(V.A / Math.PI, 'The area must be positive.'),
            },
          },
        },
      ],
      examples: [
        {
          title: 'Copper wire',
          text: 'What is the resistance of 10 m of copper wire with a diameter of 1 mm?',
          values: { rho: ['1.68e-8', 'Ω·m'], L: ['10', 'm'], d: ['1', 'mm'] },
          asks: 'R',
          answerUnit: 'Ω',
        },
        {
          title: 'Aluminum bar',
          text: 'An aluminum bar 2 m long has a cross-sectional area of 50 mm². What is its resistance?',
          values: { rho: ['2.65e-8', 'Ω·m'], L: ['2', 'm'], A: ['50', 'mm²'] },
          asks: 'R',
          answerUnit: 'mΩ',
        },
        {
          title: 'Heater wire length',
          text: 'How long a piece of nichrome wire, 0.5 mm across, has a resistance of 10 Ω?',
          values: { rho: ['1.1e-6', 'Ω·m'], R: ['10', 'Ω'], d: ['0.5', 'mm'] },
          asks: 'L',
          answerUnit: 'm',
        },
      ],
    }),
    seriesParallel,
    rcCharging,
    rcDischarging,
    rlRising,
    rlDecaying,
  ],
};

// One capacitor: the equation-solver case of the Capacitors & dielectrics tab.
export const capacitors = {
  id: 'capacitors-one',
  shape: 'one',
  region: null,
  branch: 'electricity',
  title: 'Capacitors and dielectrics',
  blurb:
    'Charge, voltage, energy and parallel plates, with or without a dielectric. Use κ = 1 for air or vacuum.',
  variables: {
    C: variable('<i>C</i>', 'Capacitance', 'capacitance'),
    Q: variable('<i>Q</i>', 'Stored charge', 'charge'),
    V: variable('<i>V</i>', 'Voltage across it', 'voltage'),
    U: variable('<i>U</i>', 'Stored energy', 'energy'),
    kappa: variable('<i>κ</i>', 'Dielectric constant', 'ratio'),
    C0: variable('<i>C</i><sub>0</sub>', 'Capacitance without dielectric', 'capacitance'),
    A: variable('<i>A</i>', 'Plate area', 'area'),
    d: variable('<i>d</i>', 'Plate separation', 'length'),
    E: variable('<i>E</i>', 'Field between the plates', 'efield'),
  },
  equations: [
    {
      name: 'the definition of capacitance',
      form: '{C} = {Q} / {V}',
      variables: ['C', 'Q', 'V'],
      solveFor: {
        C: { steps: [], compute: (V) => V.Q / V.V },
        Q: { steps: [['{Q} = {C}·{V}', 'Multiply both sides by V']], compute: (V) => V.C * V.V },
        V: {
          steps: [
            ['{C}·{V} = {Q}', 'Multiply both sides by V'],
            ['{V} = {Q} / {C}', 'Divide both sides by C'],
          ],
          compute: (V) => V.Q / V.C,
        },
      },
    },
    {
      name: 'the parallel-plate formula',
      form: '{C} = {kappa}·{eps0}·{A} / {d}',
      variables: ['C', 'kappa', 'A', 'd'],
      solveFor: {
        C: { steps: [], compute: (V) => (V.kappa * EPSILON_0 * V.A) / V.d },
        kappa: {
          steps: [['{kappa} = {C}·{d} / ({eps0}·{A})', 'Multiply both sides by d, then divide by ε₀·A']],
          compute: (V) => (V.C * V.d) / (EPSILON_0 * V.A),
        },
        A: {
          steps: [['{A} = {C}·{d} / ({kappa}·{eps0})', 'Multiply both sides by d, then divide by κ·ε₀']],
          compute: (V) => (V.C * V.d) / (V.kappa * EPSILON_0),
        },
        d: {
          steps: [
            ['{C}·{d} = {kappa}·{eps0}·{A}', 'Multiply both sides by d'],
            ['{d} = {kappa}·{eps0}·{A} / {C}', 'Divide both sides by C'],
          ],
          compute: (V) => (V.kappa * EPSILON_0 * V.A) / V.C,
        },
      },
    },
    {
      name: 'the dielectric formula',
      form: '{C} = {kappa}·{C0}',
      variables: ['C', 'kappa', 'C0'],
      solveFor: {
        C: { steps: [], compute: (V) => V.kappa * V.C0 },
        kappa: { steps: [['{kappa} = {C} / {C0}', 'Divide both sides by C₀']], compute: (V) => V.C / V.C0 },
        C0: { steps: [['{C0} = {C} / {kappa}', 'Divide both sides by κ']], compute: (V) => V.C / V.kappa },
      },
    },
    {
      name: 'the capacitor energy formula',
      form: '{U} = ½·{C}·{V}²',
      variables: ['U', 'C', 'V'],
      solveFor: {
        U: { steps: [], compute: (V) => 0.5 * V.C * V.V ** 2 },
        C: { steps: [['{C} = 2·{U} / {V}²', 'Multiply both sides by 2, then divide by V²']], compute: (V) => (2 * V.U) / V.V ** 2 },
        V: {
          steps: [
            ['{V}² = 2·{U} / {C}', 'Multiply both sides by 2, then divide by C'],
            ['{V} = √(2·{U} / {C})', 'Take the square root'],
          ],
          compute: (V) => squareRoot((2 * V.U) / V.C, 'U and C must have the same sign. Check the signs.'),
        },
      },
    },
    {
      name: 'the energy formula in terms of charge',
      form: '{U} = {Q}² / (2·{C})',
      variables: ['U', 'Q', 'C'],
      solveFor: {
        U: { steps: [], compute: (V) => V.Q ** 2 / (2 * V.C) },
        Q: {
          steps: [
            ['{Q}² = 2·{C}·{U}', 'Multiply both sides by 2C'],
            ['{Q} = √(2·{C}·{U})', 'Take the square root'],
          ],
          compute: (V) => squareRoot(2 * V.C * V.U, 'U and C must have the same sign. Check the signs.'),
        },
        C: { steps: [['{C} = {Q}² / (2·{U})', 'Multiply both sides by C, then divide by 2U']], compute: (V) => V.Q ** 2 / (2 * V.U) },
      },
    },
    {
      name: 'the uniform field between plates',
      form: '{E} = {V} / {d}',
      variables: ['E', 'V', 'd'],
      solveFor: {
        E: { steps: [], compute: (V) => V.V / V.d },
        V: { steps: [['{V} = {E}·{d}', 'Multiply both sides by d']], compute: (V) => V.E * V.d },
        d: {
          steps: [
            ['{E}·{d} = {V}', 'Multiply both sides by d'],
            ['{d} = {V} / {E}', 'Divide both sides by E'],
          ],
          compute: (V) => V.V / V.E,
        },
      },
    },
  ],
  examples: [
    {
      title: 'Parallel plates',
      text: 'Two 200 cm² plates sit 1 mm apart in air (κ = 1) and are connected to a 12 V battery. How much charge is stored?',
      values: { A: ['200', 'cm²'], d: ['1', 'mm'], kappa: ['1', NO_UNIT], V: ['12', 'V'] },
      asks: 'Q',
      answerUnit: 'nC',
    },
    {
      title: 'Energy stored',
      text: 'A 470 µF capacitor is charged to 12 V. How much energy does it store?',
      values: { C: ['470', 'µF'], V: ['12', 'V'] },
      asks: 'U',
      answerUnit: 'mJ',
    },
    {
      title: 'Adding a dielectric',
      text: 'A 5 nF capacitor is filled with glass (κ = 4.7) and connected to 9 V. How much energy does it store now?',
      values: { C0: ['5', 'nF'], kappa: ['4.7', NO_UNIT], V: ['9', 'V'] },
      asks: 'U',
      answerUnit: 'µJ',
    },
    {
      title: 'Field between plates',
      text: 'A capacitor with plates 2 mm apart has 9 V across it. What is the field between the plates?',
      values: { V: ['9', 'V'], d: ['2', 'mm'] },
      asks: 'E',
      answerUnit: 'V/m',
    },
  ],
};

// Series & parallel capacitors share the resistors' screen (js/capacitorsView.js). All in series or
// all in parallel. Each sample lists its capacitors in `parts`, and `asks` is 'Ceq', 'Q' or 'each'.
const capacitorsCombo = {
  id: 'capacitors-combo',
  shape: 'combo',
  region: null,
  branch: 'electricity',
  kind: 'capacitors',
  title: 'Series and parallel capacitors',
  blurb:
    'Capacitors in a row (series) or side by side (parallel) on a battery. The rules are the reverse of resistors.',
  formulas: [
    {
      name: 'capacitors in parallel',
      keywords: 'parallel capacitors equivalent capacitance add side by side circuit',
      formHtml: '<i>C</i><sub>eq</sub> = <i>C</i><sub>1</sub> + <i>C</i><sub>2</sub> + …',
      when: 'Capacitors sit side by side across the same two points, so each has the full voltage.',
    },
    {
      name: 'capacitors in series',
      keywords: 'series capacitors equivalent capacitance chain row circuit',
      formHtml: '1/<i>C</i><sub>eq</sub> = 1/<i>C</i><sub>1</sub> + 1/<i>C</i><sub>2</sub> + …',
      when: 'Capacitors sit one after another, so each holds the same charge.',
    },
  ],
  examples: [
    {
      title: 'Two in series',
      text: 'A 2 µF and a 3 µF capacitor are connected in series to a 6 V battery. How much charge is stored?',
      mode: 'series',
      parts: [['2', 'µF'], ['3', 'µF']],
      battery: ['6', 'V'],
      asks: 'Q',
    },
    {
      title: 'Two in parallel',
      text: 'The same 2 µF and 3 µF capacitors are connected in parallel across a 6 V battery. What is their equivalent capacitance?',
      mode: 'parallel',
      parts: [['2', 'µF'], ['3', 'µF']],
      battery: ['6', 'V'],
      asks: 'Ceq',
    },
    {
      title: 'Flash capacitor bank',
      text: 'Three 100 µF capacitors in parallel are charged to 300 V. How much energy does each one store?',
      mode: 'parallel',
      parts: [['100', 'µF'], ['100', 'µF'], ['100', 'µF']],
      battery: ['300', 'V'],
      asks: 'each',
    },
    {
      title: 'Two in parallel, one in series',
      text: 'A 2 µF and a 4 µF capacitor are connected in parallel, and that pair is in series with a 3 µF capacitor across a 12 V battery. What charge and voltage does each capacitor have?',
      mode: 'mixed',
      connection: '(C1 || C2) + C3',
      parts: [['2', 'µF'], ['4', 'µF'], ['3', 'µF']],
      battery: ['12', 'V'],
      asks: 'each',
    },
  ],
};

export const capacitorsTab = {
  id: 'capacitors',
  branch: 'electricity',
  label: 'Capacitors & dielectrics',
  pickerLabel: 'Capacitors',
  shapes: [
    { id: 'one', label: 'One capacitor' },
    { id: 'combo', label: 'Series & parallel' },
  ],
  cases: [capacitors, capacitorsCombo],
};

// Gauss's law: each shape and region is its own case with its own equations and derivation.
// The derivation is shown as written; the equations are what the solver uses.

const Q_ENCLOSED = '<i>Q</i><sub>enc</sub>';
const GAUSS_LAW = [`∮ <b><i>E</i></b> · d<b><i>A</i></b> = ${Q_ENCLOSED} / {eps0}`, "Gauss's law in integral form"];

// Stops a field formula from being used on the wrong side of the surface.
function checkRegion(V, region) {
  if (V.r === undefined || V.R === undefined) return;
  if (region === 'inside' && V.r > V.R) {
    throw new Error('r is larger than R, so this point is outside. Switch "Point is" to Outside.');
  }
  if (region === 'outside' && V.r < V.R) {
    throw new Error('r is smaller than R, so this point is inside. Switch "Point is" to Inside.');
  }
}

// The cube root of x for a radius. Opposite signs (say Q and ρ) make x negative, and a cube root
// would quietly give a negative radius, so that's refused like any other negative length.
function radiusFromCube(x, name) {
  if (x < 0) throw new Error(`These values give a negative ${name}, which isn’t possible. Check the signs of the values you entered.`);
  return Math.cbrt(x);
}

const inRegion = (region, target, compute) => (V) => {
  const value = compute(V);
  checkRegion({ ...V, [target]: value }, region);
  return value;
};

const directionNote = (target, value) =>
  target === 'E' && value < 0 ? 'E is negative because the charge is negative: the field points inward, toward the center.' : null;

const fieldOutsideSphere = {
  name: "Gauss's law outside a sphere",
  form: '{E} = {Q} / (4·{pi}·{eps0}·{r}²)',
  variables: ['E', 'Q', 'r'],
  note: directionNote,
  solveFor: {
    E: { steps: [], compute: inRegion('outside', 'E', (V) => V.Q / (4 * Math.PI * EPSILON_0 * V.r ** 2)) },
    Q: {
      steps: [['{Q} = 4·{pi}·{eps0}·{r}²·{E}', 'Multiply both sides by 4πε₀r²']],
      compute: inRegion('outside', 'Q', (V) => 4 * Math.PI * EPSILON_0 * V.r ** 2 * V.E),
    },
    r: {
      steps: [
        ['{r}² = {Q} / (4·{pi}·{eps0}·{E})', 'Multiply both sides by r², then divide by 4πε₀E'],
        ['{r} = √({Q} / (4·{pi}·{eps0}·{E}))', 'Take the square root (distance is positive)'],
      ],
      compute: inRegion('outside', 'r', (V) =>
        squareRoot(V.Q / (4 * Math.PI * EPSILON_0 * V.E), 'E must have the same sign as Q. Check the signs.'),
      ),
    },
  },
};

const chargeOfSolidSphere = {
  name: 'the charge of a uniformly charged sphere',
  form: '{Q} = {rho}·(4/3)·{pi}·{R}³',
  variables: ['Q', 'rho', 'R'],
  solveFor: {
    Q: { steps: [], compute: (V) => ((V.rho * 4) / 3) * Math.PI * V.R ** 3 },
    rho: {
      steps: [['{rho} = 3·{Q} / (4·{pi}·{R}³)', 'Divide both sides by (4/3)πR³']],
      compute: (V) => (3 * V.Q) / (4 * Math.PI * V.R ** 3),
    },
    R: {
      steps: [
        ['{R}³ = 3·{Q} / (4·{pi}·{rho})', 'Divide both sides by (4/3)πρ'],
        ['{R} = ∛(3·{Q} / (4·{pi}·{rho}))', 'Take the cube root'],
      ],
      compute: (V) => radiusFromCube((3 * V.Q) / (4 * Math.PI * V.rho), 'sphere radius'),
    },
  },
};

const chargeOfShell = {
  name: 'the charge of a uniformly charged shell',
  form: '{Q} = {sigma}·4·{pi}·{R}²',
  variables: ['Q', 'sigma', 'R'],
  solveFor: {
    Q: { steps: [], compute: (V) => V.sigma * 4 * Math.PI * V.R ** 2 },
    sigma: {
      steps: [['{sigma} = {Q} / (4·{pi}·{R}²)', 'Divide both sides by 4πR²']],
      compute: (V) => V.Q / (4 * Math.PI * V.R ** 2),
    },
    R: {
      steps: [
        ['{R}² = {Q} / (4·{pi}·{sigma})', 'Divide both sides by 4πσ'],
        ['{R} = √({Q} / (4·{pi}·{sigma}))', 'Take the square root'],
      ],
      compute: (V) => squareRoot(V.Q / (4 * Math.PI * V.sigma), 'Q and σ must have the same sign. Check the signs.'),
    },
  },
};


// ρ = k·rⁿ. The charge inside radius x is ∫₀ˣ k·r′ⁿ·4πr′² dr′ = 4πk·xⁿ⁺³ / (n + 3).
function checkExponent(n) {
  if (n <= -3) {
    throw new Error('n must be greater than −3. Otherwise the integral for the charge blows up at r = 0: the center would hold infinite charge.');
  }
}

const powerLawIntegration = (limit) => [
  [
    `${Q_ENCLOSED} = ∫<sub>0</sub><sup>${limit}</sup> <i>ρ</i>(<i>r′</i>)·4·{pi}·<i>r′</i>² d<i>r′</i>`,
    `Add up thin shells of radius r′ out to ${limit === '{r}' ? 'r' : 'R'}: each holds ρ times its volume, 4πr′²dr′`,
  ],
  [
    `${Q_ENCLOSED} = 4·{pi}·{coef}·∫<sub>0</sub><sup>${limit}</sup> <i>r′</i><sup>{n}+2</sup> d<i>r′</i>`,
    'Substitute ρ = k·r′ⁿ and pull the constants out of the integral',
  ],
  [
    `${Q_ENCLOSED} = 4·{pi}·{coef}·${limit}<sup>{n}+3</sup> / ({n} + 3)`,
    'Power rule: ∫ xᵐ dx = xᵐ⁺¹ / (m + 1). This needs n > −3 so the integral is finite at 0',
  ],
];

const powerLawVariables = {
  E: variable('<i>E</i>', 'Electric field at r', 'efield'),
  coef: variable('<i>k</i>', 'Density coefficient k in ρ = k·rⁿ', 'densityCoefficient'),
  n: variable('<i>n</i>', 'Power n in ρ = k·rⁿ', 'ratio'),
  r: variable('<i>r</i>', 'Distance from the center', 'length'),
  R: variable('<i>R</i>', 'Sphere radius', 'length'),
  Q: variable('<i>Q</i>', 'Total charge', 'charge'),
};

const chargeOfPowerLawSphere = {
  name: 'the total charge for ρ = k·rⁿ',
  form: '{Q} = 4·{pi}·{coef}·{R}<sup>{n}+3</sup> / ({n} + 3)',
  variables: ['Q', 'coef', 'R', 'n'],
  solveFor: {
    Q: {
      steps: [],
      compute: (V) => {
        checkExponent(V.n);
        return (4 * Math.PI * V.coef * V.R ** (V.n + 3)) / (V.n + 3);
      },
    },
    coef: {
      steps: [['{coef} = ({n} + 3)·{Q} / (4·{pi}·{R}<sup>{n}+3</sup>)', 'Multiply both sides by (n + 3), then divide by 4πRⁿ⁺³']],
      compute: (V) => {
        checkExponent(V.n);
        return ((V.n + 3) * V.Q) / (4 * Math.PI * V.R ** (V.n + 3));
      },
    },
  },
};


// Potential from E for spheres and shells, taking V = 0 far away. The integration steps are
// shown in the setup card only when the user is finding V.
const R_PRIME = '<i>r′</i>';
const POTENTIAL_DEFINITION = [
  `{V} = −∫<sub>∞</sub><sup>{r}</sup> <i>E</i>(${R_PRIME}) d${R_PRIME}`,
  'Potential is the work per unit charge to bring a charge in from far away, where V = 0',
];
const OUTSIDE_FIELD_INTEGRAL = (upper) => `∫<sub>∞</sub><sup>${upper}</sup> {Q} / (4·{pi}·{eps0}·${R_PRIME}²) d${R_PRIME}`;

const potentialStepsOutside = [
  POTENTIAL_DEFINITION,
  [`{V} = −${OUTSIDE_FIELD_INTEGRAL('{r}')}`, 'Outside, E is the point-charge field all along the path'],
  ['{V} = {Q} / (4·{pi}·{eps0}·{r})', 'Integrate: ∫ r′⁻² dr′ = −1/r′, and 1/r′ is 0 far away'],
];

const potentialOutsideSphere = {
  name: 'the potential outside a sphere',
  form: '{V} = {Q} / (4·{pi}·{eps0}·{r})',
  variables: ['V', 'Q', 'r'],
  solveFor: {
    V: { steps: [], compute: inRegion('outside', 'V', (V) => V.Q / (4 * Math.PI * EPSILON_0 * V.r)) },
    Q: {
      steps: [['{Q} = 4·{pi}·{eps0}·{r}·{V}', 'Multiply both sides by 4πε₀r']],
      compute: inRegion('outside', 'Q', (V) => 4 * Math.PI * EPSILON_0 * V.r * V.V),
    },
    r: {
      steps: [['{r} = {Q} / (4·{pi}·{eps0}·{V})', 'Multiply both sides by r, then divide by 4πε₀V']],
      compute: inRegion('outside', 'r', (V) =>
        positiveDistance(V.Q / (4 * Math.PI * EPSILON_0 * V.V), 'V must have the same sign as Q. Check the signs.'),
      ),
    },
  },
};

const sphereVariables = (radiusName) => ({
  E: variable('<i>E</i>', 'Electric field at r', 'efield'),
  V: variable('<i>V</i>', 'Potential at r (0 far away)', 'voltage'),
  Q: variable('<i>Q</i>', 'Total charge', 'charge'),
  r: variable('<i>r</i>', 'Distance from the center', 'length'),
  R: variable('<i>R</i>', radiusName, 'length'),
});

const gaussCase = (fields) => ({
  branch: 'electricity',
  blurb:
    'Pick the shape and where the point is. The setup starts from the integral form, uses symmetry to turn the integral into algebra, then solves.',
  ...fields,
});

const powerLawSketch = (region) => (region === 'inside' ? 'solid-inside' : 'solid-outside');

const powerLawCases = [
  gaussCase({
    id: 'gauss-power-inside',
    shape: 'power',
    region: 'inside',
    title: "Gauss's law: inside a sphere with ρ = k·rⁿ",
    variables: powerLawVariables,
    setup: {
      sketch: powerLawSketch('inside'),
      surface: 'a sphere of radius r inside the charged sphere, sharing its center.',
      symmetry: 'ρ depends only on r, so the charge is still spherically symmetric: E points straight outward and has the same size everywhere on this surface.',
      steps: [
        GAUSS_LAW,
        [`{E}·(4·{pi}·{r}²) = ${Q_ENCLOSED} / {eps0}`, 'E is constant on the surface, and the area of a sphere is 4πr²'],
        ...powerLawIntegration('{r}'),
        ['{E} = {coef}·{r}<sup>{n}+1</sup> / (({n} + 3)·{eps0})', 'Substitute Q_enc and divide both sides by 4πr²'],
      ],
    },
    equations: [
      {
        name: "Gauss's law inside a sphere with ρ = k·rⁿ",
        form: '{E} = {coef}·{r}<sup>{n}+1</sup> / (({n} + 3)·{eps0})',
        variables: ['E', 'coef', 'r', 'n'],
        note: directionNote,
        solveFor: {
          E: {
            steps: [],
            compute: inRegion('inside', 'E', (V) => {
              checkExponent(V.n);
              return (V.coef * V.r ** (V.n + 1)) / ((V.n + 3) * EPSILON_0);
            }),
          },
          coef: {
            steps: [['{coef} = ({n} + 3)·{eps0}·{E} / {r}<sup>{n}+1</sup>', 'Multiply both sides by (n + 3)ε₀, then divide by rⁿ⁺¹']],
            compute: inRegion('inside', 'coef', (V) => {
              checkExponent(V.n);
              return ((V.n + 3) * EPSILON_0 * V.E) / V.r ** (V.n + 1);
            }),
          },
        },
      },
      chargeOfPowerLawSphere,
    ],
    examples: [
      {
        title: 'ρ = k·r',
        text: 'A sphere of radius 10 cm has charge density ρ = k·r with k = 3 µC/m⁴ (so n = 1). What is the field 5 cm from its center?',
        values: { coef: ['3', 'µC/m³⁺ⁿ'], n: ['1', NO_UNIT], R: ['10', 'cm'], r: ['5', 'cm'] },
        asks: 'E',
        answerUnit: 'N/C',
      },
      {
        title: 'ρ = k / r',
        text: 'A sphere of radius 20 cm has charge density ρ = k / r with k = 2 nC/m² (so n = −1). What is the field 10 cm from its center?',
        values: { coef: ['2', 'nC/m³⁺ⁿ'], n: ['-1', NO_UNIT], R: ['20', 'cm'], r: ['10', 'cm'] },
        asks: 'E',
        answerUnit: 'N/C',
      },
    ],
  }),
  gaussCase({
    id: 'gauss-power-outside',
    shape: 'power',
    region: 'outside',
    title: "Gauss's law: outside a sphere with ρ = k·rⁿ",
    variables: powerLawVariables,
    setup: {
      sketch: powerLawSketch('outside'),
      surface: 'a sphere of radius r, centered on the charged sphere and enclosing all of it.',
      symmetry: 'ρ depends only on r, so the charge is still spherically symmetric: E points straight outward and has the same size everywhere on this surface.',
      steps: [
        GAUSS_LAW,
        [`{E}·(4·{pi}·{r}²) = ${Q_ENCLOSED} / {eps0}`, 'E is constant on the surface, and the area of a sphere is 4πr²'],
        ...powerLawIntegration('{R}'),
        ['{E} = {Q} / (4·{pi}·{eps0}·{r}²)', 'Q_enc is the total charge Q, so outside the sphere acts like a point charge'],
      ],
    },
    equations: [fieldOutsideSphere, chargeOfPowerLawSphere],
    examples: [
      {
        title: 'From the total charge',
        text: 'A sphere of radius 10 cm with charge density ρ = k·r holds 2 nC in total. What is the field 30 cm from its center?',
        values: { Q: ['2', 'nC'], R: ['10', 'cm'], r: ['30', 'cm'] },
        asks: 'E',
        answerUnit: 'N/C',
      },
      {
        title: 'ρ = k·r, outside',
        text: 'A sphere of radius 10 cm has charge density ρ = k·r with k = 3 µC/m⁴ (so n = 1). What is the field 30 cm from its center?',
        values: { coef: ['3', 'µC/m³⁺ⁿ'], n: ['1', NO_UNIT], R: ['10', 'cm'], r: ['30', 'cm'] },
        asks: 'E',
        answerUnit: 'N/C',
      },
    ],
  }),
];

// Cylindrical symmetry: a Gaussian cylinder of radius r and length L around the axis.
const CYLINDER_SURFACE_STEP = [
  `{E}·(2·{pi}·{r}·<i>L</i>) = ${Q_ENCLOSED} / {eps0}`,
  'Flux goes only through the curved side, whose area is 2πrL; none goes through the flat ends',
];
const CYLINDER_SYMMETRY =
  'By symmetry, E points straight out from the axis and has the same size everywhere on the curved side. On the flat ends E runs along the surface, so no flux passes through them.';

const fieldOutsideCylinder = (name, region) => ({
  name,
  form: '{E} = {lambda} / (2·{pi}·{eps0}·{r})',
  variables: ['E', 'lambda', 'r'],
  note: directionNote,
  solveFor: {
    E: { steps: [], compute: inRegion(region, 'E', (V) => V.lambda / (2 * Math.PI * EPSILON_0 * V.r)) },
    lambda: {
      steps: [['{lambda} = 2·{pi}·{eps0}·{r}·{E}', 'Multiply both sides by 2πε₀r']],
      compute: inRegion(region, 'lambda', (V) => 2 * Math.PI * EPSILON_0 * V.r * V.E),
    },
    r: {
      steps: [
        ['{E}·{r} = {lambda} / (2·{pi}·{eps0})', 'Multiply both sides by r'],
        ['{r} = {lambda} / (2·{pi}·{eps0}·{E})', 'Divide both sides by E'],
      ],
      compute: inRegion(region, 'r', (V) => V.lambda / (2 * Math.PI * EPSILON_0 * V.E)),
    },
  },
});

const chargePerLengthOfRod = {
  name: 'the definition of charge per length',
  form: '{lambda} = {Q} / {len}',
  variables: ['lambda', 'Q', 'len'],
  solveFor: {
    lambda: { steps: [], compute: (V) => V.Q / V.len },
    Q: { steps: [['{Q} = {lambda}·{len}', 'Multiply both sides by ℓ']], compute: (V) => V.lambda * V.len },
    len: { steps: [['{len} = {Q} / {lambda}', 'Multiply both sides by ℓ, then divide by λ']], compute: (V) => V.Q / V.lambda },
  },
};

const chargePerLengthOfSolidCylinder = {
  name: 'the charge per length of a uniform cylinder',
  form: '{lambda} = {rho}·{pi}·{R}²',
  variables: ['lambda', 'rho', 'R'],
  solveFor: {
    lambda: { steps: [], compute: (V) => V.rho * Math.PI * V.R ** 2 },
    rho: { steps: [['{rho} = {lambda} / ({pi}·{R}²)', 'Divide both sides by πR²']], compute: (V) => V.lambda / (Math.PI * V.R ** 2) },
    R: {
      steps: [
        ['{R}² = {lambda} / ({pi}·{rho})', 'Divide both sides by πρ'],
        ['{R} = √({lambda} / ({pi}·{rho}))', 'Take the square root'],
      ],
      compute: (V) => squareRoot(V.lambda / (Math.PI * V.rho), 'λ and ρ must have the same sign. Check the signs.'),
    },
  },
};

const solidCylinderVariables = {
  E: variable('<i>E</i>', 'Electric field at r', 'efield'),
  lambda: variable('<i>λ</i>', 'Charge per length', 'linearCharge'),
  r: variable('<i>r</i>', 'Distance from the axis', 'length'),
  R: variable('<i>R</i>', 'Cylinder radius', 'length'),
  rho: variable('<i>ρ</i>', 'Charge per volume', 'volumeCharge'),
};

const cylinderCases = [
  gaussCase({
    id: 'gauss-line',
    shape: 'line',
    region: null,
    title: "Gauss's law: an infinite line of charge",
    related: {
      text: 'Only works when the line is much longer than your distance from it. For a shorter rod, add up its pieces instead.',
      link: { label: 'Charge integrals: finite rod', tabId: 'charge-integrals', caseId: 'integral-rod-middle' },
    },
    variables: {
      E: variable('<i>E</i>', 'Electric field at r', 'efield'),
      lambda: variable('<i>λ</i>', 'Charge per length', 'linearCharge'),
      r: variable('<i>r</i>', 'Distance from the line', 'length'),
      Q: variable('<i>Q</i>', 'Total charge on the line', 'charge'),
      len: variable('<i>ℓ</i>', 'Length of the line', 'length'),
    },
    setup: {
      sketch: 'line',
      surface: 'a cylinder of radius r and length L, centered on the line.',
      symmetry: CYLINDER_SYMMETRY,
      steps: [
        GAUSS_LAW,
        CYLINDER_SURFACE_STEP,
        [`${Q_ENCLOSED} = {lambda}·<i>L</i>`, 'The cylinder encloses a length L of the line'],
        ['{E} = {lambda} / (2·{pi}·{eps0}·{r})', 'Divide both sides by 2πrL. L cancels, so the length of the cylinder doesn\'t matter'],
      ],
    },
    equations: [fieldOutsideCylinder("Gauss's law for an infinite line", 'outside'), chargePerLengthOfRod],
    examples: [
      {
        title: 'Charged wire',
        text: 'A long straight wire carries 5 nC/m. What is the field 10 cm from it?',
        values: { lambda: ['5', 'nC/m'], r: ['10', 'cm'] },
        asks: 'E',
        answerUnit: 'N/C',
      },
      {
        title: 'From total charge',
        text: 'A 3 m rod holds 6 µC, spread evenly. Treating it as an infinite line, what is the field 2 cm from its middle?',
        values: { Q: ['6', 'µC'], len: ['3', 'm'], r: ['2', 'cm'] },
        asks: 'E',
        answerUnit: 'N/C',
      },
    ],
  }),
  gaussCase({
    id: 'gauss-cylinder-outside',
    shape: 'cylinder',
    region: 'outside',
    title: "Gauss's law: outside a solid cylinder",
    variables: solidCylinderVariables,
    setup: {
      sketch: 'cylinder-outside',
      surface: 'a cylinder of radius r and length L around the charged cylinder, sharing its axis.',
      symmetry: CYLINDER_SYMMETRY,
      steps: [
        GAUSS_LAW,
        CYLINDER_SURFACE_STEP,
        [`${Q_ENCLOSED} = {lambda}·<i>L</i>`, 'The Gaussian cylinder encloses all the charge in a length L'],
        ['{E} = {lambda} / (2·{pi}·{eps0}·{r})', 'Divide both sides by 2πrL. Outside, the cylinder acts like a line charge'],
      ],
    },
    equations: [fieldOutsideCylinder("Gauss's law outside a cylinder", 'outside'), chargePerLengthOfSolidCylinder],
    examples: [
      {
        title: 'Field outside',
        text: 'A long cylinder of radius 2 cm carries 4 µC/m spread through its volume. What is the field 5 cm from its axis?',
        values: { lambda: ['4', 'µC/m'], R: ['2', 'cm'], r: ['5', 'cm'] },
        asks: 'E',
        answerUnit: 'N/C',
      },
    ],
  }),
  gaussCase({
    id: 'gauss-cylinder-inside',
    shape: 'cylinder',
    region: 'inside',
    title: "Gauss's law: inside a solid cylinder",
    variables: solidCylinderVariables,
    setup: {
      sketch: 'cylinder-inside',
      surface: 'a cylinder of radius r and length L inside the charged cylinder, sharing its axis.',
      symmetry: CYLINDER_SYMMETRY,
      steps: [
        GAUSS_LAW,
        CYLINDER_SURFACE_STEP,
        [`${Q_ENCLOSED} = {lambda}·<i>L</i>·{r}² / {R}²`, 'Only the charge within radius r counts: the fraction r²/R² of the cross-section'],
        ['{E} = {lambda}·{r} / (2·{pi}·{eps0}·{R}²)', 'Substitute and divide both sides by 2πrL'],
      ],
    },
    equations: [
      {
        name: "Gauss's law inside a solid cylinder",
        form: '{E} = {lambda}·{r} / (2·{pi}·{eps0}·{R}²)',
        variables: ['E', 'lambda', 'r', 'R'],
        note: (target, value) =>
          directionNote(target, value) ??
          (target === 'E' ? 'Inside, E grows in proportion to r: zero on the axis and largest at the surface.' : null),
        solveFor: {
          E: { steps: [], compute: inRegion('inside', 'E', (V) => (V.lambda * V.r) / (2 * Math.PI * EPSILON_0 * V.R ** 2)) },
          lambda: {
            steps: [['{lambda} = 2·{pi}·{eps0}·{R}²·{E} / {r}', 'Multiply both sides by 2πε₀R², then divide by r']],
            compute: inRegion('inside', 'lambda', (V) => (2 * Math.PI * EPSILON_0 * V.R ** 2 * V.E) / V.r),
          },
          r: {
            steps: [['{r} = 2·{pi}·{eps0}·{R}²·{E} / {lambda}', 'Multiply both sides by 2πε₀R², then divide by λ']],
            compute: inRegion('inside', 'r', (V) => (2 * Math.PI * EPSILON_0 * V.R ** 2 * V.E) / V.lambda),
          },
        },
      },
      chargePerLengthOfSolidCylinder,
    ],
    examples: [
      {
        title: 'Inside the cylinder',
        text: 'A long cylinder of radius 2 cm carries 4 µC/m spread through its volume. What is the field 1 cm from its axis?',
        values: { lambda: ['4', 'µC/m'], R: ['2', 'cm'], r: ['1', 'cm'] },
        asks: 'E',
        answerUnit: 'N/C',
      },
      {
        title: 'From a charge density',
        text: 'A long cylinder of radius 3 cm has a uniform charge density of 5 µC/m³. What is the field 1 cm from its axis?',
        values: { rho: ['5', 'µC/m³'], R: ['3', 'cm'], r: ['1', 'cm'] },
        asks: 'E',
        answerUnit: 'N/C',
      },
    ],
  }),
];

export const gaussLaw = {
  id: 'gauss',
  branch: 'electricity',
  label: "Gauss's law",
  shapes: [
    { id: 'solid', label: 'Solid sphere' },
    { id: 'shell', label: 'Spherical shell' },
    { id: 'plane', label: 'Infinite plane' },
    { id: 'power', label: 'Sphere, ρ = k·rⁿ' },
    { id: 'line', label: 'Line charge' },
    { id: 'cylinder', label: 'Solid cylinder' },
  ],
  regions: [
    { id: 'outside', label: 'Outside (r > R)' },
    { id: 'inside', label: 'Inside (r < R)' },
  ],
  cases: [
    gaussCase({
      id: 'gauss-solid-outside',
      related: {
        text: 'Outside a sphere, E is the same as if all its charge sat at the center, so this matches a point charge.',
        link: { label: 'Electric fields: point charge', tabId: 'electric', caseId: 'electric-point' },
      },
      shape: 'solid',
      region: 'outside',
      title: "Gauss's law: outside a solid sphere",
      variables: { ...sphereVariables('Sphere radius'), rho: variable('<i>ρ</i>', 'Charge per volume', 'volumeCharge') },
      setup: {
        sketch: 'solid-outside',
        surface: 'a sphere of radius r, centered on the charged sphere and enclosing all of it.',
        symmetry: 'By symmetry, E points straight outward and has the same size everywhere on this surface, so it comes out of the integral.',
        steps: [
          GAUSS_LAW,
          [`{E}·(4·{pi}·{r}²) = ${Q_ENCLOSED} / {eps0}`, 'E is constant on the surface, and the area of a sphere is 4πr²'],
          [`${Q_ENCLOSED} = {Q}`, 'The Gaussian sphere encloses all of the charge'],
          ['{E} = {Q} / (4·{pi}·{eps0}·{r}²)', 'Divide both sides by 4πr². Outside, the sphere acts like a point charge'],
        ],
        potentialSteps: potentialStepsOutside,
      },
      equations: [fieldOutsideSphere, potentialOutsideSphere, chargeOfSolidSphere],
      examples: [
        {
          title: 'Field outside',
          text: 'A solid sphere of radius 10 cm has 5 µC spread evenly through it. What is the field 30 cm from its center?',
          values: { Q: ['5', 'µC'], R: ['10', 'cm'], r: ['30', 'cm'] },
          asks: 'E',
          answerUnit: 'N/C',
        },
        {
          title: 'From a charge density',
          text: 'A sphere of radius 5 cm has a uniform charge density of 2 µC/m³. What is the field 20 cm from its center?',
          values: { rho: ['2', 'µC/m³'], R: ['5', 'cm'], r: ['20', 'cm'] },
          asks: 'E',
          answerUnit: 'N/C',
        },
      ],
    }),
    gaussCase({
      id: 'gauss-solid-inside',
      shape: 'solid',
      region: 'inside',
      title: "Gauss's law: inside a solid sphere",
      variables: { ...sphereVariables('Sphere radius'), rho: variable('<i>ρ</i>', 'Charge per volume', 'volumeCharge') },
      setup: {
        sketch: 'solid-inside',
        surface: 'a sphere of radius r inside the charged sphere, sharing its center.',
        symmetry: 'By symmetry, E points straight outward and has the same size everywhere on this surface, so it comes out of the integral.',
        steps: [
          GAUSS_LAW,
          [`{E}·(4·{pi}·{r}²) = ${Q_ENCLOSED} / {eps0}`, 'E is constant on the surface, and the area of a sphere is 4πr²'],
          [`${Q_ENCLOSED} = {Q}·{r}³ / {R}³`, 'Only the charge within radius r counts: the fraction r³/R³ of the volume'],
          ['{E} = {Q}·{r} / (4·{pi}·{eps0}·{R}³)', 'Substitute and divide both sides by 4πr²'],
        ],
        potentialSteps: [
          POTENTIAL_DEFINITION,
          [
            `{V} = −${OUTSIDE_FIELD_INTEGRAL('{R}')} − ∫<sub>{R}</sub><sup>{r}</sup> {Q}·${R_PRIME} / (4·{pi}·{eps0}·{R}³) d${R_PRIME}`,
            'Split the path at the surface: E has one formula outside and another inside',
          ],
          ['{V} = {Q} / (4·{pi}·{eps0}·{R}) + {Q}·({R}² − {r}²) / (8·{pi}·{eps0}·{R}³)', 'Integrate each piece: ∫ r′⁻² dr′ = −1/r′ and ∫ r′ dr′ = r′²/2'],
          ['{V} = {Q}·(3·{R}² − {r}²) / (8·{pi}·{eps0}·{R}³)', 'Combine over the common denominator 8πε₀R³'],
        ],
      },
      equations: [
        {
          name: "Gauss's law inside a solid sphere",
          form: '{E} = {Q}·{r} / (4·{pi}·{eps0}·{R}³)',
          variables: ['E', 'Q', 'r', 'R'],
          note: (target, value) =>
            directionNote(target, value) ??
            (target === 'E' ? 'Inside, E grows in proportion to r: zero at the center and largest at the surface.' : null),
          solveFor: {
            E: { steps: [], compute: inRegion('inside', 'E', (V) => (V.Q * V.r) / (4 * Math.PI * EPSILON_0 * V.R ** 3)) },
            Q: {
              steps: [['{Q} = 4·{pi}·{eps0}·{R}³·{E} / {r}', 'Multiply both sides by 4πε₀R³, then divide by r']],
              compute: inRegion('inside', 'Q', (V) => (4 * Math.PI * EPSILON_0 * V.R ** 3 * V.E) / V.r),
            },
            r: {
              steps: [['{r} = 4·{pi}·{eps0}·{R}³·{E} / {Q}', 'Multiply both sides by 4πε₀R³, then divide by Q']],
              compute: inRegion('inside', 'r', (V) => (4 * Math.PI * EPSILON_0 * V.R ** 3 * V.E) / V.Q),
            },
            R: {
              steps: [
                ['{R}³ = {Q}·{r} / (4·{pi}·{eps0}·{E})', 'Multiply both sides by R³, then divide by 4πε₀E'],
                ['{R} = ∛({Q}·{r} / (4·{pi}·{eps0}·{E}))', 'Take the cube root'],
              ],
              compute: inRegion('inside', 'R', (V) => radiusFromCube((V.Q * V.r) / (4 * Math.PI * EPSILON_0 * V.E), 'sphere radius')),
            },
          },
        },
        {
          name: 'the potential inside a solid sphere',
          form: '{V} = {Q}·(3·{R}² − {r}²) / (8·{pi}·{eps0}·{R}³)',
          variables: ['V', 'Q', 'r', 'R'],
          note: (target) => (target === 'V' ? 'V is largest at the center, where it is 1.5 times its value at the surface.' : null),
          solveFor: {
            V: {
              steps: [],
              compute: inRegion('inside', 'V', (V) => (V.Q * (3 * V.R ** 2 - V.r ** 2)) / (8 * Math.PI * EPSILON_0 * V.R ** 3)),
            },
            Q: {
              steps: [['{Q} = 8·{pi}·{eps0}·{R}³·{V} / (3·{R}² − {r}²)', 'Multiply both sides by 8πε₀R³, then divide by (3R² − r²)']],
              compute: inRegion('inside', 'Q', (V) => (8 * Math.PI * EPSILON_0 * V.R ** 3 * V.V) / (3 * V.R ** 2 - V.r ** 2)),
            },
          },
        },
        chargeOfSolidSphere,
      ],
      examples: [
        {
          title: 'Inside the sphere',
          text: 'A solid sphere of radius 10 cm has 5 µC spread evenly through it. What is the field 4 cm from its center?',
          values: { Q: ['5', 'µC'], R: ['10', 'cm'], r: ['4', 'cm'] },
          asks: 'E',
          answerUnit: 'N/C',
        },
        {
          title: 'From a charge density',
          text: 'A sphere of radius 5 cm has a uniform charge density of 2 µC/m³. What is the field 2 cm from its center?',
          values: { rho: ['2', 'µC/m³'], R: ['5', 'cm'], r: ['2', 'cm'] },
          asks: 'E',
          answerUnit: 'N/C',
        },
      ],
    }),
    gaussCase({
      id: 'gauss-shell-outside',
      related: {
        text: 'Outside a shell, E is the same as if all its charge sat at the center, so this matches a point charge.',
        link: { label: 'Electric fields: point charge', tabId: 'electric', caseId: 'electric-point' },
      },
      shape: 'shell',
      region: 'outside',
      title: "Gauss's law: outside a spherical shell",
      variables: { ...sphereVariables('Shell radius'), sigma: variable('<i>σ</i>', 'Charge per area', 'surfaceCharge') },
      setup: {
        sketch: 'shell-outside',
        surface: 'a sphere of radius r, centered on the shell and enclosing all of it.',
        symmetry: 'By symmetry, E points straight outward and has the same size everywhere on this surface, so it comes out of the integral.',
        steps: [
          GAUSS_LAW,
          [`{E}·(4·{pi}·{r}²) = ${Q_ENCLOSED} / {eps0}`, 'E is constant on the surface, and the area of a sphere is 4πr²'],
          [`${Q_ENCLOSED} = {Q}`, 'The Gaussian sphere encloses the whole shell'],
          ['{E} = {Q} / (4·{pi}·{eps0}·{r}²)', 'Divide both sides by 4πr². Outside, the shell acts like a point charge'],
        ],
        potentialSteps: potentialStepsOutside,
      },
      equations: [fieldOutsideSphere, potentialOutsideSphere, chargeOfShell],
      examples: [
        {
          title: 'Field outside',
          text: 'A thin shell of radius 20 cm carries −3 nC. What is the field 50 cm from its center?',
          values: { Q: ['-3', 'nC'], R: ['20', 'cm'], r: ['50', 'cm'] },
          asks: 'E',
          answerUnit: 'N/C',
        },
        {
          title: 'From a charge density',
          text: 'A shell of radius 10 cm has a surface charge density of 4 nC/m². What is the field 25 cm from its center?',
          values: { sigma: ['4', 'nC/m²'], R: ['10', 'cm'], r: ['25', 'cm'] },
          asks: 'E',
          answerUnit: 'N/C',
        },
      ],
    }),
    gaussCase({
      id: 'gauss-shell-inside',
      shape: 'shell',
      region: 'inside',
      title: "Gauss's law: inside a spherical shell",
      variables: sphereVariables('Shell radius'),
      setup: {
        sketch: 'shell-inside',
        surface: 'a sphere of radius r inside the shell, sharing its center.',
        symmetry: 'By symmetry, E points straight outward (if it exists) and has the same size everywhere on this surface, so it comes out of the integral.',
        steps: [
          GAUSS_LAW,
          [`{E}·(4·{pi}·{r}²) = ${Q_ENCLOSED} / {eps0}`, 'E is constant on the surface, and the area of a sphere is 4πr²'],
          [`${Q_ENCLOSED} = 0`, 'All the charge sits on the shell, outside the Gaussian surface'],
          ['{E} = 0', 'Divide both sides by 4πr²'],
        ],
        potentialSteps: [
          POTENTIAL_DEFINITION,
          [
            `{V} = −${OUTSIDE_FIELD_INTEGRAL('{R}')} − ∫<sub>{R}</sub><sup>{r}</sup> 0 d${R_PRIME}`,
            'Split the path at the shell: outside, E is the point-charge field; inside, it is 0',
          ],
          ['{V} = {Q} / (4·{pi}·{eps0}·{R})', 'The inside piece adds nothing, so V keeps its value from the shell'],
        ],
      },
      equations: [
        {
          name: "Gauss's law inside a shell",
          form: '{E} = 0',
          variables: ['E'],
          note: () => 'Inside a charged shell the field is zero everywhere, whatever the shell’s charge or r, as long as there is no charge in the hollow inside. A charge inside would make its own field there.',
          solveFor: { E: { steps: [], compute: inRegion('inside', 'E', () => 0) } },
        },
        {
          name: 'the potential inside a shell',
          form: '{V} = {Q} / (4·{pi}·{eps0}·{R})',
          variables: ['V', 'Q', 'R'],
          note: (target) =>
            target === 'V' ? 'V is the same everywhere inside, because E = 0 there: moving a charge around inside takes no work.' : null,
          solveFor: {
            V: { steps: [], compute: inRegion('inside', 'V', (V) => V.Q / (4 * Math.PI * EPSILON_0 * V.R)) },
            Q: { steps: [['{Q} = 4·{pi}·{eps0}·{R}·{V}', 'Multiply both sides by 4πε₀R']], compute: inRegion('inside', 'Q', (V) => 4 * Math.PI * EPSILON_0 * V.R * V.V) },
            R: {
              steps: [['{R} = {Q} / (4·{pi}·{eps0}·{V})', 'Multiply both sides by R, then divide by 4πε₀V']],
              compute: inRegion('inside', 'R', (V) =>
                positiveDistance(V.Q / (4 * Math.PI * EPSILON_0 * V.V), 'V must have the same sign as Q. Check the signs.'),
              ),
            },
          },
        },
      ],
      examples: [
        {
          title: 'Inside the shell',
          text: 'A thin shell of radius 20 cm carries 8 µC. What is the field 5 cm from its center?',
          values: { Q: ['8', 'µC'], R: ['20', 'cm'], r: ['5', 'cm'] },
          asks: 'E',
          answerUnit: 'N/C',
        },
        {
          title: 'Potential inside',
          text: 'A thin shell of radius 20 cm carries 8 µC. What is the potential 5 cm from its center?',
          values: { Q: ['8', 'µC'], R: ['20', 'cm'], r: ['5', 'cm'] },
          asks: 'V',
          answerUnit: 'kV',
        },
      ],
    }),
    gaussCase({
      id: 'gauss-plane',
      shape: 'plane',
      region: null,
      title: "Gauss's law: an infinite non-conducting sheet of charge",
      related: {
        text: 'Only works close to a sheet that is large compared to your distance. For a disk you can move away from, add up its rings instead.',
        link: { label: 'Charge integrals: disk on axis', tabId: 'charge-integrals', caseId: 'integral-disk-axis' },
      },
      variables: {
        E: variable('<i>E</i>', 'Electric field', 'efield'),
        sigma: variable('<i>σ</i>', 'Charge per area', 'surfaceCharge'),
        Q: variable('<i>Q</i>', 'Charge on the sheet', 'charge'),
        As: variable('<i>A</i><sub>sheet</sub>', 'Area of the sheet', 'area'),
      },
      setup: {
        sketch: 'plane',
        surface: 'a cylinder (a "pillbox") with end caps of area A, poking through the plane.',
        symmetry: 'By symmetry, E points straight away from the plane on both sides. Flux goes through the two end caps only; none goes through the curved side.',
        steps: [
          GAUSS_LAW,
          [`{E}·<i>A</i> + {E}·<i>A</i> = ${Q_ENCLOSED} / {eps0}`, 'One term for each end cap'],
          [`${Q_ENCLOSED} = {sigma}·<i>A</i>`, 'The pillbox encloses a patch of the plane with area A'],
          ['{E} = {sigma} / (2·{eps0})', 'Divide both sides by 2A. A cancels, so the size of the pillbox doesn\'t matter'],
        ],
      },
      equations: [
        {
          name: "Gauss's law for an infinite plane",
          form: '{E} = {sigma} / (2·{eps0})',
          variables: ['E', 'sigma'],
          note: (target) =>
            target === 'E'
              ? "E doesn't depend on distance: it's the same anywhere near the sheet, pointing away from it on both sides (toward it if σ is negative). This is for a thin non-conducting sheet. Just outside a charged conducting plate, E = σ / ε₀, twice as large, because the conductor's charge all sits on its surface."
              : null,
          solveFor: {
            E: { steps: [], compute: (V) => V.sigma / (2 * EPSILON_0) },
            sigma: { steps: [['{sigma} = 2·{eps0}·{E}', 'Multiply both sides by 2ε₀']], compute: (V) => 2 * EPSILON_0 * V.E },
          },
        },
        {
          name: 'the definition of surface charge density',
          form: '{sigma} = {Q} / {As}',
          variables: ['sigma', 'Q', 'As'],
          solveFor: {
            sigma: { steps: [], compute: (V) => V.Q / V.As },
            Q: { steps: [['{Q} = {sigma}·{As}', 'Multiply both sides by the sheet area']], compute: (V) => V.sigma * V.As },
            As: { steps: [['{As} = {Q} / {sigma}', 'Multiply by the sheet area, then divide by σ']], compute: (V) => V.Q / V.sigma },
          },
        },
      ],
      examples: [
        {
          title: 'Charged sheet',
          text: 'A large sheet carries a uniform charge density of 3 µC/m². What field does it make?',
          values: { sigma: ['3', 'µC/m²'] },
          asks: 'E',
          answerUnit: 'N/C',
        },
        {
          title: 'From total charge',
          text: 'A 2 m² sheet holds 10 µC, spread evenly. What is the field near its middle?',
          values: { Q: ['10', 'µC'], As: ['2', 'm²'] },
          asks: 'E',
          answerUnit: 'N/C',
        },
      ],
    }),
    ...powerLawCases,
    ...cylinderCases,
  ],
};

const rightHandRuleNote = (what) => (target, value) => {
  if (target === 'F') {
    const sign = value < 0 ? 'The minus sign means the force points opposite to v × B, since the charge is negative. ' : '';
    return `${sign}The direction comes from the right-hand rule: the force is perpendicular to both ${what} and B. Pick their directions under Direction to see it worked out.`;
  }
  if (target === 'th') {
    const degrees = Math.abs((value * 180) / Math.PI);
    const other = parseFloat((180 - degrees).toPrecision(4));
    return `sin⁻¹ gives the angle up to 90°, but sin θ = sin(180° − θ), so ${other}° gives the same force. Use whichever matches the setup.`;
  }
  return null;
};

export const magneticForce = {
  id: 'magnetic-force',
  branch: 'magnetism',
  label: 'Magnetic force',
  title: 'Magnetic force on charges and wires',
  blurb:
    'Force on a moving charge (F = qvB sin θ) and on a current-carrying wire (F = ILB sin θ). θ is the angle between the motion or current and the field.',
  // Direction buttons for v (or I) and B, with the right-hand rule worked out (js/direction.js).
  directions: 'force',
  variables: {
    F: variable('<i>F</i>', 'Magnetic force', 'force'),
    q: variable('<i>q</i>', 'Charge', 'charge'),
    v: variable('<i>v</i>', 'Speed', 'speed'),
    I: variable('<i>I</i>', 'Current', 'current'),
    L: variable('<i>L</i>', 'Wire length in the field', 'length'),
    B: variable('<i>B</i>', 'Magnetic field', 'bfield'),
    th: variable('<i>θ</i>', 'Angle to the field', 'angle'),
  },
  equations: [
    {
      name: 'the magnetic force on a moving charge',
      form: '{F} = {q}·{v}·{B}·sin {th}',
      variables: ['F', 'q', 'v', 'B', 'th'],
      note: rightHandRuleNote('v'),
      solveFor: {
        F: { steps: [], compute: (V) => V.q * V.v * V.B * sine(V.th) },
        q: {
          steps: [['{q} = {F} / ({v}·{B}·sin {th})', 'Divide both sides by v·B·sin θ']],
          compute: (V) => V.F / (V.v * V.B * nonzeroTrig(sine(V.th), SIN_ZERO)),
        },
        v: {
          steps: [['{v} = {F} / ({q}·{B}·sin {th})', 'Divide both sides by q·B·sin θ']],
          compute: (V) => belowLightSpeed(V.F / (V.q * V.B * nonzeroTrig(sine(V.th), SIN_ZERO))),
        },
        B: {
          steps: [['{B} = {F} / ({q}·{v}·sin {th})', 'Divide both sides by q·v·sin θ']],
          compute: (V) => V.F / (V.q * V.v * nonzeroTrig(sine(V.th), SIN_ZERO)),
        },
        th: {
          steps: [
            ['sin {th} = {F} / ({q}·{v}·{B})', 'Divide both sides by q·v·B'],
            ['{th} = sin⁻¹[{F} / ({q}·{v}·{B})]', 'Take the inverse sine'],
          ],
          compute: (V) => inverseSine(V.F / (V.q * V.v * V.B)),
        },
      },
    },
    {
      name: 'the force on a current-carrying wire',
      form: '{F} = {I}·{L}·{B}·sin {th}',
      variables: ['F', 'I', 'L', 'B', 'th'],
      note: rightHandRuleNote('the wire'),
      solveFor: {
        F: { steps: [], compute: (V) => V.I * V.L * V.B * sine(V.th) },
        I: {
          steps: [['{I} = {F} / ({L}·{B}·sin {th})', 'Divide both sides by L·B·sin θ']],
          compute: (V) => V.F / (V.L * V.B * nonzeroTrig(sine(V.th), SIN_ZERO)),
        },
        L: {
          steps: [['{L} = {F} / ({I}·{B}·sin {th})', 'Divide both sides by I·B·sin θ']],
          compute: (V) => V.F / (V.I * V.B * nonzeroTrig(sine(V.th), SIN_ZERO)),
        },
        B: {
          steps: [['{B} = {F} / ({I}·{L}·sin {th})', 'Divide both sides by I·L·sin θ']],
          compute: (V) => V.F / (V.I * V.L * nonzeroTrig(sine(V.th), SIN_ZERO)),
        },
        th: {
          steps: [
            ['sin {th} = {F} / ({I}·{L}·{B})', 'Divide both sides by I·L·B'],
            ['{th} = sin⁻¹[{F} / ({I}·{L}·{B})]', 'Take the inverse sine'],
          ],
          compute: (V) => inverseSine(V.F / (V.I * V.L * V.B)),
        },
      },
    },
  ],
  examples: [
    {
      title: 'Proton in a field',
      text: 'A proton (q = 1 e) moves at 2×10^6 m/s at 90° to a 0.5 T magnetic field. What force acts on it?',
      values: { q: ['1', 'e'], v: ['2e6', 'm/s'], B: ['0.5', 'T'], th: ['90', '°'] },
      asks: 'F',
      answerUnit: 'N',
    },
    {
      title: 'Wire at an angle',
      text: 'A 0.8 m wire carries 5 A at 30° to a 0.2 T field. What force acts on it?',
      values: { I: ['5', 'A'], L: ['0.8', 'm'], B: ['0.2', 'T'], th: ['30', '°'] },
      asks: 'F',
      answerUnit: 'N',
    },
    {
      title: 'Electron’s force direction',
      text: 'An electron moves at 3×10^6 m/s to the right through a 0.2 T magnetic field pointing into the page. Find the size and direction of the force on it.',
      values: { q: ['-1', 'e'], v: ['3e6', 'm/s'], B: ['0.2', 'T'], th: ['90', '°'] },
      direction: { along: '+x', field: 'in' },
      asks: 'F',
      answerUnit: 'N',
    },
    {
      title: 'Current needed',
      text: 'What current gives a 0.3 N force on a 0.5 m wire at 90° to a 60 mT field?',
      values: { F: ['0.3', 'N'], L: ['0.5', 'm'], B: ['60', 'mT'], th: ['90', '°'] },
      asks: 'I',
      answerUnit: 'A',
    },
  ],
};

// Ampère's law: the magnetic twin of Gauss's law, for currents with enough symmetry.
const I_ENCLOSED = '<i>I</i><sub>enc</sub>';
const AMPERE_LAW = [`∮ <b><i>B</i></b> · d<b><i>l</i></b> = {mu0}·${I_ENCLOSED}`, "Ampère's law: around any closed loop"];
const CIRCULAR_LOOP_STEP = [
  `{B}·(2·{pi}·{r}) = {mu0}·${I_ENCLOSED}`,
  'B runs along the loop with the same size everywhere on it, and the loop’s length is 2πr',
];
const WIRE_SYMMETRY = 'By symmetry, B circles the wire and has the same size everywhere on a circle around it, so it comes out of the integral.';

const ampereCase = (fields) => ({
  branch: 'magnetism',
  blurb:
    'Pick the shape. The setup starts from Ampère’s law around a closed loop, uses symmetry to turn the integral into algebra, then solves.',
  ...fields,
});

const wireVariables = {
  B: variable('<i>B</i>', 'Magnetic field at r', 'bfield'),
  I: variable('<i>I</i>', 'Total current in the wire', 'current'),
  r: variable('<i>r</i>', 'Distance from the wire’s center', 'length'),
  R: variable('<i>R</i>', 'Wire radius', 'length'),
};

export const ampereLaw = {
  id: 'ampere',
  branch: 'magnetism',
  // Named for what it covers, so beginners find it; Ampère's law is how it works.
  label: 'Wires & coils (Ampère)',
  shapes: [
    { id: 'wire', label: 'Long wire' },
    { id: 'solenoid', label: 'Solenoid' },
    { id: 'toroid', label: 'Toroid' },
  ],
  regions: [
    { id: 'outside', label: 'Outside (r > R)' },
    { id: 'inside', label: 'Inside (r < R)' },
  ],
  cases: [
    ampereCase({
      id: 'ampere-wire-outside',
      related: {
        text: 'Only for a wire much longer than your distance from it. For a short wire, or a point near one end, add up its pieces instead.',
        link: { label: 'Biot–Savart: finite wire', tabId: 'biot-savart', caseId: 'biot-savart-finite-wire' },
      },
      shape: 'wire',
      region: 'outside',
      title: 'Ampère’s law: outside a long wire',
      // Buttons for the current's direction and P's side, with the curled right hand (js/direction.js).
      directions: 'wireField',
      variables: wireVariables,
      setup: {
        heading: 'Ampère’s law setup',
        surfaceLabel: 'Ampèrian loop',
        sketch: 'wire-outside',
        surface: 'a circle of radius r around the wire, centered on it.',
        symmetry: WIRE_SYMMETRY,
        steps: [
          AMPERE_LAW,
          CIRCULAR_LOOP_STEP,
          [`${I_ENCLOSED} = {I}`, 'The loop encloses all of the current'],
          ['{B} = {mu0}·{I} / (2·{pi}·{r})', 'Divide both sides by 2πr. Outside, a thick wire acts like a thin one'],
        ],
      },
      equations: [
        {
          name: 'the field outside a long wire (Ampère’s law)',
          form: '{B} = {mu0}·{I} / (2·{pi}·{r})',
          variables: ['B', 'I', 'r'],
          note: (target) =>
            target === 'B' ? 'B circles the wire: point your right thumb along the current and your fingers curl the way B points. Pick the current’s direction and P’s side under Direction to see it worked out.' : null,
          solveFor: {
            B: { steps: [], compute: inRegion('outside', 'B', (V) => (MU_0 * V.I) / (2 * Math.PI * V.r)) },
            I: {
              steps: [['{I} = 2·{pi}·{r}·{B} / {mu0}', 'Multiply both sides by 2πr, then divide by μ₀']],
              compute: inRegion('outside', 'I', (V) => (2 * Math.PI * V.r * V.B) / MU_0),
            },
            r: {
              steps: [['{r} = {mu0}·{I} / (2·{pi}·{B})', 'Multiply both sides by r, then divide by B']],
              compute: inRegion('outside', 'r', (V) => (MU_0 * V.I) / (2 * Math.PI * V.B)),
            },
          },
        },
      ],
      examples: [
        {
          title: 'Outside the wire',
          text: 'A long wire of radius 2 mm carries 10 A. What is the field 5 cm from its center?',
          values: { I: ['10', 'A'], R: ['2', 'mm'], r: ['5', 'cm'] },
          asks: 'B',
          answerUnit: 'µT',
        },
        {
          title: 'Near a power line',
          text: 'How strong is the magnetic field 4 cm from a long straight wire carrying 10 A?',
          values: { I: ['10', 'A'], r: ['4', 'cm'] },
          asks: 'B',
          answerUnit: 'µT',
        },
        {
          title: 'Field direction beside a wire',
          text: 'A long straight wire carries 10 A up the page. What are the size and direction of the magnetic field 4 cm to the right of the wire?',
          values: { I: ['10', 'A'], r: ['4', 'cm'] },
          direction: { along: '+y', point: '+x' },
          asks: 'B',
          answerUnit: 'µT',
        },
        {
          title: 'Match Earth’s field',
          text: 'At what distance from a wire carrying 15 A does its field equal Earth’s field, about 50 µT?',
          values: { B: ['50', 'µT'], I: ['15', 'A'] },
          asks: 'r',
          answerUnit: 'cm',
        },
      ],
    }),
    ampereCase({
      id: 'ampere-wire-inside',
      shape: 'wire',
      region: 'inside',
      title: 'Ampère’s law: inside a thick wire',
      directions: 'wireField',
      variables: wireVariables,
      setup: {
        heading: 'Ampère’s law setup',
        surfaceLabel: 'Ampèrian loop',
        sketch: 'wire-inside',
        surface: 'a circle of radius r inside the wire, sharing its center.',
        symmetry: WIRE_SYMMETRY,
        steps: [
          AMPERE_LAW,
          CIRCULAR_LOOP_STEP,
          [`${I_ENCLOSED} = {I}·{r}² / {R}²`, 'The current is spread evenly, so the loop encloses the fraction r²/R² of it'],
          ['{B} = {mu0}·{I}·{r} / (2·{pi}·{R}²)', 'Substitute and divide both sides by 2πr'],
        ],
      },
      equations: [
        {
          name: 'the field inside a thick wire (Ampère’s law)',
          form: '{B} = {mu0}·{I}·{r} / (2·{pi}·{R}²)',
          variables: ['B', 'I', 'r', 'R'],
          note: (target) =>
            target === 'B' ? 'Inside, B grows in proportion to r: zero at the center and largest at the wire’s surface.' : null,
          solveFor: {
            B: { steps: [], compute: inRegion('inside', 'B', (V) => (MU_0 * V.I * V.r) / (2 * Math.PI * V.R ** 2)) },
            I: {
              steps: [['{I} = 2·{pi}·{R}²·{B} / ({mu0}·{r})', 'Multiply both sides by 2πR², then divide by μ₀r']],
              compute: inRegion('inside', 'I', (V) => (2 * Math.PI * V.R ** 2 * V.B) / (MU_0 * V.r)),
            },
            r: {
              steps: [['{r} = 2·{pi}·{R}²·{B} / ({mu0}·{I})', 'Multiply both sides by 2πR², then divide by μ₀I']],
              compute: inRegion('inside', 'r', (V) => (2 * Math.PI * V.R ** 2 * V.B) / (MU_0 * V.I)),
            },
          },
        },
      ],
      examples: [
        {
          title: 'Inside a thick wire',
          text: 'A thick wire of radius 5 mm carries 20 A spread evenly through it. What is the field 2 mm from its center?',
          values: { I: ['20', 'A'], R: ['5', 'mm'], r: ['2', 'mm'] },
          asks: 'B',
          answerUnit: 'mT',
        },
      ],
    }),
    ampereCase({
      id: 'ampere-solenoid',
      related: {
        text: 'Only for a coil much longer than it is wide. For a single loop or a short coil, use the loop’s field on its axis.',
        link: { label: 'Biot–Savart: loop on axis', tabId: 'biot-savart', caseId: 'biot-savart-loop-axis' },
      },
      shape: 'solenoid',
      region: null,
      // A button for which way the current circles, seen end-on (js/direction.js).
      directions: 'coil',
      title: 'Ampère’s law: inside a long solenoid',
      variables: {
        B: variable('<i>B</i>', 'Magnetic field inside', 'bfield'),
        n: variable('<i>n</i>', 'Turns per length', 'turnDensity'),
        I: variable('<i>I</i>', 'Current', 'current'),
        N: variable('<i>N</i>', 'Number of turns', 'count'),
        L: variable('<i>L</i>', 'Solenoid length', 'length'),
      },
      setup: {
        heading: 'Ampère’s law setup',
        surfaceLabel: 'Ampèrian loop',
        sketch: 'solenoid',
        surface: 'a rectangle of length ℓ with one long side inside the coil and the other outside.',
        symmetry:
          'Inside a long solenoid B is uniform and runs along the axis; outside it is nearly zero. So only the side inside the coil contributes to the integral.',
        steps: [
          AMPERE_LAW,
          [`{B}·<i>ℓ</i> = {mu0}·${I_ENCLOSED}`, 'Only the inside edge counts: the outside edge has B ≈ 0, and the short ends run across B'],
          [`${I_ENCLOSED} = {n}·<i>ℓ</i>·{I}`, 'The loop encloses nℓ turns, each carrying I'],
          ['{B} = {mu0}·{n}·{I}', 'Divide both sides by ℓ. ℓ cancels, so B doesn’t depend on where you are inside'],
        ],
      },
      equations: [
        {
          name: 'the field inside a solenoid (Ampère’s law)',
          form: '{B} = {mu0}·{n}·{I}',
          variables: ['B', 'n', 'I'],
          note: (target) =>
            target === 'B' ? 'This is the field anywhere well inside the coil, along its axis. Outside a long solenoid, B is nearly zero. Pick which way the current goes under Direction to see which way B points.' : null,
          solveFor: {
            B: { steps: [], compute: (V) => MU_0 * V.n * V.I },
            n: { steps: [['{n} = {B} / ({mu0}·{I})', 'Divide both sides by μ₀I']], compute: (V) => V.B / (MU_0 * V.I) },
            I: { steps: [['{I} = {B} / ({mu0}·{n})', 'Divide both sides by μ₀n']], compute: (V) => V.B / (MU_0 * V.n) },
          },
        },
        {
          name: 'the definition of turns per length',
          form: '{n} = {N} / {L}',
          variables: ['n', 'N', 'L'],
          solveFor: {
            n: { steps: [], compute: (V) => V.N / V.L },
            N: { steps: [['{N} = {n}·{L}', 'Multiply both sides by L']], compute: (V) => V.n * V.L },
            L: { steps: [['{L} = {N} / {n}', 'Multiply both sides by L, then divide by n']], compute: (V) => V.N / V.n },
          },
        },
      ],
      examples: [
        {
          title: 'From turns and length',
          text: 'A solenoid 20 cm long has 400 turns and carries 1.5 A, counterclockwise as seen from the front end. What is the field inside, and which way does it point?',
          values: { N: ['400', 'turns'], L: ['20', 'cm'], I: ['1.5', 'A'] },
          direction: { current: 'counterclockwise' },
          asks: 'B',
          answerUnit: 'mT',
        },
        {
          title: 'Solenoid',
          text: 'A 500-turn solenoid is 25 cm long and carries 2 A. What is the field inside?',
          values: { N: ['500', 'turns'], L: ['25', 'cm'], I: ['2', 'A'] },
          asks: 'B',
          answerUnit: 'mT',
        },
        {
          title: 'From turns per length',
          text: 'A solenoid is wound with 30 turns per centimeter and carries 0.5 A. What is the field inside?',
          values: { n: ['30', 'turns/cm'], I: ['0.5', 'A'] },
          asks: 'B',
          answerUnit: 'mT',
        },
      ],
    }),
    ampereCase({
      id: 'ampere-toroid',
      shape: 'toroid',
      region: null,
      // A button for the current on the ring's inner edge, giving which way B circles (js/direction.js).
      directions: 'toroid',
      title: 'Ampère’s law: inside a toroid',
      variables: {
        B: variable('<i>B</i>', 'Magnetic field in the core', 'bfield'),
        N: variable('<i>N</i>', 'Number of turns', 'count'),
        I: variable('<i>I</i>', 'Current', 'current'),
        r: variable('<i>r</i>', 'Distance from the toroid’s center', 'length'),
      },
      setup: {
        heading: 'Ampère’s law setup',
        surfaceLabel: 'Ampèrian loop',
        sketch: 'toroid',
        surface: 'a circle of radius r inside the core of the toroid (the doughnut), centered on its middle.',
        symmetry: 'By symmetry, B runs around the core with the same size everywhere on the circle, so it comes out of the integral.',
        steps: [
          AMPERE_LAW,
          CIRCULAR_LOOP_STEP,
          [`${I_ENCLOSED} = {N}·{I}`, 'The loop passes through all N turns, each carrying I in the same direction'],
          ['{B} = {mu0}·{N}·{I} / (2·{pi}·{r})', 'Divide both sides by 2πr'],
        ],
      },
      equations: [
        {
          name: 'the field inside a toroid (Ampère’s law)',
          form: '{B} = {mu0}·{N}·{I} / (2·{pi}·{r})',
          variables: ['B', 'N', 'I', 'r'],
          note: (target) =>
            target === 'B'
              ? 'This holds inside the core only. In the hole and outside the toroid, the loop encloses no net current, so B = 0. Pick the current on the inner edge under Direction to see which way B circles.'
              : null,
          solveFor: {
            B: { steps: [], compute: (V) => (MU_0 * V.N * V.I) / (2 * Math.PI * V.r) },
            N: { steps: [['{N} = 2·{pi}·{r}·{B} / ({mu0}·{I})', 'Multiply both sides by 2πr, then divide by μ₀I']], compute: (V) => (2 * Math.PI * V.r * V.B) / (MU_0 * V.I) },
            I: { steps: [['{I} = 2·{pi}·{r}·{B} / ({mu0}·{N})', 'Multiply both sides by 2πr, then divide by μ₀N']], compute: (V) => (2 * Math.PI * V.r * V.B) / (MU_0 * V.N) },
            r: { steps: [['{r} = {mu0}·{N}·{I} / (2·{pi}·{B})', 'Multiply both sides by r, then divide by B']], compute: (V) => (MU_0 * V.N * V.I) / (2 * Math.PI * V.B) },
          },
        },
      ],
      examples: [
        {
          title: 'Field in the core',
          text: 'A toroid lying flat has 500 turns and carries 2 A, running out of the page on the ring’s inner edge. What is the field in its core, 10 cm from the center, and which way does it circle?',
          values: { N: ['500', 'turns'], I: ['2', 'A'], r: ['10', 'cm'] },
          direction: { inner: 'out' },
          asks: 'B',
          answerUnit: 'mT',
        },
      ],
    }),
  ],
};

// Biot–Savart: fields of current shapes that lack the symmetry Ampère's law needs.
// Each case shows the integral in its setup card, like Gauss's law.
const BIOT_SAVART_LAW = [
  'd<b><i>B</i></b> = ({mu0} / 4·{pi})·{I}·d<b><i>l</i></b> × <b><i>r̂</i></b> / <i>r</i>²',
  'Biot–Savart law: each small piece dl of the wire adds a little field dB',
];

const biotSavartCase = (fields) => ({
  branch: 'magnetism',
  blurb:
    'Fields of current shapes worked out from the Biot–Savart law: add up the field from every small piece of wire. The setup card shows the integral.',
  ...fields,
});

export const biotSavart = {
  id: 'biot-savart',
  branch: 'magnetism',
  label: 'Biot–Savart',
  pickerLabel: 'Situation',
  shapes: [
    { id: 'loop-axis', label: 'Loop axis' },
    { id: 'finite-wire', label: 'Finite wire' },
    { id: 'arc', label: 'Arc center' },
  ],
  cases: [
    biotSavartCase({
      id: 'biot-savart-loop-axis',
      related: {
        text: 'Many turns wound into a long coil? Inside, Ampère’s law gives B = μ₀nI, the same everywhere in the coil.',
        link: { label: 'Ampère’s law: solenoid', tabId: 'ampere', caseId: 'ampere-solenoid' },
      },
      shape: 'loop-axis',
      region: null,
      directions: 'coil',
      title: 'Biot–Savart: on the axis of a current loop',
      variables: {
        B: variable('<i>B</i>', 'Magnetic field at P', 'bfield'),
        I: variable('<i>I</i>', 'Current in the loop', 'current'),
        R: variable('<i>R</i>', 'Loop radius', 'length'),
        z: { ...variable('<i>z</i>', 'Distance from the loop’s center along the axis', 'length'), signed: true },
      },
      setup: {
        heading: 'Biot–Savart setup',
        surfaceLabel: 'Geometry',
        sketch: 'loop-axis',
        surface: 'a circular loop of radius R, with P on its axis a distance z from the center.',
        symmetry: 'Every piece of the loop is the same distance from P. Around the loop, the sideways parts of dB cancel, so only the part along the axis adds up.',
        steps: [
          BIOT_SAVART_LAW,
          ['<i>r</i>² = {R}² + {z}², and |d<b><i>l</i></b> × <b><i>r̂</i></b>| = d<i>l</i>', 'Each piece is at distance √(R² + z²), and dl is at right angles to the line to P'],
          ['d<i>B</i><sub>z</sub> = ({mu0}·{I} / 4·{pi})·d<i>l</i> / ({R}² + {z}²) · {R} / √({R}² + {z}²)', 'Keep only the part along the axis: multiply by cos α = R / √(R² + z²)'],
          ['{B} = ({mu0}·{I}·{R} / (4·{pi}·({R}² + {z}²)<sup>3/2</sup>))·∮ d<i>l</i>', 'Everything but dl is the same for every piece, so it comes out of the integral'],
          ['{B} = {mu0}·{I}·{R}² / (2·({R}² + {z}²)<sup>3/2</sup>)', '∮ dl is the circumference, 2πR. At z = 0 this is μ₀I / 2R, the field at the center'],
        ],
      },
      equations: [
        {
          name: 'the Biot–Savart field on a loop’s axis',
          form: '{B} = {mu0}·{I}·{R}² / (2·({R}² + {z}²)<sup>3/2</sup>)',
          variables: ['B', 'I', 'R', 'z'],
          note: (target) =>
            target === 'B' ? 'B points along the axis, in the direction your right thumb points when your fingers curl with the current. Pick which way the current goes under Direction to see it worked out.' : null,
          solveFor: {
            B: { steps: [], compute: (V) => (MU_0 * V.I * V.R ** 2) / (2 * (V.R ** 2 + V.z ** 2) ** 1.5) },
            I: {
              steps: [['{I} = 2·{B}·({R}² + {z}²)<sup>3/2</sup> / ({mu0}·{R}²)', 'Multiply both sides by 2(R² + z²)³ᐟ², then divide by μ₀R²']],
              compute: (V) => (2 * V.B * (V.R ** 2 + V.z ** 2) ** 1.5) / (MU_0 * V.R ** 2),
            },
            z: {
              steps: [
                ['({R}² + {z}²)<sup>3/2</sup> = {mu0}·{I}·{R}² / (2·{B})', 'Multiply both sides by (R² + z²)³ᐟ², then divide by 2B'],
                ['{z} = √(({mu0}·{I}·{R}² / (2·{B}))<sup>2/3</sup> − {R}²)', 'Raise both sides to the 2/3 power, subtract R², and take the square root'],
              ],
              compute: (V) =>
                squareRoot(
                  ((MU_0 * V.I * V.R ** 2) / (2 * V.B)) ** (2 / 3) - V.R ** 2,
                  'B is larger than the field at the loop’s center (μ₀I / 2R), so no point on the axis has this field.',
                ),
            },
          },
        },
      ],
      examples: [
        {
          title: 'Point on the axis',
          text: 'A loop of radius 5 cm carries 2 A, counterclockwise as seen from P. What is the field on its axis, 5 cm from the center, and which way does it point?',
          values: { R: ['5', 'cm'], I: ['2', 'A'], z: ['5', 'cm'] },
          direction: { current: 'counterclockwise' },
          asks: 'B',
          answerUnit: 'µT',
        },
        {
          title: 'Center as a check',
          text: 'A loop of radius 10 cm carries 5 A. What is the field at its center (z = 0)?',
          values: { R: ['10', 'cm'], I: ['5', 'A'], z: ['0', 'cm'] },
          asks: 'B',
          answerUnit: 'µT',
        },
      ],
    }),
    biotSavartCase({
      id: 'biot-savart-finite-wire',
      related: {
        text: 'If the wire is much longer than d (both angles near ±90°), Ampère’s law gives the same μ₀I / 2πd with no integral.',
        link: { label: 'Ampère’s law: long wire', tabId: 'ampere', caseId: 'ampere-wire-outside' },
      },
      shape: 'finite-wire',
      region: null,
      title: 'Biot–Savart: a straight wire of finite length',
      directions: 'wireField',
      variables: {
        B: variable('<i>B</i>', 'Magnetic field at P', 'bfield'),
        I: variable('<i>I</i>', 'Current', 'current'),
        d: variable('<i>d</i>', 'Distance from P to the wire’s line', 'length'),
        th1: variable('<i>θ</i><sub>1</sub>', 'Angle to the starting end', 'angle'),
        th2: variable('<i>θ</i><sub>2</sub>', 'Angle to the far end', 'angle'),
        L: variable('<i>L</i>', 'Wire length (use instead of the angles)', 'length'),
        s: { ...variable('<i>s</i>', 'How far along the wire, from its starting end, P sits (negative before the start, more than L past the far end)', 'length'), signed: true },
      },
      setup: {
        heading: 'Biot–Savart setup',
        surfaceLabel: 'Geometry',
        sketch: 'finite-wire',
        surface:
          'a straight wire, with P a distance d from its line. Angles are measured at P from the perpendicular to the wire: negative before the foot of the perpendicular, positive after it. If you know the wire’s length L instead, and how far along it (s, from the starting end) P sits, the angles come from those.',
        symmetry: 'Every piece of the wire makes a field at P in the same direction (circling the wire), so the sizes simply add.',
        steps: [
          BIOT_SAVART_LAW,
          ['<i>r</i>² = <i>y</i>² + {d}², and |d<b><i>l</i></b> × <b><i>r̂</i></b>| = d<i>y</i>·{d} / <i>r</i>', 'Put the wire on the y-axis: a piece at height y is a distance r from P, and the cross product picks out d / r'],
          ['{B} = ({mu0}·{I} / 4·{pi})·∫ {d}·d<i>y</i> / (<i>y</i>² + {d}²)<sup>3/2</sup>', 'Add up the pieces along the wire'],
          ['{B} = ({mu0}·{I} / (4·{pi}·{d}))·∫<sub>{th1}</sub><sup>{th2}</sup> cos <i>θ</i> d<i>θ</i>', 'Substitute y = d·tan θ, so dy = d·sec²θ dθ and the integral simplifies'],
          ['{B} = ({mu0}·{I} / (4·{pi}·{d}))·(sin {th2} − sin {th1})', 'Integrate cos θ. For an infinitely long wire, θ₁ = −90° and θ₂ = 90°, giving μ₀I / 2πd'],
        ],
      },
      equations: [
        {
          name: 'the Biot–Savart field of a finite wire',
          form: '{B} = ({mu0}·{I} / (4·{pi}·{d}))·(sin {th2} − sin {th1})',
          variables: ['B', 'I', 'd', 'th1', 'th2'],
          note: (target) =>
            target === 'B' ? 'B circles the wire: point your right thumb along the current and your fingers curl the way B points. Pick the current’s direction and P’s side under Direction to see it worked out.' : null,
          solveFor: {
            B: { steps: [], compute: (V) => ((MU_0 * V.I) / (4 * Math.PI * V.d)) * checkWireAngles(V) },
            I: {
              steps: [['{I} = 4·{pi}·{d}·{B} / ({mu0}·(sin {th2} − sin {th1}))', 'Multiply both sides by 4πd, then divide by μ₀(sin θ₂ − sin θ₁)']],
              compute: (V) => (4 * Math.PI * V.d * V.B) / (MU_0 * checkWireAngles(V)),
            },
            d: {
              steps: [['{d} = {mu0}·{I}·(sin {th2} − sin {th1}) / (4·{pi}·{B})', 'Multiply both sides by d, then divide by B']],
              compute: (V) =>
                positiveDistance(
                  (MU_0 * V.I * checkWireAngles(V)) / (4 * Math.PI * V.B),
                  'This would need a negative distance. Check that B and I have the same sign.',
                ),
            },
          },
        },
        {
          name: 'the angle to a wire’s starting end',
          form: '{th1} = arctan(−{s} / {d})',
          variables: ['th1', 's', 'd'],
          note: (target) => (target === 'th1' ? 'From P, the starting end is a distance s back along the wire and d across, so tan θ₁ = −s / d. Negative means before the foot of the perpendicular.' : null),
          solveFor: { th1: { steps: [], compute: (V) => Math.atan(-V.s / V.d) } },
        },
        {
          name: 'the angle to a wire’s far end',
          form: '{th2} = arctan(({L} − {s}) / {d})',
          variables: ['th2', 'L', 's', 'd'],
          note: (target) => (target === 'th2' ? 'From P, the far end is a distance L − s along the wire and d across, so tan θ₂ = (L − s) / d.' : null),
          solveFor: { th2: { steps: [], compute: (V) => Math.atan((V.L - V.s) / V.d) } },
        },
      ],
      examples: [
        {
          title: 'Opposite the middle',
          text: 'A 3 A wire runs past P, which is 4 cm from the wire. The ends are at −30° and +30° as seen from P. What is the field at P?',
          values: { I: ['3', 'A'], d: ['4', 'cm'], th1: ['-30', '°'], th2: ['30', '°'] },
          asks: 'B',
          answerUnit: 'µT',
        },
        {
          title: 'Beside one end',
          text: 'P is 5 cm from a 2 A wire, level with one end (θ₁ = 0°). The far end is at θ₂ = 60°. What is the field at P?',
          values: { I: ['2', 'A'], d: ['5', 'cm'], th1: ['0', '°'], th2: ['60', '°'] },
          asks: 'B',
          answerUnit: 'µT',
        },
        {
          title: 'Level with one end, by lengths',
          text: 'P is 4 cm from a 10 cm wire carrying 3 A, level with its starting end (s = 0). What is the field at P?',
          values: { I: ['3', 'A'], d: ['4', 'cm'], L: ['10', 'cm'], s: ['0', 'cm'] },
          asks: 'B',
          answerUnit: 'µT',
        },
      ],
    }),
    biotSavartCase({
      id: 'biot-savart-arc',
      related: {
        text: 'A whole loop? Its axis case at z = 0 gives the same μ₀I / 2R as a 360° arc, and works off-center too.',
        link: { label: 'Biot–Savart: loop axis', tabId: 'biot-savart', caseId: 'biot-savart-loop-axis' },
      },
      shape: 'arc',
      region: null,
      title: 'Biot–Savart: at the center of a circular arc',
      variables: {
        B: variable('<i>B</i>', 'Magnetic field at the center', 'bfield'),
        I: variable('<i>I</i>', 'Current in the arc', 'current'),
        R: variable('<i>R</i>', 'Arc radius', 'length'),
        th: { ...variable('<i>θ</i>', 'Angle the arc spans (360° is a full circle)', 'angle'), radians: true },
      },
      setup: {
        heading: 'Biot–Savart setup',
        surfaceLabel: 'Geometry',
        sketch: 'arc-center',
        surface: 'a circular arc of radius R spanning an angle θ, with P at its center.',
        symmetry: 'Every piece of the arc is the same distance R from P, and every dB points the same way (straight out of the arc’s plane), so the sizes simply add.',
        steps: [
          BIOT_SAVART_LAW,
          ['<i>r</i> = {R}, and |d<b><i>l</i></b> × <b><i>r̂</i></b>| = d<i>l</i>', 'Each piece is a distance R from the center, and dl is at right angles to the line to P'],
          ['{B} = ({mu0}·{I} / (4·{pi}·{R}²))·∫ d<i>l</i>', 'Everything but dl is the same for every piece, so it comes out of the integral'],
          ['{B} = {mu0}·{I}·{th} / (4·{pi}·{R})', '∫ dl is the arc’s length, Rθ, with θ in radians. A full circle (θ = 2π) gives μ₀I / 2R, the field at a loop’s center'],
        ],
      },
      equations: [
        {
          name: 'the Biot–Savart field at an arc’s center',
          form: '{B} = {mu0}·{I}·{th} / (4·{pi}·{R})',
          variables: ['B', 'I', 'R', 'th'],
          note: (target) =>
            target === 'B'
              ? 'θ goes in as radians here, not degrees, because it comes from the arc length Rθ. B points straight out of the arc’s plane: curl your right fingers along the current and your thumb points the way B goes at the center.'
              : null,
          solveFor: {
            B: { steps: [], compute: (V) => (MU_0 * V.I * arcAngle(V.th)) / (4 * Math.PI * V.R) },
            I: {
              steps: [['{I} = 4·{pi}·{R}·{B} / ({mu0}·{th})', 'Multiply both sides by 4πR, then divide by μ₀θ']],
              compute: (V) => (4 * Math.PI * V.R * V.B) / (MU_0 * arcAngle(V.th)),
            },
            R: {
              steps: [['{R} = {mu0}·{I}·{th} / (4·{pi}·{B})', 'Multiply both sides by R, then divide by 4πB']],
              compute: (V) => (MU_0 * V.I * arcAngle(V.th)) / (4 * Math.PI * V.B),
            },
            th: {
              steps: [['{th} = 4·{pi}·{R}·{B} / ({mu0}·{I})', 'Multiply both sides by 4πR, then divide by μ₀I']],
              compute: (V) => arcAngle((4 * Math.PI * V.R * V.B) / (MU_0 * V.I)),
            },
          },
        },
      ],
      examples: [
        {
          title: 'Semicircle',
          text: 'A 2 A current runs around a semicircle of radius 5 cm. What is the field at its center?',
          values: { I: ['2', 'A'], R: ['5', 'cm'], th: ['180', '°'] },
          asks: 'B',
          answerUnit: 'µT',
        },
        {
          title: 'Quarter circle',
          text: 'A wire bent into a quarter circle of radius 10 cm carries 4 A. What is the field at the center of the circle?',
          values: { I: ['4', 'A'], R: ['10', 'cm'], th: ['90', '°'] },
          asks: 'B',
          answerUnit: 'µT',
        },
        {
          title: 'How much of a circle?',
          text: 'An arc of radius 4 cm carries 2 A, and the field at its center is 5 µT. What angle does the arc span?',
          values: { I: ['2', 'A'], R: ['4', 'cm'], B: ['5', 'µT'] },
          asks: 'th',
          answerUnit: '°',
        },
        {
          title: 'Check: a full circle',
          text: 'A full circle (360°) of radius 10 cm carries 5 A. What is the field at its center? It should match the loop’s center, μ₀I / 2R.',
          values: { I: ['5', 'A'], R: ['10', 'cm'], th: ['360', '°'] },
          asks: 'B',
          answerUnit: 'µT',
        },
      ],
    }),
  ],
};

// An arc's angle: more than 0, and at most a full circle (more turns would make a coil).
function arcAngle(theta) {
  if (theta <= 0) throw new Error('The arc must span an angle greater than 0°. Check that B and I have the same sign.');
  if (theta > 2 * Math.PI + 1e-9) {
    throw new Error('An arc can span at most 360°, a full circle. For more than one turn, use a coil: the loop axis case, times the number of turns.');
  }
  return theta;
}

// The finite wire's end angles are measured from the perpendicular at P, so a real end
// lies between −90° and 90° (±90° is an end infinitely far away), and θ₂ is the far end.
function checkWireAngles(V) {
  const limit = Math.PI / 2 + 1e-9;
  if (Math.abs(V.th1) > limit || Math.abs(V.th2) > limit) {
    throw new Error('Each angle must be between −90° and 90°, because an end of the wire can’t be past the perpendicular’s far side. ±90° means that end is infinitely far away.');
  }
  if (V.th2 <= V.th1) {
    throw new Error('θ₂ (the far end) must be larger than θ₁ (the starting end). Swap them if you entered them backwards.');
  }
  return Math.sin(V.th2) - Math.sin(V.th1);
}

// Faraday's law: a changing magnetic flux induces an emf.
const LENZ_NOTE = 'This is the size of the emf. By Lenz’s law, the induced current flows in the direction that opposes the change that caused it: pick the rod’s motion and B under Direction to see it worked out.';
const FARADAY_NOTE = 'This is the size of the average emf over Δt (Faraday’s law has a minus sign, ε = −N·ΔΦ/Δt, that only gives the direction). By Lenz’s law, the induced current flows in the direction that opposes the change in flux: pick the field’s direction and how the flux changes under Direction to see it worked out.';
const faradayCase = (fields) => ({ branch: 'magnetism', ...fields });

export const faradayLaw = {
  id: 'faraday',
  branch: 'magnetism',
  label: 'Induction (Faraday)',
  pickerLabel: 'Situation',
  shapes: [
    { id: 'flux', label: 'Changing flux' },
    { id: 'rod', label: 'Moving rod' },
  ],
  cases: [
    faradayCase({
      id: 'faraday-flux',
      related: {
        text: 'A rod sliding on rails or moving through a field? Its emf comes straight from ε = BLv.',
        link: { label: 'Motional emf: moving rod', tabId: 'faraday', caseId: 'faraday-rod' },
      },
      shape: 'flux',
      region: null,
      title: 'Faraday’s law: a coil with changing flux',
      // Buttons for the field's direction and whether the flux grows, with Lenz's law (js/direction.js).
      directions: 'lenz',
      blurb:
        'A changing field through a fixed coil induces an emf; a turning or resizing coil isn’t solved here. θ is measured from the coil’s normal.',
      variables: {
        emf: variable('<i>ε</i>', 'Induced emf', 'voltage'),
        N: variable('<i>N</i>', 'Number of turns', 'count'),
        dPhi: variable('Δ<i>Φ</i>', 'Change in flux through one turn', 'flux'),
        dt: variable('Δ<i>t</i>', 'Time for the change', 'time'),
        dB: variable('Δ<i>B</i>', 'Change in field', 'bfield'),
        A: variable('<i>A</i>', 'Area of the coil', 'area'),
        th: variable('<i>θ</i>', 'Angle between field and coil normal', 'angle'),
      },
      equations: [
        {
          name: 'Faraday’s law',
          form: '{emf} = {N}·|{dPhi}| / {dt}',
          variables: ['emf', 'N', 'dPhi', 'dt'],
          note: (target) => (target === 'emf' ? FARADAY_NOTE : null),
          solveFor: {
            emf: { steps: [], compute: (V) => (V.N * Math.abs(V.dPhi)) / V.dt },
            N: { steps: [['{N} = {emf}·{dt} / |{dPhi}|', 'Multiply both sides by Δt, then divide by |ΔΦ|']], compute: (V) => (Math.abs(V.emf) * V.dt) / Math.abs(V.dPhi) },
            dPhi: { steps: [['|{dPhi}| = {emf}·{dt} / {N}', 'Multiply both sides by Δt, then divide by N']], compute: (V) => (Math.abs(V.emf) * V.dt) / V.N },
            dt: {
              steps: [
                ['{emf}·{dt} = {N}·|{dPhi}|', 'Multiply both sides by Δt'],
                ['{dt} = {N}·|{dPhi}| / {emf}', 'Divide both sides by ε'],
              ],
              compute: (V) => (V.N * Math.abs(V.dPhi)) / Math.abs(V.emf),
            },
          },
        },
        {
          name: 'the change in magnetic flux',
          form: '{dPhi} = {dB}·{A}·cos {th}',
          variables: ['dPhi', 'dB', 'A', 'th'],
          solveFor: {
            dPhi: { steps: [], compute: (V) => V.dB * V.A * cosine(V.th) },
            dB: { steps: [['{dB} = {dPhi} / ({A}·cos {th})', 'Divide both sides by A·cos θ']], compute: (V) => V.dPhi / (V.A * nonzeroTrig(cosine(V.th), COS_ZERO)) },
            A: { steps: [['{A} = {dPhi} / ({dB}·cos {th})', 'Divide both sides by ΔB·cos θ']], compute: (V) => V.dPhi / (V.dB * nonzeroTrig(cosine(V.th), COS_ZERO)) },
          },
        },
      ],
      examples: [
        {
          title: 'Coil in a changing field',
          text: 'A 200-turn coil with an area of 100 cm² sits with a field straight through it (θ = 0°). The field rises by 0.5 T in 0.1 s. What emf is induced?',
          values: { N: ['200', 'turns'], A: ['100', 'cm²'], dB: ['0.5', 'T'], th: ['0', '°'], dt: ['0.1', 's'] },
          asks: 'emf',
          answerUnit: 'V',
        },
        {
          title: 'Which way the current flows',
          text: 'A 50-turn loop with an area of 20 cm² lies flat on the page in a field pointing into the page. The field grows by 0.4 T in 0.2 s. What emf is induced, and which way does the current flow?',
          values: { N: ['50', 'turns'], A: ['20', 'cm²'], dB: ['0.4', 'T'], th: ['0', '°'], dt: ['0.2', 's'] },
          direction: { field: 'in', change: 'up' },
          asks: 'emf',
          answerUnit: 'V',
        },
        {
          title: 'From the flux change',
          text: 'The flux through each turn of a 50-turn coil changes by 2 mWb in 20 ms. What emf is induced?',
          values: { N: ['50', 'turns'], dPhi: ['2', 'mWb'], dt: ['20', 'ms'] },
          asks: 'emf',
          answerUnit: 'V',
        },
      ],
    }),
    faradayCase({
      id: 'faraday-rod',
      related: {
        text: 'A coil where the field, area or angle changes over time? Use ε = −N·ΔΦ/Δt.',
        link: { label: 'Faraday’s law: changing flux', tabId: 'faraday', caseId: 'faraday-flux' },
      },
      shape: 'rod',
      region: null,
      // Buttons for the rod's motion and B, giving the current's direction (js/direction.js).
      directions: 'rod',
      title: 'Motional emf: a rod moving through a field',
      blurb:
        'A rod moving through a magnetic field, at right angles to both, has an emf across it; on rails that close a circuit, it drives a current.',
      variables: {
        emf: variable('<i>ε</i>', 'Induced emf', 'voltage'),
        B: variable('<i>B</i>', 'Magnetic field', 'bfield'),
        L: variable('<i>L</i>', 'Length of the rod', 'length'),
        v: variable('<i>v</i>', 'Speed of the rod', 'speed'),
        R: variable('<i>R</i>', 'Resistance of the circuit', 'resistance'),
        I: variable('<i>I</i>', 'Induced current', 'current'),
      },
      equations: [
        {
          name: 'motional emf',
          form: '{emf} = {B}·{L}·{v}',
          variables: ['emf', 'B', 'L', 'v'],
          note: (target) => (target === 'emf' ? LENZ_NOTE : null),
          solveFor: {
            emf: { steps: [], compute: (V) => V.B * V.L * V.v },
            B: { steps: [['{B} = {emf} / ({L}·{v})', 'Divide both sides by L·v']], compute: (V) => V.emf / (V.L * V.v) },
            L: { steps: [['{L} = {emf} / ({B}·{v})', 'Divide both sides by B·v']], compute: (V) => V.emf / (V.B * V.v) },
            v: { steps: [['{v} = {emf} / ({B}·{L})', 'Divide both sides by B·L']], compute: (V) => belowLightSpeed(V.emf / (V.B * V.L)) },
          },
        },
        {
          name: 'the induced current',
          form: '{I} = {emf} / {R}',
          variables: ['I', 'emf', 'R'],
          solveFor: {
            I: { steps: [], compute: (V) => V.emf / V.R },
            emf: { steps: [['{emf} = {I}·{R}', 'Multiply both sides by R']], compute: (V) => V.I * V.R },
            R: { steps: [['{R} = {emf} / {I}', 'Multiply both sides by R, then divide by I']], compute: (V) => V.emf / V.I },
          },
        },
      ],
      examples: [
        {
          title: 'Sliding rod',
          text: 'A 50 cm rod slides to the right at 3 m/s through a 0.4 T field pointing into the page. What emf is induced across it, and which way would current flow through it?',
          values: { B: ['0.4', 'T'], L: ['50', 'cm'], v: ['3', 'm/s'] },
          direction: { along: '+x', field: 'in' },
          asks: 'emf',
          answerUnit: 'V',
        },
        {
          title: 'Current in the circuit',
          text: 'The same rod (50 cm, 3 m/s, 0.4 T) slides on rails connected by a 2 Ω resistor. What current flows?',
          values: { B: ['0.4', 'T'], L: ['50', 'cm'], v: ['3', 'm/s'], R: ['2', 'Ω'] },
          asks: 'I',
          answerUnit: 'A',
        },
      ],
    }),
  ],
};

// Charge integrals: fields of charge shapes without the symmetry Gauss's law needs, found by adding
// up the field of every small piece dq. Each case shows the integral in its setup card.
const COULOMB_PIECE = [
  'd<b><i>E</i></b> = {k}·d<i>q</i> / <i>r</i>²',
  'Each small piece dq of the charge acts like a point charge, pushing P straight away from it',
];

const integralCase = (fields) => ({
  branch: 'electricity',
  blurb:
    'Fields of charge shapes worked out by adding up the field of every small piece dq. The setup card shows how the integral is built.',
  ...fields,
});

const ringDistanceCubed = (V) => (V.R ** 2 + V.z ** 2) ** 1.5;

// ln((L + d) / d) − L / (L + d): what's left of the λ = Ax rod's integral, E / kA.
const rampRodFactor = (V) => Math.log((V.L + V.d) / V.d) - V.L / (V.L + V.d);

// 1 − z / √(z² + R²) for a disk, written as R² / (√(z² + R²)·(√(z² + R²) + z)) so it stays accurate
// far from the disk, where the two terms are nearly equal and subtracting them loses the digits.
function diskFraction(V) {
  const slant = Math.sqrt(V.z ** 2 + V.R ** 2);
  return V.R ** 2 / (slant * (slant + V.z));
}

// For finding z or R on a disk's axis: cos α = z / √(z² + R²) = 1 − 2ε₀E/σ, which must be between 0
// and 1 (E between 0 and its value at the surface, σ / 2ε₀).
function diskCosine(V) {
  const fraction = (2 * EPSILON_0 * V.E) / V.sigma;
  if (fraction > 1) {
    throw new Error('E is larger than σ / 2ε₀, the field right at the disk’s surface, so no point on the axis has this field.');
  }
  if (fraction <= 0) throw new Error('E and σ must have the same sign, and neither can be 0. Check the signs.');
  return 1 - fraction;
}

// Rods: a straight rod of length L with charge Q spread evenly along it, so λ = Q / L.
const rodVariables = (distanceName) => ({
  E: variable('<i>E</i>', 'Electric field at P', 'efield'),
  Q: variable('<i>Q</i>', 'Total charge on the rod', 'charge'),
  lambda: variable('<i>λ</i>', 'Charge per length on the rod', 'linearCharge'),
  L: variable('<i>L</i>', 'Rod length', 'length'),
  d: variable('<i>d</i>', distanceName, 'length'),
});

const rodCharge = {
  name: 'the charge of a uniform rod',
  form: '{Q} = {lambda}·{L}',
  variables: ['Q', 'lambda', 'L'],
  solveFor: {
    Q: { steps: [], compute: (V) => V.lambda * V.L },
    lambda: { steps: [['{lambda} = {Q} / {L}', 'Divide both sides by L']], compute: (V) => V.Q / V.L },
    L: { steps: [['{L} = {Q} / {lambda}', 'Divide both sides by λ']], compute: (V) => V.Q / V.lambda },
  },
};

// A rod and a point P anywhere beside it: P is a distance d from the rod's line, beside the point
// a distance s along the rod from its starting end (s < 0 is before the start, s > L past the far
// end). Measuring x from the point beside P, the rod runs from x = −s to x = L − s.
const rodSlant = (x, V) => Math.sqrt(x ** 2 + V.d ** 2); // distance from P to the rod at position x
function offRodLine(V) {
  if (V.d === 0) throw new Error('With d = 0, P is on the rod’s line, where the field only points along the rod. For P past an end, use Past one end.');
}
// The brackets left after integrating: E⊥ = (kλ / d)·perpendicular, E∥ = kλ·along.
const rodPerpendicular = (V) => (V.L - V.s) / rodSlant(V.L - V.s, V) + V.s / rodSlant(V.s, V);
const rodAlong = (V) => 1 / rodSlant(V.L - V.s, V) - 1 / rodSlant(V.s, V);

// What's left of V's integral, V / kλ = ∫ dx / √(x² + d²) from −s to L − s. Written with asinh, which
// equals the ln form and stays accurate far from the rod. With d = 0, P is on the rod's line, and
// the integral is ln of the two end distances, unless P is on the rod itself, where V is infinite.
function rodPotential(V) {
  if (V.d > 0) return Math.asinh((V.L - V.s) / V.d) + Math.asinh(V.s / V.d);
  if (V.s < 0) return Math.log((V.L - V.s) / -V.s);
  if (V.s > V.L) return Math.log(V.s / (V.s - V.L));
  throw new Error('With d = 0 and s between 0 and L, P is on the rod itself, where V is infinite. Move P off the rod.');
}

// kQ / E, the distance² a point charge Q would need to make this field. E and Q must share a sign.
function pointChargeDistanceSquared(V) {
  const value = (COULOMB_K * V.Q) / V.E;
  if (!(value > 0)) throw new Error('E and Q must have the same sign, and neither can be 0. Check the signs.');
  return value;
}

export const chargeIntegrals = {
  id: 'charge-integrals',
  branch: 'electricity',
  label: 'Charge integrals',
  pickerLabel: 'Shape',
  shapes: [
    { id: 'ring-axis', label: 'Ring on axis' },
    { id: 'disk-axis', label: 'Disk on axis' },
    { id: 'rod', label: 'Finite rod' },
    { id: 'arc', label: 'Semicircle' },
    { id: 'rod-ramp', label: 'Rod, λ = Ax' },
    { id: 'hemisphere', label: 'Hemisphere' },
  ],
  regions: [
    { id: 'middle', label: 'Beside the middle' },
    { id: 'end', label: 'Past one end' },
    { id: 'any', label: 'Any point' },
  ],
  cases: [
    integralCase({
      id: 'integral-ring-axis',
      shape: 'ring-axis',
      region: null,
      title: 'Charge integral: on the axis of a charged ring',
      related: {
        text: 'Why not Gauss’s law? No closed surface around a ring has the same E everywhere on it, so the integral can’t be turned into algebra.',
      },
      variables: {
        E: variable('<i>E</i>', 'Electric field at P (along the axis)', 'efield'),
        Q: variable('<i>Q</i>', 'Total charge on the ring', 'charge'),
        lambda: variable('<i>λ</i>', 'Charge per length on the ring', 'linearCharge'),
        R: variable('<i>R</i>', 'Ring radius', 'length'),
        z: { ...variable('<i>z</i>', 'Distance from the ring’s center along the axis', 'length'), signed: true },
      },
      setup: {
        heading: 'Integral setup',
        surfaceLabel: 'Geometry',
        sketch: 'ring-axis',
        surface: 'a thin ring of radius R with charge Q spread evenly around it, and P on its axis a distance z from the center.',
        symmetry:
          'Every piece of the ring is the same distance from P. For each piece, the piece on the opposite side cancels its sideways part, so only the part along the axis adds up.',
        steps: [
          COULOMB_PIECE,
          ['<i>r</i>² = {R}² + {z}², and d<i>q</i> = <i>λ</i>·d<i>l</i>', 'Every piece is a distance √(R² + z²) from P'],
          ['d<i>E</i><sub>z</sub> = {k}·d<i>q</i> / ({R}² + {z}²) · {z} / √({R}² + {z}²)', 'Keep only the part along the axis: multiply by cos α = z / √(R² + z²)'],
          ['{E} = ({k}·{z} / ({R}² + {z}²)<sup>3/2</sup>)·∫ d<i>q</i>', 'Everything but dq is the same for every piece, so it comes out of the integral'],
          ['{E} = {k}·{Q}·{z} / ({R}² + {z}²)<sup>3/2</sup>', '∫ dq is the total charge Q. Checks: at z = 0, E = 0; far away (z ≫ R), E → kQ / z², like a point charge'],
        ],
      },
      equations: [
        {
          name: 'the field on a charged ring’s axis',
          form: '{E} = {k}·{Q}·{z} / ({R}² + {z}²)<sup>3/2</sup>',
          variables: ['E', 'Q', 'R', 'z'],
          note: (target) =>
            target === 'E'
              ? 'E points along the axis, away from the ring when Q is positive and toward it when Q is negative. A negative z (P on the other side) gives a negative E, pointing the other way.'
              : null,
          solveFor: {
            E: { steps: [], compute: (V) => (COULOMB_K * V.Q * V.z) / ringDistanceCubed(V) },
            Q: {
              steps: [['{Q} = {E}·({R}² + {z}²)<sup>3/2</sup> / ({k}·{z})', 'Multiply both sides by (R² + z²)³ᐟ², then divide by kz']],
              compute: (V) => {
                if (V.z === 0) {
                  throw new Error('At the ring’s center (z = 0) the field is 0 whatever the charge is, so the charge can’t be found from the field there.');
                }
                return (V.E * ringDistanceCubed(V)) / (COULOMB_K * V.z);
              },
            },
          },
        },
        {
          name: 'the charge of a uniform ring',
          form: '{Q} = 2·{pi}·{R}·{lambda}',
          variables: ['Q', 'R', 'lambda'],
          solveFor: {
            Q: { steps: [], compute: (V) => 2 * Math.PI * V.R * V.lambda },
            lambda: { steps: [['{lambda} = {Q} / (2·{pi}·{R})', 'Divide both sides by the circumference 2πR']], compute: (V) => V.Q / (2 * Math.PI * V.R) },
          },
        },
      ],
      examples: [
        {
          title: 'Point on the axis',
          text: 'A ring of radius 5 cm holds 2 nC spread evenly around it. What is the field on its axis, 5 cm from the center?',
          values: { R: ['5', 'cm'], Q: ['2', 'nC'], z: ['5', 'cm'] },
          asks: 'E',
          answerUnit: 'N/C',
        },
        {
          title: 'From charge per length',
          text: 'A ring of radius 5 cm carries 10 nC/m around it. What is the field on its axis, 12 cm from the center?',
          values: { R: ['5', 'cm'], lambda: ['10', 'nC/m'], z: ['12', 'cm'] },
          asks: 'E',
          answerUnit: 'N/C',
        },
      ],
    }),
    integralCase({
      id: 'integral-disk-axis',
      shape: 'disk-axis',
      region: null,
      title: 'Charge integral: on the axis of a charged disk',
      related: {
        text: 'Close to a big disk (z much smaller than R), Gauss’s law for an infinite plane gives the same σ / 2ε₀ with no integral.',
        link: { label: 'Gauss’s law: infinite plane', tabId: 'gauss', caseId: 'gauss-plane' },
      },
      variables: {
        E: variable('<i>E</i>', 'Electric field at P (along the axis)', 'efield'),
        sigma: variable('<i>σ</i>', 'Charge per area on the disk', 'surfaceCharge'),
        Q: variable('<i>Q</i>', 'Total charge on the disk', 'charge'),
        R: variable('<i>R</i>', 'Disk radius', 'length'),
        z: variable('<i>z</i>', 'Distance from the disk’s center along the axis', 'length'),
      },
      setup: {
        heading: 'Integral setup',
        surfaceLabel: 'Geometry',
        sketch: 'disk-axis',
        surface: 'a thin flat disk of radius R with charge spread evenly over it (σ per area), and P on its axis a distance z from the center.',
        symmetry:
          'Slice the disk into thin rings. Each ring’s field at P points along the axis (the Ring on axis result), so the rings’ fields simply add.',
        steps: [
          ['d<i>q</i> = {sigma}·2·{pi}·<i>s</i>·d<i>s</i>', 'A thin ring of radius s and width ds has area 2πs·ds'],
          ['d<i>E</i> = {k}·d<i>q</i>·{z} / (<i>s</i>² + {z}²)<sup>3/2</sup>', 'Each ring’s field on the axis, from Ring on axis with R → s and Q → dq'],
          ['{E} = 2·{pi}·{k}·{sigma}·{z}·∫<sub>0</sub><sup>{R}</sup> <i>s</i>·d<i>s</i> / (<i>s</i>² + {z}²)<sup>3/2</sup>', 'Add up the rings from the center (s = 0) to the edge (s = R)'],
          ['{E} = 2·{pi}·{k}·{sigma}·{z}·(1/{z} − 1/√({z}² + {R}²))', 'Substitute u = s² + z², du = 2s·ds: the integral of ½u⁻³ᐟ² is −u⁻¹ᐟ²'],
          ['{E} = ({sigma} / (2·{eps0}))·(1 − {z} / √({z}² + {R}²))', 'Use 2πk = 1 / 2ε₀. Checks: a huge disk (R ≫ z) gives σ / 2ε₀, the infinite plane; far away (z ≫ R), E → kQ / z²'],
        ],
      },
      equations: [
        {
          name: 'the field on a charged disk’s axis',
          form: '{E} = ({sigma} / (2·{eps0}))·(1 − {z} / √({z}² + {R}²))',
          variables: ['E', 'sigma', 'R', 'z'],
          note: (target) =>
            target === 'E' ? 'E points along the axis, away from the disk when σ is positive and toward it when σ is negative.' : null,
          solveFor: {
            E: { steps: [], compute: (V) => (V.sigma / (2 * EPSILON_0)) * diskFraction(V) },
            sigma: {
              steps: [['{sigma} = 2·{eps0}·{E} / (1 − {z} / √({z}² + {R}²))', 'Multiply both sides by 2ε₀, then divide by the bracket']],
              compute: (V) => {
                if (V.R === 0) throw new Error('A disk of radius 0 has no charge to make a field. Check R.');
                return (2 * EPSILON_0 * V.E) / diskFraction(V);
              },
            },
            z: {
              steps: [
                ['{z} / √({z}² + {R}²) = 1 − 2·{eps0}·{E} / {sigma}', 'Multiply both sides by 2ε₀ / σ, then rearrange'],
                ['{z} = {R}·<i>c</i> / √(1 − <i>c</i>²), where <i>c</i> = 1 − 2·{eps0}·{E} / {sigma}', 'Square both sides and solve for z'],
              ],
              compute: (V) => {
                const c = diskCosine(V);
                return (V.R * c) / Math.sqrt(1 - c ** 2);
              },
            },
            R: {
              steps: [
                ['{z} / √({z}² + {R}²) = 1 − 2·{eps0}·{E} / {sigma}', 'Multiply both sides by 2ε₀ / σ, then rearrange'],
                ['{R} = {z}·√(1 − <i>c</i>²) / <i>c</i>, where <i>c</i> = 1 − 2·{eps0}·{E} / {sigma}', 'Square both sides and solve for R'],
              ],
              compute: (V) => {
                const c = diskCosine(V);
                if (c === 0 || V.z === 0) {
                  throw new Error('At the disk’s surface (z = 0) the field is σ / 2ε₀ whatever the radius is, so R can’t be found from it.');
                }
                return (V.z * Math.sqrt(1 - c ** 2)) / c;
              },
            },
          },
        },
        {
          name: 'the charge of a uniform disk',
          form: '{Q} = {pi}·{R}²·{sigma}',
          variables: ['Q', 'R', 'sigma'],
          solveFor: {
            Q: { steps: [], compute: (V) => Math.PI * V.R ** 2 * V.sigma },
            sigma: { steps: [['{sigma} = {Q} / ({pi}·{R}²)', 'Divide both sides by the area πR²']], compute: (V) => V.Q / (Math.PI * V.R ** 2) },
            R: {
              steps: [['{R} = √({Q} / ({pi}·{sigma}))', 'Divide both sides by πσ, then take the square root']],
              compute: (V) => squareRoot(V.Q / (Math.PI * V.sigma), 'Q and σ must have the same sign. Check the signs.'),
            },
          },
        },
      ],
      examples: [
        {
          title: 'Point on the axis',
          text: 'A disk of radius 10 cm holds 5 nC spread evenly over it. What is the field on its axis, 5 cm from the center?',
          values: { R: ['10', 'cm'], Q: ['5', 'nC'], z: ['5', 'cm'] },
          asks: 'E',
          answerUnit: 'N/C',
        },
        {
          title: 'Close to a big disk',
          text: 'A disk of radius 50 cm has 2 µC/m² on it. What is the field 1 cm above its center, and how close is it to the infinite plane’s σ / 2ε₀?',
          values: { R: ['50', 'cm'], sigma: ['2', 'µC/m²'], z: ['1', 'cm'] },
          asks: 'E',
          answerUnit: 'kN/C',
        },
      ],
    }),
    integralCase({
      id: 'integral-rod-middle',
      shape: 'rod',
      region: 'middle',
      title: 'Charge integral: beside the middle of a finite rod',
      related: {
        text: 'If the rod is much longer than d, Gauss’s law for an infinite line gives the same 2kλ / d with no integral.',
        link: { label: 'Gauss’s law: infinite line', tabId: 'gauss', caseId: 'gauss-line' },
      },
      variables: rodVariables('Distance from the rod’s middle, at right angles to it'),
      setup: {
        heading: 'Integral setup',
        surfaceLabel: 'Geometry',
        sketch: 'rod-middle',
        surface: 'a straight rod of length L along the x-axis from −L/2 to L/2, with charge Q spread evenly (λ = Q / L), and P a distance d from its middle.',
        symmetry: 'For each piece at x, the piece at −x cancels its part along the rod, so only the part straight out from the rod adds up.',
        steps: [
          COULOMB_PIECE,
          ['d<i>q</i> = {lambda}·d<i>x</i>, and <i>r</i>² = <i>x</i>² + {d}²', 'A piece at position x is a distance √(x² + d²) from P'],
          ['d<i>E</i><sub>⊥</sub> = {k}·{lambda}·d<i>x</i> / (<i>x</i>² + {d}²) · {d} / √(<i>x</i>² + {d}²)', 'Keep only the part straight out from the rod: multiply by cos α = d / √(x² + d²)'],
          ['{E} = {k}·{lambda}·{d}·∫<sub>−{L}/2</sub><sup>{L}/2</sup> d<i>x</i> / (<i>x</i>² + {d}²)<sup>3/2</sup>', 'Add up the pieces from one end to the other'],
          ['{E} = {k}·{lambda}·{d}·[<i>x</i> / ({d}²·√(<i>x</i>² + {d}²))]<sub>−{L}/2</sub><sup>{L}/2</sup>', 'Substitute x = d·tan θ, or use the standard integral'],
          ['{E} = {k}·{Q} / ({d}·√({d}² + ({L}/2)²))', 'Evaluate at both ends and use λL = Q. Checks: a very long rod gives 2kλ / d, the infinite line; far away (d ≫ L), E → kQ / d²'],
        ],
      },
      equations: [
        {
          name: 'the field beside the middle of a rod',
          form: '{E} = {k}·{Q} / ({d}·√({d}² + ({L}/2)²))',
          variables: ['E', 'Q', 'L', 'd'],
          note: (target) =>
            target === 'E' ? 'E points straight out from the rod’s middle, away from it when Q is positive and toward it when Q is negative.' : null,
          solveFor: {
            E: { steps: [], compute: (V) => (COULOMB_K * V.Q) / (V.d * Math.sqrt(V.d ** 2 + (V.L / 2) ** 2)) },
            Q: {
              steps: [['{Q} = {E}·{d}·√({d}² + ({L}/2)²) / {k}', 'Multiply both sides by d·√(d² + (L/2)²), then divide by k']],
              compute: (V) => (V.E * V.d * Math.sqrt(V.d ** 2 + (V.L / 2) ** 2)) / COULOMB_K,
            },
            d: {
              steps: [
                ['{d}²·({d}² + ({L}/2)²) = ({k}·{Q} / {E})²', 'Multiply both sides by d·√(d² + (L/2)²) / E, then square'],
                ['{d}² = (−({L}/2)² + √(({L}/2)⁴ + 4·({k}·{Q} / {E})²)) / 2', 'This is a quadratic in d². Take the positive root'],
                ['{d} = √({d}²)', 'Take the square root'],
              ],
              compute: (V) => {
                const square = pointChargeDistanceSquared(V) ** 2;
                const half = (V.L / 2) ** 2;
                return Math.sqrt((Math.sqrt(half ** 2 + 4 * square) - half) / 2);
              },
            },
            L: {
              steps: [
                ['√({d}² + ({L}/2)²) = {k}·{Q} / ({E}·{d})', 'Multiply both sides by √(d² + (L/2)²) / E'],
                ['{L} = 2·√(({k}·{Q} / ({E}·{d}))² − {d}²)', 'Square both sides, subtract d², take the square root, and double'],
              ],
              compute: (V) =>
                2 *
                squareRoot(
                  (pointChargeDistanceSquared(V) / V.d) ** 2 - V.d ** 2,
                  'E is larger than a point charge Q would make at distance d, and spreading the charge into a rod only makes the field weaker, so no rod length works.',
                ),
            },
          },
        },
        rodCharge,
      ],
      examples: [
        {
          title: 'Beside the middle',
          text: 'A 20 cm rod holds 4 nC spread evenly along it. What is the field 5 cm from its middle, at right angles to the rod?',
          values: { L: ['20', 'cm'], Q: ['4', 'nC'], d: ['5', 'cm'] },
          asks: 'E',
          answerUnit: 'N/C',
        },
        {
          title: 'Long rod vs. infinite line',
          text: 'A 2 m rod carries 5 nC/m. What is the field 10 cm from its middle? Compare with the infinite line’s 2kλ / d.',
          values: { L: ['2', 'm'], lambda: ['5', 'nC/m'], d: ['10', 'cm'] },
          asks: 'E',
          answerUnit: 'N/C',
        },
      ],
    }),
    integralCase({
      id: 'integral-rod-end',
      shape: 'rod',
      region: 'end',
      title: 'Charge integral: past one end of a finite rod',
      related: {
        text: 'Why not Gauss’s law? Past the end, the field changes along any surface you could draw, so the integral can’t be turned into algebra.',
      },
      variables: rodVariables('Distance from the rod’s near end, along its line'),
      setup: {
        heading: 'Integral setup',
        surfaceLabel: 'Geometry',
        sketch: 'rod-end',
        surface: 'a straight rod of length L with charge Q spread evenly (λ = Q / L), and P on the rod’s line a distance d past its near end.',
        symmetry: 'Every piece pushes P in the same direction, along the rod’s line, so nothing cancels and the sizes simply add.',
        steps: [
          COULOMB_PIECE,
          ['d<i>q</i> = {lambda}·d<i>x</i>, and <i>r</i> = <i>x</i>', 'Put P at x = 0: the rod runs from x = d to x = d + L, and a piece at x is a distance x from P'],
          ['{E} = {k}·{lambda}·∫<sub>{d}</sub><sup>{d}+{L}</sup> d<i>x</i> / <i>x</i>²', 'Add up the pieces from the near end to the far end'],
          ['{E} = {k}·{lambda}·(1/{d} − 1/({d} + {L}))', 'The integral of x⁻² is −1/x'],
          ['{E} = {k}·{Q} / ({d}·({d} + {L}))', 'Combine the fractions and use λL = Q. Check: far away (d ≫ L), E → kQ / d², like a point charge'],
        ],
      },
      equations: [
        {
          name: 'the field past the end of a rod',
          form: '{E} = {k}·{Q} / ({d}·({d} + {L}))',
          variables: ['E', 'Q', 'L', 'd'],
          note: (target) =>
            target === 'E' ? 'E points along the rod’s line, away from the rod when Q is positive and toward it when Q is negative.' : null,
          solveFor: {
            E: { steps: [], compute: (V) => (COULOMB_K * V.Q) / (V.d * (V.d + V.L)) },
            Q: { steps: [['{Q} = {E}·{d}·({d} + {L}) / {k}', 'Multiply both sides by d(d + L), then divide by k']], compute: (V) => (V.E * V.d * (V.d + V.L)) / COULOMB_K },
            d: {
              steps: [
                ['{d}² + {L}·{d} − {k}·{Q} / {E} = 0', 'Multiply both sides by d(d + L) / E and rearrange: a quadratic in d'],
                ['{d} = (−{L} + √({L}² + 4·{k}·{Q} / {E})) / 2', 'Take the positive root of the quadratic formula'],
              ],
              compute: (V) => (Math.sqrt(V.L ** 2 + 4 * pointChargeDistanceSquared(V)) - V.L) / 2,
            },
            L: {
              steps: [['{L} = {k}·{Q} / ({E}·{d}) − {d}', 'Multiply both sides by (d + L) / E, divide by d, then subtract d']],
              compute: (V) =>
                positiveDistance(
                  pointChargeDistanceSquared(V) / V.d - V.d,
                  'E is at least what a point charge Q would make at distance d, and spreading the charge into a rod only makes the field weaker, so no rod length works.',
                ),
            },
          },
        },
        rodCharge,
      ],
      examples: [
        {
          title: 'Past one end',
          text: 'A 20 cm rod holds 4 nC spread evenly along it. What is the field on the rod’s line, 5 cm past one end?',
          values: { L: ['20', 'cm'], Q: ['4', 'nC'], d: ['5', 'cm'] },
          asks: 'E',
          answerUnit: 'N/C',
        },
        {
          title: 'From charge per length',
          text: 'A 20 cm rod carries 20 nC/m. What is the field on its line, 5 cm past one end?',
          values: { L: ['20', 'cm'], lambda: ['20', 'nC/m'], d: ['5', 'cm'] },
          asks: 'E',
          answerUnit: 'N/C',
        },
      ],
    }),
    integralCase({
      id: 'integral-rod-any',
      shape: 'rod',
      region: 'any',
      title: 'Charge integral: a finite rod, at any point beside it',
      related: {
        text: 'Beside the middle, E∥ cancels and this gives the simpler beside-the-middle formula.',
        link: { label: 'Charge integrals: beside the middle', tabId: 'charge-integrals', caseId: 'integral-rod-middle' },
      },
      variables: {
        E: variable('<i>E</i>', 'Size of the electric field at P', 'efield'),
        V: variable('<i>V</i>', 'Electric potential at P (0 far away)', 'voltage'),
        Eperp: variable('<i>E</i><sub>⊥</sub>', 'Field straight out from the rod’s line (+ away from it)', 'efield'),
        Epar: variable('<i>E</i><sub>∥</sub>', 'Field along the rod (+ toward its far end)', 'efield'),
        th: variable('<i>θ</i>', 'Direction of E, from the rod’s direction toward P', 'angle'),
        Q: variable('<i>Q</i>', 'Total charge on the rod', 'charge'),
        lambda: variable('<i>λ</i>', 'Charge per length on the rod', 'linearCharge'),
        L: variable('<i>L</i>', 'Rod length', 'length'),
        s: { ...variable('<i>s</i>', 'How far along the rod, from its starting end, P sits (negative before the start, more than L past the far end)', 'length'), signed: true },
        d: variable('<i>d</i>', 'Distance from P to the rod’s line, at right angles', 'length'),
      },
      setup: {
        heading: 'Integral setup',
        surfaceLabel: 'Geometry',
        sketch: 'rod-any',
        surface: 'a straight rod of length L with charge Q spread evenly (λ = Q / L), and P a distance d from its line, beside the point a distance s along the rod from its starting end.',
        symmetry: 'Unless P is beside the middle, the pieces on one side outnumber the other, so nothing cancels: the field has a part straight out from the rod and a part along it, and each must be added up.',
        steps: [
          COULOMB_PIECE,
          ['d<i>q</i> = {lambda}·d<i>x</i>, and <i>r</i>² = <i>x</i>² + {d}²', 'Measure x along the rod from the point beside P, so the rod runs from x = −s to x = L − s'],
          ['d<i>E</i><sub>⊥</sub> = {k}·{lambda}·{d}·d<i>x</i> / (<i>x</i>² + {d}²)<sup>3/2</sup>', 'Split each piece’s field into two parts. Straight out from the rod is d / r of it'],
          ['d<i>E</i><sub>∥</sub> = −{k}·{lambda}·<i>x</i>·d<i>x</i> / (<i>x</i>² + {d}²)<sup>3/2</sup>', 'Along the rod is −x / r of it: a piece ahead of P pushes it back'],
          ['{Eperp} = {k}·{lambda}·{d}·∫<sub>−{s}</sub><sup>{L}−{s}</sup> d<i>x</i> / (<i>x</i>² + {d}²)<sup>3/2</sup>', 'Add up the pieces from one end to the other'],
          ['{Eperp} = ({k}·{lambda} / {d})·[({L} − {s}) / √(({L} − {s})² + {d}²) + {s} / √({s}² + {d}²)]', 'The antiderivative is x / (d²·√(x² + d²)); evaluate it at both ends'],
          ['{Epar} = {k}·{lambda}·[1 / √(({L} − {s})² + {d}²) − 1 / √({s}² + {d}²)]', 'The same limits for the part along the rod: the antiderivative of −x / (x² + d²)<sup>3/2</sup> is 1 / √(x² + d²)'],
          ['{E} = √({Eperp}² + {Epar}²)', 'Combine the two parts. Checks: beside the middle (s = L/2), E∥ = 0 and E⊥ is the beside-the-middle formula; far away, E → kQ / r² like a point charge'],
        ],
        potentialSymmetry: 'V is a number, not an arrow, so there are no parts to split and nothing to cancel: every piece just adds k·dq / r.',
        potentialSteps: [
          ['d<i>V</i> = {k}·d<i>q</i> / <i>r</i>', 'Each small piece dq adds the potential of a point charge'],
          ['d<i>q</i> = {lambda}·d<i>x</i>, and <i>r</i> = √(<i>x</i>² + {d}²)', 'Measure x along the rod from the point beside P, so the rod runs from x = −s to x = L − s'],
          ['{V} = {k}·{lambda}·∫<sub>−{s}</sub><sup>{L}−{s}</sup> d<i>x</i> / √(<i>x</i>² + {d}²)', 'Add up the pieces from one end to the other: one integral, not two'],
          ['{V} = {k}·{lambda}·ln[(({L} − {s}) + √(({L} − {s})² + {d}²)) / (−{s} + √({s}² + {d}²))]', 'The antiderivative is ln(x + √(x² + d²)); evaluate it at both ends. Checks: far away, V → kQ / r like a point charge'],
        ],
      },
      equations: [
        {
          name: 'the field straight out from a rod',
          form: '{Eperp} = ({k}·{lambda} / {d})·[({L} − {s}) / √(({L} − {s})² + {d}²) + {s} / √({s}² + {d}²)]',
          variables: ['Eperp', 'lambda', 'L', 's', 'd'],
          solveFor: {
            Eperp: {
              steps: [],
              compute: (V) => {
                offRodLine(V);
                return ((COULOMB_K * V.lambda) / V.d) * rodPerpendicular(V);
              },
            },
            lambda: {
              steps: [['{lambda} = {Eperp}·{d} / ({k}·[({L} − {s}) / √(({L} − {s})² + {d}²) + {s} / √({s}² + {d}²)])', 'Multiply both sides by d, then divide by k and the bracket']],
              compute: (V) => {
                offRodLine(V);
                const bracket = rodPerpendicular(V);
                if (bracket === 0) throw new Error('With these positions the rod has no length beside P, so E⊥ doesn’t depend on λ.');
                return (V.Eperp * V.d) / (COULOMB_K * bracket);
              },
            },
          },
        },
        {
          name: 'the field along a rod',
          form: '{Epar} = {k}·{lambda}·[1 / √(({L} − {s})² + {d}²) − 1 / √({s}² + {d}²)]',
          variables: ['Epar', 'lambda', 'L', 's', 'd'],
          note: (target) => (target === 'Epar' ? 'Positive E∥ points toward the rod’s far end, negative toward its starting end. For positive Q, it points away from whichever end is closer to P.' : null),
          solveFor: {
            Epar: {
              steps: [],
              compute: (V) => {
                offRodLine(V);
                return COULOMB_K * V.lambda * rodAlong(V);
              },
            },
            lambda: {
              steps: [['{lambda} = {Epar} / ({k}·[1 / √(({L} − {s})² + {d}²) − 1 / √({s}² + {d}²)])', 'Divide both sides by k and the bracket']],
              compute: (V) => {
                offRodLine(V);
                const bracket = rodAlong(V);
                if (bracket === 0) throw new Error('P is beside the middle of the rod, where E∥ = 0 whatever λ is, so λ can’t be found from E∥. Use E⊥ instead.');
                return V.Epar / (COULOMB_K * bracket);
              },
            },
          },
        },
        {
          name: 'the potential beside a rod',
          form: '{V} = {k}·{lambda}·ln[(({L} − {s}) + √(({L} − {s})² + {d}²)) / (−{s} + √({s}² + {d}²))]',
          variables: ['V', 'lambda', 'L', 's', 'd'],
          note: (target) => (target === 'V' ? 'V is measured from 0 far away from the rod. It has no direction, so there are no parts to add.' : null),
          solveFor: {
            V: { steps: [], compute: (V) => COULOMB_K * V.lambda * rodPotential(V) },
            lambda: {
              steps: [['{lambda} = {V} / ({k}·ln[(({L} − {s}) + √(({L} − {s})² + {d}²)) / (−{s} + √({s}² + {d}²))])', 'Divide both sides by k and the logarithm']],
              compute: (V) => V.V / (COULOMB_K * rodPotential(V)),
            },
          },
        },
        {
          name: 'the size of the field from its parts',
          form: '{E} = √({Eperp}² + {Epar}²)',
          variables: ['E', 'Eperp', 'Epar'],
          note: (target) => (target === 'E' ? 'To say which way E points, find θ too: the angle from the rod’s direction (start to far end), turning toward P.' : null),
          solveFor: { E: { steps: [], compute: (V) => Math.hypot(V.Eperp, V.Epar) } },
        },
        {
          name: 'the direction of the field',
          form: '{th} = atan2({Eperp}, {Epar})',
          variables: ['th', 'Eperp', 'Epar'],
          note: (target) => (target === 'th' ? 'θ is measured from the rod’s direction (start to far end): 90° is straight out from the rod, and over 90° tips back toward the starting end.' : null),
          solveFor: { th: { steps: [], compute: (V) => Math.atan2(V.Eperp, V.Epar) } },
        },
        rodCharge,
      ],
      examples: [
        {
          title: 'Beside one end',
          text: 'A 20 cm rod holds 4 nC spread evenly along it. What is the field at a point 5 cm from the rod, right beside its starting end (s = 0)?',
          values: { L: ['20', 'cm'], Q: ['4', 'nC'], s: ['0', 'cm'], d: ['5', 'cm'] },
          asks: 'E',
          answerUnit: 'N/C',
        },
        {
          title: 'Field along the rod',
          text: 'A 10 cm rod carries 20 nC/m. P is 4 cm from the rod’s line, beside a point 15 cm along it from the starting end (5 cm past the far end). What is the field along the rod, E∥?',
          values: { L: ['10', 'cm'], lambda: ['20', 'nC/m'], s: ['15', 'cm'], d: ['4', 'cm'] },
          asks: 'Epar',
          answerUnit: 'N/C',
        },
        {
          title: 'Potential beside one end',
          text: 'The same 20 cm, 4 nC rod, with P 5 cm from the rod beside its starting end (s = 0). What is the potential at P?',
          values: { L: ['20', 'cm'], Q: ['4', 'nC'], s: ['0', 'cm'], d: ['5', 'cm'] },
          asks: 'V',
          answerUnit: 'V',
        },
        {
          title: 'Check: beside the middle',
          text: 'The same 20 cm, 4 nC rod, with P 5 cm away beside its middle (s = 10 cm). The answer should match the beside-the-middle case.',
          values: { L: ['20', 'cm'], Q: ['4', 'nC'], s: ['10', 'cm'], d: ['5', 'cm'] },
          asks: 'E',
          answerUnit: 'N/C',
        },
      ],
    }),
    integralCase({
      id: 'integral-arc',
      shape: 'arc',
      region: null,
      title: 'Charge integral: at the center of a charged semicircle',
      related: {
        text: 'Compare: a full ring has E = 0 at its center, since each piece is cancelled by the one opposite. Cut it in half and the half that’s left has nothing to cancel it.',
      },
      variables: {
        E: variable('<i>E</i>', 'Electric field at the center', 'efield'),
        Q: variable('<i>Q</i>', 'Total charge on the arc', 'charge'),
        lambda: variable('<i>λ</i>', 'Charge per length on the arc', 'linearCharge'),
        R: variable('<i>R</i>', 'Radius of the arc', 'length'),
      },
      setup: {
        heading: 'Integral setup',
        surfaceLabel: 'Geometry',
        sketch: 'arc',
        surface: 'a thin semicircle of radius R with charge spread evenly along it (λ = Q / πR), and P at its center.',
        symmetry:
          'Every piece is the same distance R from P. A piece at angle θ and its mirror image at π − θ cancel each other’s sideways parts, so only the part along the arc’s line of symmetry adds up.',
        steps: [
          COULOMB_PIECE,
          ['d<i>q</i> = {lambda}·{R}·d<i>θ</i>, and <i>r</i> = {R}', 'Measure θ around the arc, from 0 at one end to π at the other. A piece spanning dθ has length R dθ'],
          ['d<i>E</i><sub>y</sub> = {k}·{lambda}·{R}·d<i>θ</i> / {R}² · sin <i>θ</i>', 'Keep only the part along the line of symmetry: multiply by sin θ'],
          ['{E} = ({k}·{lambda} / {R})·∫<sub>0</sub><sup>π</sup> sin <i>θ</i> d<i>θ</i>', 'k, λ and R are the same for every piece, so they come out of the integral'],
          ['{E} = 2·{k}·{lambda} / {R}', '∫₀^π sin θ dθ = [−cos θ]₀^π = 2. With λ = Q / πR, that’s also 2kQ / πR²'],
        ],
      },
      equations: [
        {
          name: 'the field at the center of a charged semicircle',
          form: '{E} = 2·{k}·{lambda} / {R}',
          variables: ['E', 'lambda', 'R'],
          note: (target) =>
            target === 'E' ? 'E points along the line of symmetry, away from the arc when the charge is positive and toward it when negative.' : null,
          solveFor: {
            E: { steps: [], compute: (V) => (2 * COULOMB_K * V.lambda) / V.R },
            lambda: { steps: [['{lambda} = {E}·{R} / (2·{k})', 'Multiply both sides by R, then divide by 2k']], compute: (V) => (V.E * V.R) / (2 * COULOMB_K) },
            R: { steps: [['{R} = 2·{k}·{lambda} / {E}', 'Multiply both sides by R, then divide by E']], compute: (V) => (2 * COULOMB_K * V.lambda) / V.E },
          },
        },
        {
          name: 'the charge of a uniform semicircle',
          form: '{Q} = {pi}·{R}·{lambda}',
          variables: ['Q', 'R', 'lambda'],
          solveFor: {
            Q: { steps: [], compute: (V) => Math.PI * V.R * V.lambda },
            lambda: { steps: [['{lambda} = {Q} / ({pi}·{R})', 'Divide both sides by the arc’s length πR']], compute: (V) => V.Q / (Math.PI * V.R) },
            R: { steps: [['{R} = {Q} / ({pi}·{lambda})', 'Divide both sides by πλ']], compute: (V) => V.Q / (Math.PI * V.lambda) },
          },
        },
      ],
      examples: [
        {
          title: 'Field at the center',
          text: 'A thin rod bent into a semicircle of radius 10 cm holds 5 nC spread evenly along it. What is the field at the center?',
          values: { R: ['10', 'cm'], Q: ['5', 'nC'] },
          asks: 'E',
          answerUnit: 'N/C',
        },
        {
          title: 'From charge per length',
          text: 'A semicircular arc of radius 4 cm carries 3 nC/m. What is the field at its center?',
          values: { R: ['4', 'cm'], lambda: ['3', 'nC/m'] },
          asks: 'E',
          answerUnit: 'N/C',
        },
      ],
    }),
    integralCase({
      id: 'integral-rod-ramp',
      shape: 'rod-ramp',
      region: null,
      title: 'Charge integral: a rod whose charge grows along it (λ = Ax)',
      related: {
        text: 'With an even charge, λ comes out of the integral. Here λ changes from piece to piece, so it stays inside and the integral takes an extra step.',
        link: { label: 'Charge integrals: uniform rod', tabId: 'charge-integrals', caseId: 'integral-rod-end' },
      },
      variables: {
        E: variable('<i>E</i>', 'Electric field at P', 'efield'),
        A: variable('<i>A</i>', 'How fast λ grows (λ = A·x)', 'surfaceCharge'),
        Q: variable('<i>Q</i>', 'Total charge on the rod', 'charge'),
        L: variable('<i>L</i>', 'Rod length', 'length'),
        d: variable('<i>d</i>', 'Distance from the rod’s λ = 0 end, along its line', 'length'),
      },
      setup: {
        heading: 'Integral setup',
        surfaceLabel: 'Geometry',
        sketch: 'rod-ramp',
        surface: 'a straight rod of length L whose charge per length grows from 0 at one end, λ = A·x, and P on the rod’s line a distance d past that λ = 0 end.',
        symmetry: 'Every piece pushes P the same way, along the rod’s line, so nothing cancels. But pieces farther along hold more charge, so λ stays inside the integral.',
        steps: [
          COULOMB_PIECE,
          ['d<i>q</i> = <i>λ</i>(<i>x</i>)·d<i>x</i> = {A}·<i>x</i>·d<i>x</i>, and <i>r</i> = <i>x</i> + {d}', 'Measure x along the rod from its λ = 0 end; a piece at x is x + d from P'],
          ['{E} = {k}·{A}·∫<sub>0</sub><sup>{L}</sup> <i>x</i> d<i>x</i> / (<i>x</i> + {d})²', 'Add up the pieces from one end to the other. k and A come out; x stays in'],
          ['<i>x</i> / (<i>x</i> + {d})² = 1 / (<i>x</i> + {d}) − {d} / (<i>x</i> + {d})²', 'Write x as (x + d) − d to split it into two fractions you can integrate'],
          ['{E} = {k}·{A}·[ln(({L} + {d}) / {d}) − {L} / ({L} + {d})]', '∫ dx / (x + d) = ln(x + d) and ∫ d·dx / (x + d)² = −d / (x + d), from 0 to L. Check: far away (d ≫ L), E → kQ / d² with Q = AL²/2'],
        ],
      },
      equations: [
        {
          name: 'the field past the λ = 0 end of a rod with λ = Ax',
          form: '{E} = {k}·{A}·[ln(({L} + {d}) / {d}) − {L} / ({L} + {d})]',
          variables: ['E', 'A', 'L', 'd'],
          note: (target) =>
            target === 'E' ? 'E points along the rod’s line, away from the rod when A is positive and toward it when negative.' : null,
          solveFor: {
            E: { steps: [], compute: (V) => COULOMB_K * V.A * rampRodFactor(V) },
            A: { steps: [['{A} = {E} / ({k}·[ln(({L} + {d}) / {d}) − {L} / ({L} + {d})])', 'Divide both sides by everything else on the right']], compute: (V) => V.E / (COULOMB_K * rampRodFactor(V)) },
          },
        },
        {
          name: 'the charge of a rod with λ = Ax',
          form: '{Q} = {A}·{L}² / 2',
          variables: ['Q', 'A', 'L'],
          solveFor: {
            Q: { steps: [], compute: (V) => (V.A * V.L ** 2) / 2 },
            A: { steps: [['{A} = 2·{Q} / {L}²', 'Multiply both sides by 2, then divide by L²']], compute: (V) => (2 * V.Q) / V.L ** 2 },
            L: {
              steps: [
                ['{L}² = 2·{Q} / {A}', 'Multiply both sides by 2, then divide by A'],
                ['{L} = √(2·{Q} / {A})', 'Take the square root'],
              ],
              compute: (V) => squareRoot((2 * V.Q) / V.A, 'Q and A must have the same sign.'),
            },
          },
        },
      ],
      examples: [
        {
          title: 'Field past the thin end',
          text: 'A 20 cm rod has charge per length λ = A·x with A = 50 nC/m², measured from one end. What is the field on its line, 5 cm past that end?',
          values: { A: ['50', 'nC/m²'], L: ['20', 'cm'], d: ['5', 'cm'] },
          asks: 'E',
          answerUnit: 'N/C',
        },
        {
          title: 'From the total charge',
          text: 'A 20 cm rod holds 2 nC, with its charge per length growing evenly from 0 at one end (λ = A·x). What is the field on its line, 10 cm past that end?',
          values: { Q: ['2', 'nC'], L: ['20', 'cm'], d: ['10', 'cm'] },
          asks: 'E',
          answerUnit: 'N/C',
        },
      ],
    }),
    integralCase({
      id: 'integral-hemisphere',
      shape: 'hemisphere',
      region: null,
      title: 'Charge integral: at the center of a charged hemisphere',
      related: {
        text: 'Compare: inside a full spherical shell E = 0, since the two halves cancel. A hemisphere has no other half, so its field at the center doesn’t cancel.',
        link: { label: 'Gauss’s law: inside a shell', tabId: 'gauss', caseId: 'gauss-shell-inside' },
      },
      variables: {
        E: variable('<i>E</i>', 'Electric field at the center', 'efield'),
        sigma: variable('<i>σ</i>', 'Charge per area on the hemisphere', 'surfaceCharge'),
        Q: variable('<i>Q</i>', 'Total charge on the hemisphere', 'charge'),
        R: variable('<i>R</i>', 'Radius of the hemisphere', 'length'),
      },
      setup: {
        heading: 'Integral setup',
        surfaceLabel: 'Geometry',
        sketch: 'hemisphere',
        surface: 'a thin hemispherical shell of radius R with charge spread evenly over it (σ = Q / 2πR²), and P at the center of its open face.',
        symmetry: 'Slice the shell into thin rings around its axis. Each ring is like the ring on the Ring tab: its sideways parts cancel, leaving only the part along the axis.',
        steps: [
          COULOMB_PIECE,
          ['d<i>q</i> = {sigma}·2{pi}{R}² sin <i>θ</i> d<i>θ</i>', 'A ring at angle θ from the axis has radius R sin θ and width R dθ, so its area is 2πR² sin θ dθ'],
          ['d<i>E</i> = {k}·d<i>q</i>·cos <i>θ</i> / {R}²', 'Every ring is a distance R from P; keep the part along the axis by multiplying by cos θ'],
          ['{E} = 2{pi}·{k}·{sigma}·∫<sub>0</sub><sup>π/2</sup> sin <i>θ</i> cos <i>θ</i> d<i>θ</i>', 'R² cancels, and the constants come out of the integral'],
          ['{E} = {pi}·{k}·{sigma} = {sigma} / (4·{eps0})', '∫₀^π/2 sin θ cos θ dθ = ½, and k = 1 / 4πε₀. R drops out: any size hemisphere with the same σ gives the same field at its center'],
        ],
      },
      equations: [
        {
          name: 'the field at the center of a charged hemisphere',
          form: '{E} = {sigma} / (4·{eps0})',
          variables: ['E', 'sigma'],
          note: (target) =>
            target === 'E' ? 'E points along the axis, away from the dome when the charge is positive and toward it when negative.' : null,
          solveFor: {
            E: { steps: [], compute: (V) => V.sigma / (4 * EPSILON_0) },
            sigma: { steps: [['{sigma} = 4·{eps0}·{E}', 'Multiply both sides by 4ε₀']], compute: (V) => 4 * EPSILON_0 * V.E },
          },
        },
        {
          name: 'the charge of a uniform hemisphere',
          form: '{Q} = 2·{pi}·{R}²·{sigma}',
          variables: ['Q', 'R', 'sigma'],
          solveFor: {
            Q: { steps: [], compute: (V) => 2 * Math.PI * V.R ** 2 * V.sigma },
            sigma: { steps: [['{sigma} = {Q} / (2·{pi}·{R}²)', 'Divide both sides by the hemisphere’s area 2πR²']], compute: (V) => V.Q / (2 * Math.PI * V.R ** 2) },
            R: {
              steps: [
                ['{R}² = {Q} / (2·{pi}·{sigma})', 'Divide both sides by 2πσ'],
                ['{R} = √({Q} / (2·{pi}·{sigma}))', 'Take the square root'],
              ],
              compute: (V) => squareRoot(V.Q / (2 * Math.PI * V.sigma), 'Q and σ must have the same sign.'),
            },
          },
        },
      ],
      examples: [
        {
          title: 'Field at the center',
          text: 'A hemispherical shell carries 5 nC/m² spread evenly over it. What is the field at the center of its open face?',
          values: { sigma: ['5', 'nC/m²'] },
          asks: 'E',
          answerUnit: 'N/C',
        },
        {
          title: 'From the total charge',
          text: 'A hemispherical shell of radius 10 cm holds 3 nC spread evenly over it. What is the field at its center?',
          values: { R: ['10', 'cm'], Q: ['3', 'nC'] },
          asks: 'E',
          answerUnit: 'N/C',
        },
      ],
    }),
  ],
};

// Electromagnetic waves: light, radio and the rest, all moving at c. The fields' amplitudes set
// the intensity, and the intensity sets the push on a surface (radiation pressure).
const waveCase = (fields) => ({ branch: 'magnetism', ...fields });

const fieldRatio = {
  name: 'the field ratio in a light wave',
  form: '{E0} = {c}·{B0}',
  variables: ['E0', 'B0'],
  solveFor: {
    E0: { steps: [], compute: (V) => LIGHT_SPEED * V.B0 },
    B0: { steps: [['{B0} = {E0} / {c}', 'Divide both sides by c']], compute: (V) => V.E0 / LIGHT_SPEED },
  },
};

const forceFromPressure = {
  name: 'force from radiation pressure',
  form: '{F} = {prad}·{A}',
  variables: ['F', 'prad', 'A'],
  solveFor: {
    F: { steps: [], compute: (V) => V.prad * V.A },
    prad: { steps: [['{prad} = {F} / {A}', 'Divide both sides by A']], compute: (V) => V.F / V.A },
    A: { steps: [['{A} = {F} / {prad}', 'Divide both sides by the pressure']], compute: (V) => V.F / V.prad },
  },
};

const pressureVariables = () => ({
  I: variable('<i>I</i>', 'Intensity of the light', 'intensity'),
  prad: variable('<i>p</i><sub>rad</sub>', 'Radiation pressure', 'pressure'),
  F: variable('<i>F</i>', 'Force on the surface', 'force'),
  A: variable('<i>A</i>', 'Area facing the light', 'area'),
});

// p = (factor)·I / c: 1 for a surface that absorbs the light, 2 for one that reflects it straight back.
const radiationPressure = (factor, name) => ({
  name,
  form: factor === 1 ? '{prad} = {I} / {c}' : '{prad} = 2·{I} / {c}',
  variables: ['prad', 'I'],
  solveFor: {
    prad: { steps: [], compute: (V) => (factor * V.I) / LIGHT_SPEED },
    I: {
      steps: [[factor === 1 ? '{I} = {prad}·{c}' : '{I} = {prad}·{c} / 2', factor === 1 ? 'Multiply both sides by c' : 'Multiply both sides by c, then divide by 2']],
      compute: (V) => (V.prad * LIGHT_SPEED) / factor,
    },
  },
});

export const emWaves = {
  id: 'waves',
  branch: 'magnetism',
  label: 'EM waves',
  pickerLabel: 'Situation',
  shapes: [
    { id: 'basics', label: 'Wave basics' },
    { id: 'intensity', label: 'Intensity' },
    { id: 'pressure', label: 'Radiation pressure' },
  ],
  regionLabel: 'Surface',
  regions: [
    { id: 'absorbed', label: 'Absorbs the light' },
    { id: 'reflected', label: 'Reflects it' },
  ],
  cases: [
    waveCase({
      id: 'waves-basics',
      shape: 'basics',
      region: null,
      title: 'Electromagnetic waves: wavelength, frequency and fields',
      blurb: 'Every electromagnetic wave moves at c = 3.00×10⁸ m/s in vacuum, with its electric and magnetic fields in step and E = cB.',
      variables: {
        f: variable('<i>f</i>', 'Frequency', 'frequency'),
        lambda: variable('<i>λ</i>', 'Wavelength', 'wavelength'),
        T: variable('<i>T</i>', 'Period (time for one cycle)', 'time'),
        E0: variable('<i>E</i><sub>0</sub>', 'Electric field amplitude', 'efield'),
        B0: variable('<i>B</i><sub>0</sub>', 'Magnetic field amplitude', 'bfield'),
      },
      equations: [
        {
          name: 'the wave speed relation c = fλ',
          form: '{c} = {f}·{lambda}',
          variables: ['f', 'lambda'],
          solveFor: {
            f: { steps: [['{f} = {c} / {lambda}', 'Divide both sides by λ']], compute: (V) => LIGHT_SPEED / V.lambda },
            lambda: { steps: [['{lambda} = {c} / {f}', 'Divide both sides by f']], compute: (V) => LIGHT_SPEED / V.f },
          },
        },
        {
          name: 'period and frequency',
          form: '{T} = 1 / {f}',
          variables: ['T', 'f'],
          solveFor: {
            T: { steps: [], compute: (V) => 1 / V.f },
            f: { steps: [['{f} = 1 / {T}', 'Flip both sides']], compute: (V) => 1 / V.T },
          },
        },
        fieldRatio,
      ],
      examples: [
        {
          title: 'FM radio',
          text: 'An FM station broadcasts at 100 MHz. What is the wavelength of its radio waves?',
          values: { f: ['100', 'MHz'] },
          asks: 'lambda',
          answerUnit: 'm',
        },
        {
          title: 'Green light',
          text: 'Green light has a wavelength of 550 nm. What is its frequency?',
          values: { lambda: ['550', 'nm'] },
          asks: 'f',
          answerUnit: 'Hz',
        },
        {
          title: 'Magnetic field of a wave',
          text: 'A light wave has an electric field amplitude of 300 V/m. What is its magnetic field amplitude?',
          values: { E0: ['300', 'V/m'] },
          asks: 'B0',
          answerUnit: 'µT',
        },
      ],
    }),
    waveCase({
      id: 'waves-intensity',
      shape: 'intensity',
      region: null,
      title: 'Intensity of an electromagnetic wave',
      blurb: 'Intensity is the power a wave carries through each square meter. It grows with the square of the field amplitude, and spreads out as 1/r² from a small source.',
      variables: {
        I: variable('<i>I</i>', 'Intensity', 'intensity'),
        E0: variable('<i>E</i><sub>0</sub>', 'Electric field amplitude', 'efield'),
        B0: variable('<i>B</i><sub>0</sub>', 'Magnetic field amplitude', 'bfield'),
        P: variable('<i>P</i>', 'Power of the source', 'power'),
        r: variable('<i>r</i>', 'Distance from the source', 'length'),
      },
      equations: [
        {
          name: 'intensity from the field amplitude',
          form: '{I} = {E0}² / (2·{mu0}·{c})',
          variables: ['I', 'E0'],
          solveFor: {
            I: { steps: [], compute: (V) => V.E0 ** 2 / (2 * MU_0 * LIGHT_SPEED) },
            E0: {
              steps: [
                ['{E0}² = 2·{mu0}·{c}·{I}', 'Multiply both sides by 2μ₀c'],
                ['{E0} = √(2·{mu0}·{c}·{I})', 'Take the square root'],
              ],
              compute: (V) => squareRoot(2 * MU_0 * LIGHT_SPEED * V.I, 'The intensity can’t be negative.'),
            },
          },
        },
        fieldRatio,
        {
          name: 'intensity of a point source',
          form: '{I} = {P} / (4·{pi}·{r}²)',
          variables: ['I', 'P', 'r'],
          note: (target) => (target === 'I' ? 'This assumes the source sends its power out equally in every direction, spread over a sphere of area 4πr².' : null),
          solveFor: {
            I: { steps: [], compute: (V) => V.P / (4 * Math.PI * V.r ** 2) },
            P: { steps: [['{P} = 4·{pi}·{r}²·{I}', 'Multiply both sides by the sphere’s area 4πr²']], compute: (V) => 4 * Math.PI * V.r ** 2 * V.I },
            r: {
              steps: [
                ['{r}² = {P} / (4·{pi}·{I})', 'Multiply both sides by r², then divide by 4πI'],
                ['{r} = √({P} / (4·{pi}·{I}))', 'Take the square root'],
              ],
              compute: (V) => squareRoot(V.P / (4 * Math.PI * V.I), 'P and I must both be positive.'),
            },
          },
        },
      ],
      examples: [
        {
          title: 'Sunlight',
          text: 'Sunlight reaching Earth has an intensity of about 1360 W/m². What is the amplitude of its electric field?',
          values: { I: ['1360', 'W/m²'] },
          asks: 'E0',
          answerUnit: 'V/m',
        },
        {
          title: 'A light bulb',
          text: 'A 100 W bulb sends its power out equally in all directions. What is the intensity 2 m away?',
          values: { P: ['100', 'W'], r: ['2', 'm'] },
          asks: 'I',
          answerUnit: 'W/m²',
        },
        {
          title: 'Radio station',
          text: 'A 50 kW radio station broadcasts equally in all directions. What is the electric field amplitude 10 km away?',
          values: { P: ['50', 'kW'], r: ['10000', 'm'] },
          asks: 'E0',
          answerUnit: 'V/m',
        },
      ],
    }),
    waveCase({
      id: 'waves-pressure-absorbed',
      shape: 'pressure',
      region: 'absorbed',
      title: 'Radiation pressure on a surface that absorbs light',
      blurb: 'Light carries momentum, so it pushes on whatever it hits. A surface that absorbs the light feels a pressure I/c.',
      variables: pressureVariables(),
      equations: [radiationPressure(1, 'radiation pressure on an absorbing surface'), forceFromPressure],
      examples: [
        {
          title: 'Sunlight on a solar panel',
          text: 'Sunlight of intensity 1360 W/m² falls straight onto a 2 m² black solar panel that absorbs it. What force does the light exert?',
          values: { I: ['1360', 'W/m²'], A: ['2', 'm²'] },
          asks: 'F',
          answerUnit: 'µN',
        },
        {
          title: 'Pressure of sunlight',
          text: 'What pressure does sunlight of intensity 1360 W/m² exert on a surface that absorbs it?',
          values: { I: ['1360', 'W/m²'] },
          asks: 'prad',
          answerUnit: 'µPa',
        },
      ],
    }),
    waveCase({
      id: 'waves-pressure-reflected',
      shape: 'pressure',
      region: 'reflected',
      title: 'Radiation pressure on a surface that reflects light',
      blurb: 'A mirror sends the light straight back, reversing its momentum, so it feels twice the push of an absorbing surface: 2I/c.',
      variables: pressureVariables(),
      equations: [radiationPressure(2, 'radiation pressure on a reflecting surface'), forceFromPressure],
      examples: [
        {
          title: 'Solar sail',
          text: 'A 10 m² solar sail reflects sunlight of intensity 1360 W/m² straight back. What force does the light exert on it?',
          values: { I: ['1360', 'W/m²'], A: ['10', 'm²'] },
          asks: 'F',
          answerUnit: 'µN',
        },
        {
          title: 'Laser on a mirror',
          text: 'A laser beam pushes on a mirror with a pressure of 20 µPa. What is the beam’s intensity?',
          values: { prad: ['20', 'µPa'] },
          asks: 'I',
          answerUnit: 'W/m²',
        },
      ],
    }),
  ],
};

// The tabs, in order. A tab with `cases` (Gauss's law) shows pickers to choose between them.
// Method of images: a grounded conductor replaced by an image charge that keeps V = 0 on its surface.
const imagesCase = (fields) => ({
  branch: 'electricity',
  blurb:
    'A charge near a grounded conductor: swap the conductor for an image charge that keeps V = 0 on its surface. By the uniqueness theorem, the field outside is then exactly right.',
  ...fields,
});

const UNIQUENESS_STEP = 'Same charge outside, same V = 0 on the surface: by the uniqueness theorem only one field fits, so this is the real field outside the conductor';
const ATTRACTIVE_NOTE = 'The force is always attractive: the conductor’s induced charge has the opposite sign, so q is pulled toward it whatever its sign.';
const chargeSizeNote = (target) => (target === 'q' ? 'This is the size of q. The force and energy are the same for +q and −q, so they can’t tell its sign.' : null);

// The charge has to be outside the sphere for its image to be inside.
function outsideSphere(V) {
  if (V.a <= V.R) throw new Error('The charge must be outside the sphere (a larger than R). Inside a grounded shell, the image sits outside instead.');
}

export const imagesTab = {
  id: 'images',
  branch: 'electricity',
  level: 'advanced',
  label: 'Images',
  pickerLabel: 'Conductor',
  shapes: [
    { id: 'plane', label: 'Grounded plane' },
    { id: 'sphere', label: 'Grounded sphere' },
  ],
  cases: [
    imagesCase({
      id: 'images-plane',
      shape: 'plane',
      region: null,
      title: 'Method of images: a charge near a grounded plane',
      related: {
        text: 'A charged sheet that isn’t grounded and has no charge nearby? Gauss’s law gives its field directly.',
        link: { label: 'Gauss’s law: infinite plane', tabId: 'gauss', caseId: 'gauss-plane' },
      },
      variables: {
        q: variable('<i>q</i>', 'The real charge', 'charge'),
        d: variable('<i>d</i>', 'Height of q above the plane', 'length'),
        F: variable('<i>F</i>', 'Force pulling q toward the plane (size)', 'force'),
        sigma: variable('<i>σ</i>', 'Induced charge per area on the plane', 'surfaceCharge'),
        rho: variable('<i>ρ</i>', 'Distance along the plane from the point right under q', 'length'),
        W: variable('<i>W</i>', 'Work to bring q in from far away', 'energy'),
      },
      setup: {
        heading: 'Image setup',
        surfaceLabel: 'Conductor',
        sketch: 'image-plane',
        surface: 'a large flat grounded conductor (V = 0), with the charge q a height d above it.',
        symmetry: 'Every point on the plane is equally far from q and from a charge −q the same distance below it, so the two potentials cancel there.',
        steps: [
          ['<i>V</i><sub>plane</sub> = 0', 'The grounded conductor holds V = 0 all over its surface, with only q above it'],
          ['Image: −{q} at depth {d}', 'Take the conductor away and put −q the same distance below. Each point on the plane is equally far from both charges, so V = 0 there, just as before'],
          ['<i>V</i> = {k}·{q} / <i>r</i><sub>1</sub> − {k}·{q} / <i>r</i><sub>2</sub>', `Above the plane. ${UNIQUENESS_STEP}`],
          ['{F} = {k}·{q}² / (2·{d})²', 'The force on q is the pull of its image, 2d away'],
          ['{sigma} = −{q}·{d} / (2·{pi}·({rho}² + {d}²)<sup>3/2</sup>)', 'Just outside a conductor E = σ / ε₀, with E from both charges. Adding σ over the whole plane gives −q'],
          ['{W} = −{k}·{q}² / (4·{d})', 'Half of −kq² / 2d, the energy of two real charges: the field exists only above the plane, so only half of it is real'],
        ],
      },
      equations: [
        {
          name: 'the force from a plane’s image charge',
          form: '{F} = {k}·{q}² / (2·{d})²',
          variables: ['F', 'q', 'd'],
          note: (target) => (target === 'F' ? ATTRACTIVE_NOTE : chargeSizeNote(target)),
          solveFor: {
            F: { steps: [], compute: (V) => (COULOMB_K * V.q ** 2) / (2 * V.d) ** 2 },
            d: {
              steps: [['{d} = √({k}·{q}² / {F}) / 2', 'Multiply both sides by (2d)², divide by F, take the square root, and halve it']],
              compute: (V) => squareRoot((COULOMB_K * V.q ** 2) / V.F, 'The force is a size here, so it must be positive.') / 2,
            },
            q: {
              steps: [['{q} = 2·{d}·√({F} / {k})', 'Multiply both sides by (2d)², divide by k, and take the square root']],
              compute: (V) => 2 * V.d * squareRoot(V.F / COULOMB_K, 'The force is a size here, so it must be positive.'),
            },
          },
        },
        {
          name: 'the charge induced on a grounded plane',
          form: '{sigma} = −{q}·{d} / (2·{pi}·({rho}² + {d}²)<sup>3/2</sup>)',
          variables: ['sigma', 'q', 'd', 'rho'],
          note: (target) => (target === 'sigma' ? 'σ has the opposite sign to q and is strongest right under it. Over the whole plane it adds up to exactly −q.' : null),
          solveFor: {
            sigma: { steps: [], compute: (V) => (-V.q * V.d) / (2 * Math.PI * (V.rho ** 2 + V.d ** 2) ** 1.5) },
            q: {
              steps: [['{q} = −2·{pi}·{sigma}·({rho}² + {d}²)<sup>3/2</sup> / {d}', 'Multiply both sides by 2π(ρ² + d²)³ᐟ², then divide by −d']],
              compute: (V) => (-2 * Math.PI * V.sigma * (V.rho ** 2 + V.d ** 2) ** 1.5) / V.d,
            },
          },
        },
        {
          name: 'the work to bring a charge near a grounded plane',
          form: '{W} = −{k}·{q}² / (4·{d})',
          variables: ['W', 'q', 'd'],
          note: (target) =>
            target === 'W' ? 'W is negative: the plane pulls q in, so you hold it back. It’s half what two real charges 2d apart would give.' : chargeSizeNote(target),
          solveFor: {
            W: { steps: [], compute: (V) => (-COULOMB_K * V.q ** 2) / (4 * V.d) },
            d: {
              steps: [['{d} = −{k}·{q}² / (4·{W})', 'Multiply both sides by 4d, then divide by 4W']],
              compute: (V) => positiveDistance((-COULOMB_K * V.q ** 2) / (4 * V.W), 'The work must be negative here: the plane pulls the charge in.'),
            },
            q: {
              steps: [['{q} = √(−4·{d}·{W} / {k})', 'Multiply both sides by −4d, divide by k, and take the square root']],
              compute: (V) => squareRoot((-4 * V.d * V.W) / COULOMB_K, 'The work must be negative here: the plane pulls the charge in.'),
            },
          },
        },
      ],
      examples: [
        {
          title: 'Force toward the plane',
          text: 'A 2 nC charge sits 3 cm above a large grounded conducting plane. What force pulls it toward the plane?',
          values: { q: ['2', 'nC'], d: ['3', 'cm'] },
          asks: 'F',
          answerUnit: 'µN',
        },
        {
          title: 'Induced charge right below',
          text: 'A 2 nC charge sits 3 cm above a grounded plane. What is the induced charge per area on the plane right under it (ρ = 0)?',
          values: { q: ['2', 'nC'], d: ['3', 'cm'], rho: ['0', 'cm'] },
          asks: 'sigma',
          answerUnit: 'nC/m²',
        },
        {
          title: 'Induced charge off to the side',
          text: 'Same 2 nC charge, 3 cm above the plane. What is the induced charge per area 4 cm along the plane from the point under it?',
          values: { q: ['2', 'nC'], d: ['3', 'cm'], rho: ['4', 'cm'] },
          asks: 'sigma',
          answerUnit: 'nC/m²',
        },
        {
          title: 'Work to bring it in',
          text: 'How much work does it take to bring a 2 nC charge from far away to 3 cm above a grounded plane?',
          values: { q: ['2', 'nC'], d: ['3', 'cm'] },
          asks: 'W',
          answerUnit: 'µJ',
        },
      ],
    }),
    imagesCase({
      id: 'images-sphere',
      shape: 'sphere',
      region: null,
      title: 'Method of images: a charge near a grounded sphere',
      related: {
        text: 'A charged sphere with nothing nearby? Gauss’s law gives its field directly.',
        link: { label: 'Gauss’s law: spherical shell', tabId: 'gauss', caseId: 'gauss-shell-outside' },
      },
      variables: {
        q: variable('<i>q</i>', 'The real charge', 'charge'),
        R: variable('<i>R</i>', 'Sphere radius', 'length'),
        a: variable('<i>a</i>', 'Distance from the sphere’s center to q', 'length'),
        qi: variable('<i>q′</i>', 'Image charge (also the total induced charge)', 'charge'),
        b: variable('<i>b</i>', 'Distance from the center to the image charge', 'length'),
        F: variable('<i>F</i>', 'Force pulling q toward the sphere (size)', 'force'),
      },
      setup: {
        heading: 'Image setup',
        surfaceLabel: 'Conductor',
        sketch: 'image-sphere',
        surface: 'a grounded conducting sphere (V = 0) of radius R, with the charge q a distance a from its center.',
        symmetry: 'Everything is symmetric about the line through the center and q, so the image goes on that line.',
        steps: [
          ['<i>V</i><sub>sphere</sub> = 0', 'The grounded conductor holds V = 0 all over its surface, with q a distance a from its center'],
          ['{qi} = −{q}·{R} / {a}', 'Take the sphere away and put an image charge q′ inside, on the line to q'],
          ['{b} = {R}² / {a}', 'With this size and place, kq / r + kq′ / r′ = 0 at every point of the sphere. Check at the nearest point: kq / (a − R) + kq′ / (R − b) = 0'],
          ['<i>V</i> = {k}·{q} / <i>r</i> + {k}·{qi} / <i>r′</i>', `Outside the sphere. ${UNIQUENESS_STEP}`],
          ['{F} = {k}·|{q}·{qi}| / ({a} − {b})²', 'The force on q is the pull of its image, a − b away. The induced charge on the sphere adds up to q′'],
        ],
      },
      equations: [
        {
          name: 'the image charge for a grounded sphere',
          form: '{qi} = −{q}·{R} / {a}',
          variables: ['qi', 'q', 'R', 'a'],
          note: (target) => (target === 'qi' ? 'q′ has the opposite sign to q and is smaller, since R < a. It is also the total charge the ground pulls onto the sphere.' : null),
          solveFor: {
            qi: {
              steps: [],
              compute: (V) => {
                outsideSphere(V);
                return (-V.q * V.R) / V.a;
              },
            },
            q: { steps: [['{q} = −{qi}·{a} / {R}', 'Multiply both sides by a, then divide by −R']], compute: (V) => (-V.qi * V.a) / V.R },
          },
        },
        {
          name: 'where a sphere’s image charge sits',
          form: '{b} = {R}² / {a}',
          variables: ['b', 'R', 'a'],
          note: (target) => (target === 'b' ? 'b is inside the sphere, on the line from the center to q. It moves toward the surface as q comes closer.' : null),
          solveFor: {
            b: {
              steps: [],
              compute: (V) => {
                outsideSphere(V);
                return V.R ** 2 / V.a;
              },
            },
            a: { steps: [['{a} = {R}² / {b}', 'Multiply both sides by a, then divide by b']], compute: (V) => V.R ** 2 / V.b },
          },
        },
        {
          name: 'the force between a charge and its image',
          form: '{F} = {k}·|{q}·{qi}| / ({a} − {b})²',
          variables: ['F', 'q', 'qi', 'a', 'b'],
          note: (target) => (target === 'F' ? ATTRACTIVE_NOTE : null),
          solveFor: { F: { steps: [], compute: (V) => (COULOMB_K * Math.abs(V.q * V.qi)) / (V.a - V.b) ** 2 } },
        },
      ],
      examples: [
        {
          title: 'Find the image',
          text: 'A 5 nC charge is 10 cm from the center of a grounded conducting sphere of radius 4 cm. What is the image charge?',
          values: { q: ['5', 'nC'], R: ['4', 'cm'], a: ['10', 'cm'] },
          asks: 'qi',
          answerUnit: 'nC',
        },
        {
          title: 'Where the image sits',
          text: 'Same sphere and charge: how far from the center is the image charge?',
          values: { q: ['5', 'nC'], R: ['4', 'cm'], a: ['10', 'cm'] },
          asks: 'b',
          answerUnit: 'cm',
        },
        {
          title: 'Force on the charge',
          text: 'A 5 nC charge is 10 cm from the center of a grounded sphere of radius 4 cm. What force pulls it toward the sphere?',
          values: { q: ['5', 'nC'], R: ['4', 'cm'], a: ['10', 'cm'] },
          asks: 'F',
          answerUnit: 'µN',
        },
      ],
    }),
  ],
};

// Electric dipoles: the far field of ±q a distance d apart, and a dipole turning in a uniform field.
const dipoleCase = (fields) => ({
  branch: 'electricity',
  blurb: 'Two equal and opposite charges close together. Far away, their field depends only on the dipole moment p = qd, and in a uniform field they feel a twist but no net force.',
  ...fields,
});

const dipoleMoment = {
  name: 'the dipole moment',
  form: '{p} = {q}·{d}',
  variables: ['p', 'q', 'd'],
  note: (target) => (target === 'p' ? 'p points from −q to +q.' : null),
  solveFor: {
    p: { steps: [], compute: (V) => V.q * V.d },
    q: { steps: [['{q} = {p} / {d}', 'Divide both sides by d']], compute: (V) => V.p / V.d },
    d: { steps: [['{d} = {p} / {q}', 'Divide both sides by q']], compute: (V) => positiveDistance(V.p / V.q, 'p and q need the same sign, since d is a distance.') },
  },
};

// Far-field formulas hold when P is much farther away than the charges are apart.
function farFieldNote(text, values) {
  const close = values.d > 0 && values.r < 10 * values.d;
  return close
    ? `${text} Careful: r is less than 10 times d here, so this far-field answer is only rough. Several charges (under Electric fields) gives the exact field of the two charges.`
    : text;
}

// Solving a field part back for p divides by cos θ or sin θ, which is 0 at some angles.
function dividedByTrig(value, trig, where) {
  if (Math.abs(trig) < 1e-12) throw new Error(`${where} is 0 at this angle whatever p is, so p can’t be found from it. Use a different angle or another part of the field.`);
  return value / trig;
}

export const dipolesTab = {
  id: 'dipoles',
  branch: 'electricity',
  level: 'advanced',
  label: 'Dipoles',
  pickerLabel: 'Situation',
  shapes: [
    { id: 'field', label: 'Field and potential' },
    { id: 'in-field', label: 'In a uniform field' },
  ],
  cases: [
    dipoleCase({
      id: 'dipole-field',
      shape: 'field',
      region: null,
      title: 'Dipole: field and potential far away',
      related: {
        text: 'Close to the charges, or more than two? Several charges adds up each charge’s field exactly.',
        link: { label: 'Electric fields: several charges', tabId: 'electric', caseId: 'superposition' },
      },
      variables: {
        p: variable('<i>p</i>', 'Dipole moment', 'dipoleMoment'),
        q: variable('<i>q</i>', 'Size of each charge', 'charge'),
        d: variable('<i>d</i>', 'Distance between the charges', 'length'),
        r: variable('<i>r</i>', 'Distance from the dipole’s center to P', 'length'),
        th: variable('<i>θ</i>', 'Angle at the center from p to P', 'angle'),
        V: variable('<i>V</i>', 'Potential at P (0 far away)', 'voltage'),
        Er: variable('<i>E</i><sub><i>r</i></sub>', 'Field straight out from the center (+ away)', 'efield'),
        Eth: variable('<i>E</i><sub><i>θ</i></sub>', 'Field around the center (+ toward larger θ)', 'efield'),
        E: variable('<i>E</i>', 'Size of the field at P', 'efield'),
      },
      setup: {
        heading: 'Far-field setup',
        surfaceLabel: 'Geometry',
        sketch: 'dipole-field',
        surface: 'charges +q and −q a distance d apart (p = qd, pointing from −q to +q), and P a distance r from the middle, at angle θ from p.',
        symmetry: 'Everything is symmetric around the dipole’s axis, so the field has just two parts: straight out from the center (E_r) and around it (E_θ).',
        steps: [
          ['<i>V</i> = {k}·{q} / <i>r</i><sub>+</sub> − {k}·{q} / <i>r</i><sub>−</sub>', 'Add the potentials of the two charges'],
          ['<i>r</i><sub>−</sub> − <i>r</i><sub>+</sub> ≈ {d}·cos {th}, <i>r</i><sub>+</sub><i>r</i><sub>−</sub> ≈ {r}²', 'Far away (r ≫ d), the two distances differ by about d·cos θ'],
          ['{V} = {k}·{p}·cos {th} / {r}²', 'So V ≈ kq·d·cos θ / r², and qd = p'],
          ['{Er} = −∂<i>V</i>/∂<i>r</i> = 2·{k}·{p}·cos {th} / {r}³', 'The field is minus the slope of V. First along r'],
          ['{Eth} = −(1/<i>r</i>)·∂<i>V</i>/∂<i>θ</i> = {k}·{p}·sin {th} / {r}³', 'Then around, at right angles to r'],
          ['{E} = ({k}·{p} / {r}³)·√(3·cos² {th} + 1)', 'Add the two parts at right angles. On the axis (θ = 0) E = 2kp / r³; to the side (θ = 90°) it’s half that'],
        ],
      },
      equations: [
        dipoleMoment,
        {
          name: 'the potential of a dipole',
          form: '{V} = {k}·{p}·cos {th} / {r}²',
          variables: ['V', 'p', 'th', 'r'],
          note: (target, value, values) =>
            target === 'V' ? farFieldNote('V falls off as 1/r², faster than a single charge’s 1/r, because the two charges nearly cancel. It is 0 everywhere at θ = 90°.', values) : null,
          solveFor: {
            V: { steps: [], compute: (V) => (COULOMB_K * V.p * Math.cos(V.th)) / V.r ** 2 },
            p: {
              steps: [['{p} = {V}·{r}² / ({k}·cos {th})', 'Multiply both sides by r², then divide by k·cos θ']],
              compute: (V) => dividedByTrig((V.V * V.r ** 2) / COULOMB_K, Math.cos(V.th), 'The potential'),
            },
          },
        },
        {
          name: 'the radial field of a dipole',
          form: '{Er} = 2·{k}·{p}·cos {th} / {r}³',
          variables: ['Er', 'p', 'th', 'r'],
          note: (target, value, values) => (target === 'Er' ? farFieldNote('Positive means pointing away from the center.', values) : null),
          solveFor: {
            Er: { steps: [], compute: (V) => (2 * COULOMB_K * V.p * Math.cos(V.th)) / V.r ** 3 },
            p: {
              steps: [['{p} = {Er}·{r}³ / (2·{k}·cos {th})', 'Multiply both sides by r³, then divide by 2k·cos θ']],
              compute: (V) => dividedByTrig((V.Er * V.r ** 3) / (2 * COULOMB_K), Math.cos(V.th), 'E_r'),
            },
          },
        },
        {
          name: 'the sideways field of a dipole',
          form: '{Eth} = {k}·{p}·sin {th} / {r}³',
          variables: ['Eth', 'p', 'th', 'r'],
          note: (target, value, values) => (target === 'Eth' ? farFieldNote('Positive means pointing toward larger θ, away from the +q end.', values) : null),
          solveFor: {
            Eth: { steps: [], compute: (V) => (COULOMB_K * V.p * Math.sin(V.th)) / V.r ** 3 },
            p: {
              steps: [['{p} = {Eth}·{r}³ / ({k}·sin {th})', 'Multiply both sides by r³, then divide by k·sin θ']],
              compute: (V) => dividedByTrig((V.Eth * V.r ** 3) / COULOMB_K, Math.sin(V.th), 'E_θ'),
            },
          },
        },
        {
          name: 'the field of a dipole',
          form: '{E} = ({k}·{p} / {r}³)·√(3·cos² {th} + 1)',
          variables: ['E', 'p', 'th', 'r'],
          note: (target, value, values) =>
            target === 'E' ? farFieldNote('E falls off as 1/r³. It is twice as strong on the axis as at the same distance to the side.', values) : null,
          solveFor: {
            E: { steps: [], compute: (V) => ((COULOMB_K * Math.abs(V.p)) / V.r ** 3) * Math.sqrt(3 * Math.cos(V.th) ** 2 + 1) },
            p: {
              steps: [['{p} = {E}·{r}³ / ({k}·√(3·cos² {th} + 1))', 'Multiply both sides by r³, then divide by k·√(3cos²θ + 1)']],
              compute: (V) => (V.E * V.r ** 3) / (COULOMB_K * Math.sqrt(3 * Math.cos(V.th) ** 2 + 1)),
            },
            r: {
              steps: [['{r} = ({k}·{p}·√(3·cos² {th} + 1) / {E})<sup>1/3</sup>', 'Multiply both sides by r³, divide by E, and take the cube root']],
              compute: (V) => Math.cbrt((COULOMB_K * Math.abs(V.p) * Math.sqrt(3 * Math.cos(V.th) ** 2 + 1)) / V.E),
            },
          },
        },
      ],
      examples: [
        {
          title: 'Field from the charges',
          text: 'A dipole is made of ±2 nC charges 1 mm apart. What is the field 5 cm from its center, at 60° from its axis?',
          values: { q: ['2', 'nC'], d: ['1', 'mm'], r: ['5', 'cm'], th: ['60', '°'] },
          asks: 'E',
          answerUnit: 'N/C',
        },
        {
          title: 'Potential from the charges',
          text: 'Same dipole (±2 nC, 1 mm apart). What is the potential 5 cm from its center, at 60° from its axis?',
          values: { q: ['2', 'nC'], d: ['1', 'mm'], r: ['5', 'cm'], th: ['60', '°'] },
          asks: 'V',
          answerUnit: 'V',
        },
        {
          title: 'On the axis',
          text: 'A dipole has p = 2 pC·m. What is the field 5 cm away along its axis (θ = 0)?',
          values: { p: ['2', 'pC·m'], r: ['5', 'cm'], th: ['0', '°'] },
          asks: 'E',
          answerUnit: 'N/C',
        },
        {
          title: 'A water molecule',
          text: 'A water molecule has a dipole moment of 1.85 D. What is its field 1 nm away along its axis?',
          values: { p: ['1.85', 'D'], r: ['1e-9', 'm'], th: ['0', '°'] },
          asks: 'E',
          answerUnit: 'N/C',
        },
      ],
    }),
    dipoleCase({
      id: 'dipole-in-field',
      shape: 'in-field',
      region: null,
      title: 'Dipole: in a uniform field',
      related: {
        text: 'A current loop is a magnetic dipole: in a magnetic field it turns the same way, with τ = μB sin θ.',
      },
      variables: {
        p: variable('<i>p</i>', 'Dipole moment', 'dipoleMoment'),
        q: variable('<i>q</i>', 'Size of each charge', 'charge'),
        d: variable('<i>d</i>', 'Distance between the charges', 'length'),
        E: variable('<i>E</i>', 'Strength of the uniform field', 'efield'),
        th: variable('<i>θ</i>', 'Angle from E to p', 'angle'),
        tau: variable('<i>τ</i>', 'Torque on the dipole (size)', 'torque'),
        U: variable('<i>U</i>', 'Potential energy (0 at θ = 90°)', 'energy'),
        th1: variable('<i>θ</i><sub>1</sub>', 'Starting angle', 'angle'),
        th2: variable('<i>θ</i><sub>2</sub>', 'Final angle', 'angle'),
        W: variable('<i>W</i>', 'Work to turn it from θ₁ to θ₂', 'energy'),
      },
      setup: {
        heading: 'Torque setup',
        surfaceLabel: 'Geometry',
        sketch: 'dipole-torque',
        surface: 'a dipole p (charges ±q a distance d apart) in a uniform field E, with p at angle θ from E.',
        symmetry: 'The two charges feel equal and opposite forces qE, so the net force is 0. But the forces don’t act along the same line, so they twist the dipole toward E.',
        steps: [
          ['<i>F</i><sub>+</sub> = {q}·{E}, <i>F</i><sub>−</sub> = −{q}·{E}', 'Equal and opposite, so the dipole doesn’t move off, it only turns'],
          ['{tau} = 2·({d}/2)·{q}·{E}·sin {th} = {p}·{E}·sin {th}', 'Each force acts d/2 from the center, with lever arm (d/2)·sin θ. As vectors, τ = p × E'],
          ['{U} = −{p}·{E}·cos {th}', 'The work done against the torque from θ = 90° (where U = 0). Lowest, −pE, when p lines up with E'],
          ['{W} = {p}·{E}·(cos {th1} − cos {th2})', 'The work to turn it is the change in U from θ₁ to θ₂'],
        ],
      },
      equations: [
        dipoleMoment,
        {
          name: 'the torque on a dipole',
          form: '{tau} = {p}·{E}·sin {th}',
          variables: ['tau', 'p', 'E', 'th'],
          note: (target) => (target === 'tau' ? 'The torque turns p toward E. It is largest at 90° and 0 when p lines up with E (or points straight against it).' : null),
          solveFor: {
            tau: { steps: [], compute: (V) => Math.abs(V.p * V.E * Math.sin(V.th)) },
            p: {
              steps: [['{p} = {tau} / ({E}·sin {th})', 'Divide both sides by E·sin θ']],
              compute: (V) => dividedByTrig(V.tau / V.E, Math.abs(Math.sin(V.th)), 'The torque'),
            },
            E: {
              steps: [['{E} = {tau} / ({p}·sin {th})', 'Divide both sides by p·sin θ']],
              compute: (V) => dividedByTrig(V.tau / V.p, Math.abs(Math.sin(V.th)), 'The torque'),
            },
          },
        },
        {
          name: 'the energy of a dipole in a field',
          form: '{U} = −{p}·{E}·cos {th}',
          variables: ['U', 'p', 'E', 'th'],
          note: (target) => (target === 'U' ? 'U is lowest (−pE) when p lines up with E, the stable way to sit, and highest (+pE) when it points straight against E.' : null),
          solveFor: {
            U: { steps: [], compute: (V) => -V.p * V.E * Math.cos(V.th) },
            p: {
              steps: [['{p} = −{U} / ({E}·cos {th})', 'Divide both sides by −E·cos θ']],
              compute: (V) => dividedByTrig(-V.U / V.E, Math.cos(V.th), 'The energy'),
            },
            E: {
              steps: [['{E} = −{U} / ({p}·cos {th})', 'Divide both sides by −p·cos θ']],
              compute: (V) => dividedByTrig(-V.U / V.p, Math.cos(V.th), 'The energy'),
            },
          },
        },
        {
          name: 'the work to turn a dipole',
          form: '{W} = {p}·{E}·(cos {th1} − cos {th2})',
          variables: ['W', 'p', 'E', 'th1', 'th2'],
          note: (target) => (target === 'W' ? 'Positive W means you do work turning it away from E; negative means the field does the work as it swings back.' : null),
          solveFor: {
            W: { steps: [], compute: (V) => V.p * V.E * (Math.cos(V.th1) - Math.cos(V.th2)) },
            p: {
              steps: [['{p} = {W} / ({E}·(cos {th1} − cos {th2}))', 'Divide both sides by E·(cos θ₁ − cos θ₂)']],
              compute: (V) => dividedByTrig(V.W / V.E, Math.cos(V.th1) - Math.cos(V.th2), 'The work'),
            },
          },
        },
      ],
      examples: [
        {
          title: 'Torque at 30°',
          text: 'A dipole with p = 2 pC·m sits at 30° to a 5000 N/C field. What torque acts on it?',
          values: { p: ['2', 'pC·m'], E: ['5000', 'N/C'], th: ['30', '°'] },
          asks: 'tau',
          answerUnit: 'nN·m',
        },
        {
          title: 'Energy at 30°',
          text: 'Same dipole (p = 2 pC·m) at 30° to a 5000 N/C field. What is its potential energy?',
          values: { p: ['2', 'pC·m'], E: ['5000', 'N/C'], th: ['30', '°'] },
          asks: 'U',
          answerUnit: 'nJ',
        },
        {
          title: 'Turning it around',
          text: 'How much work does it take to turn a 2 pC·m dipole from lined up with a 5000 N/C field (0°) to pointing straight against it (180°)?',
          values: { p: ['2', 'pC·m'], E: ['5000', 'N/C'], th1: ['0', '°'], th2: ['180', '°'] },
          asks: 'W',
          answerUnit: 'nJ',
        },
        {
          title: 'Torque from the charges',
          text: 'Charges of ±2 nC, 1 mm apart, sit at right angles to a 5000 N/C field. What torque acts on them?',
          values: { q: ['2', 'nC'], d: ['1', 'mm'], E: ['5000', 'N/C'], th: ['90', '°'] },
          asks: 'tau',
          answerUnit: 'nN·m',
        },
      ],
    }),
  ],
};

// Polarization: dipoles lined up in a material, the bound charge they leave behind, and D.
const polarizationCase = (fields) => ({
  branch: 'electricity',
  blurb: 'Lined-up dipoles in a material, measured by P, the dipole moment per volume. Where P ends or spreads out, it leaves bound charge: σ_b = P·n̂ on the surface and ρ_b = −∇·P inside.',
  ...fields,
});

export const polarizationTab = {
  id: 'polarization',
  branch: 'electricity',
  level: 'advanced',
  label: 'Polarization',
  pickerLabel: 'Situation',
  shapes: [
    { id: 'uniform-sphere', label: 'Uniform sphere' },
    { id: 'radial-sphere', label: 'Sphere, P = kr' },
    { id: 'linear', label: 'Linear dielectric' },
  ],
  cases: [
    polarizationCase({
      id: 'polarization-uniform-sphere',
      shape: 'uniform-sphere',
      region: null,
      title: 'Polarization: a uniformly polarized sphere',
      related: {
        text: 'Outside, the sphere’s field is exactly a dipole’s, with p = (4/3)πR³P.',
        link: { label: 'Dipoles: field and potential', tabId: 'dipoles', caseId: 'dipole-field' },
      },
      variables: {
        P: variable('<i>P</i>', 'Polarization (dipole moment per volume)', 'surfaceCharge'),
        R: variable('<i>R</i>', 'Sphere radius', 'length'),
        th: variable('<i>θ</i>', 'Angle on the surface, measured from the direction of P', 'angle'),
        sigmab: variable('<i>σ</i><sub>b</sub>', 'Bound surface charge at angle θ', 'surfaceCharge'),
        Ein: variable('<i>E</i><sub>in</sub>', 'Field inside (size; it points opposite to P)', 'efield'),
        p: variable('<i>p</i>', 'Total dipole moment of the sphere', 'dipoleMoment'),
      },
      setup: {
        heading: 'Bound charge setup',
        surfaceLabel: 'Material',
        sketch: 'polarized-sphere',
        surface: 'a sphere of radius R with the same polarization P everywhere inside it.',
        symmetry: 'P doesn’t change inside, so it doesn’t spread out anywhere: no bound charge inside. It only ends at the surface, more steeply where it points straight out.',
        steps: [
          ['<i>ρ</i><sub>b</sub> = −∇·<b><i>P</i></b> = 0', 'P is the same everywhere inside, so its divergence is 0'],
          ['{sigmab} = <b><i>P</i></b>·<b><i>n̂</i></b> = {P}·cos {th}', 'n̂ points straight out of the surface, at angle θ from P: positive charge where P points out, negative where it points in'],
          ['{Ein} = {P} / (3·{eps0})', 'A surface charge of σ₀ cos θ makes a uniform field σ₀ / 3ε₀ inside, pointing from the + side to the − side: against P'],
          ['{p} = (4/3)·{pi}·{R}³·{P}', 'P is dipole moment per volume, so the total is P times the volume. Outside, the field is exactly this dipole’s'],
        ],
      },
      equations: [
        {
          name: 'the bound surface charge of a polarized sphere',
          form: '{sigmab} = {P}·cos {th}',
          variables: ['sigmab', 'P', 'th'],
          note: (target) => (target === 'sigmab' ? 'Positive on the half P points toward, negative on the other half. Over the whole sphere it adds up to 0.' : null),
          solveFor: {
            sigmab: { steps: [], compute: (V) => V.P * Math.cos(V.th) },
            P: {
              steps: [['{P} = {sigmab} / cos {th}', 'Divide both sides by cos θ']],
              compute: (V) => {
                if (Math.abs(Math.cos(V.th)) < 1e-12) throw new Error('At θ = 90° (the sphere’s equator) σ_b is 0 whatever P is, so P can’t be found from it there.');
                return V.sigmab / Math.cos(V.th);
              },
            },
          },
        },
        {
          name: 'the field inside a uniformly polarized sphere',
          form: '{Ein} = {P} / (3·{eps0})',
          variables: ['Ein', 'P'],
          note: (target) => (target === 'Ein' ? 'The field inside is the same everywhere and points opposite to P, from the + bound charge to the −.' : null),
          solveFor: {
            Ein: { steps: [], compute: (V) => Math.abs(V.P) / (3 * EPSILON_0) },
            P: { steps: [['{P} = 3·{eps0}·{Ein}', 'Multiply both sides by 3ε₀']], compute: (V) => 3 * EPSILON_0 * V.Ein },
          },
        },
        {
          name: 'the dipole moment of a polarized sphere',
          form: '{p} = (4/3)·{pi}·{R}³·{P}',
          variables: ['p', 'R', 'P'],
          solveFor: {
            p: { steps: [], compute: (V) => (4 / 3) * Math.PI * V.R ** 3 * V.P },
            P: { steps: [['{P} = {p} / ((4/3)·{pi}·{R}³)', 'Divide both sides by the volume (4/3)πR³']], compute: (V) => V.p / ((4 / 3) * Math.PI * V.R ** 3) },
            R: {
              steps: [['{R} = (3·{p} / (4·{pi}·{P}))<sup>1/3</sup>', 'Divide by (4/3)πP and take the cube root']],
              compute: (V) => positiveDistance(Math.cbrt((3 * V.p) / (4 * Math.PI * V.P)), 'p and P need the same sign, since R is a distance.'),
            },
          },
        },
      ],
      examples: [
        {
          title: 'Field inside',
          text: 'A sphere of radius 5 cm has a uniform polarization of 2 µC/m². What is the field inside it?',
          values: { P: ['2', 'µC/m²'], R: ['5', 'cm'] },
          asks: 'Ein',
          answerUnit: 'N/C',
        },
        {
          title: 'Bound charge at 60°',
          text: 'Same sphere (P = 2 µC/m²). What is the bound surface charge at a point 60° from the direction of P?',
          values: { P: ['2', 'µC/m²'], th: ['60', '°'] },
          asks: 'sigmab',
          answerUnit: 'µC/m²',
        },
        {
          title: 'Its dipole moment',
          text: 'A sphere of radius 5 cm has a uniform polarization of 2 µC/m². What dipole moment does it have, as seen from outside?',
          values: { P: ['2', 'µC/m²'], R: ['5', 'cm'] },
          asks: 'p',
          answerUnit: 'nC·m',
        },
      ],
    }),
    polarizationCase({
      id: 'polarization-radial-sphere',
      shape: 'radial-sphere',
      region: null,
      title: 'Polarization: a sphere with P = kr, pointing outward',
      related: {
        text: 'Charge density that changes with r, but free instead of bound? Gauss’s law handles ρ = k·rⁿ.',
        link: { label: 'Gauss’s law: ρ = k·rⁿ inside', tabId: 'gauss', caseId: 'gauss-power-inside' },
      },
      variables: {
        k: variable('<i>k</i>', 'k in P = k·r (P points straight outward)', 'volumeCharge'),
        R: variable('<i>R</i>', 'Sphere radius', 'length'),
        r: variable('<i>r</i>', 'Distance from the center, inside the sphere', 'length'),
        rhob: variable('<i>ρ</i><sub>b</sub>', 'Bound charge per volume inside', 'volumeCharge'),
        sigmab: variable('<i>σ</i><sub>b</sub>', 'Bound charge per area on the surface', 'surfaceCharge'),
        E: variable('<i>E</i>', 'Field at r inside (+ outward)', 'efield'),
      },
      setup: {
        heading: 'Bound charge setup',
        surfaceLabel: 'Material',
        sketch: 'radial-sphere',
        surface: 'a sphere of radius R whose polarization points straight out from the center and grows with distance: P = k·r r̂.',
        symmetry: 'P spreads out as it goes outward, so it leaves bound charge throughout the inside, not just on the surface. Everything depends only on r, so Gauss’s law with a sphere gives E.',
        steps: [
          ['{rhob} = −∇·<b><i>P</i></b> = −(1/<i>r</i>²)·d(<i>r</i>²·{k}·<i>r</i>)/d<i>r</i> = −3·{k}', 'The divergence in spherical coordinates: d(kr³)/dr = 3kr², divided by r²'],
          ['{sigmab} = <b><i>P</i></b>·<b><i>n̂</i></b> = {k}·{R}', 'At the surface P points straight out with size kR'],
          ['−3·{k}·(4/3)·{pi}·{R}³ + {k}·{R}·4·{pi}·{R}² = 0', 'The bound charges cancel: the material is still neutral overall'],
          ['<i>E</i>·4·{pi}·{r}² = −3·{k}·(4/3)·{pi}·{r}³ / {eps0}', 'Gauss’s law with a sphere of radius r inside, enclosing only the bound charge ρ_b'],
          ['{E} = −{k}·{r} / {eps0}', 'Inside, E points inward (for k > 0). Outside, the bound charges cancel, so E = 0'],
        ],
      },
      equations: [
        {
          name: 'the bound volume charge for P = kr',
          form: '{rhob} = −3·{k}',
          variables: ['rhob', 'k'],
          note: (target) => (target === 'rhob' ? 'The same everywhere inside, and the opposite sign to the surface charge.' : null),
          solveFor: {
            rhob: { steps: [], compute: (V) => -3 * V.k },
            k: { steps: [['{k} = −{rhob} / 3', 'Divide both sides by −3']], compute: (V) => -V.rhob / 3 },
          },
        },
        {
          name: 'the bound surface charge for P = kr',
          form: '{sigmab} = {k}·{R}',
          variables: ['sigmab', 'k', 'R'],
          solveFor: {
            sigmab: { steps: [], compute: (V) => V.k * V.R },
            k: { steps: [['{k} = {sigmab} / {R}', 'Divide both sides by R']], compute: (V) => V.sigmab / V.R },
            R: { steps: [['{R} = {sigmab} / {k}', 'Divide both sides by k']], compute: (V) => positiveDistance(V.sigmab / V.k, 'σ_b and k need the same sign, since R is a distance.') },
          },
        },
        {
          name: 'the field inside a sphere with P = kr',
          form: '{E} = −{k}·{r} / {eps0}',
          variables: ['E', 'k', 'r'],
          note: (target) => (target === 'E' ? 'This holds inside (r < R). Outside, the bound charges cancel, so E = 0 there.' : null),
          solveFor: {
            E: { steps: [], compute: (V) => (-V.k * V.r) / EPSILON_0 },
            k: { steps: [['{k} = −{eps0}·{E} / {r}', 'Multiply both sides by −ε₀, then divide by r']], compute: (V) => (-EPSILON_0 * V.E) / V.r },
            r: { steps: [['{r} = −{eps0}·{E} / {k}', 'Multiply both sides by −ε₀, then divide by k']], compute: (V) => positiveDistance((-EPSILON_0 * V.E) / V.k, 'E and k need opposite signs inside: the field points inward when P points outward.') },
          },
        },
      ],
      examples: [
        {
          title: 'Bound charge inside',
          text: 'A sphere of radius 10 cm has polarization P = k·r pointing outward, with k = 5 µC/m³. What is the bound charge per volume inside?',
          values: { k: ['5', 'µC/m³'] },
          asks: 'rhob',
          answerUnit: 'µC/m³',
        },
        {
          title: 'Bound charge on the surface',
          text: 'Same sphere (R = 10 cm, k = 5 µC/m³). What is the bound charge per area on its surface?',
          values: { k: ['5', 'µC/m³'], R: ['10', 'cm'] },
          asks: 'sigmab',
          answerUnit: 'µC/m²',
        },
        {
          title: 'Field inside',
          text: 'Same sphere (k = 5 µC/m³). What is the field 4 cm from the center?',
          values: { k: ['5', 'µC/m³'], r: ['4', 'cm'] },
          asks: 'E',
          answerUnit: 'N/C',
        },
      ],
    }),
    polarizationCase({
      id: 'polarization-linear',
      shape: 'linear',
      region: null,
      title: 'Polarization: a linear dielectric',
      related: {
        text: 'Want the capacitance or stored energy with the dielectric in? Capacitors & dielectrics works those out.',
        link: { label: 'Capacitors & dielectrics', tabId: 'capacitors', caseId: 'capacitors-one' },
      },
      variables: {
        E: variable('<i>E</i>', 'Field in the dielectric', 'efield'),
        P: variable('<i>P</i>', 'Polarization', 'surfaceCharge'),
        D: variable('<i>D</i>', 'Displacement field', 'surfaceCharge'),
        chi: variable('<i>χ</i><sub>e</sub>', 'Electric susceptibility', 'ratio'),
        er: variable('<i>ε</i><sub>r</sub>', 'Dielectric constant (relative permittivity)', 'ratio'),
        sigmaf: variable('<i>σ</i><sub>f</sub>', 'Free charge per area on a capacitor plate', 'surfaceCharge'),
        sigmab: variable('<i>σ</i><sub>b</sub>', 'Bound charge per area on the dielectric next to that plate', 'surfaceCharge'),
      },
      setup: {
        heading: 'Dielectric setup',
        surfaceLabel: 'Material',
        sketch: 'dielectric-slab',
        surface: 'a linear dielectric, where P is proportional to E. For a capacitor, it fills the space between plates carrying free charge ±σ_f.',
        symmetry: 'D only “sees” free charge, so Gauss’s law for D gives it straight from σ_f. The bound charge on the dielectric’s faces partly cancels the free charge, which weakens E.',
        steps: [
          ['{P} = {eps0}·{chi}·{E}', 'In a linear dielectric, the polarization is proportional to the field'],
          ['{D} = {eps0}·{E} + {P} = {eps0}·(1 + {chi})·{E} = {eps0}·{er}·{E}', 'D adds ε₀E and P; εᵣ = 1 + χₑ'],
          ['∮ <b><i>D</i></b>·d<b><i>A</i></b> = <i>Q</i><sub>free</sub> → {D} = {sigmaf}', 'Gauss’s law for D, with a box around one plate'],
          ['{E} = {sigmaf} / ({eps0}·{er})', 'The field is εᵣ times weaker than without the dielectric'],
          ['{sigmab} = −{P} = −{sigmaf}·(1 − 1/{er})', 'P ends on the dielectric’s face next to the plate, leaving bound charge of the opposite sign to the plate’s'],
        ],
      },
      equations: [
        {
          name: 'the polarization of a linear dielectric',
          form: '{P} = {eps0}·{chi}·{E}',
          variables: ['P', 'chi', 'E'],
          solveFor: {
            P: { steps: [], compute: (V) => EPSILON_0 * V.chi * V.E },
            E: { steps: [['{E} = {P} / ({eps0}·{chi})', 'Divide both sides by ε₀χₑ']], compute: (V) => V.P / (EPSILON_0 * V.chi) },
            chi: { steps: [['{chi} = {P} / ({eps0}·{E})', 'Divide both sides by ε₀E']], compute: (V) => V.P / (EPSILON_0 * V.E) },
          },
        },
        {
          name: 'the dielectric constant from the susceptibility',
          form: '{er} = 1 + {chi}',
          variables: ['er', 'chi'],
          solveFor: {
            er: { steps: [], compute: (V) => 1 + V.chi },
            chi: { steps: [['{chi} = {er} − 1', 'Subtract 1 from both sides']], compute: (V) => V.er - 1 },
          },
        },
        {
          name: 'the displacement field in a linear dielectric',
          form: '{D} = {eps0}·{er}·{E}',
          variables: ['D', 'er', 'E'],
          solveFor: {
            D: { steps: [], compute: (V) => EPSILON_0 * V.er * V.E },
            E: { steps: [['{E} = {D} / ({eps0}·{er})', 'Divide both sides by ε₀εᵣ']], compute: (V) => V.D / (EPSILON_0 * V.er) },
            er: { steps: [['{er} = {D} / ({eps0}·{E})', 'Divide both sides by ε₀E']], compute: (V) => V.D / (EPSILON_0 * V.E) },
          },
        },
        {
          name: 'D from the free charge on a plate',
          form: '{D} = {sigmaf}',
          variables: ['D', 'sigmaf'],
          note: (target) => (target === 'D' ? 'D depends only on the free charge, not on the dielectric.' : null),
          solveFor: {
            D: { steps: [], compute: (V) => V.sigmaf },
            sigmaf: { steps: [], compute: (V) => V.D },
          },
        },
        {
          name: 'the field in a filled capacitor',
          form: '{E} = {sigmaf} / ({eps0}·{er})',
          variables: ['E', 'sigmaf', 'er'],
          solveFor: {
            E: { steps: [], compute: (V) => V.sigmaf / (EPSILON_0 * V.er) },
            sigmaf: { steps: [['{sigmaf} = {eps0}·{er}·{E}', 'Multiply both sides by ε₀εᵣ']], compute: (V) => EPSILON_0 * V.er * V.E },
            er: { steps: [['{er} = {sigmaf} / ({eps0}·{E})', 'Divide both sides by ε₀E']], compute: (V) => V.sigmaf / (EPSILON_0 * V.E) },
          },
        },
        {
          name: 'the bound charge next to a capacitor plate',
          form: '{sigmab} = −{sigmaf}·(1 − 1/{er})',
          variables: ['sigmab', 'sigmaf', 'er'],
          note: (target) => (target === 'sigmab' ? 'Opposite in sign to the plate’s free charge and smaller in size, so the total charge at the plate, σ_f + σ_b = σ_f / εᵣ, is what sets E.' : null),
          solveFor: {
            sigmab: { steps: [], compute: (V) => -V.sigmaf * (1 - 1 / V.er) },
            sigmaf: {
              steps: [['{sigmaf} = −{sigmab} / (1 − 1/{er})', 'Divide both sides by −(1 − 1/εᵣ)']],
              compute: (V) => {
                if (V.er === 1) throw new Error('With εᵣ = 1 (no dielectric) there is no bound charge, so the free charge can’t be found from it.');
                return -V.sigmab / (1 - 1 / V.er);
              },
            },
          },
        },
      ],
      examples: [
        {
          title: 'Field in a filled capacitor',
          text: 'A capacitor’s plates carry 3 µC/m² of free charge, with a dielectric of εᵣ = 4 between them. What is the field in the dielectric?',
          values: { sigmaf: ['3', 'µC/m²'], er: ['4', NO_UNIT] },
          asks: 'E',
          answerUnit: 'N/C',
        },
        {
          title: 'Bound charge at the plate',
          text: 'Same capacitor (3 µC/m² free, εᵣ = 4). What bound charge per area sits on the dielectric next to the positive plate?',
          values: { sigmaf: ['3', 'µC/m²'], er: ['4', NO_UNIT] },
          asks: 'sigmab',
          answerUnit: 'µC/m²',
        },
        {
          title: 'P from the susceptibility',
          text: 'A field of 10⁵ N/C is applied to a material with χₑ = 2. What is its polarization?',
          values: { E: ['1e5', 'N/C'], chi: ['2', NO_UNIT] },
          asks: 'P',
          answerUnit: 'µC/m²',
        },
        {
          title: 'D in the material',
          text: 'Same material (χₑ = 2) in a 10⁵ N/C field. What is D?',
          values: { E: ['1e5', 'N/C'], chi: ['2', NO_UNIT] },
          asks: 'D',
          answerUnit: 'µC/m²',
        },
      ],
    }),
  ],
};

export const TOPICS = [electricFieldsTab, electricPotential, capacitorsTab, circuits, gaussLaw, chargeIntegrals, imagesTab, dipolesTab, polarizationTab, magneticForce, ampereLaw, biotSavart, faradayLaw, emWaves];
