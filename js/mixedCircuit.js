// Mixed series-parallel circuits, like (R1 ∥ R2) + R3: reading how the parts connect, reducing the
// circuit innermost group first, then working back out to every part. The same code serves
// resistors and capacitors; `rules` says which way each kind combines.

// "+" means in series, "|", "||", "//" or "∥" in parallel. Parallel binds tighter, like × before +,
// so R1 + R2 | R3 means R1 + (R2 | R3).
const PARALLEL = /^(\|\||\||\/\/|∥)/;

function tokenize(text) {
  const tokens = [];
  let rest = text.trim();
  while (rest) {
    const name = rest.match(/^[A-Za-z](\d+)/);
    const parallel = rest.match(PARALLEL);
    if (name) {
      tokens.push({ type: 'part', number: Number(name[1]) });
      rest = rest.slice(name[0].length);
    } else if (parallel) {
      tokens.push({ type: 'parallel' });
      rest = rest.slice(parallel[0].length);
    } else if ('+()'.includes(rest[0])) {
      tokens.push({ type: rest[0] });
      rest = rest.slice(1);
    } else if (/\s/.test(rest[0])) {
      rest = rest.slice(1);
    } else {
      return { error: `“${rest[0]}” isn’t part of a connection. Use names like R1, + for series, || for parallel, and parentheses.` };
    }
  }
  return { tokens };
}

// Parses `text` into a tree: { type: 'part', number } or { type: 'series' | 'parallel', children }.
// `count` is how many parts are listed and `letter` their letter, for messages. Returns { tree } or
// { error } in plain words.
export function parseConnection(text, count, letter) {
  if (!text.trim()) return { error: `Describe how they’re connected, like (${letter}1 || ${letter}2) + ${letter}3.` };
  const { tokens, error } = tokenize(text);
  if (error) return { error };
  let position = 0;
  const peek = () => tokens[position];

  // A group of `type` from `parseItem`s joined by `joiner`, flattened so (a + b) + c is one series.
  const joined = (type, joiner, parseItem) => {
    const children = [parseItem()];
    while (peek()?.type === joiner) {
      position += 1;
      children.push(parseItem());
    }
    if (children.length === 1) return children[0];
    return { type, children: children.flatMap((child) => (child.type === type ? child.children : [child])) };
  };
  const parseItem = () => {
    const token = tokens[position++];
    if (token?.type === 'part') return { type: 'part', number: token.number };
    if (token?.type === '(') {
      const inside = joined('series', '+', () => joined('parallel', 'parallel', parseItem));
      if (tokens[position++]?.type !== ')') throw new Error('A “(” is missing its “)”.');
      return inside;
    }
    throw new Error(token ? `Something’s missing before “${token.type === 'parallel' ? '||' : token.type}”.` : 'The connection ends too soon: something’s missing at the end.');
  };

  let tree;
  try {
    tree = joined('series', '+', () => joined('parallel', 'parallel', parseItem));
    if (position < tokens.length) throw new Error(peek().type === ')' ? 'There’s a “)” without a “(”.' : 'Two parts are next to each other with no + or || between them.');
  } catch (problem) {
    return { error: problem.message };
  }

  const used = partNumbers(tree);
  const missing = used.find((number) => number < 1 || number > count);
  if (missing !== undefined) return { error: `There’s no ${letter}${missing} in the list. Add it, or use ${letter}1 to ${letter}${count}.` };
  const twice = used.find((number, i) => used.indexOf(number) !== i);
  if (twice !== undefined) return { error: `${letter}${twice} appears twice. Each ${letter} can only be in one place.` };
  const unused = Array.from({ length: count }, (_, i) => i + 1).filter((number) => !used.includes(number));
  if (unused.length) return { error: `${unused.map((number) => `${letter}${number}`).join(' and ')} ${unused.length === 1 ? 'is' : 'are'} in the list but not in the connection.` };
  return { tree };
}

// The numbers of the parts in a group, in order, like [1, 2] for (R1 ∥ R2).
export function partNumbers(node) {
  return node.type === 'part' ? [node.number] : node.children.flatMap(partNumbers).sort((a, b) => a - b);
}

// Reduces the circuit and, given a battery, works back out. `values[number]` is each part's SI
// value; `rules` = { adds, voltageOf(flow, value), flowOf(volts, value) } where `adds` is the
// connection whose values simply add ('series' for resistors, 'parallel' for capacitors) and flow
// is current (resistors) or charge (capacitors). Returns
//   { equivalent, reductions: [{ node, children, value }], flow, parts: { number: { value, flow, volts } },
//     shares: [{ node, flow, volts, children: [{ node, value, flow, volts }] }] }
// with flow, parts and shares only when `volts` isn't null. Reductions run innermost first;
// shares run outermost first.
export function solveMixed(tree, values, rules, volts) {
  const reductions = [];
  const valueOf = new Map();
  const reduce = (node) => {
    if (node.type === 'part') {
      valueOf.set(node, values[node.number]);
      return values[node.number];
    }
    const childValues = node.children.map(reduce);
    const value = node.type === rules.adds ? childValues.reduce((sum, v) => sum + v, 0) : 1 / childValues.reduce((sum, v) => sum + 1 / v, 0);
    valueOf.set(node, value);
    reductions.push({ node, children: node.children.map((child) => ({ node: child, value: valueOf.get(child) })), value });
    return value;
  };
  const equivalent = reduce(tree);
  if (volts === null) return { equivalent, reductions };

  const flow = rules.flowOf(volts, equivalent);
  const parts = {};
  const shares = [];
  // In series every piece carries the same flow; in parallel every piece has the same voltage.
  const share = (node, nodeFlow, nodeVolts) => {
    if (node.type === 'part') {
      parts[node.number] = { value: valueOf.get(node), flow: nodeFlow, volts: nodeVolts };
      return;
    }
    const children = node.children.map((child) => {
      const value = valueOf.get(child);
      return node.type === 'series'
        ? { node: child, value, flow: nodeFlow, volts: rules.voltageOf(nodeFlow, value) }
        : { node: child, value, flow: rules.flowOf(nodeVolts, value), volts: nodeVolts };
    });
    shares.push({ node, flow: nodeFlow, volts: nodeVolts, children });
    children.forEach((child) => share(child.node, child.flow, child.volts));
  };
  share(tree, flow, volts);
  return { equivalent, reductions, flow, parts, shares };
}
