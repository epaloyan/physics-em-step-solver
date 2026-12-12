// The formula sheet: every equation in the app, grouped by tab, with a line on when to use it.
// It is built from the same equation data the solver uses, so new equations appear automatically;
// only the "Use when" lines below are written by hand.

import { ADVANCED_LABEL, BRANCHES, CONSTANTS, isAdvanced, TOPICS } from './topics.js';
import { conversionsHtml } from './unitConversions.js';
import { setupQuickSearch } from './quickSearch.js';

export const WHEN_TO_USE = {
  'the field at the center of a charged semicircle': 'Charge is spread evenly along a half circle and you want the field at its center.',
  'the charge of a uniform semicircle': 'You know a semicircle’s charge per length and radius and want its total charge, or the reverse.',
  'the field past the λ = 0 end of a rod with λ = Ax': 'A rod’s charge per length grows evenly from 0 at one end (λ = Ax), and P is on its line past that end.',
  'the charge of a rod with λ = Ax': 'A rod’s charge per length is λ = Ax and you want its total charge, or A from the total charge.',
  'the field at the center of a charged hemisphere': 'Charge is spread evenly over a hemispherical shell and you want the field at the center of its open face.',
  'the charge of a uniform hemisphere': 'You know a hemisphere’s charge per area and radius and want its total charge, or the reverse.',
  'the wave speed relation c = fλ': 'You know a light or radio wave’s frequency and want its wavelength, or the reverse.',
  'period and frequency': 'You want the time for one cycle from the frequency, or the reverse.',
  'the field ratio in a light wave': 'You know one field amplitude of an electromagnetic wave and want the other: E = cB.',
  'intensity from the field amplitude': 'You want a wave’s intensity from its electric field amplitude, or the field from the intensity.',
  'intensity of a point source': 'A small source sends its power equally in all directions and you want the intensity at a distance, or the reverse.',
  'radiation pressure on an absorbing surface': 'Light hits a surface that absorbs it (black, or a solar panel) and you want the pressure, or the intensity from the pressure.',
  'radiation pressure on a reflecting surface': 'Light hits a mirror or a solar sail that reflects it straight back: twice the pressure of absorbing.',
  'force from radiation pressure': 'You know the radiation pressure and the area facing the light and want the force, or the reverse.',
  'the RL time constant': 'An inductor and a resistor share a circuit: τ = L/R sets how fast the current changes after a switch.',
  'current building up in an RL circuit': 'A battery has just been switched on across an inductor and resistor, and you want the current at a time t, or how long until it reaches a value.',
  'inductor voltage while the current builds': 'A battery has just been switched on across an inductor and resistor, and you want the inductor’s voltage at a time t; it starts at ε and dies away.',
  'current dying away in an RL circuit': 'The battery is taken out of an RL circuit and you want the current left at a time t, or how long until it drops to a value.',
  'inductor voltage while the current dies away': 'The battery is taken out of an RL circuit and you want the inductor’s voltage at a time t; it starts at I₀R and dies away.',
  'energy stored in an inductor': 'You want the energy an inductor holds while a current flows through it, or the current from the energy.',
  'the RC time constant': 'A capacitor charges or discharges through a resistor: τ = RC sets how fast, in seconds.',
  'charge on a charging capacitor': 'A battery is charging a capacitor through a resistor and you want its charge at a time t, or the time to reach a charge.',
  'voltage of a charging capacitor': 'A battery is charging a capacitor through a resistor and you want its voltage at a time t, or how long until it reaches a voltage.',
  'current while charging': 'A capacitor is charging through a resistor and you want the current at a time t; it starts at ε/R and dies away.',
  'charge on a discharging capacitor': 'A charged capacitor empties through a resistor and you want the charge left at a time t, or how long until it drops to a value.',
  'voltage of a discharging capacitor': 'A charged capacitor empties through a resistor and you want its voltage at a time t, or how long until it drops to a value.',
  'current while discharging': 'A charged capacitor empties through a resistor and you want the current at a time t; it starts at V₀/R and dies away.',
  "Coulomb's law": 'You know two point charges and the distance between them, and want the force (or one of the others).',
  'the point-charge field formula': 'You want the field a single point charge makes at some distance.',
  'the force-on-a-charge formula': 'A charge sits in a known field and you want the force on it, or the reverse.',
  'the potential of a point charge': 'You want the potential (a number, not a vector) at a distance from one point charge.',
  'the potential energy of two point charges': 'You want the stored energy of a pair of charges a known distance apart.',
  'the potential energy of a charge at a potential': 'You know the potential at a point and want the energy of a charge placed there.',
  'the change in potential energy': 'A charge moves through a known potential difference ΔV.',
  'energy conservation starting from rest': 'A charge starts at rest and the field speeds it up: lost potential energy becomes kinetic energy.',
  'the kinetic energy formula': 'You need to go between kinetic energy and speed.',
  "Ohm's law": 'You know two of voltage, current and resistance for one resistor.',
  'the power formula P = IV': 'You know the current and voltage of a device and want its power (or the reverse).',
  'the power formula P = I²R': 'You know the current through a resistor and its resistance, and want its power.',
  'the power formula P = V²/R': 'You know the voltage across a resistor and its resistance, and want its power (like a bulb’s rating).',
  'the definition of current': 'You know how much charge passes in some time and want the current (or the reverse).',
  'charge from a number of electrons': 'You want to count the electrons that make up a charge.',
  'the resistance of a wire': 'You know a wire’s material, length and cross-section and want its resistance.',
  'the area of a round wire': 'A problem gives a wire’s diameter and you need its cross-sectional area.',
  'the definition of capacitance': 'You know two of charge, voltage and capacitance for a capacitor.',
  'the parallel-plate formula': 'You know the plate area, the gap and the dielectric, and want C (or one of those).',
  'the dielectric formula': 'A dielectric fills a capacitor and you know C without it.',
  'the capacitor energy formula': 'You want the energy stored and know C and the voltage.',
  'the energy formula in terms of charge': 'You want the energy stored and know C and the charge (handy when the battery is disconnected).',
  'the uniform field between plates': 'You want the field between parallel plates from the voltage and the gap.',
  "Gauss's law outside a sphere": 'The point is outside a spherically symmetric charge (solid sphere, shell, or ρ that depends only on r).',
  "Gauss's law inside a solid sphere": 'The point is inside a sphere with charge spread evenly through its volume.',
  "Gauss's law inside a shell": 'The point is in the empty hollow of a thin charged shell, with no charge inside: the field is zero there.',
  "Gauss's law for an infinite plane": 'A large thin non-conducting sheet of charge, and the point is close compared to the sheet’s size. (Just outside a conducting plate, E = σ / ε₀ instead.)',
  "Gauss's law inside a sphere with ρ = k·rⁿ": 'The point is inside a sphere whose charge density changes with r as a power law.',
  "Gauss's law for an infinite line": 'A long thin wire or rod, and the point is close compared to its length.',
  "Gauss's law outside a cylinder": 'The point is outside a long uniformly charged cylinder: it acts like a line charge.',
  "Gauss's law inside a solid cylinder": 'The point is inside a long cylinder with charge spread evenly through its volume.',
  'the charge of a uniformly charged sphere': 'You know the volume charge density ρ and need the total charge Q (or the reverse).',
  'the charge of a uniformly charged shell': 'You know the surface charge density σ of a shell and need Q (or the reverse).',
  'the definition of surface charge density': 'You know a sheet’s total charge and area and need σ (or the reverse).',
  'the definition of charge per length': 'You know a rod’s total charge and length and need λ (or the reverse).',
  'the charge per length of a uniform cylinder': 'You know a cylinder’s volume charge density ρ and need λ (or the reverse).',
  'the total charge for ρ = k·rⁿ': 'You need the total charge of a sphere whose density follows ρ = k·rⁿ.',
  'the potential outside a sphere': 'You want V outside a spherically symmetric charge, taking V = 0 far away.',
  'the potential inside a solid sphere': 'You want V inside a uniformly charged solid sphere.',
  'the potential inside a shell': 'You want V inside a charged shell: it is the same everywhere inside.',
  'the magnetic force on a moving charge': 'A charge moves through a magnetic field.',
  'the force on a current-carrying wire': 'A straight wire carries current through a magnetic field.',
  'the field outside a long wire (Ampère’s law)': 'The point is outside a long straight wire, thin or thick.',
  'the field inside a thick wire (Ampère’s law)': 'The point is inside a thick wire with current spread evenly through it.',
  'the field inside a solenoid (Ampère’s law)': 'You want the field inside a long solenoid and know the turns per length.',
  'the definition of turns per length': 'You know a coil’s number of turns and length and need turns per length n (or the reverse).',
  'the field inside a toroid (Ampère’s law)': 'You want the field inside the core of a toroid (a doughnut-shaped coil).',
  'Faraday’s law': 'The magnetic flux through a coil changes, and you want the emf it induces (or how fast the flux changed).',
  'the change in magnetic flux': 'The field through a coil changes and you need the change in flux (field change × area × cos θ).',
  'motional emf': 'A rod or wire moves through a magnetic field, at right angles to it.',
  'the induced current': 'You know an induced emf and the circuit’s resistance, and want the current it drives.',
  'the Biot–Savart field on a loop’s axis': 'You want the magnetic field at a point on the axis of a circular loop, not just its center.',
  'the field on a charged ring’s axis': 'You want the electric field at a point on the axis of a uniformly charged ring.',
  'the charge of a uniform ring': 'You know a ring’s charge per length λ and need its total charge Q (or the reverse).',
  'the field on a charged disk’s axis': 'You want the electric field on the axis of a uniformly charged disk, near it or far from it.',
  'the charge of a uniform disk': 'You know a disk’s charge per area σ and need its total charge Q (or the reverse).',
  'the field beside the middle of a rod': 'A rod is too short to count as an infinite line, and P is straight out from its middle.',
  'the field past the end of a rod': 'P is on a charged rod’s own line, beyond one end.',
  'the field straight out from a rod': 'P is anywhere beside a charged rod, not just at its middle: the part of E at right angles to the rod.',
  'the potential beside a rod': 'You want V (not E) anywhere near a charged rod, including on its line past an end.',
  'the field along a rod': 'P is anywhere beside a charged rod: the part of E along the rod, which only cancels beside the middle.',
  'the size of the field from its parts': 'You have both parts of E (straight out and along the rod) and want its size.',
  'the direction of the field': 'You have both parts of E and want the way it points, as an angle from the rod.',
  'the charge of a uniform rod': 'You know a rod’s charge per length λ and need its total charge Q (or the reverse).',
  'the Biot–Savart field of a finite wire': 'A straight wire is too short to count as infinite, or P is off to one side of it.',
  'the angle to a wire’s starting end': 'You know where P sits along a finite wire (s) and how far from it (d), and need θ₁ for Biot–Savart.',
  'the Biot–Savart field at an arc’s center': 'A wire bent into part of a circle, and you want B at the circle’s center. Add straight pieces separately (a straight wire pointing at the center adds nothing).',
  'the force from a plane’s image charge': 'A point charge near a large grounded conductor, and you want the pull toward it.',
  'the charge induced on a grounded plane': 'A point charge near a large grounded conductor, and you want how much charge gathers on the surface at a spot.',
  'the work to bring a charge near a grounded plane': 'You want the energy of a charge near a grounded plane. It’s half the energy of the charge and its image as two real charges.',
  'the image charge for a grounded sphere': 'A point charge outside a grounded conducting sphere: the image charge that keeps the sphere at V = 0 (also the total induced charge).',
  'where a sphere’s image charge sits': 'A point charge outside a grounded sphere: where inside the sphere to put the image charge.',
  'the force between a charge and its image': 'You have the image charge and where it sits, and want the force on the real charge.',
  'the dipole moment': 'Two equal and opposite charges close together: p = qd, pointing from −q to +q.',
  'the potential of a dipole': 'You want V far from a dipole (r much bigger than d), at a known angle from its axis.',
  'the radial field of a dipole': 'You want the part of a dipole’s far field pointing straight out from its center.',
  'the sideways field of a dipole': 'You want the part of a dipole’s far field pointing around it, at right angles to r.',
  'the field of a dipole': 'You want the size of a dipole’s field far away (r much bigger than d), at a known angle from its axis.',
  'the torque on a dipole': 'A dipole sits in a uniform field at an angle: how hard the field twists it.',
  'the energy of a dipole in a field': 'You want a dipole’s potential energy in a uniform field, or which way it settles.',
  'the work to turn a dipole': 'You turn a dipole in a uniform field from one angle to another and want the work.',
  'the bound surface charge of a polarized sphere': 'A sphere with the same polarization everywhere: the bound charge at a point on its surface.',
  'the field inside a uniformly polarized sphere': 'You want the field inside a uniformly polarized sphere. It is uniform and points against P.',
  'the dipole moment of a polarized sphere': 'You want the total dipole moment of a uniformly polarized sphere, or its field outside.',
  'the bound volume charge for P = kr': 'Polarization that spreads out (P = kr outward) leaves bound charge inside: ρ_b = −∇·P.',
  'the bound surface charge for P = kr': 'The bound charge on the surface of a sphere with P = kr outward.',
  'the field inside a sphere with P = kr': 'You want E inside a sphere with P = kr outward, from Gauss’s law with the bound charge.',
  'the polarization of a linear dielectric': 'A material where P is proportional to E, and you know the susceptibility χₑ.',
  'the dielectric constant from the susceptibility': 'You have χₑ and need εᵣ, or the reverse.',
  'the displacement field in a linear dielectric': 'You want D in a linear dielectric from E and εᵣ (D = ε₀E + P).',
  'D from the free charge on a plate': 'D next to a capacitor plate, from Gauss’s law for D: it depends only on the free charge.',
  'the field in a filled capacitor': 'A capacitor filled with a dielectric: the field from the free charge and εᵣ.',
  'the bound charge next to a capacitor plate': 'A capacitor filled with a dielectric: the bound charge on the dielectric’s face next to a plate.',
  'the angle to a wire’s far end': 'You know a finite wire’s length L, where P sits along it (s) and how far from it (d), and need θ₂ for Biot–Savart.',
};

// The general laws the setup cards start from. The solver uses their results for each shape,
// so these are listed by hand, at the top of their tab's group.
const GENERAL_LAWS = {
  gauss: [
    {
      name: "Gauss's law (integral form)",
      formHtml: '∮ <b><i>E</i></b> · d<b><i>A</i></b> = <i>Q</i><sub>enc</sub> / <i>ε</i><sub>0</sub>',
      when: 'The charge has enough symmetry (sphere, cylinder, plane) that E is constant over a closed surface you choose.',
    },
    {
      name: 'potential from the field',
      formHtml: '<i>V</i>(<i>r</i>) = −∫<sub>∞</sub><sup><i>r</i></sup> <i>E</i> d<i>r′</i>',
      when: 'You know E everywhere along a path and want the potential, taking V = 0 far away.',
    },
  ],
  'charge-integrals': [
    {
      name: 'the field of a continuous charge',
      formHtml: '<b><i>E</i></b> = ∫ <i>k</i>·d<i>q</i> / <i>r</i>² (as vectors)',
      when: 'The charge is spread along a shape without enough symmetry for Gauss’s law: add up the field of each small piece dq.',
    },
  ],
  images: [
    {
      name: 'the method of images',
      formHtml: '<i>V</i><sub>surface</sub> = 0 from image charges',
      when: 'A point charge near a grounded conductor with a simple shape (a plane or a sphere): replace the conductor with image charges that keep V = 0 on its surface. By the uniqueness theorem, the field outside matches the real one.',
    },
  ],
  ampere: [
    {
      name: "Ampère's law (integral form)",
      formHtml: '∮ <b><i>B</i></b> · d<b><i>l</i></b> = <i>μ</i><sub>0</sub>·<i>I</i><sub>enc</sub>',
      when: 'The current has enough symmetry (long wire, solenoid, toroid) that B is constant along a loop you choose.',
    },
  ],
  'biot-savart': [
    {
      name: 'the Biot–Savart law',
      formHtml: 'd<b><i>B</i></b> = (<i>μ</i><sub>0</sub> / 4π)·<i>I</i>·d<b><i>l</i></b> × <b><i>r̂</i></b> / <i>r</i>²',
      when: 'You want B from a current without enough symmetry for Ampère’s law: add up the field of each small piece of wire.',
    },
  ],
};

// Superposition doesn't use the equation solver, so its formula is listed by hand.
const withSymbols = (text, variables) =>
  text.replace(/\{(\w+)\}/g, (_, key) => CONSTANTS[key]?.symbol ?? variables[key]?.symbol ?? key);

// Where an equation lives inside a tab with cases, like "Solid sphere · inside".
function caseLabel(tab, item) {
  const shape = tab.shapes.find((candidate) => candidate.id === item.shape)?.label ?? '';
  return item.region ? `${shape} · ${item.region}` : shape;
}

// One group per tab, each with its entries: { name, formHtml, when, tabId, caseId, where }.
// An equation shared by several cases (like the field outside a sphere) is listed once.
export function formulaGroups() {
  return TOPICS.map((tab) => {
    const seen = new Set();
    const entries = (GENERAL_LAWS[tab.id] ?? []).map((law) => ({ ...law, tabId: tab.id, caseId: null, where: 'General law' }));
    for (const item of tab.cases ?? [tab]) {
      // Cases with their own screen (Several charges, Series & parallel) list their formulas directly.
      if (item.formulas) {
        for (const formula of item.formulas) entries.push({ ...formula, tabId: tab.id, caseId: item.id, where: caseLabel(tab, item) });
        continue;
      }
      for (const equation of item.equations) {
        if (seen.has(equation.name)) continue;
        seen.add(equation.name);
        entries.push({
          name: equation.name,
          formHtml: withSymbols(equation.form, item.variables),
          when: WHEN_TO_USE[equation.name],
          tabId: tab.id,
          caseId: tab.cases ? item.id : null,
          where: tab.cases ? caseLabel(tab, item) : '',
          // Extra words people might search for: the situation and the quantities involved.
          keywords: `${item.title ?? ''} ${equation.variables.map((key) => item.variables[key].name).join(' ')}`,
        });
      }
    }
    return { tab, entries };
  });
}

export const plainText = (html) => html.replace(/<[^>]+>/g, '');

// Words that don't help find a formula, so a search like "find the field inside a sphere" works.
const FILLER_WORDS = new Set(['a', 'an', 'the', 'of', 'for', 'to', 'in', 'find', 'what', 'is', 'at', 'how', 'do', 'i', 'my', 'with', 'want', 'get', 'near', 'around']);

// Lowercase, without accents or apostrophes, so "ampere's" finds "Ampère’s" and "ohms" finds "Ohm's".
const normalize = (text) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’‘]/g, '')
    .toLowerCase();

// The words of a search that count, without filler words.
const searchWords = (query) =>
  normalize(query)
    .split(/\s+/)
    .filter((word) => word && !FILLER_WORDS.has(word));

// True when every word of the search appears somewhere in the text.
export function matchesSearch(text, query) {
  const haystack = normalize(text);
  return searchWords(query).every((word) => haystack.includes(word));
}

const searchableText = (entry, tab) =>
  `${entry.name} ${plainText(entry.formHtml)} ${entry.when} ${entry.where} ${tab.label} ${entry.keywords ?? ''}`;

// How well an entry matches: a word in the formula's name counts most, then in its situation
// (the tab, shape, variables), then only in its description or formula.
function relevance(entry, tab, words) {
  const name = normalize(entry.name);
  const situation = normalize(`${entry.where} ${tab.label} ${entry.keywords ?? ''}`);
  return words.reduce((score, word) => score + (name.includes(word) ? 3 : situation.includes(word) ? 2 : 1), 0);
}

// Every formula matching the search, best match first (ties stay in tab order), each with its tab's label.
export function searchFormulas(query) {
  const words = searchWords(query);
  return formulaGroups()
    .flatMap(({ tab, entries }) =>
      entries
        .filter((entry) => matchesSearch(searchableText(entry, tab), query))
        .map((entry) => ({ ...entry, tabLabel: tab.label, score: relevance(entry, tab, words) })),
    )
    .sort((a, b) => b.score - a.score);
}
const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// Draws one view into `container`: 'formulas' (the searchable sheet) or 'conversions' (unit
// prefixes). `openEntry(entry)` is called when a formula is tapped.
export function showFormulaSheet(container, openEntry, view = 'formulas') {
  if (view === 'conversions') {
    container.innerHTML = `<div class="card sheet-intro">
        <h2>Unit conversions</h2>
        <p class="blurb">How metric prefixes like k, M, m and c convert to the base unit, with worked examples.</p>
      </div>
      <div class="sheet-groups">${conversionsHtml()}</div>`;
    return;
  }

  const groups = formulaGroups();
  container.innerHTML = `<div class="card sheet-intro">
      <h2>Formula sheet</h2>
      <p class="blurb">Every equation in the app, with when to use it. Tap one to solve with it.</p>
      <div class="quick-search">
        <label class="picker-label" for="formula-search">Search by name, quantity or symbol</label>
        <input id="formula-search" type="search" autocomplete="off" spellcheck="false" placeholder="e.g. solenoid, energy, κ">
        <ul class="quick-results" id="sheet-results" hidden></ul>
      </div>
    </div>
    <div class="sheet-groups" id="sheet-groups"></div>`;
  const groupsEl = container.querySelector('#sheet-groups');
  const searchEl = container.querySelector('#formula-search');

  const render = () => {
    const matches = (entry, tab) => matchesSearch(searchableText(entry, tab), searchEl.value);
    const visible = groups
      .map(({ tab, entries }) => ({ tab, entries: entries.filter((entry) => matches(entry, tab)) }))
      .filter(({ entries }) => entries.length);

    const groupHtml = ({ tab, entries }) => `<section class="card sheet-group">
              <h3>${tab.label}</h3>
              <ul>${entries
                .map(
                  (entry) => `<li><button type="button" class="sheet-entry" data-tab="${entry.tabId}" data-case="${entry.caseId ?? ''}" data-name="${entry.name}">
                    <span class="sheet-form">${entry.formHtml}</span>
                    <span class="sheet-name">${capitalize(entry.name)}${entry.where ? ` <span class="sheet-where">${entry.where}</span>` : ''}</span>
                    <span class="sheet-when"><b>Use when:</b> ${entry.when}</span>
                  </button></li>`,
                )
                .join('')}</ul>
            </section>`;
    // One section per category, Electricity then Magnetism, each holding its tabs' groups.
    const sections = BRANCHES.map((branch) => ({ branch, groups: visible.filter(({ tab }) => tab.branch === branch.id) }))
      .filter(({ groups }) => groups.length)
      .map(({ branch, groups }) => {
        const advanced = groups.filter(({ tab }) => isAdvanced(tab));
        const advancedHtml = advanced.length ? `<h3 class="sheet-subcategory">${ADVANCED_LABEL}</h3>${advanced.map(groupHtml).join('')}` : '';
        return `<h2 class="sheet-category">${branch.label}</h2>${groups.filter(({ tab }) => !isAdvanced(tab)).map(groupHtml).join('')}${advancedHtml}`;
      })
      .join('');

    groupsEl.innerHTML = visible.length
      ? sections
      : `<div class="message hint"><h3>No matches</h3><p>No formulas match “${searchEl.value.replace(/[&<>"]/g, '')}”. Try a quantity like charge, field or energy.</p></div>`;

    groupsEl.querySelectorAll('.sheet-entry').forEach((button) =>
      button.addEventListener('click', () => openEntry({ tabId: button.dataset.tab, caseId: button.dataset.case || null })),
    );
  };

  searchEl.addEventListener('input', render);
  render();

  // Picking a suggestion shows the whole sheet again and scrolls to that formula's card.
  setupQuickSearch(searchEl, container.querySelector('#sheet-results'), (entry) => {
    render();
    const card = [...groupsEl.querySelectorAll('.sheet-entry')].find(
      (button) => button.dataset.name === entry.name && button.dataset.tab === entry.tabId,
    );
    if (!card) return;
    card.scrollIntoView({ block: 'center' });
    card.classList.add('highlight');
    setTimeout(() => card.classList.remove('highlight'), 2500);
  });
}
