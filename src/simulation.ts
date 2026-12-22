// Circuit simulation.
//
// A circuit is a set of components joined by wires from output pins to input
// pins. Pins are named "<component id>-input<n>" and "<component id>-output<n>".
// Each tick evaluates every component once, in topological order, reading its
// inputs from the current pin signals and writing its outputs. Feedback loops
// (latches, oscillators) read the previous tick's value, which is what makes
// them hold state or oscillate.
//
// Composite components are flattened into the primitive components they're
// made of before simulating, so nested composites work and a latch inside a
// composite keeps its state between ticks.

export interface CompositeInstance {
  defId: string;
  name: string;
  inputs: string[];
  outputs: string[];
}

// A component on the board or inside a composite definition.
export interface CircuitComponentData {
  id: string;
  type: string;
  outputHigh?: boolean;
  composite?: CompositeInstance;
  // How many switches or LEDs a bank has.
  count?: number;
}

// Banks hold a row of switches or LEDs. Each one simulates as its own INPUT
// or LED, with an id made from the bank's id and its position.
export const SWITCH_BANK = "SWITCH_BANK";
export const LED_BANK = "LED_BANK";
export const bankBitId = (bankId: string, k: number) => `${bankId}#${k}`;

// A 7-segment display: one or more digits, each with segments a to g, which
// simulate like a bank of LEDs.
export const SEVEN_SEG = "SEVEN_SEG";
export const SEGMENTS = 7;

// How many pins a bank or display has.
export const bankPins = (item: { type: string; count?: number }) =>
  (item.count ?? 0) * (item.type === SEVEN_SEG ? SEGMENTS : 1);

export interface WireData {
  start: string;
  end: string;
}

export interface CompositeDef {
  id: string;
  name: string;
  // Input pins are fed into these INPUT switches inside the definition, and
  // output pins come from these LEDs, in pin order.
  inputs: { label: string; componentId: string }[];
  outputs: { label: string; componentId: string }[];
  components: (CircuitComponentData & { x: number; y: number; label?: string })[];
  wires: WireData[];
}

// Logic of the primitive gates, by number of inputs.
export const GATE_LOGIC: Record<string, (a: boolean, b: boolean) => boolean> = {
  AND: (a, b) => a && b,
  NAND: (a, b) => !(a && b),
  OR: (a, b) => a || b,
  NOR: (a, b) => !(a || b),
  XOR: (a, b) => a !== b,
  XNOR: (a, b) => a === b,
  NOT: (a) => !a,
};

export const GATE_INPUTS: Record<string, number> = {
  AND: 2,
  NAND: 2,
  OR: 2,
  NOR: 2,
  XOR: 2,
  XNOR: 2,
  NOT: 1,
};

export function parsePin(pinId: string): {
  componentId: string;
  kind: "input" | "output";
  index: number;
} | null {
  const match = /^(.*)-(input|output)(\d+)$/.exec(pinId);
  if (!match) return null;
  return {
    componentId: match[1],
    kind: match[2] as "input" | "output",
    index: Number(match[3]),
  };
}

interface FlatComponent {
  id: string;
  // INPUT (a top-level switch), LED, BUF (a composite's port), CLOCK, or a
  // gate.
  type: string;
  // For a clock: how many ticks it stays on, and then off.
  period?: number;
}

// A clock stays on for `count` ticks, then off for as many.
export const CLOCK_PERIOD = 2;
export const clockLevel = (tick: number, period = CLOCK_PERIOD) =>
  Math.floor(tick / period) % 2 === 1;

export interface Netlist {
  components: FlatComponent[];
  // For each input pin, the output pins driving it.
  drivers: Map<string, string[]>;
  // Evaluation order (component indices).
  order: number[];
  // Maps a top-level pin to the flattened pin that carries its signal.
  resolve: (pinId: string) => string;
}

// Flattens a circuit, expanding composite components recursively.
export function buildNetlist(
  components: CircuitComponentData[],
  wires: WireData[],
  defs: Map<string, CompositeDef>
): Netlist {
  const flat: FlatComponent[] = [];
  const rawWires: WireData[] = [];
  // A composite instance's pins stand for pins inside it.
  const alias = new Map<string, string>();

  const expand = (
    items: CircuitComponentData[],
    itemWires: WireData[],
    prefix: string,
    ports: { inputs: Set<string>; outputs: Set<string> } | null,
    depth: number
  ) => {
    if (depth > 32) return; // Guard against a definition containing itself.
    for (const item of items) {
      const id = prefix + item.id;
      if (item.type === "COMPOSITE" && item.composite) {
        const def = defs.get(item.composite.defId);
        if (!def) continue;
        const inner = id + "/";
        def.inputs.forEach((port, k) => {
          alias.set(`${id}-input${k}`, `${inner}${port.componentId}-input0`);
        });
        def.outputs.forEach((port, k) => {
          alias.set(`${id}-output${k}`, `${inner}${port.componentId}-output0`);
        });
        expand(
          def.components,
          def.wires,
          inner,
          {
            inputs: new Set(def.inputs.map((port) => port.componentId)),
            outputs: new Set(def.outputs.map((port) => port.componentId)),
          },
          depth + 1
        );
      } else if (
        item.type === SWITCH_BANK ||
        item.type === LED_BANK ||
        item.type === SEVEN_SEG
      ) {
        const isSwitches = item.type === SWITCH_BANK;
        for (let k = 0; k < bankPins(item); k++) {
          const bit = bankBitId(item.id, k);
          const isPort = isSwitches
            ? ports?.inputs.has(bit)
            : ports?.outputs.has(bit);
          flat.push({
            id: prefix + bit,
            type: isPort ? "BUF" : isSwitches ? "INPUT" : "LED",
          });
          if (isSwitches) alias.set(`${id}-output${k}`, `${prefix}${bit}-output0`);
          else alias.set(`${id}-input${k}`, `${prefix}${bit}-input0`);
        }
      } else if (item.type === "CLOCK") {
        flat.push({ id, type: "CLOCK", period: item.count ?? CLOCK_PERIOD });
      } else if (item.type === "TEXT") {
        // A label on the board; nothing to simulate.
      } else if (
        ports &&
        ((item.type === "INPUT" && ports.inputs.has(item.id)) ||
          (item.type === "LED" && ports.outputs.has(item.id)))
      ) {
        // Inside a composite, its input switches and output LEDs pass the
        // signal straight through.
        flat.push({ id, type: "BUF" });
      } else {
        flat.push({ id, type: item.type });
      }
    }
    for (const wire of itemWires) {
      rawWires.push({ start: prefix + wire.start, end: prefix + wire.end });
    }
  };
  expand(components, wires, "", null, 0);

  const resolve = (pinId: string) => {
    let pin = pinId;
    for (let i = 0; i < 64 && alias.has(pin); i++) pin = alias.get(pin)!;
    return pin;
  };

  const index = new Map(flat.map((component, i) => [component.id, i]));
  const drivers = new Map<string, string[]>();
  const edges: number[][] = flat.map(() => []);
  for (const wire of rawWires) {
    const start = resolve(wire.start);
    const end = resolve(wire.end);
    const from = parsePin(start);
    const to = parsePin(end);
    if (!from || !to) continue;
    const fromIndex = index.get(from.componentId);
    const toIndex = index.get(to.componentId);
    if (fromIndex === undefined || toIndex === undefined) continue;
    const list = drivers.get(end) ?? [];
    list.push(start);
    drivers.set(end, list);
    edges[fromIndex].push(toIndex);
  }

  // Topological order by depth-first search; in a loop, whichever component
  // the search reaches first goes first.
  const visited = new Uint8Array(flat.length);
  const postOrder: number[] = [];
  for (let root = 0; root < flat.length; root++) {
    if (visited[root]) continue;
    // Iterative DFS, so deep circuits can't overflow the stack.
    const stack: [number, number][] = [[root, 0]];
    visited[root] = 1;
    while (stack.length > 0) {
      const top = stack[stack.length - 1];
      const [node, next] = top;
      if (next < edges[node].length) {
        top[1]++;
        const neighbour = edges[node][next];
        if (!visited[neighbour]) {
          visited[neighbour] = 1;
          stack.push([neighbour, 0]);
        }
      } else {
        postOrder.push(node);
        stack.pop();
      }
    }
  }
  const order = postOrder.reverse();

  return { components: flat, drivers, order, resolve };
}

// Signal on an input pin: high if any wire into it carries a high signal.
export function pinValue(
  netlist: Netlist,
  signals: Map<string, boolean>,
  inputPin: string
): boolean {
  const drivers = netlist.drivers.get(inputPin);
  if (!drivers) return false;
  for (const driver of drivers) {
    if (signals.get(driver)) return true;
  }
  return false;
}

// Runs one tick, updating `signals` (output pin -> value) in place.
// `switchValue` gives the state of each top-level input switch, and `tick`
// counts ticks so clocks know when to turn on and off.
export function step(
  netlist: Netlist,
  signals: Map<string, boolean>,
  switchValue: (componentId: string) => boolean,
  tick = 0
) {
  for (const i of netlist.order) {
    const component = netlist.components[i];
    const output = `${component.id}-output0`;
    const in0 = () => pinValue(netlist, signals, `${component.id}-input0`);
    const in1 = () => pinValue(netlist, signals, `${component.id}-input1`);
    switch (component.type) {
      case "INPUT":
        signals.set(output, switchValue(component.id));
        break;
      case "BUF":
        signals.set(output, in0());
        break;
      case "CLOCK":
        signals.set(output, clockLevel(tick, component.period));
        break;
      case "LED":
        break;
      default: {
        const logic = GATE_LOGIC[component.type];
        if (logic) signals.set(output, logic(in0(), in1()));
      }
    }
  }
}

// Truth table of a composite, for display. Only for small, combinational
// components: returns null if it has too many inputs or its outputs don't
// settle (it has memory or oscillates).
export function compositeTruthTable(
  def: CompositeDef,
  defs: Map<string, CompositeDef>,
  maxInputs = 3
): boolean[][] | null {
  const n = def.inputs.length;
  if (n > maxInputs) return null;
  const instance: CircuitComponentData = {
    id: "probe",
    type: "COMPOSITE",
    composite: {
      defId: def.id,
      name: def.name,
      inputs: def.inputs.map((port) => port.label),
      outputs: def.outputs.map((port) => port.label),
    },
  };
  const switches: CircuitComponentData[] = def.inputs.map((_, k) => ({
    id: `in${k}`,
    type: "INPUT",
  }));
  const wires = def.inputs.map((_, k) => ({
    start: `in${k}-output0`,
    end: `probe-input${k}`,
  }));
  const netlist = buildNetlist([...switches, instance], wires, defs);
  const outputPins = def.outputs.map((_, k) =>
    netlist.resolve(`probe-output${k}`)
  );
  const rows: boolean[][] = [];
  for (let combo = 0; combo < 1 << n; combo++) {
    const values = def.inputs.map((_, k) => Boolean(combo & (1 << (n - 1 - k))));
    const signals = new Map<string, boolean>();
    const read = () => outputPins.map((pin) => Boolean(signals.get(pin)));
    let previous = "";
    let settled = false;
    for (let tick = 0; tick < 64; tick++) {
      step(netlist, signals, (id) => values[Number(id.slice(2))]);
      const now = read().join();
      if (now === previous) {
        settled = true;
        break;
      }
      previous = now;
    }
    if (!settled) return null;
    rows.push([...values, ...read()]);
  }
  return rows;
}
