// Small diagrams of each Gaussian surface. The charge is drawn in the accent color;
// the Gaussian surface is dashed.

const CENTER = 90;
const CHARGE_RADIUS = 46;
const CYLINDER_RADIUS = 28;

// A labeled radius line from the center at the given angle (degrees, 0 = right, counterclockwise).
// `labelAt` is how far along the line the label sits, from 0 (center) to 1 (end).
function radiusLine(length, angle, label, labelAt = 0.5) {
  const radians = (angle * Math.PI) / 180;
  const x = CENTER + length * Math.cos(radians);
  const y = CENTER - length * Math.sin(radians);
  const labelX = CENTER + length * labelAt * Math.cos(radians) + 8 * Math.sin(radians);
  const labelY = CENTER - length * labelAt * Math.sin(radians) + 8 * Math.cos(radians) + 4;
  return `<line class="radius" x1="${CENTER}" y1="${CENTER}" x2="${x}" y2="${y}"/>
    <text x="${labelX}" y="${labelY}">${label}</text>`;
}

function sphere({ solid, gaussRadius, description }) {
  return `<svg class="sketch" viewBox="0 0 180 180" role="img" aria-label="${description}">
    <circle class="${solid ? 'charge-solid' : 'charge-shell'}" cx="${CENTER}" cy="${CENTER}" r="${CHARGE_RADIUS}"/>
    <circle class="gauss-surface" cx="${CENTER}" cy="${CENTER}" r="${gaussRadius}"/>
    ${radiusLine(CHARGE_RADIUS, 200, 'R', gaussRadius < CHARGE_RADIUS ? 0.8 : 0.5)}
    ${radiusLine(gaussRadius, 35, 'r')}
    <circle class="center-dot" cx="${CENTER}" cy="${CENTER}" r="2.5"/>
  </svg>`;
}

const plane = `<svg class="sketch" viewBox="0 0 180 180" role="img" aria-label="A charged plane seen edge-on, with a dashed pillbox crossing it and E pointing away on both sides">
  <defs><marker id="arrowhead" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" class="arrowhead"/></marker></defs>
  <line class="charge-plane" x1="90" y1="12" x2="90" y2="168"/>
  <rect class="gauss-surface" x="58" y="62" width="64" height="56" rx="3"/>
  <line class="field-arrow" x1="124" y1="90" x2="168" y2="90" marker-end="url(#arrowhead)"/>
  <line class="field-arrow" x1="56" y1="90" x2="12" y2="90" marker-end="url(#arrowhead)"/>
  <text x="146" y="80">E</text>
  <text x="28" y="80">E</text>
  <text x="128" y="136">A</text>
  <text x="44" y="136">A</text>
</svg>`;

// A side view of a line or solid cylinder (axis left to right) with a dashed Gaussian cylinder.
function cylinder({ solid, gaussRadius, description }) {
  const axisY = 90;
  const left = 50;
  const right = 130;
  const charge = solid
    ? `<rect class="charge-solid" x="8" y="${axisY - CYLINDER_RADIUS}" width="164" height="${2 * CYLINDER_RADIUS}"/>`
    : `<line class="charge-plane" x1="8" y1="${axisY}" x2="172" y2="${axisY}"/>`;
  const radiusLabel = solid
    ? `<line class="radius" x1="155" y1="${axisY}" x2="155" y2="${axisY + CYLINDER_RADIUS}"/>
    <text x="160" y="${axisY + CYLINDER_RADIUS / 2 + 5}">R</text>`
    : '';
  return `<svg class="sketch" viewBox="0 0 180 180" role="img" aria-label="${description}">
    ${charge}
    <path class="gauss-surface" d="M${left} ${axisY - gaussRadius} H${right} M${left} ${axisY + gaussRadius} H${right}"/>
    <ellipse class="gauss-surface" cx="${left}" cy="${axisY}" rx="7" ry="${gaussRadius}"/>
    <ellipse class="gauss-surface" cx="${right}" cy="${axisY}" rx="7" ry="${gaussRadius}"/>
    <line class="radius" x1="90" y1="${axisY}" x2="90" y2="${axisY - gaussRadius}"/>
    <text x="95" y="${axisY - gaussRadius / 2 + 5}">r</text>
    ${radiusLabel}
    <text x="86" y="${axisY + Math.max(gaussRadius, solid ? CYLINDER_RADIUS : 0) + 18}">L</text>
  </svg>`;
}

// A current loop seen at an angle, with P on its axis.
const loopAxis = `<svg class="sketch" viewBox="0 0 180 180" role="img" aria-label="A circular current loop of radius R seen at an angle, with point P on its axis a distance z from the center">
  <line class="radius" x1="12" y1="90" x2="172" y2="90" stroke-dasharray="3 4"/>
  <ellipse class="wire" cx="50" cy="90" rx="13" ry="44"/>
  <line class="radius" x1="50" y1="90" x2="50" y2="46"/>
  <text x="34" y="70">R</text>
  <line class="radius" x1="50" y1="46" x2="140" y2="90"/>
  <text x="98" y="60">r</text>
  <line class="radius" x1="50" y1="150" x2="140" y2="150"/>
  <line class="radius" x1="50" y1="145" x2="50" y2="155"/>
  <line class="radius" x1="140" y1="145" x2="140" y2="155"/>
  <text x="91" y="168">z</text>
  <circle class="center-dot" cx="140" cy="90" r="4"/>
  <text x="148" y="84">P</text>
</svg>`;

// A charged ring seen at an angle, with P on its axis and one piece dq marked.
const ringAxis = `<svg class="sketch" viewBox="0 0 180 180" role="img" aria-label="A charged ring of radius R seen at an angle, with point P on its axis a distance z from the center and a small piece dq a distance r from P">
  <line class="radius" x1="12" y1="90" x2="172" y2="90" stroke-dasharray="3 4"/>
  <ellipse class="charge-shell" cx="50" cy="90" rx="13" ry="44"/>
  <line class="radius" x1="50" y1="90" x2="50" y2="46"/>
  <text x="34" y="70">R</text>
  <circle class="center-dot" cx="50" cy="46" r="3.5"/>
  <text x="38" y="38">dq</text>
  <line class="radius" x1="50" y1="46" x2="140" y2="90"/>
  <text x="98" y="60">r</text>
  <line class="radius" x1="50" y1="150" x2="140" y2="150"/>
  <line class="radius" x1="50" y1="145" x2="50" y2="155"/>
  <line class="radius" x1="140" y1="145" x2="140" y2="155"/>
  <text x="91" y="168">z</text>
  <circle class="center-dot" cx="140" cy="90" r="4"/>
  <text x="148" y="84">P</text>
</svg>`;

// A charged disk seen at an angle, with one thin ring of radius s and P on its axis.
const diskAxis = `<svg class="sketch" viewBox="0 0 180 180" role="img" aria-label="A charged disk of radius R seen at an angle, with a thin ring of radius s marked on it and point P on its axis a distance z from the center">
  <line class="radius" x1="12" y1="90" x2="172" y2="90" stroke-dasharray="3 4"/>
  <ellipse class="charge-solid" cx="50" cy="90" rx="13" ry="44"/>
  <ellipse class="gauss-surface" cx="50" cy="90" rx="7" ry="24"/>
  <line class="radius" x1="50" y1="90" x2="50" y2="46"/>
  <text x="30" y="56">R</text>
  <text x="58" y="72">s</text>
  <line class="radius" x1="50" y1="150" x2="140" y2="150"/>
  <line class="radius" x1="50" y1="145" x2="50" y2="155"/>
  <line class="radius" x1="140" y1="145" x2="140" y2="155"/>
  <text x="91" y="168">z</text>
  <circle class="center-dot" cx="140" cy="90" r="4"/>
  <text x="148" y="84">P</text>
</svg>`;

// A charged rod with P beside its middle, and one piece dx at position x.
const rodMiddle = `<svg class="sketch" viewBox="0 0 180 180" role="img" aria-label="A charged rod of length L with point P a distance d from its middle, and a small piece dq a distance r from P">
  <line class="charge-plane" x1="20" y1="130" x2="160" y2="130"/>
  <line class="radius" x1="90" y1="130" x2="90" y2="50"/>
  <text x="96" y="94">d</text>
  <circle class="center-dot" cx="130" cy="130" r="3.5"/>
  <text x="124" y="150">dq</text>
  <line class="radius" x1="130" y1="130" x2="90" y2="50"/>
  <text x="116" y="86">r</text>
  <circle class="center-dot" cx="90" cy="50" r="4"/>
  <text x="98" y="46">P</text>
  <line class="radius" x1="20" y1="162" x2="160" y2="162"/>
  <line class="radius" x1="20" y1="157" x2="20" y2="167"/>
  <line class="radius" x1="160" y1="157" x2="160" y2="167"/>
  <text x="86" y="176">L</text>
</svg>`;

// A charged rod with P on its line, past one end.
const rodEnd = `<svg class="sketch" viewBox="0 0 180 180" role="img" aria-label="A charged rod of length L with point P on its line a distance d past one end">
  <line class="charge-plane" x1="14" y1="90" x2="114" y2="90"/>
  <circle class="center-dot" cx="160" cy="90" r="4"/>
  <text x="156" y="78">P</text>
  <line class="radius" x1="14" y1="118" x2="114" y2="118"/>
  <line class="radius" x1="14" y1="113" x2="14" y2="123"/>
  <line class="radius" x1="114" y1="113" x2="114" y2="123"/>
  <text x="60" y="134">L</text>
  <line class="radius" x1="114" y1="118" x2="160" y2="118"/>
  <line class="radius" x1="160" y1="113" x2="160" y2="123"/>
  <text x="133" y="134">d</text>
</svg>`;

// A charged rod with P off to one side: d from the rod's line, beside the point s along the rod
// from its starting end, and one piece dq a distance r from P.
const rodAny = `<svg class="sketch" viewBox="0 0 180 180" role="img" aria-label="A charged rod of length L with point P a distance d from its line, beside the point a distance s along the rod from its starting end, and a small piece dq a distance r from P">
  <line class="charge-plane" x1="20" y1="110" x2="140" y2="110"/>
  <line class="radius" x1="120" y1="110" x2="120" y2="40" stroke-dasharray="3 4"/>
  <text x="126" y="80">d</text>
  <circle class="center-dot" cx="120" cy="40" r="4"/>
  <text x="128" y="36">P</text>
  <circle class="center-dot" cx="64" cy="110" r="3.5"/>
  <text x="58" y="102">dq</text>
  <line class="radius" x1="64" y1="110" x2="120" y2="40"/>
  <text x="84" y="70">r</text>
  <line class="radius" x1="20" y1="132" x2="120" y2="132"/>
  <line class="radius" x1="20" y1="127" x2="20" y2="137"/>
  <line class="radius" x1="120" y1="127" x2="120" y2="137"/>
  <text x="66" y="148">s</text>
  <line class="radius" x1="20" y1="160" x2="140" y2="160"/>
  <line class="radius" x1="20" y1="155" x2="20" y2="165"/>
  <line class="radius" x1="140" y1="155" x2="140" y2="165"/>
  <text x="76" y="176">L</text>
  <text x="6" y="100">start</text>
</svg>`;

// A semicircle of charge with P at its center, one piece dq at angle θ, and its distance R.
const semicircleArc = `<svg class="sketch" viewBox="0 0 180 180" role="img" aria-label="A charged semicircle of radius R with point P at its center and a small piece dq at angle theta">
  <path class="charge-shell" d="M 30 120 A 60 60 0 0 1 150 120" fill="none"/>
  <line class="radius" x1="20" y1="120" x2="160" y2="120" stroke-dasharray="3 4"/>
  <line class="radius" x1="90" y1="120" x2="132.4" y2="77.6"/>
  <circle class="center-dot" cx="132.4" cy="77.6" r="3.5"/>
  <text x="138" y="72">dq</text>
  <text x="104" y="92">R</text>
  <path class="radius" d="M 112 120 A 22 22 0 0 0 105.6 104.4" fill="none"/>
  <text x="116" y="112">θ</text>
  <circle class="center-dot" cx="90" cy="120" r="4"/>
  <text x="84" y="140">P</text>
</svg>`;

// A rod drawn thin at one end and thick at the other (λ = Ax), with P on its line past the thin end.
const rampRod = `<svg class="sketch" viewBox="0 0 180 180" role="img" aria-label="A charged rod whose charge grows from zero at one end, with point P on its line a distance d past the zero end">
  <path class="charge-solid" d="M 66 90 L 166 82 L 166 98 Z"/>
  <circle class="center-dot" cx="20" cy="90" r="4"/>
  <text x="16" y="78">P</text>
  <line class="radius" x1="20" y1="118" x2="66" y2="118"/>
  <line class="radius" x1="20" y1="113" x2="20" y2="123"/>
  <line class="radius" x1="66" y1="113" x2="66" y2="123"/>
  <text x="39" y="134">d</text>
  <line class="radius" x1="66" y1="118" x2="166" y2="118"/>
  <line class="radius" x1="166" y1="113" x2="166" y2="123"/>
  <text x="112" y="134">L</text>
  <text x="96" y="68">λ = Ax</text>
</svg>`;

// A hemispherical shell seen from the side, with one thin ring slice and P at the center of its open face.
const hemisphere = `<svg class="sketch" viewBox="0 0 180 180" role="img" aria-label="A charged hemispherical shell of radius R with a thin ring slice at angle theta and point P at the center of its open face">
  <path class="charge-shell" d="M 30 120 A 60 60 0 0 1 150 120" fill="none"/>
  <ellipse class="charge-shell" cx="90" cy="120" rx="60" ry="10" stroke-dasharray="3 4"/>
  <ellipse class="gauss-surface" cx="90" cy="77.6" rx="42.4" ry="7"/>
  <line class="radius" x1="90" y1="120" x2="90" y2="50" stroke-dasharray="3 4"/>
  <line class="radius" x1="90" y1="120" x2="132.4" y2="77.6"/>
  <text x="114" y="106">R</text>
  <path class="radius" d="M 90 100 A 20 20 0 0 1 104 106" fill="none"/>
  <text x="94" y="96">θ</text>
  <circle class="center-dot" cx="90" cy="120" r="4"/>
  <text x="84" y="144">P</text>
</svg>`;

// A straight wire with P off to one side: the perpendicular d, the angles to each end,
// and the wire's length L and P's position s along it, both measured from the starting end.
const finiteWire = `<svg class="sketch" viewBox="0 0 180 180" role="img" aria-label="A straight wire of length L with point P a distance d from it, beside the point a distance s along the wire from its starting end, and lines from P to the two ends at angles theta 1 and theta 2">
  <line class="wire" x1="70" y1="28" x2="70" y2="152"/>
  <line class="gauss-surface" x1="70" y1="112" x2="150" y2="112"/>
  <text x="106" y="128">d</text>
  <line class="radius" x1="150" y1="112" x2="70" y2="28"/>
  <line class="radius" x1="150" y1="112" x2="70" y2="152"/>
  <text x="114" y="98">θ₂</text>
  <text x="118" y="140">θ₁</text>
  <circle class="center-dot" cx="150" cy="112" r="4"/>
  <text x="158" y="116">P</text>
  <text x="66" y="20">I</text>
  <line class="radius" x1="50" y1="112" x2="50" y2="152"/>
  <line class="radius" x1="45" y1="112" x2="55" y2="112"/>
  <line class="radius" x1="45" y1="152" x2="55" y2="152"/>
  <text x="38" y="137">s</text>
  <line class="radius" x1="26" y1="28" x2="26" y2="152"/>
  <line class="radius" x1="21" y1="28" x2="31" y2="28"/>
  <line class="radius" x1="21" y1="152" x2="31" y2="152"/>
  <text x="12" y="95">L</text>
  <text x="54" y="172">start</text>
</svg>`;

// A circular arc of current spanning angle θ, with P at its center and the radius R.
const arcCenter = `<svg class="sketch" viewBox="0 0 180 180" role="img" aria-label="A circular arc of wire with radius R spanning an angle theta, carrying current I, with point P at its center">
  <path class="wire" d="M 150 120 A 60 60 0 0 0 47.6 77.6" fill="none"/>
  <polygon class="arrowhead" points="103,60.9 112.2,70.6 116.3,59.4"/>
  <text x="120" y="54">I</text>
  <line class="radius" x1="90" y1="120" x2="150" y2="120"/>
  <line class="radius" x1="90" y1="120" x2="47.6" y2="77.6"/>
  <text x="116" y="138">R</text>
  <path class="radius" d="M 108 120 A 18 18 0 0 0 77.3 107.3" fill="none"/>
  <text x="98" y="98">θ</text>
  <circle class="center-dot" cx="90" cy="120" r="4"/>
  <text x="80" y="142">P</text>
</svg>`;

// A charge q above a grounded plane, its image −q the same distance below, and a point on the
// plane a distance ρ along from the spot under q.
const imagePlane = `<svg class="sketch" viewBox="0 0 180 180" role="img" aria-label="A charge q a height d above a grounded plane at V = 0, its image charge minus q the same distance d below the plane, and a point on the plane a distance rho from the spot under q">
  <line class="charge-plane" x1="10" y1="100" x2="170" y2="100"/>
  <text x="12" y="92">V = 0</text>
  <line class="radius" x1="90" y1="50" x2="90" y2="100" stroke-dasharray="3 4"/>
  <text x="76" y="80">d</text>
  <line class="radius" x1="90" y1="104" x2="90" y2="150" stroke-dasharray="3 4"/>
  <text x="76" y="132">d</text>
  <circle class="center-dot" cx="90" cy="45" r="5"/>
  <text x="100" y="42">q</text>
  <circle class="gauss-surface" cx="90" cy="155" r="6"/>
  <text x="100" y="160">−q</text>
  <line class="radius" x1="90" y1="45" x2="145" y2="100"/>
  <circle class="center-dot" cx="145" cy="100" r="3"/>
  <text x="112" y="116">ρ</text>
  <text x="150" y="92">σ</text>
</svg>`;

// A grounded sphere of radius R, a charge q a distance a from its center, and the image q′ inside
// at b = R² / a.
const imageSphere = `<svg class="sketch" viewBox="0 0 180 180" role="img" aria-label="A grounded sphere of radius R at V = 0, a charge q a distance a from its center, and the image charge q prime inside the sphere a distance b from the center">
  <circle class="charge-shell" cx="60" cy="90" r="40" fill="none"/>
  <text x="44" y="42">V = 0</text>
  <line class="radius" x1="60" y1="90" x2="31.7" y2="61.7"/>
  <text x="34" y="86">R</text>
  <circle class="center-dot" cx="60" cy="90" r="2.5"/>
  <circle class="gauss-surface" cx="76" cy="90" r="5"/>
  <text x="70" y="80">q′</text>
  <circle class="center-dot" cx="160" cy="90" r="5"/>
  <text x="156" y="76">q</text>
  <line class="radius" x1="60" y1="140" x2="160" y2="140"/>
  <line class="radius" x1="60" y1="135" x2="60" y2="145"/>
  <line class="radius" x1="160" y1="135" x2="160" y2="145"/>
  <text x="106" y="156">a</text>
  <line class="radius" x1="60" y1="118" x2="76" y2="118"/>
  <line class="radius" x1="60" y1="114" x2="60" y2="122"/>
  <line class="radius" x1="76" y1="114" x2="76" y2="122"/>
  <text x="64" y="112">b</text>
</svg>`;

// A dipole (+q above −q, p pointing up) and a point P a distance r away at angle θ from p, with
// the two parts of its field there: E_r straight out and E_θ around.
const dipoleField = `<svg class="sketch" viewBox="0 0 180 180" role="img" aria-label="A dipole with plus q above minus q and its moment p pointing up, and a point P a distance r from its center at angle theta from p, where the field has a part E r straight out and a part E theta around">
  <defs><marker id="dipole-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10 z" class="arrowhead"/></marker></defs>
  <line class="radius" x1="60" y1="100" x2="60" y2="30" stroke-dasharray="3 4"/>
  <line class="field-arrow" x1="46" y1="114" x2="46" y2="86" marker-end="url(#dipole-head)"/>
  <text x="32" y="108">p</text>
  <circle class="center-dot" cx="60" cy="84" r="4"/>
  <text x="18" y="88">+q</text>
  <circle class="center-dot" cx="60" cy="116" r="4"/>
  <text x="66" y="124">−q</text>
  <line class="radius" x1="60" y1="100" x2="121.3" y2="48.6"/>
  <text x="96" y="86">r</text>
  <path class="radius" d="M 60 70 A 30 30 0 0 1 83 80.7" fill="none"/>
  <text x="68" y="62">θ</text>
  <circle class="center-dot" cx="121.3" cy="48.6" r="3.5"/>
  <text x="106" y="40">P</text>
  <line class="field-arrow" x1="121.3" y1="48.6" x2="140.5" y2="32.5" marker-end="url(#dipole-head)"/>
  <text x="144" y="32">E<tspan font-size="0.75em" dy="3">r</tspan></text>
  <line class="field-arrow" x1="121.3" y1="48.6" x2="137.4" y2="67.8" marker-end="url(#dipole-head)"/>
  <text x="142" y="78">E<tspan font-size="0.75em" dy="3">θ</tspan></text>
</svg>`;

// A dipole tilted at angle θ to a uniform field E, with equal and opposite forces qE on its ends.
const dipoleTorque = `<svg class="sketch" viewBox="0 0 180 180" role="img" aria-label="A dipole at angle theta to a uniform field E pointing right, with a force q E to the right on plus q and to the left on minus q, which twist it toward the field">
  <defs><marker id="torque-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10 z" class="arrowhead"/></marker></defs>
  <line class="field-arrow" x1="10" y1="28" x2="168" y2="28" marker-end="url(#torque-head)"/>
  <line class="field-arrow" x1="10" y1="164" x2="168" y2="164" marker-end="url(#torque-head)"/>
  <text x="150" y="20">E</text>
  <line class="radius" x1="90" y1="95" x2="128" y2="95" stroke-dasharray="3 4"/>
  <line class="wire" x1="63.2" y1="117.5" x2="116.8" y2="72.5"/>
  <circle class="center-dot" cx="116.8" cy="72.5" r="4.5"/>
  <text x="96" y="66">+q</text>
  <circle class="center-dot" cx="63.2" cy="117.5" r="4.5"/>
  <text x="60" y="138">−q</text>
  <line class="field-arrow" x1="116.8" y1="72.5" x2="148" y2="72.5" marker-end="url(#torque-head)"/>
  <text x="134" y="64">qE</text>
  <line class="field-arrow" x1="63.2" y1="117.5" x2="32" y2="117.5" marker-end="url(#torque-head)"/>
  <text x="22" y="110">qE</text>
  <path class="radius" d="M 112 95 A 22 22 0 0 0 106.9 80.9" fill="none"/>
  <text x="116" y="90">θ</text>
</svg>`;

// A uniformly polarized sphere: P pointing up everywhere inside, + bound charge on the top half and
// − on the bottom, and a surface point at angle θ from P.
const polarizedSphere = `<svg class="sketch" viewBox="0 0 180 180" role="img" aria-label="A sphere with uniform polarization P pointing up inside it, positive bound charge on its top half and negative on its bottom half, and a point on the surface at angle theta from P where the bound charge is sigma b">
  <defs><marker id="pol-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10 z" class="arrowhead"/></marker></defs>
  <circle class="charge-shell" cx="90" cy="95" r="55" fill="none"/>
  <line class="field-arrow" x1="58" y1="125" x2="58" y2="72" marker-end="url(#pol-head)"/>
  <line class="field-arrow" x1="76" y1="130" x2="76" y2="68" marker-end="url(#pol-head)"/>
  <text x="42" y="104">P</text>
  <line class="radius" x1="90" y1="95" x2="90" y2="62" stroke-dasharray="3 4"/>
  <line class="radius" x1="90" y1="95" x2="132.1" y2="59.6"/>
  <path class="radius" d="M 90 73 A 22 22 0 0 1 106.9 80.9" fill="none"/>
  <text x="95" y="70">θ</text>
  <text x="136" y="54">σ<tspan font-size="0.75em" dy="3">b</tspan></text>
  <text x="54" y="42">+</text>
  <text x="80" y="32">+</text>
  <text x="104" y="35">+</text>
  <text x="54" y="158">−</text>
  <text x="80" y="168">−</text>
  <text x="104" y="165">−</text>
</svg>`;

// A sphere with P = kr pointing straight out: negative bound charge spread through the inside and
// positive bound charge on the surface.
const radialSphere = `<svg class="sketch" viewBox="0 0 180 180" role="img" aria-label="A sphere whose polarization points straight out from the center and grows with distance, with negative bound charge rho b spread through the inside and positive bound charge sigma b on the surface">
  <defs><marker id="radial-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10 z" class="arrowhead"/></marker></defs>
  <circle class="charge-shell" cx="90" cy="90" r="55" fill="none"/>
  <line class="field-arrow" x1="104.0" y1="90.0" x2="130.0" y2="90.0" marker-end="url(#radial-head)"/>
  <line class="field-arrow" x1="97.0" y1="77.9" x2="110.0" y2="55.4" marker-end="url(#radial-head)"/>
  <line class="field-arrow" x1="83.0" y1="77.9" x2="70.0" y2="55.4" marker-end="url(#radial-head)"/>
  <line class="field-arrow" x1="76.0" y1="90.0" x2="50.0" y2="90.0" marker-end="url(#radial-head)"/>
  <line class="field-arrow" x1="83.0" y1="102.1" x2="70.0" y2="124.6" marker-end="url(#radial-head)"/>
  <line class="field-arrow" x1="97.0" y1="102.1" x2="110.0" y2="124.6" marker-end="url(#radial-head)"/>
  <text x="146.1" y="73.1">+</text>
  <text x="107.9" y="34.9">+</text>
  <text x="64.1" y="34.9">+</text>
  <text x="25.9" y="73.1">+</text>
  <text x="25.9" y="116.9">+</text>
  <text x="64.1" y="155.1">+</text>
  <text x="107.9" y="155.1">+</text>
  <text x="146.1" y="116.9">+</text>
  <text x="100" y="84">ρ<tspan font-size="0.75em" dy="3">b</tspan></text>
  <text x="140" y="30">σ<tspan font-size="0.75em" dy="3">b</tspan></text>
  <text x="48" y="172">P = k·r, outward</text>
</svg>`;

// A capacitor filled with a dielectric: free charge ±σ_f on the plates, bound charge of the opposite
// sign on the dielectric's faces, and the weakened field E between.
const dielectricSlab = `<svg class="sketch" viewBox="0 0 180 180" role="img" aria-label="Two capacitor plates with free charge plus and minus sigma f, a dielectric between them with bound charge of the opposite sign on each face, and the field E pointing from the positive plate to the negative plate">
  <defs><marker id="slab-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10 z" class="arrowhead"/></marker></defs>
  <rect class="charge-solid" x="40" y="36" width="100" height="112"/>
  <line class="wire" x1="32" y1="30" x2="32" y2="154"/>
  <line class="wire" x1="148" y1="30" x2="148" y2="154"/>
  <text x="16" y="60">+</text><text x="16" y="92">+</text><text x="16" y="124">+</text>
  <text x="156" y="60">−</text><text x="156" y="92">−</text><text x="156" y="124">−</text>
  <text x="44" y="60">−</text><text x="44" y="92">−</text><text x="44" y="124">−</text>
  <text x="128" y="60">+</text><text x="128" y="92">+</text><text x="128" y="124">+</text>
  <line class="field-arrow" x1="62" y1="74" x2="118" y2="74" marker-end="url(#slab-head)"/>
  <line class="field-arrow" x1="62" y1="110" x2="118" y2="110" marker-end="url(#slab-head)"/>
  <text x="86" y="66">E</text>
  <text x="84" y="140">ε<tspan font-size="0.75em" dy="3">r</tspan></text>
  <text x="10" y="22">σ<tspan font-size="0.75em" dy="3">f</tspan></text>
  <text x="40" y="22">σ<tspan font-size="0.75em" dy="3">b</tspan></text>
</svg>`;

// A solenoid seen from the side, with a rectangular Ampèrian loop half inside it.
const solenoid = `<svg class="sketch" viewBox="0 0 180 180" role="img" aria-label="A solenoid seen from the side, with a dashed rectangular loop that has one long side inside the coil and one outside">
  ${[30, 50, 70, 90, 110, 130, 150].map((x) => `<ellipse class="wire" cx="${x}" cy="80" rx="6" ry="34"/>`).join('')}
  <rect class="gauss-surface" x="55" y="70" width="70" height="74"/>
  <text x="84" y="164">ℓ</text>
  <text x="46" y="36">B inside the coil</text>
  <text x="62" y="138">B ≈ 0</text>
</svg>`;

// A toroid seen from above, with a circular Ampèrian loop through its core.
const toroid = `<svg class="sketch" viewBox="0 0 180 180" role="img" aria-label="A toroid seen from above, with a dashed circular loop of radius r running through its core">
  <circle class="charge-solid" cx="90" cy="90" r="74"/>
  <circle cx="90" cy="90" r="40" fill="var(--panel)" stroke="var(--accent)" stroke-width="2"/>
  <circle class="gauss-surface" cx="90" cy="90" r="57"/>
  <line class="radius" x1="90" y1="90" x2="130" y2="50"/>
  <text x="104" y="76">r</text>
  <circle class="center-dot" cx="90" cy="90" r="2.5"/>
</svg>`;

export const SKETCHES = {
  'solid-outside': sphere({
    solid: true,
    gaussRadius: 76,
    description: 'A solid charged sphere of radius R inside a larger dashed Gaussian sphere of radius r',
  }),
  'solid-inside': sphere({
    solid: true,
    gaussRadius: 26,
    description: 'A solid charged sphere of radius R with a smaller dashed Gaussian sphere of radius r inside it',
  }),
  'shell-outside': sphere({
    solid: false,
    gaussRadius: 76,
    description: 'A charged shell of radius R inside a larger dashed Gaussian sphere of radius r',
  }),
  'shell-inside': sphere({
    solid: false,
    gaussRadius: 26,
    description: 'A charged shell of radius R with a smaller dashed Gaussian sphere of radius r inside it, enclosing no charge',
  }),
  plane,
  line: cylinder({
    solid: false,
    gaussRadius: 40,
    description: 'A line of charge seen from the side, inside a dashed Gaussian cylinder of radius r and length L',
  }),
  'cylinder-outside': cylinder({
    solid: true,
    gaussRadius: 46,
    description: 'A solid charged cylinder of radius R inside a larger dashed Gaussian cylinder of radius r and length L',
  }),
  'wire-outside': sphere({
    solid: true,
    gaussRadius: 76,
    description: 'A cross-section of a thick wire of radius R inside a larger dashed circular loop of radius r',
  }),
  'wire-inside': sphere({
    solid: true,
    gaussRadius: 26,
    description: 'A cross-section of a thick wire of radius R with a smaller dashed circular loop of radius r inside it',
  }),
  solenoid,
  toroid,
  'loop-axis': loopAxis,
  'finite-wire': finiteWire,
  'arc-center': arcCenter,
  'image-plane': imagePlane,
  'image-sphere': imageSphere,
  'dipole-field': dipoleField,
  'dipole-torque': dipoleTorque,
  'polarized-sphere': polarizedSphere,
  'radial-sphere': radialSphere,
  'dielectric-slab': dielectricSlab,
  'ring-axis': ringAxis,
  'disk-axis': diskAxis,
  'rod-middle': rodMiddle,
  'rod-end': rodEnd,
  'rod-any': rodAny,
  arc: semicircleArc,
  'rod-ramp': rampRod,
  hemisphere,
  'cylinder-inside': cylinder({
    solid: true,
    gaussRadius: 16,
    description: 'A solid charged cylinder of radius R with a thinner dashed Gaussian cylinder of radius r inside it',
  }),
};
