import React, { useEffect, useMemo, useRef, useState } from "react";
import styled from "styled-components";
import { v4 as uuidv4 } from "uuid";

import { CircuitItem, ArrowItem } from "./Examples";
import Toolbox, { Hovered } from "./Toolbox";
import MakeComponentDialog, {
  MakeComponentResult,
  PortDraft,
} from "./MakeComponentDialog";
import {
  BANK_FOOTER,
  BANK_MAX,
  COMPOSITE_HEADER,
  COMPOSITE_ROW,
  bankTitle,
  segmentPinName,
  Point,
  componentBox,
  compositeSize,
  listPins,
  pinPosition,
  previewWires,
  routeWires,
  WireLayout,
} from "../wireRouting";
import {
  CompositeDef,
  CompositeInstance,
  LED_BANK,
  SEGMENTS,
  SEVEN_SEG,
  SWITCH_BANK,
  bankBitId,
  bankPins,
  buildNetlist,
  clockLevel,
  CLOCK_PERIOD,
  parsePin,
  pinValue,
  step,
} from "../simulation";
import {
  CLOCK_ICON,
  CLOCK_ON_ICON,
  LED_ON_ICON,
  PART_BY_TYPE,
  SWITCH_OFF_ICON,
  SWITCH_ON_ICON,
} from "../parts";
import { loadLibrary, saveLibrary } from "../library";

import InvertedChip from "/src/assets/chip2.png";
import resetVid from "/src/assets/helpVideos/reset.webm";
import linkVid from "/src/assets/helpVideos/makeLink.webm";
import addMoveVid from "/src/assets/helpVideos/addRemoveMoveComp.webm";
import inputVid from "/src/assets/helpVideos/toggleInputs.webm";

// A part on the board. Primitive parts are drawn from their type's icon;
// composites are drawn as a labelled box.
interface BoardItem {
  id: string;
  type: string;
  src?: string;
  x: number;
  y: number;
  outputHigh: boolean;
  label?: string;
  composite?: CompositeInstance;
  // Banks: how many switches or LEDs, and whether each is on.
  count?: number;
  bits?: boolean[];
}

interface Wire {
  start: string;
  end: string;
  active: boolean;
  key: string;
}

// Screens smaller than this get a message instead of the sandbox, which
// needs room for the toolbox and the board.
const MIN_WIDTH = 768;
const MIN_HEIGHT = 500;
const SMALL_SCREEN_QUERY = `(max-width: ${MIN_WIDTH - 1}px), (max-height: ${
  MIN_HEIGHT - 1
}px)`;

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(
    () => window.matchMedia(query).matches
  );
  useEffect(() => {
    const list = window.matchMedia(query);
    const update = () => setMatches(list.matches);
    list.addEventListener("change", update);
    update();
    return () => list.removeEventListener("change", update);
  }, [query]);
  return matches;
}

// Drag-data keys. The part type travels with the drag so it never has to be
// guessed from an image URL.
const DRAG_SRC = "application/x-puzzling-logic-src";
const DRAG_TYPE = "application/x-puzzling-logic-type";
const DRAG_ID = "application/x-puzzling-logic-id";

// How often the simulation ticks while running.
const TICK_MS = 500;

const ON = "#25A07F";
const OFF = "#444853";

// Style
const Wrapper = styled.section`
  /* Clears the fixed navbar. */
  padding: 64px 8px 8px 8px;
  background: #25a07f;
  height: 100vh;
  display: flex;
`;

const SmallScreenMessage = styled.div`
  margin: auto;
  max-width: 420px;
  padding: 24px;
  border-radius: 10px;
  background: #444853;
  color: white;
  text-align: center;

  img {
    width: 120px;
    margin-bottom: 16px;
  }
`;

const PlayArea = styled.div`
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  position: relative;
  overflow: hidden;
  border: solid #444853;
  border-radius: 0 10px 10px 0;
  background-color: #b3b3b3;
  /* A faint dot grid, so panning and zooming read as moving the board. */
  background-image: radial-gradient(rgba(0, 0, 0, 0.12) 1px, transparent 1px);
  /* Dragging the background pans, including by touch. */
  touch-action: none;
  cursor: grab;
  user-select: none;

  &.panning {
    cursor: grabbing;
  }

  /* While a wire is drawn, pins it can connect to grow when the pointer is
     over them, and pins it can't are dimmed. */
  &.wiring {
    cursor: crosshair;
  }

  &.from-output .pin-input:hover,
  &.from-input .pin-output:hover {
    background: yellow;
    transform: scale(1.35);
  }

  &.from-output .pin-output:not(.wire-start),
  &.from-input .pin-input:not(.wire-start) {
    opacity: 0.35;
  }

  .wire-start {
    background: yellow;
  }
`;

// Holds the circuit in world coordinates; panned and zoomed with a transform.
const World = styled.div`
  position: absolute;
  left: 0;
  top: 0;
  transform-origin: 0 0;
`;

// SVG layer for wires, in world coordinates beneath the components. It's a
// 1px box with overflow visible so it draws wherever the wires go.
const Wires = styled.svg`
  position: absolute;
  top: 0;
  left: 0;
  width: 1px;
  height: 1px;
  overflow: visible;
  pointer-events: none;
  z-index: 1;
`;

const Node = styled.button`
  position: absolute;
  width: 20px;
  height: 20px;
  padding: 0;
  border: solid black;
  border-radius: 50%;
  background: #25a07f;
  cursor: crosshair;
  z-index: 10;

  &.linked {
    background: yellow;
  }
`;

const CompositeBox = styled.div`
  position: absolute;
  z-index: 5;
  display: flex;
  flex-direction: column;
  border: 3px solid #212529;
  border-radius: 8px;
  background: #f8f9fa;
  cursor: move;
  font-size: 0.8rem;

  .box-name {
    height: ${COMPOSITE_HEADER - 3}px;
    line-height: ${COMPOSITE_HEADER - 3}px;
    padding: 0 8px;
    border-bottom: 1px solid #adb5bd;
    font-weight: 700;
    text-align: center;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .pin-row {
    display: flex;
    justify-content: space-between;
    height: ${COMPOSITE_ROW}px;
    line-height: ${COMPOSITE_ROW}px;
    padding: 0 12px;
    white-space: nowrap;
  }

  .bank-row {
    align-items: center;
    padding: 0 16px;
    color: #6c757d;
  }

  .bank-switch {
    position: relative;
    width: 34px;
    height: 16px;
    padding: 0;
    border: 2px solid #212529;
    border-radius: 8px;
    background: #ced4da;
    cursor: pointer;

    &::after {
      content: "";
      position: absolute;
      top: 1px;
      left: 1px;
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: white;
      transition: left 0.1s;
    }

    &.on {
      background: #25a07f;
    }

    &.on::after {
      left: 19px;
    }
  }

  .bank-led {
    width: 16px;
    height: 16px;
    border: 2px solid #212529;
    border-radius: 50%;
    background: #ced4da;

    &.on {
      background: #e74c3c;
      box-shadow: 0 0 8px 2px rgba(231, 76, 60, 0.6);
    }
  }

  .display-body {
    display: flex;
    flex: 1;
  }

  .segment-names {
    width: 40px;
    padding-left: 12px;
    color: #6c757d;

    div {
      height: ${COMPOSITE_ROW}px;
      line-height: ${COMPOSITE_ROW}px;
    }
  }

  .digits {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    margin: 6px 8px 6px 0;
    border-radius: 6px;
    background: #1b1d22;
  }

  .bank-footer {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    height: ${BANK_FOOTER}px;
    margin-top: auto;
    border-top: 1px solid #adb5bd;
    color: #495057;

    button {
      width: 20px;
      height: 18px;
      padding: 0;
      border: none;
      border-radius: 4px;
      background: #dee2e6;
      line-height: 18px;
      font-weight: 700;
    }

    button:disabled {
      opacity: 0.4;
    }
  }
`;

const ClockSpeed = styled.div`
  position: absolute;
  z-index: 6;
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 80px;
  height: 20px;
  padding: 0 2px;
  border-radius: 10px;
  background: #f8f9fa;
  border: 1.5px solid #495057;
  font-size: 0.7rem;
  font-weight: 600;
  color: #343a40;
  cursor: move;

  button {
    width: 16px;
    height: 16px;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: #dee2e6;
    line-height: 16px;
    font-weight: 700;
  }

  button:disabled {
    opacity: 0.35;
  }
`;

const TextNote = styled.div`
  position: absolute;
  z-index: 5;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 8px;
  border: 2px solid black;
  border-radius: 5px;
  background: white;
  font-weight: bold;
  font-size: larger;
  white-space: nowrap;
  cursor: move;
`;

const LabelInput = styled.input`
  position: absolute;
  z-index: 40;
  padding: 2px 6px;
  border: 2px solid #0d6efd;
  border-radius: 5px;
  background: white;
  font-weight: bold;
  font-size: larger;
  outline: none;
  box-shadow: 0 0 0 4px rgba(13, 110, 253, 0.25);
`;

const Label = styled.div`
  position: absolute;
  padding: 2px;
  border: 2px solid black;
  border-radius: 5px;
  background: white;
  font-weight: bold;
  font-size: larger;
  white-space: nowrap;
`;

const SelectionOutline = styled.div`
  position: absolute;
  border: 2px dashed #0d6efd;
  border-radius: 6px;
  background: rgba(13, 110, 253, 0.06);
  pointer-events: none;
  z-index: 4;
`;

const Marquee = styled.div`
  position: absolute;
  border: 1px dashed #0d6efd;
  background: rgba(13, 110, 253, 0.1);
  pointer-events: none;
  z-index: 30;
`;

const SelectionBar = styled.div`
  position: absolute;
  top: 8px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 20;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px 6px 12px;
  border-radius: 8px;
  background: #212529;
  color: white;
  font-size: 0.9rem;
  white-space: nowrap;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.25);
`;

const EmptyHint = styled.div`
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  max-width: 340px;
  color: #495057;
  text-align: center;
  pointer-events: none;
`;

const ViewControls = styled.div`
  position: absolute;
  left: 8px;
  bottom: 8px;
  z-index: 20;
`;

const HelpButton = styled.button`
  position: absolute;
  right: 8px;
  bottom: 8px;
  z-index: 20;
`;

const HelpDiv = styled.div`
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  overflow: auto;
  background: #444853;
  position: relative;
  border: solid #444853;
  border-radius: 0 10px 10px 0;
  padding: 16px 16px 56px 16px;
  color: white;
  text-align: center;
`;

const HelpGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 24px;

  video {
    width: 100%;
    max-width: 500px;
    margin-top: 8px;
  }
`;

interface View {
  x: number;
  y: number;
  zoom: number;
}

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 2;
const clampZoom = (zoom: number) =>
  Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));

// The view that fits every component, and the wires between them, into an
// area of the given size.
function fitView(
  items: BoardItem[],
  width: number,
  height: number,
  wires?: WireLayout
): View {
  if (items.length === 0) return { x: 0, y: 0, zoom: 1 };
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const item of items) {
    const box = componentBox(item);
    // Leave room for pins and the example labels either side.
    const labelWidth = item.label ? 30 + item.label.length * 12 : 0;
    left = Math.min(
      left,
      box.left - 20 - (item.type === "INPUT" ? labelWidth : 0)
    );
    right = Math.max(
      right,
      box.right + 20 + (item.type === "LED" ? labelWidth : 0)
    );
    // Labels of gates, components and banks sit above them.
    const labelAbove = item.label && !["INPUT", "LED", "TEXT"].includes(item.type);
    top = Math.min(top, box.top - (labelAbove ? 44 : 20));
    bottom = Math.max(bottom, box.bottom + 20);
  }
  // Feedback wires loop round outside the parts.
  wires?.paths.forEach((points) =>
    points.forEach((p) => {
      left = Math.min(left, p.x - 12);
      right = Math.max(right, p.x + 12);
      top = Math.min(top, p.y - 12);
      bottom = Math.max(bottom, p.y + 12);
    })
  );
  const padding = 32;
  const zoom = Math.min(
    1.25,
    clampZoom(
      Math.min(
        (width - 2 * padding) / (right - left),
        (height - 2 * padding) / (bottom - top)
      )
    )
  );
  return {
    zoom,
    x: width / 2 - ((left + right) / 2) * zoom,
    y: height / 2 - ((top + bottom) / 2) * zoom,
  };
}

function wirePath(points: Point[]) {
  return points
    .map((point, index) => `${index === 0 ? "M" : "L"}${point.x} ${point.y}`)
    .join(" ");
}

const componentOf = (pinId: string) => parsePin(pinId)?.componentId ?? "";

const byPosition = (a: BoardItem, b: BoardItem) => a.y - b.y || a.x - b.x;

// Where a part's own label goes, in world coordinates: left of a switch,
// right of an LED, in the title of a bank, and above anything else.
function labelAnchor(item: BoardItem): {
  x: number;
  y: number;
  align: "left" | "right" | "center";
} {
  const box = componentBox(item);
  switch (item.type) {
    case "INPUT":
    case "CLOCK":
      return { x: item.x - 62, y: item.y - 14, align: "right" };
    case "LED":
      return { x: item.x + 60, y: item.y - 14, align: "left" };
    case "TEXT":
      return { x: box.left, y: box.top, align: "left" };
    default:
      return { x: (box.left + box.right) / 2, y: box.top - 38, align: "center" };
  }
}

const alignTransform = (align: "left" | "right" | "center") =>
  align === "right"
    ? "translateX(-100%)"
    : align === "center"
    ? "translateX(-50%)"
    : undefined;

const isBank = (type: string) => type === SWITCH_BANK || type === LED_BANK;

// Clock speeds: how many ticks it stays on, then off, fastest first. Two is
// the fastest because flip-flops need more than one tick to settle; to go
// faster, run the whole simulation faster.
const CLOCK_SPEEDS = [2, 4, 8, 16];
// A full on-off cycle takes 2 × count ticks, of TICK_MS / speed each.
const clockSpeedLabel = (count: number, speed: number) => {
  const hz = (1000 * speed) / (2 * count * TICK_MS);
  return hz >= 1 ? `${hz} Hz` : `1/${Math.round(1 / hz)} Hz`;
};
// Parts whose size is set with − and +.
const hasCount = (type: string) => isBank(type) || type === SEVEN_SEG;

// Segment ends in a 52 x 96 digit, in the order a to g.
const SEGMENT_LINES = [
  [10, 6, 42, 6],
  [46, 10, 46, 44],
  [46, 52, 46, 86],
  [10, 90, 42, 90],
  [6, 52, 6, 86],
  [6, 10, 6, 44],
  [10, 48, 42, 48],
];

const SegmentDigit = ({ segments }: { segments: boolean[] }) => (
  <svg viewBox="-4 -4 60 104" width={52} height={96} aria-hidden="true">
    {SEGMENT_LINES.map(([x1, y1, x2, y2], k) => (
      <line
        key={k}
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={segments[k] ? "#ff4d3d" : "#3a3d46"}
        strokeWidth={7}
        strokeLinecap="round"
        style={
          segments[k]
            ? { filter: "drop-shadow(0 0 3px rgba(255, 77, 61, 0.8))" }
            : undefined
        }
      />
    ))}
  </svg>
);

// − and + at the bottom of a bank or display.
const CountFooter = ({
  count,
  onChange,
}: {
  count: number;
  onChange: (change: number) => void;
}) => (
  <div className="bank-footer">
    <button
      type="button"
      aria-label="Fewer"
      disabled={count <= 1}
      onClick={(event) => {
        event.stopPropagation();
        onChange(-1);
      }}
    >
      −
    </button>
    <span>{count}</span>
    <button
      type="button"
      aria-label="More"
      disabled={count >= BANK_MAX}
      onClick={(event) => {
        event.stopPropagation();
        onChange(1);
      }}
    >
      +
    </button>
  </div>
);

// The number a bank's switches or LEDs make, with the top one as bit 0.
const bankValue = (bits: boolean[] | undefined) =>
  (bits ?? []).reduce((sum, bit, k) => sum + (bit ? 2 ** k : 0), 0);

interface BoardPartProps {
  item: BoardItem;
  // Simulation speed, for clock labels.
  speed: number;
  // Hidden while its label is being edited.
  editing: boolean;
  onToggleInput: (id: string) => void;
  onToggleBit: (id: string, k: number) => void;
  // Adds or removes switches or LEDs from a bank.
  onResize: (id: string, change: number) => void;
  onToggleSelected: (id: string) => void;
  onEditLabel: (id: string) => void;
  onDelete: (id: string) => void;
  onHover: (hovered: Hovered) => void;
  onLeave: () => void;
}

// A placed part and its label. Defined at module level so React keeps the
// same component type between renders instead of remounting every part.
const BoardPart = ({
  item,
  speed,
  editing,
  onToggleInput,
  onToggleBit,
  onResize,
  onToggleSelected,
  onEditLabel,
  onDelete,
  onHover,
  onLeave,
}: BoardPartProps) => {
  const handleClick = (event: React.MouseEvent) => {
    if (event.shiftKey) onToggleSelected(item.id);
    else if (item.type === "INPUT") onToggleInput(item.id);
  };
  const handleAuxClick = (event: React.MouseEvent) => {
    event.preventDefault();
    if (event.button === 1) onDelete(item.id);
  };
  const handleDoubleClick = (event: React.MouseEvent) => {
    event.stopPropagation();
    // Double-clicking a bank's switches or its − and + is just quick clicks.
    if ((event.target as HTMLElement).closest("button")) return;
    onEditLabel(item.id);
  };
  const common = {
    className: "board-part",
    "data-part": item.id,
    onClick: handleClick,
    onAuxClick: handleAuxClick,
    onDoubleClick: handleDoubleClick,
    onMouseLeave: onLeave,
  };
  const box = componentBox(item);
  const boxStyle = {
    left: box.left,
    top: box.top,
    width: box.right - box.left,
    height: box.bottom - box.top,
  };
  const anchor = labelAnchor(item);
  // Gates, composites, switches and LEDs show their label beside them.
  const label =
    item.label && !editing ? (
      <Label
        className="board-part"
        data-part={item.id}
        style={{
          left: anchor.x,
          top: anchor.y,
          transform: alignTransform(anchor.align),
        }}
        onDoubleClick={handleDoubleClick}
      >
        {item.label}
      </Label>
    ) : null;

  if (item.type === "TEXT") {
    return editing ? null : (
      <TextNote
        {...common}
        style={boxStyle}
        onMouseEnter={() => onHover({ type: item.type })}
        title="Double-click to edit"
      >
        {item.label}
      </TextNote>
    );
  }

  if (item.type === SEVEN_SEG) {
    const count = item.count ?? 1;
    const bits = item.bits ?? [];
    return (
      <CompositeBox
        {...common}
        style={boxStyle}
        onMouseEnter={() => onHover({ type: item.type })}
      >
        <div className="box-name" title="Double-click to rename">
          {editing ? "\u00a0" : bankTitle(item)}
        </div>
        <div className="display-body">
          <div className="segment-names">
            {Array.from({ length: count * SEGMENTS }, (_, k) => (
              <div key={k}>{segmentPinName(count, k)}</div>
            ))}
          </div>
          <div className="digits">
            {Array.from({ length: count }, (_, d) => (
              <SegmentDigit
                key={d}
                segments={bits.slice(d * SEGMENTS, d * SEGMENTS + SEGMENTS)}
              />
            ))}
          </div>
        </div>
        <CountFooter
          count={count}
          onChange={(change) => onResize(item.id, change)}
        />
      </CompositeBox>
    );
  }

  if (isBank(item.type)) {
    const count = item.count ?? 0;
    const bits = item.bits ?? [];
    const isSwitches = item.type === SWITCH_BANK;
    return (
      <CompositeBox
        {...common}
        style={boxStyle}
        onMouseEnter={() => onHover({ type: item.type })}
      >
        <div className="box-name" title="Double-click to rename">
          {editing ? "\u00a0" : `${bankTitle(item)} = ${bankValue(bits)}`}
        </div>
        {Array.from({ length: count }, (_, k) => (
          <div className="pin-row bank-row" key={k}>
            {isSwitches ? (
              <>
                <span className="bit">{k}</span>
                <button
                  type="button"
                  className={bits[k] ? "bank-switch on" : "bank-switch"}
                  aria-label={`Switch ${k}`}
                  aria-pressed={Boolean(bits[k])}
                  onClick={(event) => {
                    event.stopPropagation();
                    onToggleBit(item.id, k);
                  }}
                />
              </>
            ) : (
              <>
                <span className={bits[k] ? "bank-led on" : "bank-led"} />
                <span className="bit">{k}</span>
              </>
            )}
          </div>
        ))}
        <CountFooter
          count={count}
          onChange={(change) => onResize(item.id, change)}
        />
      </CompositeBox>
    );
  }

  if (item.composite) {
    const { inputs, outputs, defId, name } = item.composite;
    const rows = Math.max(inputs.length, outputs.length, 1);
    return (
      <>
        <CompositeBox
          {...common}
          style={boxStyle}
          onMouseEnter={() => onHover({ type: item.type, defId })}
        >
          <div className="box-name" title={name}>
            {name}
          </div>
          {Array.from({ length: rows }, (_, k) => (
            <div className="pin-row" key={k}>
              <span>{inputs[k] ?? ""}</span>
              <span>{outputs[k] ?? ""}</span>
            </div>
          ))}
        </CompositeBox>
        {label}
      </>
    );
  }

  let icon = PART_BY_TYPE.get(item.type)?.icon ?? item.src;
  if (item.type === "LED" && item.outputHigh) icon = LED_ON_ICON;
  if (item.type === "INPUT")
    icon = item.outputHigh ? SWITCH_ON_ICON : SWITCH_OFF_ICON;
  if (item.type === "CLOCK") icon = item.outputHigh ? CLOCK_ON_ICON : CLOCK_ICON;

  return (
    <>
      <img
        {...common}
        id={item.id}
        src={icon}
        alt={PART_BY_TYPE.get(item.type)?.name ?? item.type}
        draggable={false}
        style={{
          position: "absolute",
          height: "50px",
          left: item.x - 50,
          top: item.y - 25,
          cursor: item.type === "INPUT" ? "pointer" : "move",
          zIndex: 5,
        }}
        onMouseEnter={() => onHover({ type: item.type })}
      />
      {item.type === "CLOCK" && (
        <ClockSpeed
          className="board-part"
          data-part={item.id}
          style={{ left: item.x - 50, top: item.y + 27 }}
        >
          <button
            type="button"
            aria-label="Slower"
            title="Slower"
            disabled={(item.count ?? CLOCK_PERIOD) >= CLOCK_SPEEDS[CLOCK_SPEEDS.length - 1]}
            onClick={(event) => {
              event.stopPropagation();
              onResize(item.id, -1);
            }}
          >
            −
          </button>
          <span>{clockSpeedLabel(item.count ?? CLOCK_PERIOD, speed)}</span>
          <button
            type="button"
            aria-label="Faster"
            title="Faster"
            disabled={(item.count ?? CLOCK_PERIOD) <= CLOCK_SPEEDS[0]}
            onClick={(event) => {
              event.stopPropagation();
              onResize(item.id, 1);
            }}
          >
            +
          </button>
        </ClockSpeed>
      )}
      {label}
    </>
  );
};

// Edits a part's label in place. Enter or clicking away saves; Escape
// cancels.
const LabelEditor = ({
  item,
  onDone,
}: {
  item: BoardItem;
  onDone: (text: string | null) => void;
}) => {
  const [text, setText] = useState(item.label ?? "");
  const anchor = hasCount(item.type)
    ? (() => {
        const box = componentBox(item);
        return { x: (box.left + box.right) / 2, y: box.top - 2, align: "center" as const };
      })()
    : labelAnchor(item);
  return (
    <LabelInput
      autoFocus
      value={text}
      maxLength={40}
      placeholder={item.type === "TEXT" ? "Text" : "Label"}
      size={Math.max(6, text.length + 1)}
      style={{
        left: anchor.x,
        top: anchor.y,
        transform: alignTransform(anchor.align),
      }}
      onFocus={(event) => event.currentTarget.select()}
      onChange={(event) => setText(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === "Enter") onDone(text);
        else if (event.key === "Escape") onDone(null);
      }}
      onBlur={() => onDone(text)}
    />
  );
};

interface Props {
  circuit?: CircuitItem[];
  arrows?: ArrowItem[];
  onMount: () => void;
}

const Play: React.FC<Props> = (props) => {
  const [circuit, setCircuit] = useState<BoardItem[]>([]);
  const [arrows, setArrows] = useState<Wire[]>([]);
  const [defs, setDefs] = useState<CompositeDef[]>(loadLibrary);
  const [start, setStart] = useState<string>("");
  const [linked, setLinked] = useState<string[]>([]);
  const [running, setRunning] = useState<boolean>(false);
  // Ticks per TICK_MS: 1 is normal speed.
  const [speed, setSpeed] = useState(1);
  const [isHelpHidden, setIsHelpHidden] = useState(true);
  const [hovered, setHovered] = useState<Hovered | null>(null);
  const [view, setView] = useState<View>({ x: 0, y: 0, zoom: 1 });
  const [panning, setPanning] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  // Where the pointer is while a wire is being drawn, in world coordinates.
  const [pointer, setPointer] = useState<Point | null>(null);
  // The part whose label is being edited.
  const [editing, setEditing] = useState<string | null>(null);
  const [marquee, setMarquee] = useState<{
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  } | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const playAreaRef = useRef<HTMLDivElement>(null);
  const tooSmall = useMediaQuery(SMALL_SCREEN_QUERY);
  // An example waiting to be fitted to the screen once the board is shown.
  const pendingFit = useRef<BoardItem[] | null>(null);
  // The pointer gesture in progress on the empty board.
  const gesture = useRef<{
    mode: "pan" | "select" | "move";
    pointerX: number;
    pointerY: number;
    view: View;
    moved: boolean;
    // For a move: where each moving part started.
    origins?: Map<string, { x: number; y: number }>;
  } | null>(null);
  // Set after a part is dragged, so the click that ends the drag doesn't also
  // flip a switch.
  const suppressClick = useRef(false);
  // Pointer moves are applied at most once a frame.
  const frame = useRef(0);

  const defMap = useMemo(
    () => new Map(defs.map((def) => [def.id, def])),
    [defs]
  );
  useEffect(() => saveLibrary(defs), [defs]);

  // The simulation runs on a timer, so it reads the current circuit through
  // refs rather than whatever it was when Run was pressed. That's what lets
  // the circuit be edited while it runs.
  const circuitRef = useRef(circuit);
  circuitRef.current = circuit;

  // The flattened circuit only changes when parts or wires do, not on every
  // tick, so it's rebuilt only then.
  const structureKey = JSON.stringify([
    circuit.map((item) => [
      item.id,
      item.type,
      item.composite?.defId ?? "",
      item.count ?? 0,
    ]),
    arrows.map((arrow) => [arrow.start, arrow.end]),
  ]);
  const netlist = useMemo(
    () => buildNetlist(circuit, arrows, defMap),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [structureKey, defMap]
  );
  const netlistRef = useRef(netlist);
  netlistRef.current = netlist;
  // Signal on every output pin, kept between ticks so feedback loops (latches,
  // oscillators) remember their state.
  const signalsRef = useRef(new Map<string, boolean>());
  const clockTick = useRef(0);

  // Wire routes depend only on where parts are and what connects to what,
  // not on signal state, so they're recomputed only when that changes.
  const geometryKey = JSON.stringify([
    circuit.map((item) => [
      item.id,
      item.type,
      item.x,
      item.y,
      item.composite,
      item.count,
      // A text label's size, and so the room wires leave it, depends on it.
      item.type === "TEXT" ? item.label : "",
    ]),
    arrows.map((arrow) => [arrow.key, arrow.start, arrow.end]),
  ]);
  // While parts are dragged, wires get a quick, stable preview based on the
  // last full layout; they're routed properly again once the parts drop.
  const [moving, setMoving] = useState<Map<string, Point> | null>(null);
  const lastLayout = useRef<WireLayout | null>(null);
  const wireLayout = useMemo(() => {
    if (moving && lastLayout.current) {
      return previewWires(circuit, arrows, lastLayout.current, moving);
    }
    const layout = routeWires(circuit, arrows);
    lastLayout.current = layout;
    return layout;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geometryKey, moving]);

  // Set circuit from example if props are set, and fit it to the screen.
  useEffect(() => {
    if (props.circuit !== undefined && props.arrows !== undefined) {
      setCircuit(props.circuit);
      setArrows(props.arrows);
      pendingFit.current = props.circuit;
      props.onMount();
    }
  }, []);

  // Fit a newly loaded example once the board is on screen (it isn't while
  // the window is too small or the help is open).
  // Waits until the example is the circuit on the board, so its wires are
  // routed and can be fitted too.
  useEffect(() => {
    const area = playAreaRef.current;
    if (pendingFit.current && pendingFit.current === circuit && area) {
      setView(
        fitView(circuit, area.clientWidth, area.clientHeight, wireLayout)
      );
      pendingFit.current = null;
    }
  }, [tooSmall, isHelpHidden, circuit, wireLayout]);

  // Converts a point on screen to world coordinates.
  const toWorld = (clientX: number, clientY: number) => {
    const rect = playAreaRef.current!.getBoundingClientRect();
    return {
      x: (clientX - rect.left - view.x) / view.zoom,
      y: (clientY - rect.top - view.y) / view.zoom,
    };
  };

  // Zooms by a factor, keeping the given point (relative to the play area)
  // fixed on screen.
  const zoomAt = (factor: number, px: number, py: number) => {
    setView((v) => {
      const zoom = clampZoom(v.zoom * factor);
      return {
        zoom,
        x: px - ((px - v.x) * zoom) / v.zoom,
        y: py - ((py - v.y) * zoom) / v.zoom,
      };
    });
  };

  const zoomAtCentre = (factor: number) => {
    const area = playAreaRef.current;
    if (area) zoomAt(factor, area.clientWidth / 2, area.clientHeight / 2);
  };

  const fitToScreen = () => {
    const area = playAreaRef.current;
    if (area)
      setView(fitView(circuit, area.clientWidth, area.clientHeight, wireLayout));
  };

  // Mouse wheel zooms around the cursor. Attached natively because React's
  // wheel listener is passive and can't stop the page from scrolling.
  useEffect(() => {
    const area = playAreaRef.current;
    if (!area) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = area.getBoundingClientRect();
      const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
      zoomAt(
        Math.exp(-delta * 0.0015),
        event.clientX - rect.left,
        event.clientY - rect.top
      );
    };
    area.addEventListener("wheel", onWheel, { passive: false });
    return () => area.removeEventListener("wheel", onWheel);
  }, [isHelpHidden, tooSmall]);

  // ---- Simulation

  function simLogic() {
    const net = netlistRef.current;
    const signals = signalsRef.current;
    const switches = new Map<string, boolean>();
    for (const item of circuitRef.current) {
      if (item.type === "INPUT") switches.set(item.id, item.outputHigh);
      if (item.type === SWITCH_BANK) {
        item.bits?.forEach((bit, k) => switches.set(bankBitId(item.id, k), bit));
      }
    }
    clockTick.current += 1;
    const tick = clockTick.current;
    step(net, signals, (id) => switches.get(id) ?? false, tick);

    // Write back only LED states and wire signals, so anything changed since
    // this tick read the state (a part moved, an input toggled) is kept.
    setCircuit((previous) =>
      previous.map((item) => {
        if (item.type === "CLOCK") {
          const on = clockLevel(tick, item.count);
          return item.outputHigh === on ? item : { ...item, outputHigh: on };
        }
        if (item.type === LED_BANK || item.type === SEVEN_SEG) {
          const bits = Array.from({ length: bankPins(item) }, (_, k) =>
            pinValue(net, signals, net.resolve(`${item.id}-input${k}`))
          );
          return bits.join() === (item.bits ?? []).join()
            ? item
            : { ...item, bits };
        }
        if (item.type !== "LED") return item;
        const on = pinValue(net, signals, `${item.id}-input0`);
        return on === item.outputHigh ? item : { ...item, outputHigh: on };
      })
    );
    setArrows((previous) =>
      previous.map((arrow) => {
        const on = Boolean(signals.get(net.resolve(arrow.start)));
        return on === arrow.active ? arrow : { ...arrow, active: on };
      })
    );
  }

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(simLogic, TICK_MS / speed);
    return () => clearInterval(timer);
  }, [running, speed]);

  // ---- Adding, moving and removing parts

  const dragStartHandler = (
    event: React.DragEvent<HTMLElement>,
    src: string,
    id: string,
    type: string
  ) => {
    event.dataTransfer.setData(DRAG_SRC, src);
    event.dataTransfer.setData(DRAG_TYPE, type);
    event.dataTransfer.setData(DRAG_ID, id);
    // The drag image is the part at the size it will be on the board, held
    // by its centre, which is where it lands. Browsers would otherwise draw
    // the toolbox icon at its full natural size.
    const icon = event.currentTarget.querySelector("img");
    let ghost: HTMLElement;
    if (icon && type !== "COMPOSITE" && !hasCount(type) && type !== "TEXT") {
      // A copy of the icon, which is already loaded, sized explicitly. It
      // goes inside a div: given an image itself, Firefox ignores its CSS
      // size and drags the picture at its natural size.
      const image = icon.cloneNode() as HTMLImageElement;
      const height = 50 * view.zoom;
      const ratio = icon.naturalWidth / icon.naturalHeight || 2;
      const width = height * ratio;
      Object.assign(image.style, {
        display: "block",
        height: `${height}px`,
        width: `${width}px`,
        maxWidth: "none",
      });
      ghost = document.createElement("div");
      Object.assign(ghost.style, { width: `${width}px`, height: `${height}px` });
      ghost.appendChild(image);
    } else {
      // Boxes are drawn by the board, so the tile itself stands in for them.
      ghost = event.currentTarget.cloneNode(true) as HTMLElement;
      ghost.style.width = `${event.currentTarget.offsetWidth}px`;
    }
    Object.assign(ghost.style, {
      position: "fixed",
      top: "-1000px",
      left: "-1000px",
      pointerEvents: "none",
    });
    document.body.appendChild(ghost);
    const rect = ghost.getBoundingClientRect();
    event.dataTransfer.setDragImage(ghost, rect.width / 2, rect.height / 2);
    // The browser has taken its picture by the next frame.
    setTimeout(() => ghost.remove(), 0);
  };

  const addComponent = (type: string, src: string, x: number, y: number) => {
    const id = uuidv4();
    if (type === "COMPOSITE") {
      const def = defMap.get(src);
      if (!def) return;
      const size = compositeSize({
        name: def.name,
        inputs: def.inputs.map((port) => port.label),
        outputs: def.outputs.map((port) => port.label),
      });
      // x, y is 50, 25 in from the box's top-left; centre the box instead.
      x += 50 - size.width / 2;
      y += 25 - size.height / 2;
      setCircuit((previous) => [
        ...previous,
        {
          id,
          type,
          x,
          y,
          outputHigh: false,
          composite: {
            defId: def.id,
            name: def.name,
            inputs: def.inputs.map((port) => port.label),
            outputs: def.outputs.map((port) => port.label),
          },
        },
      ]);
    } else if (hasCount(type)) {
      const count = type === SEVEN_SEG ? 1 : 4;
      setCircuit((previous) => [
        ...previous,
        {
          id,
          type,
          x,
          y,
          outputHigh: false,
          count,
          bits: Array(bankPins({ type, count })).fill(false),
        },
      ]);
    } else if (type === "TEXT") {
      setCircuit((previous) => [
        ...previous,
        { id, type, x, y, outputHigh: false, label: "Label" },
      ]);
      setEditing(id);
    } else {
      setCircuit((previous) => [
        ...previous,
        {
          id,
          type,
          src,
          x,
          y,
          outputHigh: type === "NOT",
          ...(type === "CLOCK" ? { count: CLOCK_PERIOD } : {}),
        },
      ]);
    }
  };

  const dropHandler = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const src = event.dataTransfer.getData(DRAG_SRC);
    const type = event.dataTransfer.getData(DRAG_TYPE);
    // Anything not dragged from the toolbox or the board (the GitHub logo, an
    // image from another tab, selected text) has no known type.
    if (!PART_BY_TYPE.has(type) && type !== "COMPOSITE") return;

    const pointer = toWorld(event.clientX, event.clientY);
    addComponent(type, src, pointer.x, pointer.y);
  };

  // Clicking a toolbox item adds it to the middle of the view. Repeated
  // clicks are staggered so new parts don't land exactly on top of each other.
  const addFromToolbox = (type: string, src: string) => {
    const area = playAreaRef.current;
    if (!area) return;
    const rect = area.getBoundingClientRect();
    const centre = toWorld(
      rect.left + rect.width / 2,
      rect.top + rect.height / 2
    );
    const stagger = (circuit.length % 5) * 30;
    addComponent(type, src, centre.x - 20 + stagger, centre.y - 10 + stagger);
  };

  const removeComponents = (ids: Set<string>) => {
    if (ids.size === 0) return;
    setCircuit((previous) => previous.filter((item) => !ids.has(item.id)));
    setArrows((previous) =>
      previous.filter(
        (arrow) =>
          !ids.has(componentOf(arrow.start)) && !ids.has(componentOf(arrow.end))
      )
    );
    setSelected((previous) => {
      const next = new Set(previous);
      ids.forEach((id) => next.delete(id));
      return next;
    });
    setHovered(null);
  };

  const clearBoard = () => {
    if (
      circuit.length > 0 &&
      !window.confirm("Clear the board? This removes every part and wire.")
    ) {
      return;
    }
    setRunning(false);
    setCircuit([]);
    setArrows([]);
    setSelected(new Set());
    signalsRef.current = new Map();
  };

  // Toggle output for input components; takes effect on the next tick.
  const switchInput = (id: string) => {
    if (suppressClick.current) return;
    setCircuit((previous) =>
      previous.map((item) =>
        item.id === id ? { ...item, outputHigh: !item.outputHigh } : item
      )
    );
  };

  const toggleBit = (id: string, k: number) => {
    if (suppressClick.current) return;
    setCircuit((previous) =>
      previous.map((item) =>
        item.id === id && item.bits
          ? { ...item, bits: item.bits.map((bit, i) => (i === k ? !bit : bit)) }
          : item
      )
    );
  };

  // Changes how many switches or LEDs a bank has. Wires to ones that are
  // removed go with them.
  const resizeBank = (id: string, change: number) => {
    setCircuit((previous) =>
      previous.map((item) => {
        if (item.id !== id) return item;
        if (item.type === "CLOCK") {
          // + is faster: fewer ticks on and off.
          const k = CLOCK_SPEEDS.indexOf(item.count ?? CLOCK_PERIOD);
          const next = Math.min(CLOCK_SPEEDS.length - 1, Math.max(0, k - change));
          return { ...item, count: CLOCK_SPEEDS[next] };
        }
        const limit = item.type === SEVEN_SEG ? 8 : BANK_MAX;
        const n = Math.min(limit, Math.max(1, (item.count ?? 0) + change));
        const pins = bankPins({ type: item.type, count: n });
        return {
          ...item,
          count: n,
          bits: Array.from({ length: pins }, (_, k) => item.bits?.[k] ?? false),
        };
      })
    );
  };

  // Wires to pins that no longer exist (a bank made smaller) go too.
  useEffect(() => {
    const byId = new Map(circuit.map((item) => [item.id, item]));
    const exists = (pin: string) => {
      const parsed = parsePin(pin);
      const item = parsed && byId.get(parsed.componentId);
      return Boolean(
        item && (!hasCount(item.type) || parsed.index < bankPins(item))
      );
    };
    if (arrows.some((arrow) => !exists(arrow.start) || !exists(arrow.end))) {
      setArrows((previous) =>
        previous.filter((arrow) => exists(arrow.start) && exists(arrow.end))
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [structureKey]);

  // Saves an edited label; null cancels. An emptied text label is removed.
  const finishLabel = (id: string, text: string | null) => {
    setEditing(null);
    if (text === null) return;
    const value = text.trim();
    const item = circuit.find((part) => part.id === id);
    if (item?.type === "TEXT" && value === "") {
      removeComponents(new Set([id]));
      return;
    }
    setCircuit((previous) =>
      previous.map((part) =>
        part.id === id ? { ...part, label: value || undefined } : part
      )
    );
  };

  // ---- Wiring

  // Called when the user presses on a pin to start a wire. Wires can be
  // drawn either way: from an output to an input or from an input to an
  // output.
  const handleNodeStart = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    setStart(event.currentTarget.id);
    setPointer(toWorld(event.clientX, event.clientY));
  };

  // Connects the pin the wire started from to this one, if one is an output
  // and the other an input.
  const handleNodeEnd = (event: React.MouseEvent<HTMLButtonElement>) => {
    const here = event.currentTarget.id;
    const from = parsePin(start);
    const to = parsePin(here);
    setPointer(null);
    if (!from || !to || from.kind === to.kind) {
      setStart("");
      return;
    }
    const [output, input] = from.kind === "output" ? [start, here] : [here, start];
    const isDuplicate = arrows.some(
      (arrow) => arrow.start === output && arrow.end === input
    );
    if (from.componentId !== to.componentId && !isDuplicate) {
      const start = output;
      const end = input;
      setArrows((previous) => [
        ...previous,
        { start, end, active: false, key: uuidv4() },
      ]);
      // Briefly highlight the two nodes just joined.
      const pair = [start, end];
      setLinked(pair);
      setTimeout(
        () => setLinked((now) => (now === pair ? [] : now)),
        1000
      );
    }
    setStart("");
  };

  // A mouse-up that didn't land on a pin abandons the wire being drawn, so a
  // later click on a pin doesn't join it to a stale one.
  const clearPendingConnection = () => {
    if (start !== "") setStart("");
    setPointer(null);
  };

  // Middle-clicking a node removes every wire attached to it.
  const handleClearConnections = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    if (event.button !== 1) return;
    const id = event.currentTarget.id;
    setArrows((previous) =>
      previous.filter((arrow) => arrow.start !== id && arrow.end !== id)
    );
  };

  // ---- Selection

  const toggleSelected = (id: string) => {
    setSelected((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Dragging empty board pans; Shift + drag draws a selection box; a plain
  // click on empty board clears the selection.
  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (event.button !== 0) return;
    if (target.closest("button, input, .selection-bar")) return;
    const part = target.closest<HTMLElement>("[data-part]");
    if (part) {
      // Dragging a part moves it, or the whole selection if it's selected.
      // Shift + click is left to toggle selection.
      if (event.shiftKey) return;
      const id = part.dataset.part!;
      const group = selected.has(id) ? selected : new Set([id]);
      gesture.current = {
        mode: "move",
        pointerX: event.clientX,
        pointerY: event.clientY,
        view,
        moved: false,
        origins: new Map(
          circuit
            .filter((item) => group.has(item.id))
            .map((item) => [item.id, { x: item.x, y: item.y }])
        ),
      };
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    gesture.current = {
      mode: event.shiftKey ? "select" : "pan",
      pointerX: event.clientX,
      pointerY: event.clientY,
      view,
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    if (event.shiftKey) {
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      setMarquee({ x0: x, y0: y, x1: x, y1: y });
    } else {
      setPanning(true);
    }
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (start !== "") setPointer(toWorld(event.clientX, event.clientY));
    const current = gesture.current;
    if (!current) return;
    const dx = event.clientX - current.pointerX;
    const dy = event.clientY - current.pointerY;
    if (!current.moved && Math.abs(dx) + Math.abs(dy) > 3) {
      current.moved = true;
      // Capture only once it's a drag, so a plain click still reaches the part.
      if (current.mode === "move") {
        event.currentTarget.setPointerCapture(event.pointerId);
        setMoving(current.origins ?? null);
      }
    }
    if (current.mode === "move") {
      if (!current.moved || !current.origins) return;
      const origins = current.origins;
      const wx = dx / current.view.zoom;
      const wy = dy / current.view.zoom;
      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(() =>
        setCircuit((previous) =>
          previous.map((item) => {
            const origin = origins.get(item.id);
            return origin
              ? { ...item, x: origin.x + wx, y: origin.y + wy }
              : item;
          })
        )
      );
    } else if (current.mode === "pan") {
      setView({ ...current.view, x: current.view.x + dx, y: current.view.y + dy });
    } else {
      const rect = event.currentTarget.getBoundingClientRect();
      setMarquee((box) =>
        box
          ? { ...box, x1: event.clientX - rect.left, y1: event.clientY - rect.top }
          : box
      );
    }
  };

  const handlePointerUp = () => {
    const current = gesture.current;
    gesture.current = null;
    setPanning(false);
    if (!current) return;
    if (current.mode === "move") {
      setMoving(null);
      if (current.moved) {
        suppressClick.current = true;
        setTimeout(() => (suppressClick.current = false), 0);
      }
      return;
    }
    if (current.mode === "select" && marquee) {
      const toWorldLocal = (x: number, y: number) => ({
        x: (x - view.x) / view.zoom,
        y: (y - view.y) / view.zoom,
      });
      const a = toWorldLocal(marquee.x0, marquee.y0);
      const b = toWorldLocal(marquee.x1, marquee.y1);
      const left = Math.min(a.x, b.x);
      const right = Math.max(a.x, b.x);
      const top = Math.min(a.y, b.y);
      const bottom = Math.max(a.y, b.y);
      const hits = circuit.filter((item) => {
        const box = componentBox(item);
        return (
          box.left < right && box.right > left && box.top < bottom && box.bottom > top
        );
      });
      setSelected((previous) => {
        const next = new Set(previous);
        hits.forEach((item) => next.add(item.id));
        return next;
      });
      setMarquee(null);
    } else if (current.mode === "pan" && !current.moved) {
      setSelected(new Set());
    }
  };

  // Keyboard: Delete removes the selection, Escape clears it, Ctrl/Cmd+A
  // selects everything.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (dialogOpen || target.closest("input, textarea, select")) return;
      if (event.key === "Delete" || event.key === "Backspace") {
        if (selected.size > 0) {
          event.preventDefault();
          removeComponents(selected);
        }
      } else if (event.key === "Escape") {
        setSelected(new Set());
        setStart("");
        setPointer(null);
      } else if ((event.ctrlKey || event.metaKey) && event.key === "a") {
        if (tooSmall || !isHelpHidden) return;
        event.preventDefault();
        setSelected(new Set(circuit.map((item) => item.id)));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  // ---- Composite components

  const selectedItems = circuit.filter((item) => selected.has(item.id));
  // A switch or LED is one pin; a bank is one pin per switch or LED, labelled
  // with the bank's name and the bit number.
  const toPorts = (item: BoardItem): PortDraft[] =>
    isBank(item.type)
      ? Array.from({ length: item.count ?? 0 }, (_, k) => ({
          componentId: bankBitId(item.id, k),
          label: item.label ? `${item.label}${k}` : "",
        }))
      : [{ componentId: item.id, label: item.label ?? "" }];
  const portInputs = selectedItems
    .filter((item) => item.type === "INPUT" || item.type === SWITCH_BANK)
    .sort(byPosition)
    .flatMap(toPorts);
  const portOutputs = selectedItems
    .filter((item) => item.type === "LED" || item.type === LED_BANK)
    .sort(byPosition)
    .flatMap(toPorts);

  const createComponent = (result: MakeComponentResult) => {
    const ids = new Set(selectedItems.map((item) => item.id));
    const def: CompositeDef = {
      id: uuidv4(),
      name: result.name,
      inputs: result.inputs,
      outputs: result.outputs,
      components: selectedItems.map(
        ({ id, type, x, y, outputHigh, label, composite, count }) => ({
          id,
          type,
          x,
          y,
          outputHigh,
          label,
          composite,
          count,
        })
      ),
      wires: arrows
        .filter(
          (arrow) =>
            ids.has(componentOf(arrow.start)) && ids.has(componentOf(arrow.end))
        )
        .map(({ start, end }) => ({ start, end })),
    };
    setDefs((previous) => [...previous, def]);

    if (result.replace) {
      const left = Math.min(...selectedItems.map((item) => componentBox(item).left));
      const top = Math.min(...selectedItems.map((item) => componentBox(item).top));
      const instanceId = uuidv4();
      setCircuit((previous) => [
        ...previous.filter((item) => !ids.has(item.id)),
        {
          id: instanceId,
          type: "COMPOSITE",
          x: left + 50,
          y: top + 25,
          outputHigh: false,
          composite: {
            defId: def.id,
            name: def.name,
            inputs: def.inputs.map((port) => port.label),
            outputs: def.outputs.map((port) => port.label),
          },
        },
      ]);
      setArrows((previous) =>
        previous.filter(
          (arrow) =>
            !ids.has(componentOf(arrow.start)) && !ids.has(componentOf(arrow.end))
        )
      );
      setSelected(new Set([instanceId]));
    }
    setDialogOpen(false);
  };

  const deleteDef = (defId: string) => {
    const def = defMap.get(defId);
    if (!def) return;
    const usedBy = defs.filter((other) =>
      other.components.some((part) => part.composite?.defId === defId)
    );
    if (usedBy.length > 0) {
      window.alert(
        `"${def.name}" is used inside ${usedBy
          .map((other) => `"${other.name}"`)
          .join(", ")}. Delete ${usedBy.length === 1 ? "that" : "those"} first.`
      );
      return;
    }
    const onBoard = circuit.filter((item) => item.composite?.defId === defId);
    const message =
      `Delete the component "${def.name}"?` +
      (onBoard.length > 0
        ? ` The ${onBoard.length} on the board will be removed too.`
        : "");
    if (!window.confirm(message)) return;
    removeComponents(new Set(onBoard.map((item) => item.id)));
    setDefs((previous) => previous.filter((other) => other.id !== defId));
    setHovered(null);
  };

  // ---- Rendering

  const renderPins = (item: BoardItem) =>
    listPins(item).map((pin) => {
      const id = `${item.id}-${pin.name}`;
      return (
        <Node
          key={pin.name}
          id={id}
          type="button"
          aria-label={`${pin.kind} ${pin.name.replace(/\D/g, "")}`}
          className={[
            `pin-${pin.kind}`,
            linked.includes(id) ? "linked" : "",
            id === start ? "wire-start" : "",
          ].join(" ")}
          style={{ left: pin.x - 10, top: pin.y - 10 }}
          onMouseDown={handleNodeStart}
          onMouseUp={handleNodeEnd}
          onAuxClick={handleClearConnections}
        />
      );
    });

  // The wire being drawn: from its pin to the pointer, with one bend.
  const wirePreview = () => {
    const from = parsePin(start);
    const item = from && circuit.find((part) => part.id === from.componentId);
    const origin = item && pinPosition(item, `${from.kind}${from.index}`);
    if (!origin || !pointer) return null;
    const midX = Math.round((origin.x + pointer.x) / 2);
    return (
      <path
        d={wirePath([
          origin,
          { x: midX, y: origin.y },
          { x: midX, y: pointer.y },
          pointer,
        ])}
        stroke="#495057"
        strokeOpacity={0.75}
        strokeWidth={4}
        strokeDasharray="10 8"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    );
  };

  if (tooSmall) {
    return (
      <Wrapper>
        <SmallScreenMessage>
          <img src={InvertedChip} alt="" />
          <h2 className="h4">This needs a bigger screen</h2>
          <p className="mb-0">
            The circuit sandbox needs a window at least {MIN_WIDTH} ×{" "}
            {MIN_HEIGHT} pixels and a mouse. Try it on a laptop or desktop, or
            make this window bigger.
          </p>
        </SmallScreenMessage>
      </Wrapper>
    );
  }

  return (
    <Wrapper onMouseUp={clearPendingConnection}>
      <Toolbox
        running={running}
        onToggleRun={() => setRunning(!running)}
        speed={speed}
        onSpeedChange={setSpeed}
        onReset={clearBoard}
        defs={defs}
        defMap={defMap}
        hovered={hovered}
        onHover={setHovered}
        onAdd={addFromToolbox}
        onDragStart={dragStartHandler}
        onDeleteDef={deleteDef}
      />
      {isHelpHidden && (
        <PlayArea
          id="playArea"
          ref={playAreaRef}
          className={[
            panning ? "panning" : "",
            start !== "" ? `wiring from-${parsePin(start)?.kind}` : "",
          ].join(" ")}
          style={{
            backgroundSize: `${20 * view.zoom}px ${20 * view.zoom}px`,
            backgroundPosition: `${view.x}px ${view.y}px`,
          }}
          onDragOver={(event) => event.preventDefault()}
          onDrop={dropHandler}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          {circuit.length === 0 && (
            <EmptyHint>
              <div className="h5">Your board is empty</div>
              Drag parts here from the toolbox, or click one to add it. Open
              an example from the menu to see a working circuit.
            </EmptyHint>
          )}
          <World
            style={{
              transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`,
            }}
          >
            {selectedItems.map((item) => {
              const box = componentBox(item);
              return (
                <SelectionOutline
                  key={item.id}
                  style={{
                    left: box.left - 8,
                    top: box.top - 8,
                    width: box.right - box.left + 16,
                    height: box.bottom - box.top + 16,
                  }}
                />
              );
            })}
            {circuit.map((item) => (
              <div key={item.id}>
                <BoardPart
                  item={item}
                  speed={speed}
                  editing={editing === item.id}
                  onToggleInput={switchInput}
                  onToggleBit={toggleBit}
                  onResize={resizeBank}
                  onToggleSelected={toggleSelected}
                  onEditLabel={setEditing}
                  onDelete={(id) => removeComponents(new Set([id]))}
                  onHover={setHovered}
                  onLeave={() => setHovered(null)}
                />
                {renderPins(item)}
                {editing === item.id && (
                  <LabelEditor
                    item={item}
                    onDone={(text) => finishLabel(item.id, text)}
                  />
                )}
              </div>
            ))}
            <Wires>
              {wirePreview()}
              {/* Inactive wires first so live signals are drawn on top. */}
              {[...arrows]
                .sort((a, b) => Number(a.active) - Number(b.active))
                .map((arrow) => {
                  const points = wireLayout.paths.get(arrow.key);
                  if (!points) return null;
                  return (
                    <path
                      key={arrow.key}
                      d={wirePath(points)}
                      stroke={arrow.active ? ON : OFF}
                      strokeWidth={4}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      fill="none"
                    />
                  );
                })}
              {/* Dots where a signal splits. */}
              {wireLayout.junctions.map((junction) => {
                const active = arrows.some(
                  (arrow) => arrow.start === junction.net && arrow.active
                );
                return (
                  <circle
                    key={`${junction.net}:${junction.x},${junction.y}`}
                    cx={junction.x}
                    cy={junction.y}
                    r={5}
                    fill={active ? ON : OFF}
                  />
                );
              })}
            </Wires>
          </World>

          {marquee && (
            <Marquee
              style={{
                left: Math.min(marquee.x0, marquee.x1),
                top: Math.min(marquee.y0, marquee.y1),
                width: Math.abs(marquee.x1 - marquee.x0),
                height: Math.abs(marquee.y1 - marquee.y0),
              }}
            />
          )}

          {selected.size > 0 && (
            <SelectionBar className="selection-bar">
              <span className="me-1">{selected.size} selected</span>
              <button
                type="button"
                className="btn btn-sm btn-success"
                onClick={() => setDialogOpen(true)}
                title="Turn the selected parts into a reusable component"
              >
                Make component
              </button>
              <button
                type="button"
                className="btn btn-sm btn-outline-danger"
                onClick={() => removeComponents(selected)}
              >
                Delete
              </button>
              <button
                type="button"
                className="btn btn-sm btn-outline-light"
                onClick={() => setSelected(new Set())}
                aria-label="Clear selection"
                title="Clear selection (Esc)"
              >
                ✕
              </button>
            </SelectionBar>
          )}

          <ViewControls className="btn-group btn-group-sm" role="group">
            <button
              type="button"
              className="btn btn-light"
              onClick={() => zoomAtCentre(1 / 1.25)}
              title="Zoom out"
              aria-label="Zoom out"
            >
              −
            </button>
            <button
              type="button"
              className="btn btn-light"
              onClick={() => zoomAtCentre(1 / view.zoom)}
              title="Reset zoom to 100%"
            >
              {Math.round(view.zoom * 100)}%
            </button>
            <button
              type="button"
              className="btn btn-light"
              onClick={() => zoomAtCentre(1.25)}
              title="Zoom in"
              aria-label="Zoom in"
            >
              +
            </button>
            <button
              type="button"
              className="btn btn-light"
              onClick={fitToScreen}
              title="Fit the circuit to the screen"
            >
              Fit
            </button>
          </ViewControls>

          <HelpButton
            type="button"
            className="btn btn-outline-secondary"
            onClick={() => setIsHelpHidden(false)}
          >
            Help
          </HelpButton>
        </PlayArea>
      )}
      {!isHelpHidden && (
        <HelpDiv>
          <h1>How to use the sandbox</h1>
          <HelpGrid>
            <div>
              <b>Adding, moving & removing parts.</b> <br />
              Drag parts from the toolbox, or click one to add it. Drag a part
              to move it; middle-click it (or select it and press Delete) to
              remove it.
              <br />
              <video controls muted>
                <source src={addMoveVid} type="video/webm" />
                Your browser does not support the video tag.
              </video>
            </div>
            <div>
              <b>Linking parts.</b>
              <br /> Drag from an output node to an input node, or the other
              way round; a dashed wire follows the pointer until you let go.
              Let go anywhere else, or press Escape, to cancel. Middle-click a
              node to remove its wires.
              <br />
              <video controls muted>
                <source src={linkVid} type="video/webm" />
                Your browser does not support the video tag.
              </video>
            </div>
            <div>
              <b>Running the circuit & toggling inputs.</b>
              <br /> Press Run, then click Input switches to turn them on and
              off. You can keep editing while it runs.
              <br />
              <video controls muted>
                <source src={inputVid} type="video/webm" />
                Your browser does not support the video tag.
              </video>
            </div>
            <div>
              <b>Clearing the board.</b>
              <br />
              Clear removes every part and wire and stops the circuit.
              <br />
              <video controls muted>
                <source src={resetVid} type="video/webm" />
                Your browser does not support the video tag.
              </video>
            </div>
            <div>
              <b>Making your own components.</b>
              <br />
              Shift + drag around a circuit to select it (Shift + click adds
              or removes single parts), then choose Make component. Its
              switches and switch banks become the component's inputs and its
              LEDs and LED banks its outputs. It then appears under My
              components in the toolbox, ready to use like any other part.
            </div>
            <div>
              <b>Banks.</b>
              <br />
              A switch bank or LED bank is a row of switches or LEDs. Use − and
              + at the bottom to change how many there are. The title shows the
              binary number they make, with the top one as bit 0.
            </div>
            <div>
              <b>Clocks and displays.</b>
              <br />
              A Clock turns itself on and off while the circuit runs, for
              counters and other circuits that step in time; − and + under it
              change its speed, and Speed above the toolbox speeds up the
              whole circuit. A 7-segment
              display lights a segment for each input that's on, a to g for
              each digit; use − and + to put more digits side by side.
            </div>
            <div>
              <b>Labels.</b>
              <br />
              Double-click any part to give it a label that moves with it, or
              add a Text label from the toolbox to put a note anywhere.
              Double-click a label to change it; clearing a Text label's text
              removes it.
            </div>
            <div>
              <b>Moving around the board.</b>
              <br />
              Drag empty space to pan, use the mouse wheel or the − / + buttons
              to zoom, and Fit to bring the whole circuit into view.
            </div>
          </HelpGrid>
          <HelpButton
            type="button"
            style={{ top: 8, bottom: "auto" }}
            className="btn btn-outline-light"
            onClick={() => setIsHelpHidden(true)}
          >
            Close
          </HelpButton>
        </HelpDiv>
      )}
      {dialogOpen && (
        <MakeComponentDialog
          inputs={portInputs}
          outputs={portOutputs}
          partCount={selectedItems.length}
          onCancel={() => setDialogOpen(false)}
          onCreate={createComponent}
        />
      )}
    </Wrapper>
  );
};

export default Play;
