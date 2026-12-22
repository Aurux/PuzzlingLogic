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
];

// Size of a node button; pins are its centre.
const NODE_SIZE = 20;

// Rendered width of each component image at its 50px height. The image is
// placed with its left edge at x - 50 and its top at y - 25.
const COMPONENT_WIDTH: Record<string, number> = {
  LED: 92,
  INPUT: 92,
  AND: 112,
  NAND: 114,
  OR: 106,
  NOR: 106,
  XOR: 106,
  XNOR: 114,
  NOT: 106,
};
const COMPONENT_HEIGHT = 50;

// Space kept between wires and components.
const MARGIN = 8;
// How far a wire runs straight out of a pin before it may turn.
const STUB = MARGIN + 8;
// Routing costs, in pixels of wire.
const BEND_PENALTY = 25;
const SHARED_SEGMENT_PENALTY = 40;

export function componentBox(item: PlacedComponent): Rect {
  const width = COMPONENT_WIDTH[item.type] ?? 110;
  return {
    left: item.x - 50,
    top: item.y - COMPONENT_HEIGHT / 2,
    right: item.x - 50 + width,
    bottom: item.y + COMPONENT_HEIGHT / 2,
  };
}

// Centre of a pin, e.g. pinPosition(item, "input1").
export function pinPosition(
  item: PlacedComponent,
  pin: string
): Point | undefined {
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

// Splits "<36-char uuid>-input1" into the id and the pin name.
function splitPinId(pinId: string): [string, string] {
  return [pinId.slice(0, 36), pinId.slice(37)];
}

// Minimum spacing between parallel grid lines, so wires on neighbouring
// lines don't read as one thick line.
const MIN_GAP = 8;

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

// Routes every connection. Returns the polyline for each connection key;
// connections whose components or pins don't exist are left out.
export function routeWires(
  components: PlacedComponent[],
  connections: Connection[]
): Map<string, Point[]> {
  const routes = new Map<string, Point[]>();
  const byId = new Map(components.map((item) => [item.id, item]));

  // Resolve pins and the stub points a wire leaves and enters through.
  const wires: {
    key: string;
    net: string;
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
    const startBox = componentBox(startItem);
    const endBox = componentBox(endItem);
    wires.push({
      key: connection.key,
      net: connection.start,
      from,
      to,
      stubFrom: {
        x: Math.round(Math.max(from.x, startBox.right) + STUB),
        y: from.y,
      },
      stubTo: { x: Math.round(Math.min(to.x, endBox.left) - STUB), y: to.y },
    });
  }
  if (wires.length === 0) return routes;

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

  // Which net has already used each segment, keyed by node * 2 (+x) or
  // node * 2 + 1 (+y).
  const segmentNet = new Map<number, string>();
  const segmentKey = (n: number, dir: number) => {
    if (dir === 0) return n * 2;
    if (dir === 1) return (n - 1) * 2;
    if (dir === 2) return n * 2 + 1;
    return (n - nx) * 2 + 1;
  };

  const stateCount = nx * ny * 4;
  const cost = new Float64Array(stateCount);
  const previous = new Int32Array(stateCount);

  for (const wire of wires) {
    const si = lowerBound(xs, Math.round(wire.stubFrom.x));
    const sj = lowerBound(ys, Math.round(wire.stubFrom.y));
    const ti = lowerBound(xs, Math.round(wire.stubTo.x));
    const tj = lowerBound(ys, Math.round(wire.stubTo.y));
    const startNode = node(si, sj);
    const goalNode = node(ti, tj);

    cost.fill(Infinity);
    previous.fill(-1);
    const heap = new MinHeap();
    const heuristic = (n: number) =>
      Math.abs(xs[n % nx] - xs[ti]) + Math.abs(ys[Math.floor(n / nx)] - ys[tj]);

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

        let step = Math.abs(xs[ni] - xs[i]) + Math.abs(ys[nj] - ys[j]);
        if (d !== dir) step += BEND_PENALTY;
        const owner = segmentNet.get(segmentKey(n, d));
        if (owner !== undefined && owner !== wire.net) {
          step += SHARED_SEGMENT_PENALTY;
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
      middle = [];
      for (let state = goalState; state !== -1; state = previous[state]) {
        const n = state >> 2;
        middle.push({ x: xs[n % nx], y: ys[Math.floor(n / nx)] });
        const before = previous[state];
        if (before !== -1) {
          segmentNet.set(segmentKey(before >> 2, state & 3), wire.net);
        }
      }
      middle.reverse();
    }

    routes.set(
      wire.key,
      simplify([wire.from, wire.stubFrom, ...middle, wire.stubTo, wire.to])
    );
  }

  return routes;
}
