// Reading typed numbers, formatting results, and converting units to and from SI.

const SUPERSCRIPTS = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
export const toSuperscript = (n) => String(n).split('').map((c) => SUPERSCRIPTS[c] ?? c).join('');
const FROM_SUPERSCRIPT = { ...Object.fromEntries(Object.entries(SUPERSCRIPTS).map(([plain, sup]) => [sup, plain])), '⁺': '+' };

// Rewrites an exponent written in superscripts, the way answers are shown (3×10⁻⁶), as 3×10^-6,
// so a student can type or paste a number back in exactly as the app displayed it.
const plainExponent = (text) =>
  text.replace(/([×xX*]\s*10)([⁻⁺]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+)/, (_, base, power) => `${base}^${[...power].map((c) => FROM_SUPERSCRIPT[c]).join('')}`);

// The unit shown for quantities like a dielectric constant, which have none.
export const NO_UNIT = 'no unit';

// Each category lists [unit, how many SI units one of it is]. The first unit is the default
// for new input boxes; the SI unit is the one worth exactly 1.
export const UNITS = {
  force: [['N', 1], ['kN', 1e3], ['mN', 1e-3], ['µN', 1e-6], ['lbf', 4.4482216]],
  charge: [['C', 1], ['mC', 1e-3], ['µC', 1e-6], ['nC', 1e-9], ['pC', 1e-12], ['e', 1.602176634e-19]],
  length: [['m', 1], ['cm', 1e-2], ['mm', 1e-3], ['km', 1e3], ['in', 0.0254], ['ft', 0.3048]],
  efield: [['N/C', 1], ['V/m', 1], ['kN/C', 1e3], ['kV/m', 1e3], ['MN/C', 1e6]],
  speed: [['m/s', 1], ['km/s', 1e3], ['km/h', 1 / 3.6], ['mph', 0.44704]],
  bfield: [['T', 1], ['mT', 1e-3], ['µT', 1e-6], ['G', 1e-4]],
  flux: [['Wb', 1], ['mWb', 1e-3], ['µWb', 1e-6]],
  current: [['A', 1], ['mA', 1e-3], ['µA', 1e-6]],
  angle: [['°', Math.PI / 180], ['rad', 1]],
  count: [['turns', 1]],
  turnDensity: [['turns/m', 1], ['turns/cm', 100]],
  resistance: [['Ω', 1], ['mΩ', 1e-3], ['kΩ', 1e3], ['MΩ', 1e6]],
  resistivity: [['Ω·m', 1], ['Ω·cm', 1e-2], ['µΩ·cm', 1e-8]],
  power: [['W', 1], ['mW', 1e-3], ['kW', 1e3]],
  time: [['s', 1], ['ms', 1e-3], ['min', 60], ['h', 3600]],
  electrons: [['electrons', 1]],
  capacitance: [['F', 1], ['mF', 1e-3], ['µF', 1e-6], ['nF', 1e-9], ['pF', 1e-12]],
  inductance: [['H', 1], ['mH', 1e-3], ['µH', 1e-6]],
  frequency: [['Hz', 1], ['kHz', 1e3], ['MHz', 1e6], ['GHz', 1e9]],
  wavelength: [['m', 1], ['nm', 1e-9], ['µm', 1e-6], ['mm', 1e-3], ['cm', 1e-2], ['km', 1e3]],
  intensity: [['W/m²', 1], ['mW/m²', 1e-3], ['kW/m²', 1e3], ['W/cm²', 1e4]],
  pressure: [['Pa', 1], ['mPa', 1e-3], ['µPa', 1e-6], ['nPa', 1e-9]],
  voltage: [['V', 1], ['mV', 1e-3], ['kV', 1e3]],
  energy: [['J', 1], ['mJ', 1e-3], ['µJ', 1e-6], ['nJ', 1e-9], ['kJ', 1e3], ['eV', 1.602176634e-19]],
  area: [['m²', 1], ['cm²', 1e-4], ['mm²', 1e-6]],
  ratio: [[NO_UNIT, 1]],
  mass: [['kg', 1], ['g', 1e-3], ['mₑ', 9.1093837e-31], ['mₚ', 1.67262192e-27]],
  linearCharge: [['C/m', 1], ['µC/m', 1e-6], ['nC/m', 1e-9], ['pC/m', 1e-12]],
  volumeCharge: [['C/m³', 1], ['µC/m³', 1e-6], ['nC/m³', 1e-9]],
  // For ρ = k·rⁿ, k's unit depends on n; with lengths in meters it is always C/m³⁺ⁿ.
  densityCoefficient: [['C/m³⁺ⁿ', 1], ['µC/m³⁺ⁿ', 1e-6], ['nC/m³⁺ⁿ', 1e-9]],
  surfaceCharge: [['C/m²', 1], ['µC/m²', 1e-6], ['nC/m²', 1e-9], ['µC/cm²', 1e-2]],
  // The debye (D) is the usual unit for molecules: 1 D = 3.336×10⁻³⁰ C·m.
  dipoleMoment: [['C·m', 1], ['nC·m', 1e-9], ['pC·m', 1e-12], ['D', 3.33564e-30]],
  torque: [['N·m', 1], ['mN·m', 1e-3], ['µN·m', 1e-6], ['nN·m', 1e-9]],
};

export const defaultUnit = (category) => UNITS[category][0][0];
export const siUnit = (category) => UNITS[category].find(([, factor]) => factor === 1)[0];

function unitFactor(category, unit) {
  const entry = UNITS[category].find(([name]) => name === unit);
  if (!entry) throw new Error(`Unknown unit ${unit} for ${category}`);
  return entry[1];
}

export const toSI = (value, category, unit) => value * unitFactor(category, unit);
export const fromSI = (value, category, unit) => value / unitFactor(category, unit);

// Numbers past about 10^±308 can't be stored, and would silently become infinity or 0.
const OUT_OF_RANGE = 'That power of ten is outside what the app can work with (10^-308 to 10^308). Check the power of ten for a typo.';

// Returns null for a blank box, { value } for a number, or { error } explaining the problem.
function readNumber(text) {
  let s = plainExponent(String(text ?? '').trim()).replace(/,/g, '').replace(/\s+/g, '').replace(/[−–]/g, '-');
  if (s === '') return null;
  s = s.replace(/(?:×|x|X|\*)10\^?\(?([+-]?\d+)\)?$/, 'e$1');
  if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s)) return { error: 'unreadable' };
  const value = Number(s);
  const underflowed = value === 0 && /[1-9]/.test(s.split(/e/i)[0]);
  return Number.isFinite(value) && !underflowed ? { value } : { error: OUT_OF_RANGE };
}

// Returns null for a blank box, NaN for text that is not a usable number.
// Accepts 12.5, -3, 2e6, 2×10^6, 2x10^-6, 2*10^(−6) and 2×10⁻⁶.
export function parseNumber(text) {
  const read = readNumber(text);
  return read === null ? null : (read.value ?? NaN);
}

// What each kind of quantity is called, for messages like "kg isn't a length unit".
const CATEGORY_NAMES = {
  force: 'force',
  charge: 'charge',
  length: 'length',
  efield: 'electric field',
  speed: 'speed',
  bfield: 'magnetic field',
  flux: 'magnetic flux',
  current: 'current',
  angle: 'angle',
  count: 'number of turns',
  turnDensity: 'turns per length',
  resistance: 'resistance',
  resistivity: 'resistivity',
  power: 'power',
  time: 'time',
  electrons: 'number of electrons',
  capacitance: 'capacitance',
  inductance: 'inductance',
  frequency: 'frequency',
  wavelength: 'wavelength',
  intensity: 'intensity',
  pressure: 'pressure',
  voltage: 'voltage',
  energy: 'energy',
  area: 'area',
  mass: 'mass',
  linearCharge: 'charge per length',
  volumeCharge: 'charge per volume',
  densityCoefficient: 'density coefficient',
  surfaceCharge: 'charge per area',
  dipoleMoment: 'dipole moment',
  torque: 'torque',
};

// Common ways of typing a unit without special symbols, rewritten to how the app spells it.
function standardUnitSpelling(text) {
  return text
    .replace(/μ/g, 'µ') // Greek mu typed on some keyboards → micro sign
    .replace(/^u(?=[A-Za-zΩ])/, 'µ') // uC → µC
    .replace(/ohms?\b/gi, 'Ω')
    .replace(/^(deg|degrees?)$/i, '°')
    .replace(/\^?2\b/g, '²')
    .replace(/\^?3\b/g, '³')
    .replace(/\*/g, '·');
}

// Finds `typed` among a category's units: exactly, then after standard spellings, then ignoring
// letter case when that leaves only one match (so "kv" is kV, but "mf" stays ambiguous).
function matchUnit(typed, category) {
  const names = UNITS[category].map(([name]) => name);
  for (const candidate of [typed, standardUnitSpelling(typed)]) {
    if (names.includes(candidate)) return candidate;
    const sameLetters = names.filter((name) => name.toLowerCase() === candidate.toLowerCase());
    if (sameLetters.length === 1) return sameLetters[0];
  }
  return null;
}

// Reads what someone typed in a value box, with or without a unit: "20", "20 cm", "3 uC", "2e6 N/C".
// Returns null for a blank box, or { number, unit, numberText } where unit is null if none was typed,
// or { error } explaining what can't be read.
export function parseQuantity(text, category) {
  const trimmed = plainExponent(String(text ?? '').trim());
  if (trimmed === '') return null;
  const match = trimmed.match(/^([+\-−–]?(?:\d+\.?\d*|\.\d+)(?:[eE][+\-−]?\d+)?(?:\s*[×xX*]\s*10\^?\(?[+\-−]?\d+\)?)?)\s*(.*)$/);
  const read = match ? readNumber(match[1]) : { error: 'unreadable' };
  if (read.error === OUT_OF_RANGE) return { error: OUT_OF_RANGE };
  if (read.error) return { error: 'Can’t read a number here. Type something like 12.5, -3, 2e6 or 2×10^6.' };
  const number = read.value;
  const typedUnit = match[2].trim();
  if (!typedUnit) return { number, unit: null, numberText: match[1] };

  const unit = matchUnit(typedUnit, category);
  if (unit) return { number, unit, numberText: match[1] };
  const choices = UNITS[category].map(([name]) => name).join(', ');
  const otherCategory = Object.keys(UNITS).find((other) => other !== category && matchUnit(typedUnit, other));
  const kind = CATEGORY_NAMES[category] ?? 'this quantity';
  return {
    error: otherCategory
      ? `${typedUnit} is a unit of ${CATEGORY_NAMES[otherCategory]}, not ${kind}. Use one of: ${choices}.`
      : `“${typedUnit}” isn’t a unit the app knows for ${kind}. Use one of: ${choices}.`,
  };
}

// Four significant figures, with scientific notation for very large or small values.
export function formatNumber(x) {
  if (!Number.isFinite(x)) return String(x);
  if (x === 0) return '0';
  const size = Math.abs(x);
  let text;
  if (size >= 1e5 || size < 1e-3) {
    let exponent = Math.floor(Math.log10(size));
    let mantissa = parseFloat((x / 10 ** exponent).toPrecision(4));
    if (Math.abs(mantissa) >= 10) {
      mantissa = parseFloat((mantissa / 10).toPrecision(4));
      exponent += 1;
    }
    text = `${mantissa}×10${toSuperscript(exponent)}`;
  } else {
    text = String(parseFloat(x.toPrecision(4)));
  }
  return text.replace('-', '−');
}

// A number with its unit, leaving off the unit for unitless quantities.
export const withUnit = (x, unit) => (unit === NO_UNIT ? formatNumber(x) : `${formatNumber(x)} ${unit}`);

// A plain number for putting back into an input box.
export const formatPlain = (x) => String(parseFloat(x.toPrecision(6)));

// The metric unit that reads best for an SI value, as [unit, factor]: the largest prefix the value
// is at least one of, like µC for 7.2×10⁻⁶ C.
export function bestUnit(value, category) {
  const metric = UNITS[category].filter(([, factor]) => Number.isInteger(Math.log10(factor)));
  return metric.filter(([, f]) => Math.abs(value) >= f).sort((a, b) => b[1] - a[1])[0] ?? metric.sort((a, b) => a[1] - b[1])[0];
}

// An SI value with the metric prefix that reads best, like 7.2 µC instead of 7.2×10⁻⁶ C.
export function readable(value, category) {
  const [unit, factor] = bestUnit(value, category);
  return `${formatNumber(value / factor)} ${unit}`;
}
