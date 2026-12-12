// The "Unit conversions" view on the Formulas page: metric prefixes and how to convert with them.

import { formatNumber, toSuperscript } from './units.js';

export const METRIC_PREFIXES = [
  { name: 'giga', symbol: 'G', factor: 1e9 },
  { name: 'mega', symbol: 'M', factor: 1e6 },
  { name: 'kilo', symbol: 'k', factor: 1e3 },
  { name: 'centi', symbol: 'c', factor: 1e-2 },
  { name: 'milli', symbol: 'm', factor: 1e-3 },
  { name: 'micro', symbol: 'µ', factor: 1e-6 },
  { name: 'nano', symbol: 'n', factor: 1e-9 },
  { name: 'pico', symbol: 'p', factor: 1e-12 },
];

// A value with a prefix, in the base unit: 20 with "c" (as in 20 cm) is 0.2 (m).
export const toBaseUnit = (value, prefixSymbol) =>
  value * METRIC_PREFIXES.find((prefix) => prefix.symbol === prefixSymbol).factor;

const EXAMPLES = [
  { value: 20, prefix: 'c', base: 'm' },
  { value: 3, prefix: 'µ', base: 'C' },
  { value: 2.5, prefix: 'k', base: 'Ω' },
  { value: 60, prefix: 'm', base: 'T' },
  { value: 1.2, prefix: 'M', base: 'V' },
];

// A prefix's factor written as a power of ten, like 10³ or 10⁻², which is how it's usually taught.
const powerOfTen = (factor) => `10${toSuperscript(Math.round(Math.log10(factor)))}`;

export function conversionsHtml() {
  const rows = METRIC_PREFIXES.map(
    ({ name, symbol, factor }) => `<tr><td>${name}</td><td>${symbol}</td><td>${powerOfTen(factor)}</td><td>1 ${symbol}m = ${formatNumber(factor)} m</td></tr>`,
  ).join('');
  const examples = EXAMPLES.map(
    ({ value, prefix, base }) => `<li>${value} ${prefix}${base} = ${value} × ${powerOfTen(METRIC_PREFIXES.find((p) => p.symbol === prefix).factor)} ${base} = <b>${formatNumber(toBaseUnit(value, prefix))} ${base}</b></li>`,
  ).join('');

  return `<section class="card sheet-group">
      <h3>Metric prefixes</h3>
      <div class="table-wrap"><table class="prefix-table">
        <thead><tr><th>Prefix</th><th>Symbol</th><th>Multiply by</th><th>Example</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>
    </section>
    <section class="card sheet-group">
      <h3>How to convert</h3>
      <ol class="conversion-steps">
        <li><b>To the base unit</b> (m, C, V…): multiply by the prefix’s power of ten. 20 cm = 20 × 10⁻² m = 0.2 m.</li>
        <li><b>From the base unit</b>: divide by it instead. 0.005 A = 0.005 ÷ 10⁻³ mA = 5 mA.</li>
        <li><b>Between two prefixes</b>: go through the base unit. 3 km = 3000 m = 300,000 cm.</li>
      </ol>
      <ul class="conversion-examples">${examples}</ul>
    </section>
    <section class="card sheet-group">
      <h3>Watch out: squared and cubed units</h3>
      <p class="sheet-when">The prefix gets squared or cubed too. 1 cm² = (10⁻² m)² = 10⁻⁴ m², not 10⁻² m². And 1 cm³ = 10⁻⁶ m³. This is a common source of answers that are off by a power of 10.</p>
    </section>`;
}
