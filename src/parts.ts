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
  group: "io" | "gate" | "note";
}

const svg = (body: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 40">${body}</svg>`
  )}`;

const SWITCH_BANK_ICON = svg(
  `<rect x="14" y="2" width="36" height="36" rx="4" fill="#f8f9fa" stroke="#212529" stroke-width="3"/>` +
    [8, 17, 26]
      .map(
        (y, k) =>
          `<rect x="21" y="${y}" width="18" height="7" rx="3.5" fill="${
            k === 1 ? "#25a07f" : "#adb5bd"
          }"/><circle cx="${k === 1 ? 35 : 25}" cy="${y + 3.5}" r="2.6" fill="#fff"/>` +
          `<line x1="50" y1="${y + 3.5}" x2="60" y2="${y + 3.5}" stroke="#212529" stroke-width="2.5"/>`
      )
      .join("")
);

const LED_BANK_ICON = svg(
  `<rect x="14" y="2" width="36" height="36" rx="4" fill="#f8f9fa" stroke="#212529" stroke-width="3"/>` +
    [11.5, 20.5, 29.5]
      .map(
        (y, k) =>
          `<circle cx="32" cy="${y}" r="3.8" fill="${k === 0 ? "#e74c3c" : "#ced4da"}" stroke="#212529" stroke-width="1"/>` +
          `<line x1="4" y1="${y}" x2="14" y2="${y}" stroke="#212529" stroke-width="2.5"/>`
      )
      .join("")
);

// The clock has the switch's footprint: 92 x 50, output pin on the right.
const clockIcon = (high: boolean) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 92 50" width="92" height="50">` +
      `<rect x="3" y="5" width="74" height="40" rx="20" fill="${
        high ? "#d1f2e6" : "#f8f9fa"
      }" stroke="#000" stroke-width="5"/>` +
      `<path d="M16 32h10V18h12v14h12V18h12" fill="none" stroke="${
        high ? "#1a8a6a" : "#495057"
      }" stroke-width="4" stroke-linejoin="round"/>` +
      `<line x1="77" y1="25" x2="92" y2="25" stroke="#000" stroke-width="5"/>` +
      `</svg>`
  )}`;
export const CLOCK_ICON = clockIcon(false);
export const CLOCK_ON_ICON = clockIcon(true);

const SEVEN_SEG_ICON = svg(
  `<rect x="14" y="1" width="36" height="38" rx="4" fill="#212529"/>` +
    `<g stroke="#e74c3c" stroke-width="3.2" stroke-linecap="round">` +
    `<line x1="26" y1="8" x2="38" y2="8"/><line x1="40" y1="10" x2="40" y2="18"/>` +
    `<line x1="40" y1="22" x2="40" y2="30"/><line x1="26" y1="32" x2="38" y2="32"/>` +
    `<line x1="26" y1="20" x2="38" y2="20"/></g>` +
    `<g stroke="#495057" stroke-width="3.2" stroke-linecap="round">` +
    `<line x1="24" y1="10" x2="24" y2="18"/><line x1="24" y1="22" x2="24" y2="30"/></g>` +
    `<line x1="2" y1="12" x2="14" y2="12" stroke="#212529" stroke-width="2.5"/>` +
    `<line x1="2" y1="20" x2="14" y2="20" stroke="#212529" stroke-width="2.5"/>` +
    `<line x1="2" y1="28" x2="14" y2="28" stroke="#212529" stroke-width="2.5"/>`
);

const TEXT_ICON = svg(
  `<rect x="6" y="8" width="52" height="24" rx="4" fill="#fff" stroke="#212529" stroke-width="2.5"/>` +
    `<text x="32" y="25.5" font-family="sans-serif" font-size="14" font-weight="700" text-anchor="middle" fill="#212529">Abc</text>`
);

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
    type: "SWITCH_BANK",
    name: "Switch bank",
    icon: SWITCH_BANK_ICON,
    description:
      "A row of switches, one output each. Click a switch to flip it and use − and + to change how many there are. The top switch is bit 0, and the title shows the number they make.",
    group: "io",
  },
  {
    type: "LED_BANK",
    name: "LED bank",
    icon: LED_BANK_ICON,
    description:
      "A row of LEDs, one input each. Use − and + to change how many there are. The top LED is bit 0, and the title shows the number they show.",
    group: "io",
  },
  {
    type: "CLOCK",
    name: "Clock",
    icon: CLOCK_ICON,
    description:
      "Turns its output on and off by itself while the circuit runs: on for two ticks, then off for two.",
    group: "io",
  },
  {
    type: "SEVEN_SEG",
    name: "7-segment",
    icon: SEVEN_SEG_ICON,
    description:
      "A 7-segment display. Each digit has seven inputs, a to g, one for each segment: a is the top, then clockwise round to f, and g is the middle. Use − and + to add digits side by side.",
    group: "io",
  },
  {
    type: "TEXT",
    name: "Text",
    icon: TEXT_ICON,
    description:
      "A label you can put anywhere on the board. Double-click it to change the text. Double-click any other part to give it a label of its own.",
    group: "note",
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
