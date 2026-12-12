// Finds the givens in a sample problem's words, for the "Highlight givens" button: where each
// value is written (a number and its unit, like "20 cm"), which sentence asks the question, and
// which values are never written as numbers ("a proton" means q = +1 e), so they can be listed.

import { NO_UNIT } from './units.js';

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const MINUS = '[+−-]?'; // sample problems write minus signs as "−"

// Every place `pattern` matches in `text`, as [start, end].
function findAll(text, pattern) {
  return [...text.matchAll(new RegExp(pattern, 'gu'))].map((match) => [match.index, match.index + match[0].length]);
}

// Where one value is written: the number with its unit, or, when the unit isn't next to it, the
// number alone if it appears just once (so a stray "2" elsewhere isn't mistaken for it).
function locate(text, [raw, unit]) {
  // A value stored as 2e6 may be written 2×10^6 or 2×10⁶.
  const digits = raw.replace(/^[+-]/, '');
  const [, mantissa, exponent] = digits.match(/^([\d.]+)e([+-]?\d+)$/) ?? [];
  const superscript = exponent && [...exponent.replace('+', '')].map((c) => '⁻⁰¹²³⁴⁵⁶⁷⁸⁹'['-0123456789'.indexOf(c)]).join('');
  const written = exponent
    ? `(?:${escapeRegex(digits)}|${escapeRegex(mantissa)}\\s*[×x]\\s*10(?:\\^${escapeRegex(exponent.replace('+', ''))}|${superscript}))`
    : escapeRegex(digits);
  const number = `(?<![\\p{L}\\p{N}.])${MINUS}${written}`;
  const end = '(?![\\p{L}\\p{N}])';
  if (unit !== NO_UNIT) {
    const [withUnit] = findAll(text, `${number}\\s*${escapeRegex(unit)}${end}`);
    if (withUnit) return withUnit;
  }
  const alone = findAll(text, `${number}(?![\\p{N}.])`);
  return alone.length === 1 ? alone[0] : null;
}

// The sentence that asks: the last one ending in "?", or the last sentence if none does.
function findQuestion(text) {
  const trimmed = text.trimEnd();
  const questionEnd = trimmed.lastIndexOf('?');
  const end = questionEnd === -1 ? trimmed.length : questionEnd + 1;
  const breaks = findAll(trimmed.slice(0, end - 1), '[.!?]\\s+').map(([, after]) => after);
  return { start: breaks.at(-1) ?? 0, end };
}

// Returns { givens: [{ start, end, keys }], question: { start, end }, hidden: [keys] }. Two values
// written as one phrase ("Two +4 µC charges" gives Q and q) share one given with both keys.
export function findGivens({ text, values }) {
  const byRange = new Map();
  const hidden = [];
  for (const [key, value] of Object.entries(values)) {
    const range = locate(text, value);
    if (!range) {
      hidden.push(key);
      continue;
    }
    const id = range.join(':');
    if (!byRange.has(id)) byRange.set(id, { start: range[0], end: range[1], keys: [] });
    byRange.get(id).keys.push(key);
  }
  const givens = [...byRange.values()].sort((a, b) => a.start - b.start);
  return { givens, question: findQuestion(text), hidden };
}
