// A small graph for RC and RL answers: a charge, voltage or current against time, with each time
// constant marked, the 63% (or 37%) point at one τ, and a dot at the problem's own t.

import { readable } from './units.js';

// Drawing area inside the 320 × 190 picture.
const LEFT = 52;
const RIGHT = 306;
const TOP = 22;
const BOTTOM = 150;
const MOST_TICKS = 6;

// Each situation's curves, keyed by variable, in the order to fall back on. A curve has a title,
// a category for units, its symbol (HTML, and SVG for the axis), `start(values)` (the value it
// heads toward when `rising`, or starts from otherwise) and `startName` for that value.
const charge = (start, startName, rising) => ({ title: 'Charge', category: 'charge', symbol: '<i>q</i>', axis: 'q', start, startName, rising });
const voltage = (letter, title, start, startName, rising) => ({
  title,
  category: 'voltage',
  symbol: `<i>V</i><sub>${letter}</sub>`,
  axis: `V<tspan class="sub" dy="3">${letter}</tspan>`,
  start,
  startName,
  rising,
});
const current = (start, startName, rising) => ({ title: 'Current', category: 'current', symbol: '<i>I</i>', axis: 'I', start, startName, rising });

export const CURVES = {
  rcCharging: {
    VC: voltage('C', 'Capacitor voltage', (v) => v.emf, 'ε', true),
    q: charge((v) => v.C * v.emf, 'Cε', true),
    I: current((v) => v.emf / v.R, 'ε/R', false),
  },
  rcDischarging: {
    VC: voltage('C', 'Capacitor voltage', (v) => v.V0, 'V₀', false),
    q: charge((v) => v.C * v.V0, 'CV₀', false),
    I: current((v) => v.V0 / v.R, 'V₀/R', false),
  },
  rlRising: {
    I: current((v) => v.emf / v.R, 'ε/R', true),
    VL: voltage('L', 'Inductor voltage', (v) => v.emf, 'ε', false),
  },
  rlDecaying: {
    I: current((v) => v.I0, 'I₀', false),
    VL: voltage('L', 'Inductor voltage', (v) => v.I0 * v.R, 'I₀R', false),
  },
};

// Which curve to draw: the one asked for, else one the problem gives (so finding t from V_C draws
// V_C), else the situation's first.
export function graphedQuantity(curves, values, target) {
  if (target in curves) return target;
  return Object.keys(curves).find((key) => key in values) ?? Object.keys(curves)[0];
}

// Returns the graph's HTML, or '' when the values don't pin down a curve (like no battery voltage).
// `curves` is one of CURVES; `values` are SI values, including what the solution found.
export function circuitGraphHtml(curves, values, target) {
  const quantity = curves[graphedQuantity(curves, values, target)];
  const start = quantity.start(values);
  const { rising, startName } = quantity;
  const { tau, t } = values;
  if (!(start > 0) || !(tau > 0)) return '';

  const valueAt = (time) => (rising ? start * (1 - Math.exp(-time / tau)) : start * Math.exp(-time / tau));
  const hasTime = t >= 0 && Number.isFinite(t);
  const end = Math.max(5 * tau, hasTime ? 1.1 * t : 0);
  const x = (time) => LEFT + ((RIGHT - LEFT) * time) / end;
  const y = (value) => BOTTOM - ((BOTTOM - TOP) * value) / start;
  const point = (time) => `${x(time).toFixed(1)},${y(valueAt(time)).toFixed(1)}`;

  const curve = Array.from({ length: 81 }, (_, i) => point((end * i) / 80)).join(' ');
  // A tick for each τ, or for every second or fifth one when t is many τ out.
  const step = [1, 2, 5, 10, 20, 50].find((every) => end / tau / every <= MOST_TICKS) ?? 100;
  const ticks = [];
  for (let k = step; k * tau <= end; k += step) {
    ticks.push(`<line class="tick" x1="${x(k * tau)}" x2="${x(k * tau)}" y1="${BOTTOM}" y2="${BOTTOM + 4}"/>
      <text x="${x(k * tau)}" y="${BOTTOM + 16}" text-anchor="middle">${k === 1 ? '' : k}τ</text>`);
  }

  const atTau = rising ? '63%' : '37%';
  // The 63% / 37% label would sit on the dot for t when the two are close; the caption still says it.
  const crowded = hasTime && Math.abs(x(t) - x(tau)) < 45;
  const tauDot = `<circle class="tau-dot" cx="${x(tau)}" cy="${y(valueAt(tau))}" r="3.5"/>
    ${crowded ? '' : `<text x="${x(tau) + 7}" y="${y(valueAt(tau)) + (rising ? 12 : -7)}">${atTau}</text>`}`;
  let timeDot = '';
  let atTime = '';
  if (hasTime) {
    const value = valueAt(t);
    const labelLeft = x(t) > (LEFT + RIGHT) / 2;
    timeDot = `<line class="guide" x1="${x(t)}" x2="${x(t)}" y1="${BOTTOM}" y2="${y(value)}"/>
      <circle class="time-dot" cx="${x(t)}" cy="${y(value)}" r="4.5"/>
      <text class="time-label" x="${x(t) + (labelLeft ? -8 : 8)}" y="${y(value) + (rising ? 16 : -9)}" text-anchor="${labelLeft ? 'end' : 'start'}">${readable(value, quantity.category)}</text>`;
    atTime = ` At <i>t</i> = ${readable(t, 'time')} it’s ${Math.round((100 * value) / start)}% of ${startName}.`;
  }

  const description = rising
    ? `${quantity.symbol} rises toward ${startName} = ${readable(start, quantity.category)}, and is 63% of the way there after one time constant, τ = ${readable(tau, 'time')}.`
    : `${quantity.symbol} falls from ${startName} = ${readable(start, quantity.category)}, and 37% is left after one time constant, τ = ${readable(tau, 'time')}.`;
  const plainDescription = description.replace(/<[^>]+>/g, '') + atTime.replace(/<[^>]+>/g, '');

  return `<figure class="card time-graph">
    <p class="eyebrow">${quantity.title} over time</p>
    <svg viewBox="0 0 320 190" role="img" aria-label="${plainDescription}">
      <line class="guide" x1="${LEFT}" x2="${RIGHT}" y1="${TOP}" y2="${TOP}"/>
      <text x="${LEFT - 6}" y="${TOP + 4}" text-anchor="end">${startName}</text>
      <text x="${LEFT - 6}" y="${BOTTOM + 4}" text-anchor="end">0</text>
      <line class="axis" x1="${LEFT}" x2="${LEFT}" y1="${TOP - 8}" y2="${BOTTOM}"/>
      <line class="axis" x1="${LEFT}" x2="${RIGHT + 6}" y1="${BOTTOM}" y2="${BOTTOM}"/>
      ${ticks.join('')}
      <text x="${RIGHT + 8}" y="${BOTTOM + 4}">t</text>
      <text class="axis-name" x="${LEFT - 6}" y="${(TOP + BOTTOM) / 2 + 4}" text-anchor="end">${quantity.axis}</text>
      <polyline class="curve" points="${curve}"/>
      ${tauDot}
      ${timeDot}
    </svg>
    <figcaption>${description}${atTime}</figcaption>
  </figure>`;
}
