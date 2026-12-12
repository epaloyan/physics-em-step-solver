// Remembers what's typed across a refresh, in this browser only (localStorage), so a reload or a
// phone that closes the tab doesn't erase a half-entered problem. Practice problems and the quiz
// are left out on purpose: they start fresh.
//
// Anything read back is checked piece by piece, since it may come from an older version of the
// app or be damaged. A piece that doesn't fit today's topics is dropped; the rest is kept.

import { BRANCHES, TOPICS } from './topics.js';
import { defaultUnit, UNITS } from './units.js';
import { MAX_CHARGES } from './superposition.js';
import { MAX_RESISTORS } from './resistors.js';
import { MAX_CAPACITORS } from './capacitors.js';

const STORAGE_KEY = 'em-step-solver-inputs';
const MAX_TEXT = 60; // longer than any real number with a unit; anything longer is not ours

// Shape of a save: { tab, cases, regions, branchTabs, tabs, several }.
//   tab         the open tab's id
//   cases       { tabId: caseId } for tabs with cases; regions { tabId: regionId }
//   branchTabs  { branchId: tabId }, the last tab open in each branch
//   tabs        { tabId: { topicId, target, exampleIndex, values: { key: { raw, unit } } } }
//   several     the Several charges screen: { positionUnit, charges, point, pointCharge, exampleIndex, target }
//   resistors   the Circuits Series & parallel screen: { mode, parts, battery, exampleIndex, target }
//   capacitors  the Capacitors Series & parallel screen, the same shape
const RESISTORS = { tabId: 'circuits', kind: 'resistors', category: 'resistance', max: MAX_RESISTORS, targets: ['Req', 'I', 'each'] };
const CAPACITORS = { tabId: 'capacitors', kind: 'capacitors', category: 'capacitance', max: MAX_CAPACITORS, targets: ['Ceq', 'Q', 'each'] };

export const packInputs = (inputs) => ({ version: 1, ...inputs });

export function saveInputs(inputs) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(packInputs(inputs)));
  } catch {
    // Storage can be full or blocked (private windows, previews). The app works without it.
  }
}

export function loadInputs() {
  try {
    return unpackInputs(JSON.parse(localStorage.getItem(STORAGE_KEY)));
  } catch {
    return unpackInputs(null);
  }
}

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isText = (value) => typeof value === 'string' && value.length <= MAX_TEXT;
const text = (value) => (isText(value) ? value : '');
const unitIn = (category, unit) => (UNITS[category].some(([name]) => name === unit) ? unit : defaultUnit(category));
const exampleIndexIn = (examples, index) => (Number.isInteger(index) && index >= 0 && index < examples.length ? index : null);
const tabById = (id) => TOPICS.find((tab) => tab.id === id);
const casesOf = (tab) => tab.cases ?? [tab];

// Keeps only the entries of `object` whose key and value pass `keep`, rebuilt by `rebuild`.
function filterEntries(object, keep, rebuild = (value) => value) {
  if (!isObject(object)) return {};
  return Object.fromEntries(Object.entries(object).filter(([key, value]) => keep(key, value)).map(([key, value]) => [key, rebuild(value, key)]));
}

export function unpackInputs(saved) {
  const input = isObject(saved) ? saved : {};
  return {
    tab: tabById(input.tab) ? input.tab : null,
    cases: filterEntries(input.cases, (tabId, caseId) => Boolean(tabById(tabId)?.cases?.some((topic) => topic.id === caseId))),
    regions: filterEntries(input.regions, (tabId, regionId) => Boolean(tabById(tabId)?.regions?.some((region) => region.id === regionId))),
    branchTabs: filterEntries(input.branchTabs, (branchId, tabId) => BRANCHES.some((branch) => branch.id === branchId) && tabById(tabId)?.branch === branchId),
    tabs: filterEntries(input.tabs, (tabId, tabState) => Boolean(tabById(tabId)) && isObject(tabState), (tabState, tabId) => unpackTab(tabById(tabId), tabState)),
    several: unpackSeveral(input.several),
    resistors: unpackCombination(input.resistors, RESISTORS),
    capacitors: unpackCombination(input.capacitors, CAPACITORS),
  };
}

// A list screen's inputs ('superposition', 'resistors' or 'capacitors'), checked the same way, as
// when Recent problems reopens one. Null when they can't be used.
export function unpackScreen(kind, saved) {
  if (kind === 'superposition') return unpackSeveral(saved);
  if (kind === 'resistors') return unpackCombination(saved, RESISTORS);
  if (kind === 'capacitors') return unpackCombination(saved, CAPACITORS);
  return null;
}

// One tab's values. Its cases share the values, so a key is kept if any case has that variable.
function unpackTab(tab, saved) {
  const topic = casesOf(tab).find((candidate) => candidate.id === saved.topicId && candidate.variables) ?? casesOf(tab).find((candidate) => candidate.variables);
  const categories = {};
  for (const candidate of casesOf(tab)) {
    for (const [key, { category }] of Object.entries(candidate.variables ?? {})) categories[key] ??= category;
  }
  return {
    topicId: topic.id,
    target: saved.target in topic.variables ? saved.target : null,
    exampleIndex: topic.id === saved.topicId ? exampleIndexIn(topic.examples, saved.exampleIndex) : null,
    values: filterEntries(
      saved.values,
      (key, value) => key in categories && isObject(value),
      ({ raw, unit }, key) => ({ raw: text(raw), unit: unitIn(categories[key], unit) }),
    ),
  };
}

function unpackSeveral(saved) {
  if (!isObject(saved) || !Array.isArray(saved.charges)) return null;
  const several = TOPICS.find((tab) => tab.id === 'electric').cases.find((topic) => topic.kind === 'superposition');
  const charges = saved.charges
    .filter(isObject)
    .slice(0, MAX_CHARGES)
    .map(({ value, unit, x, y }) => ({ value: text(value), unit: unitIn('charge', unit), x: text(x), y: text(y) }));
  if (charges.length === 0) return null;
  const point = isObject(saved.point) ? saved.point : {};
  const pointCharge = isObject(saved.pointCharge) ? saved.pointCharge : {};
  return {
    positionUnit: unitIn('length', saved.positionUnit),
    charges,
    point: { x: text(point.x), y: text(point.y) },
    pointCharge: { value: text(pointCharge.value), unit: unitIn('charge', pointCharge.unit) },
    exampleIndex: exampleIndexIn(several.examples, saved.exampleIndex),
    target: saved.target === 'E' || saved.target === 'F' ? saved.target : null,
  };
}

// A Series & parallel screen (resistors or capacitors), checked against its own case.
function unpackCombination(saved, { tabId, kind, category, max, targets }) {
  if (!isObject(saved) || !Array.isArray(saved.parts)) return null;
  const combo = TOPICS.find((tab) => tab.id === tabId).cases.find((topic) => topic.kind === kind);
  const parts = saved.parts
    .filter(isObject)
    .slice(0, max)
    .map(({ value, unit }) => ({ value: text(value), unit: unitIn(category, unit) }));
  if (parts.length === 0) return null;
  const battery = isObject(saved.battery) ? saved.battery : {};
  return {
    mode: ['parallel', 'mixed'].includes(saved.mode) ? saved.mode : 'series',
    connection: text(saved.connection).slice(0, 200),
    parts,
    battery: { value: text(battery.value), unit: unitIn('voltage', battery.unit) },
    exampleIndex: exampleIndexIn(combo.examples, saved.exampleIndex),
    target: targets.includes(saved.target) ? saved.target : null,
  };
}
