// Example circuits added after the first four, written with a few helpers so
// they stay readable. Coordinates are in the board's world space; the
// sandbox zooms to fit whatever is loaded.

import type { CompositeDef } from "./simulation";

export interface ExampleItem {
  id: string;
  type: string;
  x: number;
  y: number;
  outputHigh: boolean;
  label?: string;
  count?: number;
  bits?: boolean[];
  composite?: {
    defId: string;
    name: string;
    inputs: string[];
    outputs: string[];
  };
}

export interface ExampleWire {
  start: string;
  end: string;
  active: boolean;
  key: string;
}

export interface ExampleCircuit {
  circuit: ExampleItem[];
  arrows: ExampleWire[];
  // Components the example uses, added to My components when it's opened.
  defs?: CompositeDef[];
}

// A part. NOT gates start with their output on, as on the board.
const part = (
  id: string,
  type: string,
  x: number,
  y: number,
  label?: string
): ExampleItem => ({
  id,
  type,
  x,
  y,
  outputHigh: type === "NOT",
  ...(label ? { label } : {}),
});

// A switch bank, LED bank or display with `count` switches, LEDs or digits.
const bank = (
  id: string,
  type: "SWITCH_BANK" | "LED_BANK" | "SEVEN_SEG",
  count: number,
  x: number,
  y: number,
  label?: string
): ExampleItem => ({
  ...part(id, type, x, y, label),
  count,
  bits: Array(type === "SEVEN_SEG" ? count * 7 : count).fill(false),
});

// An instance of a component.
const use = (id: string, def: CompositeDef, x: number, y: number): ExampleItem => ({
  ...part(id, "COMPOSITE", x, y),
  composite: {
    defId: def.id,
    name: def.name,
    inputs: def.inputs.map((port) => port.label),
    outputs: def.outputs.map((port) => port.label),
  },
});

// A wire from "id" (output 0) or "id.k" (output k) to "id" (input 0) or
// "id:k" (input k).
const w = (from: string, to: string): ExampleWire => {
  const [fromId, out = "0"] = from.split(".");
  const [toId, input = "0"] = to.split(":");
  const start = `${fromId}-output${out}`;
  const end = `${toId}-input${input}`;
  return { start, end, active: false, key: `${start}>${end}` };
};

// A component definition from an example circuit: its inputs are the
// switches and its outputs the LEDs, given by id with their pin labels.
function define(
  id: string,
  name: string,
  example: ExampleCircuit,
  inputs: [string, string][],
  outputs: [string, string][]
): CompositeDef {
  return {
    id,
    name,
    inputs: inputs.map(([componentId, label]) => ({ componentId, label })),
    outputs: outputs.map(([componentId, label]) => ({ componentId, label })),
    components: example.circuit.map(({ id, type, x, y, outputHigh, label, count, composite }) => ({
      id,
      type,
      x,
      y,
      outputHigh,
      label,
      count,
      composite,
    })),
    wires: example.arrows.map(({ start, end }) => ({ start, end })),
  };
}

// ---- Built from NAND

export const nandNot: ExampleCircuit = {
  circuit: [
    part("in", "INPUT", 100, 200, "In"),
    part("n", "NAND", 380, 200),
    part("out", "LED", 640, 200, "Out"),
  ],
  arrows: [w("in", "n:0"), w("in", "n:1"), w("n", "out")],
};

export const nandAnd: ExampleCircuit = {
  circuit: [
    part("a", "INPUT", 100, 140, "A"),
    part("b", "INPUT", 100, 260, "B"),
    part("n1", "NAND", 380, 200),
    part("n2", "NAND", 640, 200),
    part("out", "LED", 900, 200, "Out"),
  ],
  arrows: [
    w("a", "n1:0"),
    w("b", "n1:1"),
    w("n1", "n2:0"),
    w("n1", "n2:1"),
    w("n2", "out"),
  ],
};

export const nandOr: ExampleCircuit = {
  circuit: [
    part("a", "INPUT", 100, 140, "A"),
    part("b", "INPUT", 100, 320, "B"),
    part("na", "NAND", 380, 140),
    part("nb", "NAND", 380, 320),
    part("n", "NAND", 640, 230),
    part("out", "LED", 900, 230, "Out"),
  ],
  arrows: [
    w("a", "na:0"),
    w("a", "na:1"),
    w("b", "nb:0"),
    w("b", "nb:1"),
    w("na", "n:0"),
    w("nb", "n:1"),
    w("n", "out"),
  ],
};

export const nandNor: ExampleCircuit = {
  circuit: [
    part("a", "INPUT", 100, 140, "A"),
    part("b", "INPUT", 100, 320, "B"),
    part("na", "NAND", 380, 140),
    part("nb", "NAND", 380, 320),
    part("n", "NAND", 640, 230),
    part("inv", "NAND", 900, 230),
    part("out", "LED", 1160, 230, "Out"),
  ],
  arrows: [
    w("a", "na:0"),
    w("a", "na:1"),
    w("b", "nb:0"),
    w("b", "nb:1"),
    w("na", "n:0"),
    w("nb", "n:1"),
    w("n", "inv:0"),
    w("n", "inv:1"),
    w("inv", "out"),
  ],
};

export const nandXor: ExampleCircuit = {
  circuit: [
    part("a", "INPUT", 100, 140, "A"),
    part("b", "INPUT", 100, 340, "B"),
    part("n1", "NAND", 380, 240),
    part("n2", "NAND", 640, 150),
    part("n3", "NAND", 640, 330),
    part("n4", "NAND", 900, 240),
    part("out", "LED", 1160, 240, "Out"),
  ],
  arrows: [
    w("a", "n1:0"),
    w("b", "n1:1"),
    w("a", "n2:0"),
    w("n1", "n2:1"),
    w("n1", "n3:0"),
    w("b", "n3:1"),
    w("n2", "n4:0"),
    w("n3", "n4:1"),
    w("n4", "out"),
  ],
};

// ---- Logic

export const multiplexer: ExampleCircuit = {
  circuit: [
    part("a", "INPUT", 100, 130, "A"),
    part("b", "INPUT", 100, 300, "B"),
    part("s", "INPUT", 100, 450, "Select"),
    part("ns", "NOT", 380, 450),
    part("and1", "AND", 640, 150),
    part("and2", "AND", 640, 320),
    part("or", "OR", 900, 235),
    part("out", "LED", 1160, 235, "Out"),
  ],
  arrows: [
    w("s", "ns"),
    w("a", "and1:0"),
    w("ns", "and1:1"),
    w("b", "and2:0"),
    w("s", "and2:1"),
    w("and1", "or:0"),
    w("and2", "or:1"),
    w("or", "out"),
  ],
};

// ---- Memory

// A master-slave D flip-flop from NAND gates. While the clock is low the
// first latch follows D; when it rises the second latch takes its value,
// so Q only changes on the rising edge.
export const flipFlop: ExampleCircuit = {
  circuit: [
    part("d", "INPUT", 100, 150, "D"),
    part("clk", "INPUT", 100, 450, "Clock"),
    part("nclk", "NOT", 360, 450),
    part("m1", "NAND", 600, 150),
    part("m2", "NAND", 600, 310),
    part("mq", "NAND", 840, 170),
    part("mqb", "NAND", 840, 310),
    part("s1", "NAND", 1080, 170),
    part("s2", "NAND", 1080, 330),
    part("q", "NAND", 1320, 190),
    part("qb", "NAND", 1320, 330),
    part("lq", "LED", 1560, 190, "Q"),
    part("lqb", "LED", 1560, 330, "Q\u0304"),
  ],
  arrows: [
    w("clk", "nclk"),
    w("d", "m1:0"),
    w("nclk", "m1:1"),
    w("m1", "m2:0"),
    w("nclk", "m2:1"),
    w("m1", "mq:0"),
    w("mqb", "mq:1"),
    w("m2", "mqb:0"),
    w("mq", "mqb:1"),
    w("mq", "s1:0"),
    w("clk", "s1:1"),
    w("s1", "s2:0"),
    w("clk", "s2:1"),
    w("s1", "q:0"),
    w("qb", "q:1"),
    w("s2", "qb:0"),
    w("q", "qb:1"),
    w("q", "lq"),
    w("qb", "lqb"),
  ],
};

export const flipFlopDef = define(
  "example-d-flip-flop",
  "D flip-flop",
  flipFlop,
  [
    ["d", "D"],
    ["clk", "Clock"],
  ],
  [
    ["lq", "Q"],
    ["lqb", "Q\u0304"],
  ]
);

// A ripple counter: each flip-flop feeds its Q̄ back to D, so it flips on
// every rising clock edge, and clocks the next one from its Q̄.
export const counter: ExampleCircuit = {
  circuit: [
    part("clock", "CLOCK", 100, 160, "Clock"),
    use("f0", flipFlopDef, 380, 140),
    use("f1", flipFlopDef, 380, 300),
    use("f2", flipFlopDef, 380, 460),
    use("f3", flipFlopDef, 380, 620),
    bank("count", "LED_BANK", 4, 800, 330, "Count"),
  ],
  arrows: [
    w("clock", "f0:1"),
    ...[0, 1, 2, 3].flatMap((k) => [
      w(`f${k}.1`, `f${k}:0`),
      w(`f${k}`, `count:${k}`),
      ...(k > 0 ? [w(`f${k - 1}.1`, `f${k}:1`)] : []),
    ]),
  ],
  defs: [flipFlopDef],
};

// ---- Arithmetic

// Eight full adders in a chain, from the full adder example made into a
// component.
export function eightBitAdder(fullAdder: CompositeDef): ExampleCircuit {
  const adders = [0, 1, 2, 3, 4, 5, 6, 7];
  return {
    circuit: [
      // The adders step down and right, so each carry is a short hop to
      // the next one and no wire has to pass through another adder.
      bank("a", "SWITCH_BANK", 8, 100, 260, "A"),
      bank("b", "SWITCH_BANK", 8, 100, 700, "B"),
      ...adders.map((k) => use(`add${k}`, fullAdder, 560 + k * 230, 80 + k * 125)),
      bank("sum", "LED_BANK", 9, 2560, 420, "Sum"),
    ],
    arrows: adders.flatMap((k) => [
      w(`a.${k}`, `add${k}:0`),
      w(`b.${k}`, `add${k}:1`),
      w(`add${k}`, `sum:${k}`),
      k < 7 ? w(`add${k}.1`, `add${k + 1}:2`) : w(`add${k}.1`, "sum:8"),
    ]),
    defs: [fullAdder],
  };
}

// ---- Displays

// A BCD to 7-segment decoder: four switches make a number from 0 to 9 and
// the gates work out which segments to light. Gates are laid out in
// columns by how many gates their signal has passed through.
export const sevenSegmentDecoder: ExampleCircuit = (() => {
  // Bank bits: 0 = D (1), 1 = C (2), 2 = B (4), 3 = A (8).
  const input = { D: "bcd.0", C: "bcd.1", B: "bcd.2", A: "bcd.3" };
  type Gate = [id: string, type: string, a: string, b?: string];
  const columns: Gate[][] = [
    [
      ["nb", "NOT", input.B],
      ["nc", "NOT", input.C],
      ["nd", "NOT", input.D],
    ],
    [
      ["bd", "AND", input.B, input.D],
      ["nbnd", "AND", "nb", "nd"],
      ["ncnd", "AND", "nc", "nd"],
      ["cd", "AND", input.C, input.D],
      ["nbc", "AND", "nb", input.C],
      ["cnd", "AND", input.C, "nd"],
      ["bnc", "AND", input.B, "nc"],
      ["bnd", "AND", input.B, "nd"],
    ],
    [
      ["bncd", "AND", "bnc", input.D],
      ["a1", "OR", input.A, input.C],
      ["a2", "OR", "bd", "nbnd"],
      ["b1", "OR", "ncnd", "cd"],
      ["c1", "OR", input.B, "nc"],
      ["d1", "OR", input.A, "nbnd"],
      ["d2", "OR", "nbc", "cnd"],
      ["f1", "OR", input.A, "ncnd"],
      ["f2", "OR", "bnc", "bnd"],
      ["g1", "OR", input.A, "nbc"],
      ["g2", "OR", "bnc", "cnd"],
    ],
    [
      ["sa", "OR", "a1", "a2"],
      ["sb", "OR", "nb", "b1"],
      ["sc", "OR", "c1", input.D],
      ["d3", "OR", "d1", "d2"],
      ["se", "OR", "nbnd", "cnd"],
      ["sf", "OR", "f1", "f2"],
      ["sg", "OR", "g1", "g2"],
    ],
    [["sd", "OR", "d3", "bncd"]],
  ];
  const segments = ["sa", "sb", "sc", "sd", "se", "sf", "sg"];
  const circuit: ExampleItem[] = [bank("bcd", "SWITCH_BANK", 4, 100, 420, "BCD")];
  const arrows: ExampleWire[] = [];
  columns.forEach((gates, c) => {
    const gap = 90;
    const top = 470 - ((gates.length - 1) * gap) / 2;
    gates.forEach(([id, type, a, b], r) => {
      circuit.push(part(id, type, 420 + c * 260, top + r * gap));
      arrows.push(w(a, `${id}:0`));
      if (b) arrows.push(w(b, `${id}:1`));
    });
  });
  circuit.push(bank("digit", "SEVEN_SEG", 1, 1840, 380, "Digit"));
  segments.forEach((id, k) => arrows.push(w(id, `digit:${k}`)));
  return { circuit, arrows };
})();
