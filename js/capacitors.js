// Series and parallel capacitors on a battery: the equivalent capacitance, the total charge, and
// each capacitor's charge, voltage and stored energy. All values are SI: farads, volts, coulombs,
// joules. The rules are the reverse of resistors: capacitances add in parallel.

// The most capacitors the Series & parallel screen takes.
export const MAX_CAPACITORS = 6;

// `capacitances` is a list of farads; `mode` is 'series' or 'parallel'; `voltage` is the battery's
// volts, or null when only C_eq is wanted. Returns { Ceq, Q, each: [{ C, Q, V, U }] } (Q and each
// only with a voltage), or { error } for a capacitance that isn't above zero.
export function combineCapacitors(capacitances, mode, voltage) {
  const bad = capacitances.findIndex((C) => !(C > 0));
  if (bad !== -1) return { error: `C${bad + 1} must be greater than zero.` };
  const Ceq =
    mode === 'parallel'
      ? capacitances.reduce((total, C) => total + C, 0)
      : 1 / capacitances.reduce((total, C) => total + 1 / C, 0);
  if (voltage === null) return { Ceq };
  const Q = Ceq * voltage;
  // In series every capacitor holds the same charge; in parallel every one has the full voltage.
  const each = capacitances.map((C) => {
    const charge = mode === 'series' ? Q : C * voltage;
    const drop = mode === 'series' ? Q / C : voltage;
    return { C, Q: charge, V: drop, U: 0.5 * charge * drop };
  });
  return { Ceq, Q, each };
}

// What still has to be typed before `target` ('Ceq', 'Q' for the total charge, or 'each') can be
// found. `known`: { parts, voltage }.
export function missingForCapacitors(target, known) {
  const missing = [];
  if (!known.parts) missing.push('at least one capacitance');
  if (target !== 'Ceq' && !known.voltage) missing.push('the battery voltage');
  return missing;
}
