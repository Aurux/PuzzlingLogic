// Geometry of placed components and orthogonal wire routing around them.
//
// Wires are routed on a sparse grid whose lines come from component edges and
// pin positions (plus the midlines between them), using A* with a penalty for
// bends and for sharing a segment with a different signal. Component boxes are
// obstacles, so wires go around gates instead of over or under them.

export interface Point {
  x: number;
  y: number;
}

interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface PlacedComponent {
  id: string;
  type: string;
  x: number;
  y: number;
  // Set for composite components: their name and pin labels.
  composite?: { name: string; inputs: string[]; outputs: string[] };
  // How many switches or LEDs a bank has.
  count?: number;
  label?: string;
}

export interface Connection {
  start: string; // "<component id>-output0"
  end: string; // "<component id>-input0" or "-input1"
  key: string;
}

interface PinOffset {
  x1: number;
  y1: number;
  x2?: number;
  y2?: number;
}

// Offsets of the connection node buttons from a component's (x, y).
export const nodeOffset: {
  type: string;
  inputs?: PinOffset;
  outputs?: PinOffset;
}[] = [
  { type: "LED", inputs: { y1: -10, x1: -60 } },
  {
    type: "AND",
    inputs: { y1: -20, x1: -60, y2: 0, x2: -60 },
    outputs: { y1: -10, x1: 45 },
  },
  {
    type: "NAND",
    inputs: { y1: -20, x1: -60, y2: 0, x2: -60 },
    outputs: { y1: -10, x1: 48 },
  },
  {
    type: "OR",
    inputs: { y1: -20, x1: -60, y2: 0, x2: -60 },
    outputs: { y1: -10, x1: 45 },
  },
  {
    type: "NOR",
    inputs: { y1: -20, x1: -60, y2: 0, x2: -60 },
    outputs: { y1: -10, x1: 45 },
  },
  {
    type: "XOR",
    inputs: { y1: -20, x1: -60, y2: 0, x2: -60 },
    outputs: { y1: -10, x1: 45 },
  },
  {
    type: "XNOR",
    inputs: { y1: -20, x1: -60, y2: 0, x2: -60 },
    outputs: { y1: -10, x1: 48 },
  },
  { type: "NOT", inputs: { y1: -13, x1: -60 }, outputs: { y1: -13, x1: 42 } },
  { type: "INPUT", outputs: { y1: -10, x1: 40 } },
  { type: "CLOCK", outputs: { y1: -10, x1: 40 } },
];

// Size of a node button; pins are its centre.
const NODE_SIZE = 20;

// Rendered width of each component image at its 50px height. The image is
// placed with its left edge at x - 50 and its top at y - 25.
const COMPONENT_WIDTH: Record<string, number> = {
  LED: 92,
  INPUT: 92,
  CLOCK: 92,
  AND: 112,
  NAND: 114,
  OR: 106,
  NOR: 106,
  XOR: 106,
  XNOR: 114,
  NOT: 106,
};
const COMPONENT_HEIGHT = 50;
// Height of the speed control under a clock.
export const CLOCK_CONTROL = 24;

// Space kept between wires and components.
const MARGIN = 8;
// How far a wire runs straight out of a pin before it may turn.
const STUB = MARGIN + 8;
// Routing costs, in pixels of wire.
const BEND_PENALTY = 25;
// Running alongside a different signal (on the same line or one closer than
// MIN_GAP): a fixed cost plus a cost per pixel, so long parallel runs are
// avoided harder than short ones.
const PARALLEL_PENALTY = 60;
const PARALLEL_PENALTY_PER_PX = 4;
// Crossing a different signal at right angles.
const CROSSING_PENALTY = 15;
// Touching a different signal where one of the two turns, which would look
// like the wires are connected.
const TEE_PENALTY = 400;
// Reusing a segment of the same signal is cheap, so branches share a trunk.
const SAME_NET_FACTOR = 0.2;

// Composite components are drawn as a box: a header with the name, then one
// row per pin, inputs on the left edge and outputs on the right.
export const COMPOSITE_HEADER = 26;
export const COMPOSITE_ROW = 24;

// Banks are drawn the same way, with a row for each switch or LED and a
// footer to change how many there are.
export const BANK_FOOTER = 24;
export const BANK_MAX = 16;

export function bankTitle(item: { type: string; label?: string }) {
  if (item.label) return item.label;
  if (item.type === "SEVEN_SEG") return "Display";
  return item.type === "SWITCH_BANK" ? "Switches" : "LEDs";
}

// Each digit of a 7-segment display is drawn this wide, beside the column
// of pin names.
export const DIGIT_WIDTH = 64;
export const SEGMENT_NAMES = ["a", "b", "c", "d", "e", "f", "g"];

export function segmentPinName(count: number, k: number) {
  const name = SEGMENT_NAMES[k % 7];
  return count > 1 ? `${Math.floor(k / 7) + 1}${name}` : name;
}

// Text labels are sized to their text.
export function textWidth(text: string) {
  return Math.round(Math.max(40, 18 + 10.5 * text.length));
}

// The box layout of a part drawn as a box, or undefined for one drawn from
// an icon.
export function boxShape(item: PlacedComponent):
  | {
      name: string;
      inputs: string[];
      outputs: string[];
      footer: number;
      minWidth?: number;
    }
  | undefined {
  if (item.composite) return { ...item.composite, footer: 0 };
  if (item.type === "SEVEN_SEG") {
    const count = item.count ?? 1;
    return {
      name: bankTitle(item),
      inputs: Array.from({ length: count * 7 }, (_, k) =>
        segmentPinName(count, k)
      ),
      outputs: [],
      footer: BANK_FOOTER,
      minWidth: 48 + count * DIGIT_WIDTH,
    };
  }
  if (item.type === "SWITCH_BANK" || item.type === "LED_BANK") {
    const count = item.count ?? 0;
    // Room for the title and the largest value it can show.
    const name = `${bankTitle(item)} = ${2 ** count - 1}`;
    const pins = Array.from({ length: count }, () => "00");
    return item.type === "SWITCH_BANK"
      ? { name, inputs: [], outputs: pins, footer: BANK_FOOTER }
      : { name, inputs: pins, outputs: [], footer: BANK_FOOTER };
  }
  return undefined;
}

export function compositeSize(composite: {
  name: string;
  inputs: string[];
  outputs: string[];
  footer?: number;
  minWidth?: number;
}) {
  const rows = Math.max(composite.inputs.length, composite.outputs.length, 1);
  const longest = (labels: string[]) =>
    labels.reduce((max, label) => Math.max(max, label.length), 0);
  const width = Math.round(
    Math.max(
      110,
      composite.minWidth ?? 0,
      44 + 7.5 * (longest(composite.inputs) + longest(composite.outputs)),
      28 + 8.5 * composite.name.length
    )
  );
  return {
    width,
    height: COMPOSITE_HEADER + rows * COMPOSITE_ROW + 4 + (composite.footer ?? 0),
  };
}

export function componentBox(item: PlacedComponent): Rect {
  if (item.type === "TEXT") {
    return {
      left: item.x - 50,
      top: item.y - 16,
      right: item.x - 50 + textWidth(item.label ?? ""),
      bottom: item.y + 16,
    };
  }
  const shape = boxShape(item);
  if (shape) {
    const size = compositeSize(shape);
    return {
      left: item.x - 50,
      top: item.y - COMPONENT_HEIGHT / 2,
      right: item.x - 50 + size.width,
      bottom: item.y - COMPONENT_HEIGHT / 2 + size.height,
    };
  }
  const width = COMPONENT_WIDTH[item.type] ?? 110;
  return {
    left: item.x - 50,
    top: item.y - COMPONENT_HEIGHT / 2,
    right: item.x - 50 + width,
    // A clock has its speed control underneath.
    bottom: item.y + COMPONENT_HEIGHT / 2 + (item.type === "CLOCK" ? CLOCK_CONTROL : 0),
  };
}

// Centre of a pin, e.g. pinPosition(item, "input1").
export function pinPosition(
  item: PlacedComponent,
  pin: string
): Point | undefined {
  const shape = boxShape(item);
  if (shape) {
    const match = /^(input|output)(\d+)$/.exec(pin);
    if (!match) return undefined;
    const k = Number(match[2]);
    const labels = match[1] === "input" ? shape.inputs : shape.outputs;
    if (k >= labels.length) return undefined;
    const box = componentBox(item);
    return {
      x: Math.round(match[1] === "input" ? box.left : box.right),
      y: Math.round(
        box.top + COMPOSITE_HEADER + COMPOSITE_ROW / 2 + k * COMPOSITE_ROW
      ),
    };
  }
  const offsets = nodeOffset.find((offset) => offset.type === item.type);
  if (!offsets) return undefined;
  let x: number | undefined;
  let y: number | undefined;
  if (pin === "output0" && offsets.outputs) {
    x = offsets.outputs.x1;
    y = offsets.outputs.y1;
  } else if (pin === "input0" && offsets.inputs) {
    x = offsets.inputs.x1;
    y = offsets.inputs.y1;
  } else if (pin === "input1" && offsets.inputs?.y2 !== undefined) {
    x = offsets.inputs.x2;
    y = offsets.inputs.y2;
  }
  if (x === undefined || y === undefined) return undefined;
  // Rounded so wire segments stay axis-aligned on whole pixels.
  return {
    x: Math.round(item.x + x + NODE_SIZE / 2),
    y: Math.round(item.y + y + NODE_SIZE / 2),
  };
}

// Every pin of a component, with its centre.
export function listPins(
  item: PlacedComponent
): { name: string; kind: "input" | "output"; x: number; y: number }[] {
  const names: string[] = [];
  const shape = boxShape(item);
  if (shape) {
    shape.inputs.forEach((_, k) => names.push(`input${k}`));
    shape.outputs.forEach((_, k) => names.push(`output${k}`));
  } else if (item.type !== "TEXT") {
    names.push("input0", "input1", "output0");
  }
  const pins = [];
  for (const name of names) {
    const position = pinPosition(item, name);
    if (position) {
      pins.push({
        name,
        kind: name.startsWith("input") ? ("input" as const) : ("output" as const),
        ...position,
      });
    }
  }
  return pins;
}

// Splits "<component id>-input1" into the id and the pin name.
function splitPinId(pinId: string): [string, string] {
  const match = /^(.*)-((?:input|output)\d+)$/.exec(pinId);
  return match ? [match[1], match[2]] : [pinId, ""];
}

// Minimum spacing between parallel grid lines, so wires on neighbouring
// lines don't read as one thick line.
const MIN_GAP = 14;

// Builds the grid lines along one axis. Required values (where pins and stubs
// are) are always kept exactly; other values are dropped when they fall within
// MIN_GAP of a line already kept. A midpoint is added in every gap wide enough
// to hold one, so wires can run down the middle between components.
function gridLines(required: number[], optional: number[]): number[] {
  const kept = Array.from(new Set(required.map((v) => Math.round(v)))).sort(
    (a, b) => a - b
  );
  const candidates = Array.from(
    new Set(optional.map((v) => Math.round(v)))
  ).sort((a, b) => a - b);
  for (const value of candidates) {
    const i = lowerBound(kept, value);
    const near =
      (i < kept.length && kept[i] - value < MIN_GAP) ||
      (i > 0 && value - kept[i - 1] < MIN_GAP);
    if (!near) kept.splice(i, 0, value);
  }
  const lines: number[] = [];
  for (let i = 0; i < kept.length; i++) {
    if (i > 0 && kept[i] - kept[i - 1] >= 2 * MIN_GAP) {
      lines.push((kept[i] + kept[i - 1]) / 2);
    }
    lines.push(kept[i]);
  }
  return lines;
}

// First index whose value is >= target.
function lowerBound(values: number[], target: number): number {
  let lo = 0;
  let hi = values.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (values[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

class MinHeap {
  private items: { f: number; state: number }[] = [];

  get size() {
    return this.items.length;
  }

  push(f: number, state: number) {
    const items = this.items;
    items.push({ f, state });
    let i = items.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (items[parent].f <= items[i].f) break;
      [items[parent], items[i]] = [items[i], items[parent]];
      i = parent;
    }
  }

  pop(): number {
    const items = this.items;
    const top = items[0].state;
    const last = items.pop()!;
    if (items.length > 0) {
      items[0] = last;
      let i = 0;
      for (;;) {
        const left = 2 * i + 1;
        const right = left + 1;
        let smallest = i;
        if (left < items.length && items[left].f < items[smallest].f)
          smallest = left;
        if (right < items.length && items[right].f < items[smallest].f)
          smallest = right;
        if (smallest === i) break;
        [items[smallest], items[i]] = [items[i], items[smallest]];
        i = smallest;
      }
    }
    return top;
  }
}

// Drops points that lie on a straight line between their neighbours.
function simplify(points: Point[]): Point[] {
  const result: Point[] = [];
  for (const point of points) {
    const n = result.length;
    if (n > 0 && result[n - 1].x === point.x && result[n - 1].y === point.y) {
      continue;
    }
    if (
      n >= 2 &&
      ((result[n - 2].x === result[n - 1].x && result[n - 1].x === point.x) ||
        (result[n - 2].y === result[n - 1].y && result[n - 1].y === point.y))
    ) {
      result[n - 1] = point;
    } else {
      result.push(point);
    }
  }
  return result;
}

// Directions: 0 = +x, 1 = -x, 2 = +y, 3 = -y.
const DX = [1, -1, 0, 0];
const DY = [0, 0, 1, -1];

export interface WireLayout {
  // Polyline for each connection key. Connections whose components or pins
  // don't exist are left out.
  paths: Map<string, Point[]>;
  // Points where a signal splits, so it's clear which wires are connected.
  // `net` is the output pin id the signal comes from.
  junctions: { x: number; y: number; net: string }[];
}

// For each line, the indices of lines closer than MIN_GAP (itself included).
function nearbyLines(lines: number[]): number[][] {
  return lines.map((value, i) => {
    const near = [i];
    for (let k = i - 1; k >= 0 && value - lines[k] < MIN_GAP; k--) near.push(k);
    for (let k = i + 1; k < lines.length && lines[k] - value < MIN_GAP; k++)
      near.push(k);
    return near;
  });
}

export function routeWires(
  components: PlacedComponent[],
  connections: Connection[]
): WireLayout {
  const paths = new Map<string, Point[]>();
  const junctions: WireLayout["junctions"] = [];
  const byId = new Map(components.map((item) => [item.id, item]));

  // Resolve pins and the stub points a wire leaves and enters through.
  const netIds = new Map<string, number>();
  const wires: {
    key: string;
    net: number;
    from: Point;
    to: Point;
    stubFrom: Point;
    stubTo: Point;
  }[] = [];
  for (const connection of connections) {
    const [startId, startPin] = splitPinId(connection.start);
    const [endId, endPin] = splitPinId(connection.end);
    const startItem = byId.get(startId);
    const endItem = byId.get(endId);
    if (!startItem || !endItem) continue;
    const from = pinPosition(startItem, startPin);
    const to = pinPosition(endItem, endPin);
    if (!from || !to) continue;
    if (!netIds.has(connection.start)) {
      netIds.set(connection.start, netIds.size);
    }
    const startBox = componentBox(startItem);
    const endBox = componentBox(endItem);
    wires.push({
      key: connection.key,
      net: netIds.get(connection.start)!,
      from,
      to,
      stubFrom: {
        x: Math.round(Math.max(from.x, startBox.right) + STUB),
        y: from.y,
      },
      stubTo: { x: Math.round(Math.min(to.x, endBox.left) - STUB), y: to.y },
    });
  }
  if (wires.length === 0) return { paths, junctions };
  const netNames = Array.from(netIds.keys());

  // Route signals with the most branches first, and within a signal the
  // longest wire first, so shorter branches can join its trunk.
  const wiresPerNet = new Map<number, number>();
  for (const wire of wires) {
    wiresPerNet.set(wire.net, (wiresPerNet.get(wire.net) ?? 0) + 1);
  }
  const length = (w: (typeof wires)[number]) =>
    Math.abs(w.stubTo.x - w.stubFrom.x) + Math.abs(w.stubTo.y - w.stubFrom.y);
  wires.sort(
    (a, b) =>
      wiresPerNet.get(b.net)! - wiresPerNet.get(a.net)! ||
      a.net - b.net ||
      length(b) - length(a)
  );

  const obstacles = components.map((item) => {
    const box = componentBox(item);
    return {
      left: box.left - MARGIN,
      top: box.top - MARGIN,
      right: box.right + MARGIN,
      bottom: box.bottom + MARGIN,
    };
  });

  // Grid lines: stub points (kept exactly), obstacle edges, and a border
  // around everything.
  const xRequired: number[] = [];
  const yRequired: number[] = [];
  for (const wire of wires) {
    xRequired.push(wire.stubFrom.x, wire.stubTo.x);
    yRequired.push(wire.stubFrom.y, wire.stubTo.y);
  }
  const xOptional: number[] = [];
  const yOptional: number[] = [];
  for (const rect of obstacles) {
    xOptional.push(rect.left, rect.right);
    yOptional.push(rect.top, rect.bottom);
  }
  const border = 2 * STUB;
  const allX = [...xRequired, ...xOptional];
  const allY = [...yRequired, ...yOptional];
  xOptional.push(Math.min(...allX) - border, Math.max(...allX) + border);
  yOptional.push(Math.min(...allY) - border, Math.max(...allY) + border);
  const xs = gridLines(xRequired, xOptional);
  const ys = gridLines(yRequired, yOptional);
  const nx = xs.length;
  const ny = ys.length;
  const node = (i: number, j: number) => j * nx + i;
  const nearColumns = nearbyLines(xs);
  const nearRows = nearbyLines(ys);

  // blockedRight[n]: the segment from node n to its +x neighbour crosses an
  // obstacle. blockedDown[n]: the same for its +y neighbour.
  const blockedRight = new Uint8Array(nx * ny);
  const blockedDown = new Uint8Array(nx * ny);
  for (const rect of obstacles) {
    const i0 = Math.max(0, lowerBound(xs, rect.left) - 1);
    const i1 = Math.min(nx - 1, lowerBound(xs, rect.right));
    const j0 = Math.max(0, lowerBound(ys, rect.top) - 1);
    const j1 = Math.min(ny - 1, lowerBound(ys, rect.bottom));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const x = xs[i];
        const y = ys[j];
        // Horizontal segment at y, from x to the next line.
        if (
          i + 1 < nx &&
          y > rect.top &&
          y < rect.bottom &&
          x < rect.right &&
          xs[i + 1] > rect.left
        ) {
          blockedRight[node(i, j)] = 1;
        }
        // Vertical segment at x, from y to the next line.
        if (
          j + 1 < ny &&
          x > rect.left &&
          x < rect.right &&
          y < rect.bottom &&
          ys[j + 1] > rect.top
        ) {
          blockedDown[node(i, j)] = 1;
        }
      }
    }
  }

  // What routed wires already occupy. For segments (rightNet: node -> +x
  // neighbour, downNet: node -> +y neighbour) and nodes, the value is the net
  // using it, -1 for none, or MANY when several nets do.
  const NONE = -1;
  const MANY = -2;
  const rightNet = new Int32Array(nx * ny).fill(NONE);
  const downNet = new Int32Array(nx * ny).fill(NONE);
  const nodeNet = new Int32Array(nx * ny).fill(NONE);
  // Nodes where some wire turns or ends, and which net that is.
  const turnNet = new Int32Array(nx * ny).fill(NONE);
  const claim = (array: Int32Array, index: number, net: number) => {
    const current = array[index];
    if (current === NONE) array[index] = net;
    else if (current !== net) array[index] = MANY;
  };
  const isOther = (value: number, net: number) =>
    value !== NONE && value !== net;

  // Edges each net uses, for finding junctions afterwards.
  const netEdges = new Map<number, Set<number>>();
  const netStubNodes = new Map<number, number[]>();

  const stateCount = nx * ny * 4;
  const cost = new Float64Array(stateCount);
  const previous = new Int32Array(stateCount);

  for (const wire of wires) {
    const net = wire.net;
    const si = lowerBound(xs, wire.stubFrom.x);
    const sj = lowerBound(ys, wire.stubFrom.y);
    const ti = lowerBound(xs, wire.stubTo.x);
    const tj = lowerBound(ys, wire.stubTo.y);
    const startNode = node(si, sj);
    const goalNode = node(ti, tj);

    cost.fill(Infinity);
    previous.fill(-1);
    const heap = new MinHeap();
    const heuristic = (n: number) =>
      SAME_NET_FACTOR *
      (Math.abs(xs[n % nx] - xs[ti]) + Math.abs(ys[Math.floor(n / nx)] - ys[tj]));

    // The wire leaves its output heading +x.
    const startState = startNode * 4;
    cost[startState] = 0;
    heap.push(heuristic(startNode), startState);

    let goalState = -1;
    while (heap.size > 0) {
      const state = heap.pop();
      const n = state >> 2;
      const dir = state & 3;
      if (n === goalNode) {
        goalState = state;
        break;
      }
      const i = n % nx;
      const j = (n - i) / nx;
      for (let d = 0; d < 4; d++) {
        // Never double straight back on ourselves.
        if ((d ^ 1) === dir) continue;
        const ni = i + DX[d];
        const nj = j + DY[d];
        if (ni < 0 || nj < 0 || ni >= nx || nj >= ny) continue;
        const m = node(ni, nj);
        if (d === 0 && blockedRight[n]) continue;
        if (d === 1 && blockedRight[m]) continue;
        if (d === 2 && blockedDown[n]) continue;
        if (d === 3 && blockedDown[m]) continue;

        const horizontal = d < 2;
        const len = Math.abs(xs[ni] - xs[i]) + Math.abs(ys[nj] - ys[j]);
        const lowI = Math.min(i, ni);
        const lowJ = Math.min(j, nj);

        // Same segment already used by this signal: share it cheaply.
        const own = horizontal
          ? rightNet[node(lowI, j)]
          : downNet[node(i, lowJ)];
        let step = own === net ? len * SAME_NET_FACTOR : len;

        // Different signals on this line or a nearby parallel one.
        const near = horizontal ? nearRows[j] : nearColumns[i];
        for (const k of near) {
          const used = horizontal
            ? rightNet[node(lowI, k)]
            : downNet[node(k, lowJ)];
          if (isOther(used, net)) {
            step += PARALLEL_PENALTY + PARALLEL_PENALTY_PER_PX * len;
          }
        }

        const turning = d !== dir;
        if (turning) {
          step += BEND_PENALTY;
          // Turning on top of another signal looks like a connection.
          if (n !== startNode && isOther(nodeNet[n], net)) step += TEE_PENALTY;
        }
        // Passing through a point where another signal turns or ends also
        // looks like a connection; plain crossings are only slightly costly.
        if (m !== goalNode) {
          if (isOther(turnNet[m], net)) step += TEE_PENALTY;
          else if (isOther(nodeNet[m], net)) step += CROSSING_PENALTY;
        }

        const next = m * 4 + d;
        const nextCost = cost[state] + step;
        if (nextCost < cost[next]) {
          cost[next] = nextCost;
          previous[next] = state;
          heap.push(nextCost + heuristic(m), next);
        }
      }
    }

    let middle: Point[];
    if (goalState === -1) {
      // No clear path (e.g. overlapping components): fall back to an elbow.
      const midX = (wire.stubFrom.x + wire.stubTo.x) / 2;
      middle = [
        wire.stubFrom,
        { x: midX, y: wire.stubFrom.y },
        { x: midX, y: wire.stubTo.y },
        wire.stubTo,
      ];
    } else {
      // Walk back from the goal, recording what this wire now occupies.
      const states: number[] = [];
      for (let state = goalState; state !== -1; state = previous[state]) {
        states.push(state);
      }
      states.reverse();
      let edges = netEdges.get(net);
      if (!edges) {
        edges = new Set();
        netEdges.set(net, edges);
      }
      middle = [];
      for (let k = 0; k < states.length; k++) {
        const n = states[k] >> 2;
        middle.push({ x: xs[n % nx], y: ys[Math.floor(n / nx)] });
        claim(nodeNet, n, net);
        const nextState = states[k + 1];
        const turnsHere =
          k === 0 ||
          k === states.length - 1 ||
          (nextState !== undefined && (nextState & 3) !== (states[k] & 3));
        if (turnsHere) claim(turnNet, n, net);
        if (nextState !== undefined) {
          const m = nextState >> 2;
          const a = Math.min(n, m);
          const horizontal = Math.abs(m - n) === 1;
          claim(horizontal ? rightNet : downNet, a, net);
          edges.add(horizontal ? a * 2 : a * 2 + 1);
        }
      }
      // The pin stubs join the grid at the start and goal nodes.
      const stubs = netStubNodes.get(net) ?? [];
      if (!stubs.includes(startNode)) stubs.push(startNode);
      stubs.push(goalNode);
      netStubNodes.set(net, stubs);
    }

    paths.set(
      wire.key,
      simplify([wire.from, wire.stubFrom, ...middle, wire.stubTo, wire.to])
    );
  }

  // A junction is any point where a signal's wires meet three or more ways.
  for (const [net, edges] of netEdges) {
    const degree = new Map<number, number>();
    const bump = (n: number) => degree.set(n, (degree.get(n) ?? 0) + 1);
    for (const edge of edges) {
      const a = edge >> 1;
      bump(a);
      bump(edge & 1 ? a + nx : a + 1);
    }
    for (const n of netStubNodes.get(net) ?? []) bump(n);
    for (const [n, count] of degree) {
      if (count >= 3) {
        junctions.push({
          x: xs[n % nx],
          y: ys[Math.floor(n / nx)],
          net: netNames[net],
        });
      }
    }
  }

  return { paths, junctions };
}

// A cheap layout for while parts are being dragged. Full routing finds a
// different best path for every small move, so wires would jump about.
// Instead, wires between parts that aren't moving keep their routes, wires
// within the moving group move with it, and wires between the two get a
// simple elbow until the parts are dropped and everything is routed again.
export function previewWires(
  components: PlacedComponent[],
  connections: Connection[],
  base: WireLayout,
  // Where each moving part was when the drag started.
  origins: Map<string, Point>
): WireLayout {
  const byId = new Map(components.map((item) => [item.id, item]));
  const shift = (id: string): Point | undefined => {
    const origin = origins.get(id);
    const item = byId.get(id);
    return origin && item
      ? { x: item.x - origin.x, y: item.y - origin.y }
      : undefined;
  };
  const paths = new Map<string, Point[]>();
  // How each signal's wires were placed: kept, shifted together, or redrawn.
  const netMode = new Map<string, "keep" | "shift" | "redraw">();
  const mark = (net: string, mode: "keep" | "shift" | "redraw") => {
    const previous = netMode.get(net);
    netMode.set(net, previous === undefined || previous === mode ? mode : "redraw");
  };

  for (const connection of connections) {
    const [startId, startPin] = splitPinId(connection.start);
    const [endId, endPin] = splitPinId(connection.end);
    const startItem = byId.get(startId);
    const endItem = byId.get(endId);
    if (!startItem || !endItem) continue;
    const old = base.paths.get(connection.key);
    const startShift = shift(startId);
    const endShift = shift(endId);

    if (old && !startShift && !endShift) {
      paths.set(connection.key, old);
      mark(connection.start, "keep");
      continue;
    }
    if (old && startShift && endShift) {
      paths.set(
        connection.key,
        old.map((p) => ({ x: p.x + startShift.x, y: p.y + startShift.y }))
      );
      mark(connection.start, "shift");
      continue;
    }

    const from = pinPosition(startItem, startPin);
    const to = pinPosition(endItem, endPin);
    if (!from || !to) continue;
    mark(connection.start, "redraw");
    const outX = Math.max(from.x, componentBox(startItem).right) + STUB;
    const inX = Math.min(to.x, componentBox(endItem).left) - STUB;
    if (inX >= outX) {
      const midX = Math.round((outX + inX) / 2);
      paths.set(connection.key, [
        from,
        { x: midX, y: from.y },
        { x: midX, y: to.y },
        to,
      ]);
    } else {
      // The input is behind the output: loop back between the two.
      const midY = Math.round((from.y + to.y) / 2);
      paths.set(connection.key, [
        from,
        { x: Math.round(outX), y: from.y },
        { x: Math.round(outX), y: midY },
        { x: Math.round(inX), y: midY },
        { x: Math.round(inX), y: to.y },
        to,
      ]);
    }
  }

  // Keep a signal's junction dots only if all its wires kept their shape.
  const junctions: WireLayout["junctions"] = [];
  for (const junction of base.junctions) {
    const mode = netMode.get(junction.net);
    if (mode === "keep") junctions.push(junction);
    else if (mode === "shift") {
      const delta = shift(splitPinId(junction.net)[0]);
      if (delta)
        junctions.push({ ...junction, x: junction.x + delta.x, y: junction.y + delta.y });
    }
  }
  return { paths, junctions };
}

// How far a wire's hop over another reaches either side of the crossing.
export const HOP_RADIUS = 8;

// Where wires cross without connecting, as on a circuit diagram: for each
// wire, the points where one of its horizontal runs crosses a vertical run
// of a wire carrying a different signal. Those points are drawn as hops.
// Wires of the same signal meet at junction dots instead.
export function wireCrossings(
  paths: Map<string, Point[]>,
  netOf: (key: string) => string
): Map<string, Point[]> {
  type Run = { key: string; net: string; at: number; from: number; to: number };
  const horizontal: Run[] = [];
  const vertical: Run[] = [];
  for (const [key, points] of paths) {
    const net = netOf(key);
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      if (a.y === b.y && a.x !== b.x) {
        horizontal.push({ key, net, at: a.y, from: Math.min(a.x, b.x), to: Math.max(a.x, b.x) });
      } else if (a.x === b.x && a.y !== b.y) {
        vertical.push({ key, net, at: a.x, from: Math.min(a.y, b.y), to: Math.max(a.y, b.y) });
      }
    }
  }
  const crossings = new Map<string, Point[]>();
  for (const h of horizontal) {
    for (const v of vertical) {
      if (h.net === v.net) continue;
      // Strictly inside both runs, leaving room for the hop.
      if (v.at - HOP_RADIUS <= h.from || v.at + HOP_RADIUS >= h.to) continue;
      if (h.at <= v.from || h.at >= v.to) continue;
      const list = crossings.get(h.key) ?? [];
      list.push({ x: v.at, y: h.at });
      crossings.set(h.key, list);
    }
  }
  return crossings;
}
