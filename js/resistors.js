// Series and parallel resistors on a battery: the equivalent resistance, the total current, and
// each resistor's current, voltage and power. All values are SI: ohms, volts, amps, watts.

// The most resistors the Series & parallel screen takes.
export const MAX_RESISTORS = 6;

// `resistances` is a list of ohms; `mode` is 'series' or 'parallel'; `voltage` is the battery's
// volts, or null when only R_eq is wanted. Returns { Req, I, each: [{ R, I, V, P }] } (I and each
// only with a voltage), or { error } for a resistance that isn't above zero.
export function combineResistors(resistances, mode, voltage) {
  const bad = resistances.findIndex((R) => !(R > 0));
  if (bad !== -1) return { error: `R${bad + 1} must be greater than zero. A resistor with no resistance is just a wire.` };
  const Req =
    mode === 'series'
      ? resistances.reduce((total, R) => total + R, 0)
      : 1 / resistances.reduce((total, R) => total + 1 / R, 0);
  if (voltage === null) return { Req };
  const I = voltage / Req;
  // In series every resistor carries the same current; in parallel every one has the full voltage.
  const each = resistances.map((R) => {
    const current = mode === 'series' ? I : voltage / R;
    const drop = mode === 'series' ? I * R : voltage;
    return { R, I: current, V: drop, P: current * drop };
  });
  return { Req, I, each };
}

// What still has to be typed before `target` ('Req', 'I' for the total current, or 'each' for
// every resistor's current, voltage and power) can be found. `known`: { parts, voltage }.
export function missingForResistors(target, known) {
  const missing = [];
  if (!known.parts) missing.push('at least one resistance');
  if (target !== 'Req' && !known.voltage) missing.push('the battery voltage');
  return missing;
}
