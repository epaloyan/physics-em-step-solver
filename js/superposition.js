// Superposition: the net electric field at a point is the vector sum of each charge's field.
// All values are SI: charges in C, positions in m.

import { COULOMB_K } from './topics.js';

// The most charges the Several charges screen takes.
export const MAX_CHARGES = 6;

// `charges` is a list of { q, x, y }; `point` is { x, y }.
// Returns { contributions, Ex, Ey, magnitude, angle } with the angle in radians from +x,
// or { error } when P sits exactly on a charge, where that charge's field is undefined.
export function superpose(charges, point) {
  const contributions = [];
  for (const [index, { q, x, y }] of charges.entries()) {
    const dx = point.x - x;
    const dy = point.y - y;
    const r = Math.hypot(dx, dy);
    if (r === 0) {
      return { error: `P is at the same spot as charge ${index + 1}, where its field is undefined. Move P or that charge.` };
    }
    // E = k·q·(r vector) / r³: away from a positive charge, toward a negative one.
    const scale = (COULOMB_K * q) / r ** 3;
    contributions.push({ q, x, y, dx, dy, r, magnitude: (COULOMB_K * Math.abs(q)) / r ** 2, Ex: scale * dx, Ey: scale * dy });
  }
  const Ex = contributions.reduce((total, part) => total + part.Ex, 0);
  const Ey = contributions.reduce((total, part) => total + part.Ey, 0);
  return { contributions, Ex, Ey, magnitude: Math.hypot(Ex, Ey), angle: Math.atan2(Ey, Ex) };
}

// What still has to be typed before `target` ('E' for the net field, 'F' for the net force on a
// charge at P) can be found. `known` says which parts are filled in: { charges, point, pointCharge }.
export function missingForSuperposition(target, known) {
  const missing = [];
  if (!known.charges) missing.push('at least one charge with its x and y position');
  if (!known.point) missing.push('the position of P');
  if (target === 'F' && !known.pointCharge) missing.push('the charge at P');
  return missing;
}

// Which of E and F can be found from what's typed, for pressing Enter.
export const findableForSuperposition = (known) =>
  ['E', 'F'].filter((target) => missingForSuperposition(target, known).length === 0);
