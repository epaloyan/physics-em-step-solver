// Significant figures: how many each typed value has, and the answer rounded to the fewest. The
// app still shows four digits; this adds one line under the answer saying how to round it, since
// a final answer should have no more significant figures than the least precise value given.
//
// Counting rules:
//   - leading zeros never count (0.050 has 2)
//   - with a decimal point, every digit after the leading zeros counts (2.0 has 2, 1.50 has 3)
//   - trailing zeros in a whole number count too ("20 cm" has 2). Strictly, they're ambiguous, but
//     reading them as 1 would round most textbook problems to a single figure
//   - only the part before ×10ⁿ or e counts (3.0e6 has 2)
// Exact numbers don't limit the answer: turns and electrons (counted), a length of 0 (a position),
// a whole number of e (−1 e), whole unitless numbers (a power n, κ = 1), and angles of 0°, 90°,
// 180°… (geometry, not measured).

import { bestUnit, formatNumber, NO_UNIT, toSuperscript } from './units.js';

// Above this many figures nothing changes, since answers already show four.
const SHOWN_FIGURES = 4;

// The significant figures in a typed number like "2.0", "0.050", "3e6" or "2.5×10^-6", or null
// when it isn't a number.
export function countSigFigs(numberText) {
  const mantissa = String(numberText).trim().replace(/^[+\-−–]/, '').split(/\s*[eE×xX*]/)[0];
  if (!/^(\d+\.?\d*|\.\d+)$/.test(mantissa)) return null;
  const digits = mantissa.replace('.', '').replace(/^0+/, '');
  // All zeros, like "0" or "0.00": as many figures as the zeros after the point show, at least 1.
  if (digits === '') return Math.max(1, (mantissa.split('.')[1] ?? '').length);
  return digits.length;
}

// Whether a value is exact (counted or defined) rather than measured, so it doesn't limit rounding.
export function isExact(category, unit, number) {
  if (category === 'count' || category === 'electrons') return true;
  // A length of 0 is where something was put (P beside a rod's end, s = 0), not a measurement.
  if (category === 'length' && number === 0) return true;
  if (category === 'ratio' || unit === NO_UNIT) return Number.isInteger(number);
  if (category === 'charge' && unit === 'e') return Number.isInteger(number);
  if (category === 'angle') {
    const degrees = unit === 'rad' ? (number * 180) / Math.PI : number;
    return Math.abs(degrees / 90 - Math.round(degrees / 90)) < 1e-9;
  }
  return false;
}

// The given with the fewest significant figures, from [{ text, number, category, unit, shown }]
// where `text` is the number as typed and `shown` is how to name it ("2.0 cm"). Returns
// { figures, shown } or null when every given is exact or unreadable.
export function fewestSigFigs(givens) {
  let fewest = null;
  for (const { text, number, category, unit, shown } of givens) {
    if (isExact(category, unit, number)) continue;
    const figures = countSigFigs(text);
    if (figures !== null && (!fewest || figures < fewest.figures)) fewest = { figures, shown };
  }
  return fewest;
}

// A number to `figures` significant figures, keeping trailing zeros that count ("2.0", "1.80×10⁴").
export function formatSigFigs(x, figures) {
  if (!Number.isFinite(x) || x === 0) return formatNumber(x);
  const size = Math.abs(x);
  let text;
  // Scientific notation for very large or small values, and whenever rounding would leave zeros
  // before the decimal point (4×10⁴, not 40000, which looks like five figures).
  // (Measured after rounding, since 99.7 to 2 figures rounds up to 100.)
  const wholeDigits = Math.floor(Math.log10(Math.abs(Number(x.toPrecision(figures))))) + 1;
  if (size >= 1e5 || size < 1e-3 || wholeDigits > figures) {
    let exponent = Math.floor(Math.log10(size));
    let mantissa = (x / 10 ** exponent).toPrecision(figures);
    if (Math.abs(Number(mantissa)) >= 10) {
      exponent += 1;
      mantissa = (x / 10 ** exponent).toPrecision(figures);
    }
    text = `${mantissa}×10${toSuperscript(exponent)}`;
  } else {
    text = x.toPrecision(figures);
  }
  return text.replace('-', '−');
}

const figureWords = (figures) => `${figures} significant figure${figures === 1 ? '' : 's'}`;

// The line under a single answer: "To 2 significant figures (the fewest in your values, 2.0 cm):
// 1.8×10⁴ N/C". `value` is in `unit`. Empty when rounding wouldn't change what's shown.
export function sigFigLine(fewest, value, unit) {
  if (!fewest || fewest.figures >= SHOWN_FIGURES) return '';
  const rounded = formatSigFigs(value, fewest.figures);
  if (rounded === formatNumber(value)) return ''; // already shown that way, like 0.002 T to 1 figure
  return `<p class="answer-note sig-figs">To ${figureWords(fewest.figures)} (the fewest in your values, ${fewest.shown}): <b>${unit === NO_UNIT ? rounded : `${rounded} ${unit}`}</b></p>`;
}

// The same line for an answer shown in its most readable unit (like 2.4 mA), from its SI value.
export function sigFigLineReadable(fewest, value, category) {
  const [unit, factor] = bestUnit(value, category);
  return sigFigLine(fewest, value / factor, unit);
}

// The line under a table of answers, where one rounded value wouldn't fit.
export function sigFigTableLine(fewest) {
  if (!fewest || fewest.figures >= SHOWN_FIGURES) return '';
  return `<p class="answer-note sig-figs">Round each to ${figureWords(fewest.figures)}, the fewest in your values (${fewest.shown}).</p>`;
}
