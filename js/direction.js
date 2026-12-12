// Directions from the right-hand rule, explained step by step, drawn as a small diagram, and
// drilled with quick "which way?" questions. Three kinds (DIRECTION_KINDS at the end):
//   force      the magnetic force, F = qv × B (or IL × B on a wire), from the directions of v and B
//   wireField  the field around a straight wire, which circles it, from the current's direction
//              and which side of the wire the point P is on
//   lenz       the induced current in a loop lying on the page (Lenz's law), from which way the
//              field through it points and whether the flux is growing or shrinking
//   coil       the field inside a solenoid or loop seen end-on, from which way the current circles
//   toroid     which way the field circles inside a toroid, from the current on its inner edge
//   rod        the current in a rod moving through a field (motional emf), from v and B
// Directions are the six axis directions of the page: right, left, up, down, into and out of it.

import { formatNumber } from './units.js';

// x to the right, y up the page, z out of the page toward you.
export const DIRECTIONS = {
  '+x': { vector: [1, 0, 0], button: '→', words: 'to the right (+x)' },
  '-x': { vector: [-1, 0, 0], button: '←', words: 'to the left (−x)' },
  '+y': { vector: [0, 1, 0], button: '↑', words: 'up the page (+y)' },
  '-y': { vector: [0, -1, 0], button: '↓', words: 'down the page (−y)' },
  in: { vector: [0, 0, -1], button: '⊗', words: 'into the page (⊗)' },
  out: { vector: [0, 0, 1], button: '⊙', words: 'out of the page (⊙)' },
};
const UNIT_VECTOR = { '+x': 'x̂', '-x': '−x̂', '+y': 'ŷ', '-y': '−ŷ', in: '−ẑ', out: 'ẑ' };

const cross = ([a1, a2, a3], [b1, b2, b3]) => [a2 * b3 - a3 * b2, a3 * b1 - a1 * b3, a1 * b2 - a2 * b1];
const directionOf = (vector) => Object.keys(DIRECTIONS).find((name) => DIRECTIONS[name].vector.every((part, i) => part === vector[i])) ?? null;
const opposite = (name) => directionOf(DIRECTIONS[name].vector.map((part) => -part));
// The six directions as buttons: [id, label, words].
const SIX_WAYS = Object.entries(DIRECTIONS).map(([id, { button, words }]) => [id, button, words]);

// A unit vector as written in a cross product, in parentheses when it has a minus sign.
const factor = (name) => (UNIT_VECTOR[name].startsWith('−') ? `(${UNIT_VECTOR[name]})` : UNIT_VECTOR[name]);

// The force's direction: { thumb, force } where thumb is v × B (I × B for a wire) and force flips
// it for a negative charge; both are null when v and B lie along one line (no force). `sign` is
// 1, -1, or null when the charge's sign isn't known (then force is for a positive charge).
export function forceDirection(along, field, sign = 1) {
  const thumb = directionOf(cross(DIRECTIONS[along].vector, DIRECTIONS[field].vector));
  if (!thumb) return { thumb: null, force: null };
  return { thumb, force: sign === -1 ? opposite(thumb) : thumb };
}

// The right-hand-rule steps, as sentences. `mover` is 'charge' or 'wire'.
export function directionSteps({ along, field, sign, mover }) {
  const what = mover === 'wire' ? 'the current <i>I</i>' : 'the velocity <i>v</i>';
  const symbol = mover === 'wire' ? '<i>I</i>' : '<i>v</i>';
  const { thumb, force } = forceDirection(along, field, sign);
  if (!thumb) {
    return {
      force: null,
      steps: [`${what[0].toUpperCase()}${what.slice(1)} and <i>B</i> lie along the same line, so θ is 0° or 180° and sin θ = 0: there’s no magnetic force.`],
    };
  }
  const steps = [
    `Point the fingers of your right hand along ${what}: ${DIRECTIONS[along].words}.`,
    `Curl your fingers toward <i>B</i>: ${DIRECTIONS[field].words}.`,
    `Your thumb points along ${symbol} × <i>B</i>: ${DIRECTIONS[thumb].words}.`,
  ];
  if (mover === 'wire') steps.push(`Current is the flow of positive charge, so the force on the wire points the same way: <b>${DIRECTIONS[force].words}</b>.`);
  else if (sign === 1) steps.push(`The charge is positive, so the force points the same way as your thumb: <b>${DIRECTIONS[force].words}</b>.`);
  else if (sign === -1) steps.push(`The charge is negative, so the force points opposite your thumb: <b>${DIRECTIONS[force].words}</b>.`);
  else steps.push(`For a positive charge the force points along your thumb, <b>${DIRECTIONS[thumb].words}</b>; for a negative charge (like an electron) it flips to ${DIRECTIONS[opposite(thumb)].words}.`);
  return { force, thumb, steps, check: `Check with unit vectors: ${factor(along)} × ${factor(field)} = ${UNIT_VECTOR[thumb]}` };
}

// Where P is, as words: "to the right of the wire".
const SIDE_WORDS = {
  '+x': 'to the right of the wire',
  '-x': 'to the left of the wire',
  '+y': 'above the wire (up the page)',
  '-y': 'below the wire (down the page)',
  out: 'in front of the wire (out of the page)',
  in: 'behind the wire (into the page)',
};

// The field's direction at P beside a straight wire: along I × r̂, where r̂ points from the wire
// to P. Null when P is along the wire's own line, which isn't beside it.
export function wireFieldDirection(current, side) {
  return directionOf(cross(DIRECTIONS[current].vector, DIRECTIONS[side].vector));
}

// The curled-right-hand steps for the field around a wire, as sentences.
export function wireFieldSteps({ along, point }) {
  const field = wireFieldDirection(along, point);
  if (!field) return { field: null, steps: ['P has to be beside the wire, not along the line of the current. Pick a side at right angles to the current.'] };
  const curl = {
    out: 'Your fingers curl around the wire counterclockwise, as you look at the page.',
    in: 'Your fingers curl around the wire clockwise, as you look at the page.',
  }[along] ?? 'Your fingers wrap around the wire, going into the page on one side of it and coming out of the page on the other.';
  return {
    field,
    steps: [
      `Grab the wire with your right hand, thumb along the current: ${DIRECTIONS[along].words}.`,
      curl,
      `At P, ${SIDE_WORDS[point]}, your fingers point <b>${DIRECTIONS[field].words}</b>: that’s the direction of <i>B</i>.`,
    ],
    check: `Check with unit vectors: <i>B</i> points along <i>Î</i> × <i>r̂</i> = ${factor(along)} × ${factor(point)} = ${UNIT_VECTOR[field]}, where <i>r̂</i> points from the wire to P`,
  };
}

const ARROW_HEAD = (kind) => `<marker id="arrow-${kind}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 Z" class="head ${kind}"/></marker>`;
// ⊙ or ⊗ in a ring at (x, y).
function pageSymbol(x, y, direction, kind) {
  const mark = direction === 'out' ? `<circle cx="${x}" cy="${y}" r="2.5" class="dot"/>` : `<path d="M${x - 5} ${y - 5} L${x + 5} ${y + 5} M${x + 5} ${y - 5} L${x - 5} ${y + 5}" class="${kind}"/>`;
  return `<circle cx="${x}" cy="${y}" r="9" class="ring ${kind}"/>${mark}`;
}

// The wire, the point P and the field at P. A current in the page is a line across the drawing; a
// current into or out of the page is ⊗ or ⊙ in the middle, with the circle B follows around it.
export function wireFieldDiagram({ along, point }) {
  const center = 80;
  const away = 48;
  const field = wireFieldDirection(along, point);
  const [ix, iy, iz] = DIRECTIONS[along].vector;
  const wire =
    iz !== 0
      ? `<circle cx="${center}" cy="${center}" r="${away}" class="loop"/>${pageSymbol(center, center, along, 'given')}<text x="${center + 12}" y="${center + 22}">I</text>`
      : `<line x1="${center - ix * 70}" y1="${center + iy * 70}" x2="${center + ix * 70}" y2="${center - iy * 70}" class="wire" marker-end="url(#arrow-given)"/><text x="${center + ix * 62 + (iy ? 10 : 0)}" y="${center - iy * 62 + (ix ? -8 : 4)}">I</text>`;
  let atPoint = '';
  if (field) {
    const [px, py, pz] = DIRECTIONS[point].vector;
    // A point in front of or behind an in-page wire sits over it in the drawing.
    const [x, y] = pz !== 0 ? [center, center] : [center + px * away, center - py * away];
    const pointLabel = pz !== 0 ? `P (${point === 'out' ? 'in front' : 'behind'})` : 'P';
    const [fx, fy, fz] = DIRECTIONS[field].vector;
    const arrow =
      fz !== 0
        ? `${pageSymbol(x, y, field, 'force')}<text x="${x + 12}" y="${y - 10}">B</text>`
        : `<line x1="${x}" y1="${y}" x2="${x + fx * 30}" y2="${y - fy * 30}" class="force" marker-end="url(#arrow-force)"/><text x="${x + fx * 40}" y="${y - fy * 40 + 4}" text-anchor="middle">B</text>`;
    atPoint = `${fz !== 0 ? '' : `<circle cx="${x}" cy="${y}" r="3" class="dot"/>`}${arrow}<text x="${x + (px < 0 ? -10 : 10)}" y="${y + 16}" text-anchor="${px < 0 ? 'end' : 'start'}">${pointLabel}</text>`;
  }
  return `<svg class="direction-diagram" viewBox="0 0 160 160" role="img" aria-label="Current ${DIRECTIONS[along].words}, P ${SIDE_WORDS[point]}${field ? `, B ${DIRECTIONS[field].words}` : ''}">
    <defs>${ARROW_HEAD('given')}${ARROW_HEAD('force')}</defs>
    ${wire}${atPoint}
  </svg>`;
}

// A small drawing of the arrows: in-page directions as arrows from the middle, into or out of the
// page as ⊗ or ⊙. `arrows` is [{ name, direction, kind }] with plain-text names and kind 'given'
// or 'force'.
export function directionDiagram(arrows) {
  const center = 80;
  const length = 56;
  const drawn = arrows
    .filter(({ direction }) => direction)
    .map(({ name, direction, kind }, i) => {
      const [x, y, z] = DIRECTIONS[direction].vector;
      if (z !== 0) {
        // Out-of-page symbols sit in a corner, so they don't cover the arrows.
        const [cx, cy] = [[26, 26], [134, 26], [26, 134]][i];
        return `${pageSymbol(cx, cy, direction, kind)}<text x="${cx + 13}" y="${cy + 4}">${name}</text>`;
      }
      const [ex, ey] = [center + x * length, center - y * length];
      const [lx, ly] = [center + x * (length + 12), center - y * (length + 12) + 4];
      return `<line x1="${center}" y1="${center}" x2="${ex}" y2="${ey}" class="${kind}" marker-end="url(#arrow-${kind})"/><text x="${lx}" y="${ly}" text-anchor="middle">${name}</text>`;
    })
    .join('');
  return `<svg class="direction-diagram" viewBox="0 0 160 160" role="img" aria-label="${arrows.filter(({ direction }) => direction).map(({ name, direction }) => `${name} ${DIRECTIONS[direction].words}`).join(', ')}">
    <defs>${ARROW_HEAD('given')}${ARROW_HEAD('force')}</defs>
    <line x1="10" y1="${center}" x2="150" y2="${center}" class="axis"/><line x1="${center}" y1="10" x2="${center}" y2="150" class="axis"/>
    ${drawn}
  </svg>`;
}

// The picker rows for a kind, like which way v and B point. Tapping a pressed button clears it.
export function directionPickerHtml(kind, picks) {
  const row = ({ label, key, options = SIX_WAYS }) => `<div class="picker-row direction-row">
      <span class="picker-label">${label}</span>
      <div class="segmented direction-buttons" role="group" aria-label="${label.replace(/<[^>]+>/g, '')}">${options
        .map(([id, button, words]) => `<button type="button" data-${key}="${id}" aria-pressed="${id === picks[key]}" aria-label="${words}" title="${words}">${button}</button>`)
        .join('')}</div>
    </div>`;
  return `<h3 class="sp-heading">Direction <span class="optional">(optional)</span></h3>
    ${kind.rows.map(row).join('')}
    <p class="connection-hint">⊗ is into the page, ⊙ is out of the page. ${kind.hint}</p>
    <button type="button" class="ghost" id="direction-practice-start">Practice directions</button>
    <div id="direction-practice" aria-live="polite"></div>`;
}

// The Direction card under the answer for the magnetic force.
export function directionCardHtml({ along, field, sign, mover, angleNote }) {
  const { force, steps, check } = directionSteps({ along, field, sign, mover });
  // Plain letters: SVG text can't hold HTML, and the diagram sets its labels in italics.
  const arrows = [
    { name: mover === 'wire' ? 'I' : 'v', direction: along, kind: 'given' },
    { name: 'B', direction: field, kind: 'given' },
    { name: sign === null ? 'F (q > 0)' : 'F', direction: force, kind: 'force' },
  ];
  return cardHtml('Direction of the force', directionDiagram(arrows), steps, check && `${check}${angleNote ? ` · ${angleNote}` : ''}`);
}

const stepsList = (steps) => `<ol class="direction-steps">${steps.map((step) => `<li>${step}</li>`).join('')}</ol>`;
const cardHtml = (heading, diagram, steps, check) => `<div class="card block direction-card">
    <p class="eyebrow">${heading}</p>
    <div class="direction-layout">${diagram}${stepsList(steps)}</div>
    ${check ? `<p class="note">${check}</p>` : ''}
  </div>`;

// Direction practice: [label, sign] for what moves.
const PARTICLES = [
  ['A proton', 1],
  ['An electron', -1],
  ['An alpha particle', 1],
  ['A negative ion', -1],
  ['A positron', 1],
];
const NO_FORCE_SHARE = 0.125; // how often v and B are along one line, so the answer is no force

const pick = (list, random) => list[Math.floor(random() * list.length)];

// A question: { text, mover, along, field, sign, answer } where answer is a direction or 'none'.
export function makeDirectionQuestion(random = Math.random) {
  const names = Object.keys(DIRECTIONS);
  const along = pick(names, random);
  const lined = random() < NO_FORCE_SHARE;
  const field = lined ? pick([along, opposite(along)], random) : pick(names.filter((name) => name !== along && name !== opposite(along)), random);
  const wire = random() < 0.25;
  const [particle, sign] = wire ? ['', 1] : pick(PARTICLES, random);
  const fieldWords = DIRECTIONS[field].words;
  const text = wire
    ? `A wire carries current ${DIRECTIONS[along].words} in a magnetic field pointing ${fieldWords}. Which way is the force on the wire?`
    : `${particle} moves ${DIRECTIONS[along].words} through a magnetic field pointing ${fieldWords}. Which way is the magnetic force on it?`;
  const { force } = forceDirection(along, field, sign);
  return { kind: 'force', text, mover: wire ? 'wire' : 'charge', along, field, sign, answer: force ?? 'none' };
}

// A field-around-a-wire question: { kind, text, along, point, answer }.
export function makeWireFieldQuestion(random = Math.random) {
  const names = Object.keys(DIRECTIONS);
  const along = pick(names, random);
  const point = pick(names.filter((name) => name !== along && name !== opposite(along)), random);
  const text = `A long straight wire carries current ${DIRECTIONS[along].words}. Which way does the magnetic field point at P, ${SIDE_WORDS[point]}?`;
  return { kind: 'wireField', text, along, point, answer: wireFieldDirection(along, point) };
}

// The question card, with a button for each of the kind's answers.
export function directionQuestionHtml(question, chosen) {
  const answered = chosen !== null && chosen !== undefined;
  const kind = DIRECTION_KINDS[question.kind];
  const buttons = kind.answers
    .map(([id, label, words]) => {
      const mark = answered && id === question.answer ? ' is-answer' : answered && id === chosen ? ' is-wrong' : '';
      return `<button type="button" class="chip direction-answer${mark}" data-answer="${id}" aria-label="${words}" ${answered ? 'disabled' : ''}>${label}</button>`;
    })
    .join('');
  let feedback = '';
  if (answered) {
    const right = chosen === question.answer;
    const { steps } = kind.steps(question);
    const hint = right ? '' : kind.missHint(question, chosen);
    feedback = `<p class="practice-result ${right ? 'good' : 'bad'}"><b>${right ? 'Right.' : 'Not quite.'}</b>${hint}</p>${stepsList(steps)}`;
  }
  return `<div class="direction-question">
    <p class="problem"><b>Which way?</b>${question.text}</p>
    <div class="direction-answers" role="group" aria-label="Your answer">${buttons}</div>
    ${feedback}
    <div class="practice-actions">${answered ? '<button type="button" class="find" id="direction-next">Next question</button>' : ''}<button type="button" class="ghost" id="direction-practice-stop">Done</button></div>
  </div>`;
}

// Lenz's law for a loop lying on the page: the field through it points into or out of the page,
// and the flux is growing ('up'), shrinking ('down') or steady. Returns { induced, current, steps,
// check } where induced is the induced field's direction inside the loop and current is
// 'clockwise' or 'counterclockwise' as seen on the page (both null when the flux is steady).
export function lenzSteps({ field, change }) {
  if (change === 'steady') {
    return { induced: null, current: null, steps: ['The flux isn’t changing, so nothing is induced: no current flows. Only a <i>change</i> in flux induces an emf.'] };
  }
  const induced = change === 'up' ? opposite(field) : field;
  const current = induced === 'out' ? 'counterclockwise' : 'clockwise';
  return {
    induced,
    current,
    steps: [
      `The field through the loop points ${DIRECTIONS[field].words}, and the flux is ${change === 'up' ? 'growing' : 'shrinking'}.`,
      change === 'up'
        ? `Lenz’s law: the induced current makes its own field that fights the change, so inside the loop it points the other way: ${DIRECTIONS[induced].words}.`
        : `Lenz’s law: the induced current makes its own field that fights the change, so it tries to keep the flux up: inside the loop it points the same way, ${DIRECTIONS[induced].words}.`,
      `Point your right thumb along that induced field and curl your fingers: the current flows <b>${current}</b> around the loop, as you look at the page.`,
    ],
    check: 'Faraday’s law writes this opposition as its minus sign: ε = −N·ΔΦ/Δt',
  };
}

const LENZ_ANSWERS = [
  ['clockwise', '↻ Clockwise', 'clockwise'],
  ['counterclockwise', '↺ Counterclockwise', 'counterclockwise'],
  ['none', 'No current', 'no current'],
];

// Three quarters of a circle of radius r around (c, c), starting on the right, going `way`
// ('clockwise' or 'counterclockwise' on screen), labeled near its start.
function circlingArrow(c, r, way, kind, label) {
  // SVG's sweep flag 1 runs clockwise on screen.
  const clockwise = way === 'clockwise';
  return `<path d="M${c + r} ${c} A${r} ${r} 0 1 ${clockwise ? 1 : 0} ${c} ${clockwise ? c - r : c + r}" class="${kind} current" marker-end="url(#arrow-${kind})"/><text x="${c + r + 6}" y="${c + (clockwise ? 26 : -22)}">${label}</text>`;
}

// The loop on the page, the outside field through it (small ⊗ or ⊙), the induced field in the
// middle, and an arrow around the loop for the induced current.
export function lenzDiagram({ field, change }) {
  const { induced, current } = lenzSteps({ field, change });
  const c = 80;
  const outside = [[56, 56], [104, 56], [56, 104], [104, 104]].map(([x, y]) => pageSymbol(x, y, field, 'given')).join('');
  const arc = current ? circlingArrow(c, 60, current, 'force', 'I') : '';
  const middle = induced ? `${pageSymbol(c, c, induced, 'force')}<text x="8" y="180">middle: induced B</text>` : '';
  return `<svg class="direction-diagram tall" viewBox="0 0 160 184" role="img" aria-label="Field ${DIRECTIONS[field].words}, ${change === 'steady' ? 'steady: no current' : `${change === 'up' ? 'growing' : 'shrinking'}: induced current ${current}`}">
    <defs>${ARROW_HEAD('force')}</defs>
    <circle cx="${c}" cy="${c}" r="48" class="loop-wire"/>
    ${outside}${middle}${arc}
    <text x="8" y="164">outside B ${change === 'up' ? 'growing' : change === 'down' ? 'shrinking' : 'steady'}</text>
  </svg>`;
}

// A Lenz's law question: { kind, text, field, change, answer }.
const LENZ_SITUATIONS = {
  up: ['The field is getting stronger.', 'The loop is being pushed into the field from outside it.', 'The loop is being stretched so its area grows.'],
  down: ['The field is getting weaker.', 'The loop is being pulled out of the field.', 'The loop is being squeezed so its area shrinks.'],
  steady: ['The field stays the same, and the loop stays still.'],
};
export function makeLenzQuestion(random = Math.random) {
  const field = random() < 0.5 ? 'in' : 'out';
  const roll = random();
  const change = roll < 0.45 ? 'up' : roll < 0.9 ? 'down' : 'steady';
  const situation = pick(LENZ_SITUATIONS[change], random);
  const text = `A wire loop lies flat on the page in a magnetic field pointing ${DIRECTIONS[field].words}. ${situation} Which way does the induced current flow, as you look at the page?`;
  return { kind: 'lenz', text, field, change, answer: lenzSteps({ field, change }).current ?? 'none' };
}

// Which way something circles, as seen on the page.
const CIRCLING = [
  ['clockwise', '↻ Clockwise', 'clockwise'],
  ['counterclockwise', '↺ Counterclockwise', 'counterclockwise'],
];
const IN_OR_OUT = [
  ['in', '⊗', 'into the page'],
  ['out', '⊙', 'out of the page'],
];
// The same as quiz answers, spelled out: "⊗ Into the page".
const IN_OR_OUT_ANSWERS = IN_OR_OUT.map(([id, button, words]) => [id, `${button} ${words[0].toUpperCase()}${words.slice(1)}`, words]);
const circles = (answer) => CIRCLING.some(([id]) => id === answer);
// A pointer for a wrong answer of the other type (a current for a field, or the reverse).
const askedFor = (question, chosen, what) => (circles(chosen) !== circles(question.answer) ? ` Check what the question asks for: ${what}.` : '');
// The page's own four directions, for things that move in it.
const FOUR_WAYS = SIX_WAYS.filter(([id]) => id !== 'in' && id !== 'out');

// A coil (solenoid or loop) seen end-on, its axis along the page's z: current circling
// counterclockwise makes B inside point out of the page, clockwise into it.
const coilField = (current) => (current === 'counterclockwise' ? 'out' : 'in');
const coilCurrent = (field) => (field === 'out' ? 'counterclockwise' : 'clockwise');

// The curled-right-hand steps for the field inside a coil. Returns { field, steps, check }.
export function coilSteps({ current }) {
  const field = coilField(current);
  return {
    field,
    steps: [
      `Look at the coil end-on, its axis coming out of the page: the current goes ${current} around each turn.`,
      `Curl the fingers of your right hand the way the current goes: ${current}.`,
      `Your thumb points along <i>B</i> inside the coil: <b>${DIRECTIONS[field].words}</b>.`,
    ],
    check: `The coil acts like a bar magnet: its north end is the end your thumb points out of, the ${field === 'out' ? 'front (toward you)' : 'back (away from you)'}`,
  };
}

// The coil end-on: a loop with the current around it and B in the middle.
export function coilDiagram({ current }) {
  const field = coilField(current);
  const c = 80;
  return `<svg class="direction-diagram" viewBox="0 0 160 160" role="img" aria-label="Current ${current}, B inside ${DIRECTIONS[field].words}">
    <defs>${ARROW_HEAD('given')}${ARROW_HEAD('force')}</defs>
    <circle cx="${c}" cy="${c}" r="48" class="loop-wire"/>
    ${circlingArrow(c, 60, current, 'given', 'I')}
    ${pageSymbol(c, c, field, 'force')}<text x="${c + 13}" y="${c + 22}">B</text>
  </svg>`;
}

// A coil question: given the current, find B, or given B, find the current. { kind, text,
// current, answer }.
const COILS = ['A long solenoid', 'A single wire loop', 'A short coil'];
export function makeCoilQuestion(random = Math.random) {
  const current = random() < 0.5 ? 'clockwise' : 'counterclockwise';
  const coil = pick(COILS, random);
  const where = coil === 'A long solenoid' ? 'inside it' : 'at its center';
  if (random() < 0.5) {
    const text = `${coil} is seen end-on, its axis pointing out of the page. The current goes ${current} as you look at it. Which way does <i>B</i> point ${where}?`;
    return { kind: 'coil', text, current, answer: coilField(current) };
  }
  const field = coilField(current);
  const text = `${coil} is seen end-on, its axis pointing out of the page. <i>B</i> ${where} points ${DIRECTIONS[field].words}. Which way does the current go around it, as you look at it?`;
  return { kind: 'coil', text, current, answer: current };
}

// A toroid lying flat on the page: each turn's wire runs `inner` (into or out of the page) on the
// ring's inner edge and back the other way on its outer edge. Inside the core, a circle around
// the center encloses only the inner wires, so B circles like the field of one wire carrying their
// current: out of the page gives counterclockwise.
const toroidField = (inner) => (inner === 'out' ? 'counterclockwise' : 'clockwise');

export function toroidSteps({ inner }) {
  const field = toroidField(inner);
  return {
    field,
    steps: [
      `The toroid lies flat on the page. Each turn’s wire runs ${DIRECTIONS[inner].words} on the ring’s inner edge, and back ${DIRECTIONS[opposite(inner)].words} on its outer edge.`,
      'A circle inside the core, around the center, encloses only the inner wires, so B circles like the field around one wire carrying their current.',
      `Grab those inner wires with your right hand, thumb ${DIRECTIONS[inner].words}: your fingers curl <b>${field}</b>, so <i>B</i> circles ${field} around the ring, inside the core.`,
    ],
    check: 'In the hole and outside the ring, a circle encloses no net current (or equal currents both ways), so B = 0 there',
  };
}

// The toroid from above: the core between two circles, inner wires ⊗/⊙ and outer wires the other
// way, with B circling in the core.
export function toroidDiagram({ inner }) {
  const field = toroidField(inner);
  const c = 80;
  const spots = (r) => [0, 1, 2, 3].map((i) => [c + r * Math.cos((i * Math.PI) / 2 + Math.PI / 4), c + r * Math.sin((i * Math.PI) / 2 + Math.PI / 4)]);
  // The wires sit on the core's inner (r = 30) and outer (r = 66) edges; B circles between them.
  const wires = [
    ...spots(30).map(([x, y]) => pageSymbol(x, y, inner, 'given')),
    ...spots(66).map(([x, y]) => pageSymbol(x, y, opposite(inner), 'given')),
  ].join('');
  return `<svg class="direction-diagram" viewBox="0 0 160 160" role="img" aria-label="Current ${DIRECTIONS[inner].words} on the inner edge, B circling ${field}">
    <defs>${ARROW_HEAD('given')}${ARROW_HEAD('force')}</defs>
    <circle cx="${c}" cy="${c}" r="30" class="loop"/><circle cx="${c}" cy="${c}" r="66" class="loop"/>
    ${circlingArrow(c, 48, field, 'force', 'B')}
    ${wires}
  </svg>`;
}

// A toroid question: given the inner (or outer) current, which way B circles, or the reverse.
export function makeToroidQuestion(random = Math.random) {
  const inner = random() < 0.5 ? 'in' : 'out';
  const field = toroidField(inner);
  const roll = random();
  if (roll < 0.35) {
    const text = `A toroid lies flat on the page. On the ring’s inner edge, the current in its wires runs ${DIRECTIONS[inner].words}. Which way does <i>B</i> circle inside the core, as you look at the page?`;
    return { kind: 'toroid', text, inner, answer: field };
  }
  if (roll < 0.7) {
    const text = `A toroid lies flat on the page. On the ring’s outer edge, the current in its wires runs ${DIRECTIONS[opposite(inner)].words}. Which way does <i>B</i> circle inside the core, as you look at the page?`;
    return { kind: 'toroid', text, inner, answer: field };
  }
  const text = `A toroid lies flat on the page, and <i>B</i> circles ${field} inside its core. Which way does the current run in the wires on the ring’s inner edge?`;
  return { kind: 'toroid', text, inner, answer: inner };
}

// Which end of a rod lying along a direction.
const END_WORDS = { '+x': 'right', '-x': 'left', '+y': 'top', '-y': 'bottom' };

// A rod moving through a field, lying across its motion. Each charge in it moves with the rod, so
// a positive one feels F = qv × B along the rod: that's the way the current flows through the rod.
// The field then pushes on that current (F = IL × B) against the motion: Lenz's law.
export function rodSteps({ along, field }) {
  const current = directionOf(cross(DIRECTIONS[along].vector, DIRECTIONS[field].vector));
  const drag = directionOf(cross(DIRECTIONS[current].vector, DIRECTIONS[field].vector));
  return {
    current,
    steps: [
      `The rod moves ${DIRECTIONS[along].words}, lying across its motion, and every charge in it moves with it.`,
      `The force on a positive charge in the rod is <i>F</i> = <i>qv</i> × <i>B</i>: fingers along <i>v</i>, curl toward <i>B</i> (${DIRECTIONS[field].words}), and your thumb points ${DIRECTIONS[current].words}.`,
      `So positive charge is pushed toward the rod’s ${END_WORDS[current]} end (its + side), and in a closed circuit the current flows <b>${DIRECTIONS[current].words}</b> through the rod.`,
      `Lenz check: the field pushes on that current with <i>F</i> = <i>IL</i> × <i>B</i>, ${DIRECTIONS[drag].words}, against the motion. Something has to keep pushing the rod to keep it moving.`,
    ],
    check: `Check with unit vectors: ${factor(along)} × ${factor(field)} = ${UNIT_VECTOR[current]}`,
  };
}

// The rod across the drawing, its velocity, the current along it and the field around it.
export function rodDiagram({ along, field }) {
  const { current } = rodSteps({ along, field });
  const c = 80;
  const [vx, vy] = DIRECTIONS[along].vector;
  const [ix, iy] = DIRECTIONS[current].vector;
  const end = (length) => [c + ix * length, c - iy * length];
  const [rx1, ry1] = end(-58);
  const [rx2, ry2] = end(58);
  // The current's arrow runs beside the rod, on the side it's moving away from.
  const [ox, oy] = [-vx * 12, vy * 12];
  const [ax1, ay1] = end(-36);
  const [ax2, ay2] = end(36);
  const outside = [[22, 22], [138, 22], [22, 138], [138, 138]].map(([x, y]) => pageSymbol(x, y, field, 'given')).join('');
  return `<svg class="direction-diagram" viewBox="0 0 160 160" role="img" aria-label="Rod moving ${DIRECTIONS[along].words} in B ${DIRECTIONS[field].words}: current ${DIRECTIONS[current].words}">
    <defs>${ARROW_HEAD('given')}${ARROW_HEAD('force')}</defs>
    ${outside}
    <line x1="${rx1}" y1="${ry1}" x2="${rx2}" y2="${ry2}" class="wire rod"/>
    <line x1="${c}" y1="${c}" x2="${c + vx * 40}" y2="${c - vy * 40}" class="given" marker-end="url(#arrow-given)"/><text x="${c + vx * 50}" y="${c - vy * 50 + 4}" text-anchor="middle">v</text>
    <line x1="${ax1 + ox}" y1="${ay1 + oy}" x2="${ax2 + ox}" y2="${ay2 + oy}" class="force" marker-end="url(#arrow-force)"/><text x="${ax2 + ox * 2 + ix * 8}" y="${ay2 + oy * 2 - iy * 8 + 4}" text-anchor="middle">I</text>
  </svg>`;
}

// A moving rod question: { kind, text, along, field, answer }.
export function makeRodQuestion(random = Math.random) {
  const along = pick(FOUR_WAYS, random)[0];
  const field = random() < 0.5 ? 'in' : 'out';
  const text = `A metal rod slides ${DIRECTIONS[along].words} on rails through a magnetic field pointing ${DIRECTIONS[field].words}. The rod lies across its motion, and the rails close a circuit. Which way does the current flow through the rod?`;
  return { kind: 'rod', text, along, field, answer: rodSteps({ along, field }).current };
}

// What each kind of direction needs on screen. `rows` are the picker rows (each key is one pick,
// from the six directions unless the row lists `options`); `card(picks, { known, target })` draws
// the Direction card once every row is picked, with `known` the typed values in SI units;
// `question(random)` makes a drill question, answered from `answers`, explained by `steps`, with
// `missHint(question, chosen)` adding a pointer after a wrong answer.
export const DIRECTION_KINDS = {
  force: {
    rows: [
      { key: 'along', label: '<i>v</i> or <i>I</i> points' },
      { key: 'field', label: '<i>B</i> points' },
    ],
    hint: 'Pick both to see which way the force points, worked out with the right-hand rule.',
    // A wire when its current or length is in use; otherwise a moving charge, whose sign comes
    // from q when it's known. A typed angle other than 90° still sets the size.
    card({ along, field }, { known, target }) {
      const uses = (key) => key in known || target === key;
      const mover = uses('I') || uses('L') ? 'wire' : 'charge';
      const sign = mover === 'wire' ? 1 : 'q' in known && known.q !== 0 ? Math.sign(known.q) : null;
      const degrees = 'th' in known ? (known.th * 180) / Math.PI : null;
      const angleNote = degrees !== null && Math.abs(Math.abs(degrees) - 90) > 1e-6 ? `the arrows set only the direction; the size uses the θ you typed (${formatNumber(degrees)}°)` : '';
      return directionCardHtml({ along, field, sign, mover, angleNote });
    },
    question: makeDirectionQuestion,
    answers: [...SIX_WAYS, ['none', 'No force', 'no force']],
    steps: directionSteps,
    missHint(question, chosen) {
      if (question.answer === 'none') return ' The motion and the field are along one line, so there’s no force.';
      if (chosen !== opposite(question.answer)) return '';
      return question.mover === 'charge' && question.sign === -1
        ? ' You got the opposite direction: remember a negative charge flips the force.'
        : ' You got the opposite direction: check that you used your right hand and curled from the first vector to B.';
    },
  },
  wireField: {
    rows: [
      { key: 'along', label: '<i>I</i> points' },
      { key: 'point', label: 'Side P is on' },
    ],
    hint: 'For P, pick the side of the wire it’s on (→ means to the right of the wire). Pick both to see which way B points there, with the curled right hand.',
    card(picks) {
      const { steps, check } = wireFieldSteps(picks);
      return cardHtml('Direction of the field', wireFieldDiagram(picks), steps, check);
    },
    question: makeWireFieldQuestion,
    answers: SIX_WAYS,
    steps: wireFieldSteps,
    missHint: (question, chosen) => (chosen === opposite(question.answer) ? ' You got the opposite direction: check that your right thumb points along the current.' : ''),
  },
  lenz: {
    rows: [
      {
        key: 'field',
        label: '<i>B</i> through the loop',
        options: [
          ['in', '⊗', 'into the page'],
          ['out', '⊙', 'out of the page'],
        ],
      },
      {
        key: 'change',
        label: 'The flux is',
        options: [
          ['up', 'Growing', 'growing'],
          ['down', 'Shrinking', 'shrinking'],
          ['steady', 'Steady', 'steady'],
        ],
      },
    ],
    hint: 'The loop lies flat on the page. Pick both to see which way the induced current flows, from Lenz’s law.',
    card(picks) {
      const { steps, check } = lenzSteps(picks);
      return cardHtml('Direction of the induced current', lenzDiagram(picks), steps, check);
    },
    question: makeLenzQuestion,
    answers: LENZ_ANSWERS,
    steps: lenzSteps,
    missHint(question, chosen) {
      if (question.answer === 'none') return ' The flux isn’t changing, so nothing is induced.';
      if (chosen === 'none') return ' The flux is changing, so a current is induced.';
      return question.change === 'up'
        ? ' The flux is growing, so the induced field points against the outside field, not with it.'
        : ' The flux is shrinking, so the induced field points with the outside field, to keep the flux up.';
    },
  },
  coil: {
    rows: [{ key: 'current', label: 'Current, seen end-on', options: CIRCLING }],
    hint: 'Look at the coil end-on, its axis coming out of the page, and pick which way the current goes around it to see which way B points inside.',
    card(picks) {
      const { steps, check } = coilSteps(picks);
      return cardHtml('Direction of the field', coilDiagram(picks), steps, check);
    },
    question: makeCoilQuestion,
    answers: [...IN_OR_OUT_ANSWERS, ...CIRCLING],
    steps: coilSteps,
    missHint: (question, chosen) =>
      askedFor(question, chosen, 'the field or the current') || ' You got the opposite direction: curl your right fingers with the current, and your thumb gives B.',
  },
  toroid: {
    rows: [{ key: 'inner', label: 'Current on the inner edge', options: IN_OR_OUT }],
    hint: 'The toroid lies flat on the page. Pick which way the current runs in its wires on the ring’s inner edge to see which way B circles inside the core.',
    card(picks) {
      const { steps, check } = toroidSteps(picks);
      return cardHtml('Direction of the field', toroidDiagram(picks), steps, check);
    },
    question: makeToroidQuestion,
    answers: [...CIRCLING, ...IN_OR_OUT_ANSWERS],
    steps: toroidSteps,
    missHint: (question, chosen) =>
      askedFor(question, chosen, 'which way B circles, or which way the current runs') || ' You got the opposite direction: only the inner wires count, and your right thumb goes along their current.',
  },
  rod: {
    rows: [
      { key: 'along', label: 'The rod moves', options: FOUR_WAYS },
      { key: 'field', label: '<i>B</i> points', options: IN_OR_OUT },
    ],
    hint: 'The rod lies across its motion. Pick both to see which way the current flows through it, from the force on its charges.',
    card(picks) {
      const { steps, check } = rodSteps(picks);
      return cardHtml('Direction of the induced current', rodDiagram(picks), steps, check);
    },
    question: makeRodQuestion,
    answers: FOUR_WAYS,
    steps: rodSteps,
    missHint(question, chosen) {
      if (chosen === question.along || chosen === opposite(question.along)) return ' The current flows along the rod, which lies across the motion.';
      return ' You got the opposite direction: fingers along v, curl toward B, and the thumb gives the push on positive charge.';
    },
  },
};
