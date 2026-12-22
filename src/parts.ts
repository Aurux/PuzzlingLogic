// The built-in parts: what the toolbox offers and how each is drawn.

import LEDOff from "/src/assets/gates/lof.png";
import LEDOn from "/src/assets/gates/lon.png";
import SwitchOff from "/src/assets/gates/sof.png";
import SwitchOn from "/src/assets/gates/son.png";
import ANDGate from "/src/assets/gates/and.png";
import NANDGate from "/src/assets/gates/nan.png";
import ORGate from "/src/assets/gates/orr.png";
import NORGate from "/src/assets/gates/nor.png";
import XORGate from "/src/assets/gates/xor.png";
import XNORGate from "/src/assets/gates/xno.png";
import NOTGate from "/src/assets/gates/not.png";

export interface Part {
  type: string;
  name: string;
  icon: string;
  description: string;
  group: "io" | "gate";
}

export const PARTS: Part[] = [
  {
    type: "INPUT",
    name: "Input",
    icon: SwitchOff,
    description: "A switch. Click it to turn its output on or off.",
    group: "io",
  },
  {
    type: "LED",
    name: "Output",
    icon: LEDOff,
    description: "An LED that lights up when its input is on.",
    group: "io",
  },
  {
    type: "AND",
    name: "AND",
    icon: ANDGate,
    description: "On only when both inputs are on.",
    group: "gate",
  },
  {
    type: "OR",
    name: "OR",
    icon: ORGate,
    description: "On when either input is on.",
    group: "gate",
  },
  {
    type: "NOT",
    name: "NOT",
    icon: NOTGate,
    description: "Outputs the opposite of its input.",
    group: "gate",
  },
  {
    type: "NAND",
    name: "NAND",
    icon: NANDGate,
    description: "On unless both inputs are on.",
    group: "gate",
  },
  {
    type: "NOR",
    name: "NOR",
    icon: NORGate,
    description: "On only when both inputs are off.",
    group: "gate",
  },
  {
    type: "XOR",
    name: "XOR",
    icon: XORGate,
    description: "On when exactly one input is on.",
    group: "gate",
  },
  {
    type: "XNOR",
    name: "XNOR",
    icon: XNORGate,
    description: "On when both inputs are the same.",
    group: "gate",
  },
];

export const PART_BY_TYPE = new Map(PARTS.map((part) => [part.type, part]));

export const LED_ON_ICON = LEDOn;
export const SWITCH_ON_ICON = SwitchOn;
export const SWITCH_OFF_ICON = SwitchOff;
