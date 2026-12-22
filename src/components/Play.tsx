import React, { useEffect, useMemo, useRef, useState } from "react";
import styled from "styled-components";
import { v4 as uuidv4 } from "uuid";

import { CircuitItem, ArrowItem } from "./Examples";
import { componentBox, nodeOffset, routeWires, Point } from "../wireRouting";

// Multimedia imports
import InvertedChip from "/src/assets/chip2.png";
import LEDOff from "/src/assets/gates/lof.png";
import SwitchOff from "/src/assets/gates/sof.png";
import ANDGate from "/src/assets/gates/and.png";
import NOTGate from "/src/assets/gates/not.png";
import ORGate from "/src/assets/gates/orr.png";
import XORGate from "/src/assets/gates/xor.png";
import LEDOn from "/src/assets/gates/lon.png";
import SwitchOn from "/src/assets/gates/son.png";
import NANDGate from "/src/assets/gates/nan.png";
import NORGate from "/src/assets/gates/nor.png";
import XNORGate from "/src/assets/gates/xno.png";

import resetVid from "/src/assets/helpVideos/reset.webm";
import linkVid from "/src/assets/helpVideos/makeLink.webm";
import addMoveVid from "/src/assets/helpVideos/addRemoveMoveComp.webm";
import inputVid from "/src/assets/helpVideos/toggleInputs.webm";

// Style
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

const Wrapper = styled.section`
  /* Clears the fixed navbar. */
  padding: 64px 8px 8px 8px;
  background: #25a07f;
  height: 100vh;
  display: flex;
`;

const PlayArea = styled.div`
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  position: relative;
  overflow: hidden;
  border: solid #444853;
  border-radius: 0 10px 10px 0;
  background: #b3b3b3;
  /* Dragging the background pans, including by touch. */
  touch-action: none;
  cursor: grab;

  &.panning {
    cursor: grabbing;
  }
`;

// Holds the circuit in world coordinates; panned and zoomed with a transform.
const World = styled.div`
  position: absolute;
  left: 0;
  top: 0;
  transform-origin: 0 0;
`;

const ViewControls = styled.div`
  position: absolute;
  left: 8px;
  bottom: 8px;
  z-index: 20;
`;

const Toolbox = styled.div`
  flex: 0 0 auto;
  width: clamp(170px, 16vw, 230px);
  min-height: 0;
  display: flex;
  flex-direction: column;
  border: solid #444853;
  border-radius: 10px 0 0 10px;
  background: #444853;
`;

const Buttons = styled.div`
  display: flex;
  flex-direction: row;

  & > .btn {
    flex: 1 1 0;
  }
`;

const InfoPill = styled.span`
  z-index: 50;
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  font-size: larger;
`;

const LogoIcon = styled.img`
  display: block;
  max-width: 90%;
  max-height: 100%;
  object-fit: contain;
`;

const GateIcon = styled.img`
  width: 100%;
`;

const ListItem = styled.li`
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  background: #b3b3b3;
  position: relative;
  cursor: grab;
  user-select: none;
`;

const LeftItem = styled.div`
  white-space: nowrap;
`;

const RightItem = styled.div`
  flex: 0 0 64px;
  width: 64px;
`;

const Scrollable = styled.ul`
  flex: 1 1 auto;
  min-height: 0;
  margin: 0;
  overflow: auto;
  scrollbar-width: none;
  &::-webkit-scrollbar {
    display: none;
  }
`;

const Node = styled.button`
  font-size: 10px;
  width: 20px;
  height: 20px;
  border: solid black;
  border-radius: 50%;
  background: #25a07f;
  color: #25a07f;
  display: inline-block;
  cursor: crosshair;
  z-index: 10;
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

const ToolBoxImgDiv = styled.div`
  position: relative;
  flex: 0 1 30%;
  min-height: 0;
  padding: 8px 0;
  display: flex;
  align-items: center;
  justify-content: center;

  user-drag: none;
  -webkit-user-drag: none;
  user-select: none;
  -moz-user-select: none;
  -webkit-user-select: none;
  -ms-user-select: none;
`;

const TooltipDiv = styled.div`
  position: relative;
  flex: 0 1 30%;
  min-height: 0;
  overflow: hidden;
  padding: 8px;

  color: white;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
`;

const TooltipTable = styled.table`
  width: 100%;
  table-layout: fixed;
  background-color: rgba(255, 255, 255, 0.3);
`;

const TooltipTableHead = styled.th`
  text-align: center;
  font-weight: 500;
  color: #fff;
  text-transform: uppercase;
`;

const TooltipTableData = styled.td`
  text-align: center;
  font-weight: 300;
  color: #fff;
  border-bottom: solid 1px rgba(255, 255, 255, 0.1);
`;

// Image List
const ImageList = [
  {
    name: "Output",
    type: "LED",
    src: LEDOff,
  },
  {
    name: "Input",
    type: "INPUT",
    src: SwitchOff,
  },
  {
    name: "AND gate",
    type: "AND",
    src: ANDGate,
  },
  {
    name: "NOT gate",
    type: "NOT",
    src: NOTGate,
  },
  {
    name: "OR gate",
    type: "OR",
    src: ORGate,
  },
  {
    name: "XOR gate",
    type: "XOR",
    src: XORGate,
  },
  {
    name: "LED-ON",
    type: "LED",
    src: LEDOn,
  },
  {
    name: "INPUT-ON",
    type: "INPUT",
    src: SwitchOn,
  },
  {
    name: "NAND gate",
    type: "NAND",
    src: NANDGate,
  },
  {
    name: "NOR gate",
    type: "NOR",
    src: NORGate,
  },
  {
    name: "XNOR gate",
    type: "XNOR",
    src: XNORGate,
  },
];

// Custom drag-data keys. The component type travels with the drag so it never
// has to be guessed from the image URL, whose name carries a build hash.
const DRAG_SRC = "application/x-puzzling-logic-src";
const DRAG_TYPE = "application/x-puzzling-logic-type";
const DRAG_ID = "application/x-puzzling-logic-id";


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

interface View {
  x: number;
  y: number;
  zoom: number;
}

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 2;
const clampZoom = (zoom: number) =>
  Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));

// The view that fits every component into an area of the given size.
function fitView(items: any[], width: number, height: number): View {
  if (items.length === 0) return { x: 0, y: 0, zoom: 1 };
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const item of items) {
    const box = componentBox(item);
    // Leave room for pins and the example labels either side.
    const labelWidth = item.label ? 20 + item.label.length * 9 : 0;
    left = Math.min(
      left,
      box.left - 20 - (item.type === "INPUT" ? labelWidth : 0)
    );
    right = Math.max(
      right,
      box.right + 20 + (item.type === "LED" ? labelWidth : 0)
    );
    top = Math.min(top, box.top - 20);
    bottom = Math.max(bottom, box.bottom + 20);
  }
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

interface CircuitComponentProps {
  item: any;
  onToggleInput: (id: string) => void;
  onDelete: (event: React.MouseEvent<HTMLImageElement>) => void;
  onHover: (type: string) => void;
  onLeave: () => void;
  onDragStart: (
    event: React.DragEvent<HTMLElement>,
    src: string,
    id: string,
    type: string
  ) => void;
}

// A placed circuit component and its label. Defined at module level so React
// keeps the same component type between renders instead of remounting every
// gate each time Play re-renders.
const CircuitComponent = ({
  item,
  onToggleInput,
  onDelete,
  onHover,
  onLeave,
  onDragStart,
}: CircuitComponentProps) => {
  const imgSrc =
    item.type === "LED" && item.outputHigh ? ImageList[6].src : item.src;

  // Labels for example circuits.
  const labelXOffset =
    item.type === "INPUT"
      ? item.x - 65 - item.label?.length * 8.5
      : item.x + 60;
  const labelVisible = item.label?.length > 0;

  return (
    <>
      <img
        id={item.id}
        className="compo"
        src={imgSrc}
        draggable
        style={{
          position: "absolute",
          height: "50px",
          left: item.x - 50,
          top: item.y - 25,
          cursor: "move",
          zIndex: 5,
        }}
        onDragStart={(event) => onDragStart(event, imgSrc, item.id, item.type)}
        onClick={
          item.type === "INPUT" ? () => onToggleInput(item.id) : undefined
        }
        onAuxClick={onDelete}
        onMouseEnter={() => onHover(item.type)}
        onMouseLeave={onLeave}
      />
      {labelVisible ? (
        <div
          className="component-label"
          style={{
            position: "absolute",
            left: labelXOffset,
            top: item.y - 14,
            fontWeight: "bold",
            fontSize: "larger",
            whiteSpace: "nowrap",
            textAlign: "right",
            border: "2px solid black",
            borderRadius: "5px",
            padding: "2px",
            background: "white",
          }}
          dangerouslySetInnerHTML={{ __html: item.label }}
        ></div>
      ) : null}
    </>
  );
};

interface Props {
  circuit?: CircuitItem[];
  arrows?: ArrowItem[];
  onMount: () => void;
}

const Play: React.FC<Props> = (props) => {
  // Get states of various things
  const [circuit, setCircuit] = useState<any[]>([]);
  const [arrows, setArrows] = useState<any[]>([]);
  const [start, setStart] = useState<string>("");
  const [toolDrag, setToolDrag] = useState<boolean>(false);
  const [running, setRunning] = useState<boolean>(false);
  const [isHelpHidden, setIsHelpHidden] = useState(true);
  const [tooltipShow, setTooltipShow] = useState<string>("");
  const [view, setView] = useState<View>({ x: 0, y: 0, zoom: 1 });
  const [panning, setPanning] = useState(false);
  const playAreaRef = useRef<HTMLDivElement>(null);
  const tooSmall = useMediaQuery(SMALL_SCREEN_QUERY);
  // An example waiting to be fitted to the screen once the board is shown.
  const pendingFit = useRef<any[] | null>(null);

  // The simulation runs on a timer, so it reads the current circuit through
  // these refs rather than whatever it was when Run was pressed. That's what
  // lets parts be moved and inputs toggled while it runs.
  const circuitRef = useRef(circuit);
  const arrowsRef = useRef(arrows);
  circuitRef.current = circuit;
  arrowsRef.current = arrows;
  const panStart = useRef<{
    pointerX: number;
    pointerY: number;
    view: View;
  } | null>(null);

  // Wire routes depend only on where components are and what connects to
  // what, not on signal state, so they're recomputed only when that changes
  // and not on every simulation tick.
  const geometryKey = JSON.stringify([
    circuit.map((item) => [item.id, item.type, item.x, item.y]),
    arrows.map((arrow) => [arrow.key, arrow.start, arrow.end]),
  ]);
  const wireLayout = useMemo(
    () => routeWires(circuit, arrows),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [geometryKey]
  );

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
  useEffect(() => {
    const area = playAreaRef.current;
    if (pendingFit.current && area) {
      setView(fitView(pendingFit.current, area.clientWidth, area.clientHeight));
      pendingFit.current = null;
    }
  }, [tooSmall, isHelpHidden]);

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
    if (area) setView(fitView(circuit, area.clientWidth, area.clientHeight));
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

  // Dragging empty canvas pans the view.
  const handlePanStart = (event: React.PointerEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (event.button !== 0) return;
    if (target.closest("img, button, .component-label")) return;
    panStart.current = {
      pointerX: event.clientX,
      pointerY: event.clientY,
      view,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    setPanning(true);
  };

  const handlePanMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const startPan = panStart.current;
    if (!startPan) return;
    setView({
      ...startPan.view,
      x: startPan.view.x + event.clientX - startPan.pointerX,
      y: startPan.view.y + event.clientY - startPan.pointerY,
    });
  };

  const handlePanEnd = () => {
    panStart.current = null;
    setPanning(false);
  };

  // Used to run the circuit simulation constantly when started.
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(simLogic, 500);
    return () => clearInterval(timer);
  }, [running]);

  // Triggered when drag starts
  const dragStartHandler = (
    event: React.DragEvent<HTMLElement>,
    data: string,
    id: string,
    type: string
  ) => {
    event.dataTransfer.setData(DRAG_SRC, data);
    event.dataTransfer.setData(DRAG_TYPE, type);
    event.dataTransfer.setData(DRAG_ID, id);
  };

  // Triggered when dropping
  const dropHandler = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const data = event.dataTransfer.getData(DRAG_SRC);
    const type = event.dataTransfer.getData(DRAG_TYPE);
    const sentID = event.dataTransfer.getData(DRAG_ID);

    if (event.currentTarget.id === "playArea") {
      const { x: xPos, y: yPos } = toWorld(event.clientX, event.clientY);
      // Anything not dragged from the toolbox or the canvas (the GitHub
      // logo, an image from another tab, selected text) has no type.
      const isGate = nodeOffset.some((offset) => offset.type === type);

      const existingItemIndex = circuit.findIndex(
        (item) =>
          item.type === type && item.addedToPlayArea && item.id === sentID
      );

      if (isGate) {
        // If it exists and has been added to the playArea before, update
        // its x and y values. Moving works while the circuit runs.
        if (existingItemIndex !== -1 && toolDrag === false) {
          setCircuit((previous) =>
            previous.map((item) =>
              item.id === sentID ? { ...item, x: xPos, y: yPos } : item
            )
          );
        } else if (!running) {
          // If it doesn't exist or hasn't been added to the playArea before,
          // create a new item with a new UUID and set addedToPlayArea to true
          addComponent(type, data, xPos, yPos);
          setToolDrag(false);
        }
      }
    }
  };

  const addComponent = (type: string, src: string, x: number, y: number) => {
    setCircuit((previous) => [
      ...previous,
      {
        id: uuidv4(),
        type: type,
        src: src,
        x: x,
        y: y,
        addedToPlayArea: true,
        outputHigh: type === "NOT",
      },
    ]);
  };

  // Clicking a toolbox item adds it to the middle of the view. Repeated
  // clicks are staggered so new parts don't land exactly on top of each other.
  const addFromToolbox = (type: string, src: string) => {
    const area = playAreaRef.current;
    if (running || !area) return;
    const rect = area.getBoundingClientRect();
    const centre = toWorld(
      rect.left + rect.width / 2,
      rect.top + rect.height / 2
    );
    const stagger = (circuit.length % 5) * 30;
    addComponent(type, src, centre.x + stagger, centre.y + stagger);
  };

  // This makes box become droppable
  const allowDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
  };

  // Reset play area
  function resetPlay() {
    setCircuit((previous) => []);
    setArrows((previous) => []);
  }

  // Called when user starts dragging from start node.
  const handleNodeStart = (event: React.MouseEvent<HTMLButtonElement>) => {
    const target = event.target as HTMLElement;
    setStart(target.id);
  };

  // Connects start to end node.
  const handleNodeEnd = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (!running) {
      const target = event.target as HTMLElement;
      // Only connect when a drag actually started on an output node, and
      // don't add the same connection twice.
      const isDuplicate = arrows.some(
        (arrow) => arrow.start === start && arrow.end === target.id
      );
      if (start !== "" && start !== target.id && !isDuplicate) {
        const startBtn = document.getElementById(start);
        const endBtn = document.getElementById(target.id);
        if (startBtn) {
          startBtn.style.backgroundColor = "yellow";
          startBtn.style.color = "yellow";
        }
        if (endBtn) {
          endBtn.style.backgroundColor = "yellow";
          endBtn.style.color = "yellow";
        }

        setArrows((previous) => [
          ...previous,
          { start: start, end: target.id, active: false, key: uuidv4() },
        ]);
        setTimeout(() => {
          if (startBtn) {
            startBtn.style.backgroundColor = "#25a07f";
            startBtn.style.color = "#25a07f";
          }
          if (endBtn) {
            endBtn.style.backgroundColor = "#25a07f";
            endBtn.style.color = "#25a07f";
          }
        }, 1000);
      }

      setStart("");
    }
  };

  // A mouse-up that didn't land on an input node abandons the pending
  // connection, so a later click on an input doesn't wire it to a stale output.
  const clearPendingConnection = () => {
    if (start !== "") {
      setStart("");
    }
  };

  // Clear all connections from selected node.
  const handleClearConnections = (
    event: React.MouseEvent<HTMLButtonElement>
  ) => {
    event.preventDefault();
    if (!running && event.button === 1) {
      const target = event.target as HTMLElement;
      const arrowsToKeep = arrows.filter(
        (item) => !(item.start === target.id || item.end === target.id)
      );

      setArrows(arrowsToKeep);
    }
  };

  // Set node buttons
  function setupNodes(type: string, componentInd: string, itemPos: number[]) {
    let index = 0;
    for (let i = 0; i < nodeOffset.length; i++) {
      if (nodeOffset[i].type === type) {
        index = i;
      }
    }
    var returnArr = [];
    if (typeof nodeOffset[index].inputs !== "undefined") {
      returnArr.push(
        <Node
          key="input0"
          id={componentInd.toString() + "-input0"}
          onMouseUp={handleNodeEnd}
          style={{
            position: "absolute",
            left: itemPos[0] + nodeOffset[index].inputs!.x1,
            top: itemPos[1] + nodeOffset[index].inputs!.y1,
          }}
          onAuxClick={handleClearConnections}
        >
          B
        </Node>
      );
      if (typeof nodeOffset[index].inputs!.y2 !== "undefined") {
        returnArr.push(
          <Node
            key="input1"
            id={componentInd.toString() + "-input1"}
            onMouseUp={handleNodeEnd}
            style={{
              position: "absolute",
              left: itemPos[0] + nodeOffset[index].inputs!.x2!,
              top: itemPos[1] + nodeOffset[index].inputs!.y2!,
            }}
            onAuxClick={handleClearConnections}
          >
            B
          </Node>
        );
      }
    }
    if (typeof nodeOffset[index].outputs !== "undefined") {
      returnArr.push(
        <Node
          key="output0"
          id={componentInd.toString() + "-output0"}
          onMouseDown={handleNodeStart}
          style={{
            position: "absolute",
            left: itemPos[0] + nodeOffset[index].outputs!.x1,
            top: itemPos[1] + nodeOffset[index].outputs!.y1,
          }}
          onAuxClick={handleClearConnections}
        >
          B
        </Node>
      );
    }

    return returnArr;
  }

  // Topological sort function for setting the order in which nodes are processed during simulation. This makes sure the signal stays "true" from input to output.
  function topologicalSort(circuit: any[], arrows: any[]) {
    // Create an adjacency list to represent the DAG (directed acyclic graph)
    let graph: { [key: string]: any } = {};
    circuit.forEach((item) => {
      graph[item.id] = [];
    });
    arrows.forEach((arrow) => {
      const from = arrow.start.slice(0, 36);
      const to = arrow.end.slice(0, 36);
      // Ignore connections whose components no longer exist.
      if (graph[from] && graph[to]) {
        graph[from].push(to);
      }
    });

    // Perform DFS on the DAG
    let visited: Set<Object> = new Set();
    let stack: any[] = [];

    for (let node in graph) {
      if (!visited.has(node)) {
        dfs(node, visited, stack, graph);
      }
    }

    // Return the topological order
    return stack.reverse();
  }

  function dfs(
    node: string,
    visited: Set<Object>,
    stack: any[],
    graph: { [key: string]: any }
  ) {
    // Depth first search algorithm
    visited.add(node);
    for (let neighbor of graph[node]) {
      if (!visited.has(neighbor)) {
        dfs(neighbor, visited, stack, graph);
      }
    }
    stack.push(node);
  }

  // Simulate logical operations for the circuit.
  function simLogic() {
    // Work on copies of the latest state.
    let updatedArrows = arrowsRef.current.map((arrow) => ({ ...arrow }));
    let updatedCircuit = [...circuitRef.current];

    let topoOrder = topologicalSort(updatedCircuit, updatedArrows);

    for (let i = 0; i < topoOrder.length; i++) {
      let item = updatedCircuit.find((item) => item.id === topoOrder[i]);

      // Process logic for inputs

      if (item.type === "INPUT") {
        let outputArrows = updatedArrows.filter(
          (arrow) => arrow.start === item.id + "-output0"
        );

        for (let j = 0; j < outputArrows.length; j++) {
          for (let k = 0; k < updatedArrows.length; k++) {
            if (
              updatedArrows[k].start === outputArrows[j].start ||
              updatedArrows[k].end === outputArrows[j].end
            ) {
              updatedArrows[k].active = item.outputHigh;
            }
          }
        }
      }
      // Process logic for AND
      if (item.type === "AND") {
        let inputArrows0 = updatedArrows.some(
          (arrow) => arrow.end === item.id + "-input0" && arrow.active === true
        );
        let inputArrows1 = updatedArrows.some(
          (arrow) => arrow.end === item.id + "-input1" && arrow.active === true
        );
        let outputArrows = updatedArrows.filter(
          (arrow) => arrow.start === item.id + "-output0"
        );

        for (let j = 0; j < outputArrows.length; j++) {
          for (let k = 0; k < updatedArrows.length; k++) {
            if (
              updatedArrows[k].start === outputArrows[j].start ||
              updatedArrows[k].end === outputArrows[j].end
            ) {
              updatedArrows[k].active = inputArrows0 && inputArrows1;
            }
          }
        }
      }

      // Process logic for NAND
      if (item.type === "NAND") {
        let inputArrows0 = updatedArrows.some(
          (arrow) => arrow.end === item.id + "-input0" && arrow.active === true
        );
        let inputArrows1 = updatedArrows.some(
          (arrow) => arrow.end === item.id + "-input1" && arrow.active === true
        );
        let outputArrows = updatedArrows.filter(
          (arrow) => arrow.start === item.id + "-output0"
        );

        for (let j = 0; j < outputArrows.length; j++) {
          for (let k = 0; k < updatedArrows.length; k++) {
            if (
              updatedArrows[k].start === outputArrows[j].start ||
              updatedArrows[k].end === outputArrows[j].end
            ) {
              updatedArrows[k].active = !(inputArrows0 && inputArrows1);
            }
          }
        }
      }

      // Process logic for NOT
      if (item.type === "NOT") {
        let inputArrows = updatedArrows.filter(
          (arrow) => arrow.end === item.id + "-input0" && arrow.active === true
        );
        let outputArrows = updatedArrows.filter(
          (arrow) => arrow.start === item.id + "-output0"
        );

        const isActive = inputArrows.length > 0;

        for (let j = 0; j < outputArrows.length; j++) {
          for (let k = 0; k < updatedArrows.length; k++) {
            if (updatedArrows[k].start === outputArrows[j].start) {
              updatedArrows[k].active = !(isActive && item.outputHigh);
            }
          }
        }
      }

      // Process logic for OR
      if (item.type === "OR") {
        let inputArrows0 = updatedArrows.some(
          (arrow) => arrow.end === item.id + "-input0" && arrow.active === true
        );
        let inputArrows1 = updatedArrows.some(
          (arrow) => arrow.end === item.id + "-input1" && arrow.active === true
        );
        let outputArrows = updatedArrows.filter(
          (arrow) => arrow.start === item.id + "-output0"
        );

        for (let j = 0; j < outputArrows.length; j++) {
          for (let k = 0; k < updatedArrows.length; k++) {
            if (
              updatedArrows[k].start === outputArrows[j].start ||
              updatedArrows[k].end === outputArrows[j].end
            ) {
              updatedArrows[k].active = inputArrows0 || inputArrows1;
            }
          }
        }
      }

      // Process logic for NOR
      if (item.type === "NOR") {
        let inputArrows0 = updatedArrows.some(
          (arrow) => arrow.end === item.id + "-input0" && arrow.active === true
        );
        let inputArrows1 = updatedArrows.some(
          (arrow) => arrow.end === item.id + "-input1" && arrow.active === true
        );
        let outputArrows = updatedArrows.filter(
          (arrow) => arrow.start === item.id + "-output0"
        );

        for (let j = 0; j < outputArrows.length; j++) {
          for (let k = 0; k < updatedArrows.length; k++) {
            if (
              updatedArrows[k].start === outputArrows[j].start ||
              updatedArrows[k].end === outputArrows[j].end
            ) {
              updatedArrows[k].active = !(inputArrows0 || inputArrows1);
            }
          }
        }
      }

      // Process logic for XOR
      if (item.type === "XOR") {
        let inputArrows0 = updatedArrows.some(
          (arrow) => arrow.end === item.id + "-input0" && arrow.active === true
        );
        let inputArrows1 = updatedArrows.some(
          (arrow) => arrow.end === item.id + "-input1" && arrow.active === true
        );
        let outputArrows = updatedArrows.filter(
          (arrow) => arrow.start === item.id + "-output0"
        );

        for (let j = 0; j < outputArrows.length; j++) {
          for (let k = 0; k < updatedArrows.length; k++) {
            if (
              updatedArrows[k].start === outputArrows[j].start ||
              updatedArrows[k].end === outputArrows[j].end
            ) {
              updatedArrows[k].active = inputArrows0 != inputArrows1;
            }
          }
        }
      }

      // Process logic for XNOR
      if (item.type === "XNOR") {
        let inputArrows0 = updatedArrows.some(
          (arrow) => arrow.end === item.id + "-input0" && arrow.active === true
        );
        let inputArrows1 = updatedArrows.some(
          (arrow) => arrow.end === item.id + "-input1" && arrow.active === true
        );
        let outputArrows = updatedArrows.filter(
          (arrow) => arrow.start === item.id + "-output0"
        );

        for (let j = 0; j < outputArrows.length; j++) {
          for (let k = 0; k < updatedArrows.length; k++) {
            if (
              updatedArrows[k].start === outputArrows[j].start ||
              updatedArrows[k].end === outputArrows[j].end
            ) {
              updatedArrows[k].active = !(inputArrows0 != inputArrows1);
            }
          }
        }
      }

      // Process logic for LEDs

      if (item.type === "LED") {
        let inputArrows = updatedArrows.filter(
          (arrow) => arrow.end === item.id + "-input0" && arrow.active === true
        );

        if (inputArrows.length > 0) {
          updatedCircuit = updatedCircuit.map((comp) =>
            comp.id === item.id ? { ...comp, outputHigh: true } : { ...comp }
          );
        } else if (inputArrows.length === 0) {
          updatedCircuit = updatedCircuit.map((comp) =>
            comp.id === item.id ? { ...comp, outputHigh: false } : { ...comp }
          );
        }
      }
    }
    // Write back only the wire signals and LED states. Anything else, such as
    // a part moved or an input toggled since this tick read the state, is
    // kept.
    const activeByKey = new Map(
      updatedArrows.map((arrow) => [arrow.key, arrow.active])
    );
    const ledHigh = new Map(
      updatedCircuit
        .filter((comp) => comp.type === "LED")
        .map((comp) => [comp.id, comp.outputHigh])
    );
    setArrows((previous) =>
      previous.map((arrow) =>
        activeByKey.has(arrow.key) && activeByKey.get(arrow.key) !== arrow.active
          ? { ...arrow, active: activeByKey.get(arrow.key) }
          : arrow
      )
    );
    setCircuit((previous) =>
      previous.map((comp) =>
        ledHigh.has(comp.id) && ledHigh.get(comp.id) !== comp.outputHigh
          ? { ...comp, outputHigh: ledHigh.get(comp.id) }
          : comp
      )
    );
  }

  // Toggle output for input components. Works while the circuit runs; the
  // change takes effect on the next simulation tick.
  const switchInput = (id: string) => {
    setCircuit((previous) =>
      previous.map((item) =>
        item.id === id
          ? {
              ...item,
              outputHigh: !item.outputHigh,
              src: item.outputHigh ? ImageList[1].src : ImageList[7].src,
            }
          : item
      )
    );
  };

  // Delete selected circuit component.
  const handleDeleteComponent = (event: React.MouseEvent<HTMLImageElement>) => {
    event.preventDefault();
    const target = event.target as HTMLElement;
    if (!running && event.button === 1) {
      const arrowsToKeep = arrows.filter(
        (item) =>
          !(
            item.start.slice(0, 36) === target.id ||
            item.end.slice(0, 36) === target.id
          )
      );
      const circuitToKeep = circuit.filter((item) => !(item.id === target.id));

      setArrows(arrowsToKeep);
      setCircuit(circuitToKeep);
    }
  };

  // For hiding and showing the help window.
  const handleHideHelp = () => {
    setIsHelpHidden(!isHelpHidden);
  };

  // Handlers for showing component tooltip on mouseover.
  const handleMouseEnter = (item: string) => {
    setTooltipShow(item);
  };

  const handleMouseLeave = () => {
    setTooltipShow("");
  };

  // Tooltip view component.
  const ComponentTooltip = () => {
    if (tooltipShow == "Output" || tooltipShow == "LED") {
      return (
        <TooltipDiv>
          <h2>Output LED</h2>
          Lights up when receiving a signal.
        </TooltipDiv>
      );
    }
    if (tooltipShow == "Input" || tooltipShow == "INPUT") {
      return (
        <TooltipDiv>
          <h2>Input Switch</h2>
          Outputs a signal when turned on.
        </TooltipDiv>
      );
    }
    if (tooltipShow == "AND gate" || tooltipShow == "AND") {
      return (
        <TooltipDiv>
          <h2>{tooltipShow}</h2>
          Only outputs when both inputs are high.
          <br />
          <TooltipTable>
            <thead>
              <TooltipTableHead>Input A</TooltipTableHead>
              <TooltipTableHead>Input B</TooltipTableHead>
              <TooltipTableHead>Output</TooltipTableHead>
            </thead>
            <tr>
              <TooltipTableData>0</TooltipTableData>
              <TooltipTableData>0</TooltipTableData>
              <TooltipTableData>0</TooltipTableData>
            </tr>
            <tr>
              <TooltipTableData>0</TooltipTableData>
              <TooltipTableData>1</TooltipTableData>
              <TooltipTableData>0</TooltipTableData>
            </tr>
            <tr>
              <TooltipTableData>1</TooltipTableData>
              <TooltipTableData>0</TooltipTableData>
              <TooltipTableData>0</TooltipTableData>
            </tr>
            <tr>
              <TooltipTableData>1</TooltipTableData>
              <TooltipTableData>1</TooltipTableData>
              <TooltipTableData>1</TooltipTableData>
            </tr>
          </TooltipTable>
        </TooltipDiv>
      );
    }
    if (tooltipShow == "NOT gate" || tooltipShow == "NOT") {
      return (
        <TooltipDiv>
          <h2>{tooltipShow}</h2>
          Outputs the opposite of the input.
          <br />
          <TooltipTable>
            <thead>
              <TooltipTableHead>Input </TooltipTableHead>

              <TooltipTableHead>Output</TooltipTableHead>
            </thead>
            <tr>
              <TooltipTableData>0</TooltipTableData>
              <TooltipTableData>1</TooltipTableData>
            </tr>
            <tr>
              <TooltipTableData>1</TooltipTableData>
              <TooltipTableData>0</TooltipTableData>
            </tr>
          </TooltipTable>
        </TooltipDiv>
      );
    }
    if (tooltipShow == "OR gate" || tooltipShow == "OR") {
      return (
        <TooltipDiv>
          <h2>{tooltipShow}</h2>
          Outputs a signal when either input is high.
          <br />
          <TooltipTable>
            <thead>
              <TooltipTableHead>Input A</TooltipTableHead>
              <TooltipTableHead>Input B</TooltipTableHead>
              <TooltipTableHead>Output</TooltipTableHead>
            </thead>
            <tr>
              <TooltipTableData>0</TooltipTableData>
              <TooltipTableData>0</TooltipTableData>
              <TooltipTableData>0</TooltipTableData>
            </tr>
            <tr>
              <TooltipTableData>0</TooltipTableData>
              <TooltipTableData>1</TooltipTableData>
              <TooltipTableData>1</TooltipTableData>
            </tr>
            <tr>
              <TooltipTableData>1</TooltipTableData>
              <TooltipTableData>0</TooltipTableData>
              <TooltipTableData>1</TooltipTableData>
            </tr>
            <tr>
              <TooltipTableData>1</TooltipTableData>
              <TooltipTableData>1</TooltipTableData>
              <TooltipTableData>1</TooltipTableData>
            </tr>
          </TooltipTable>
        </TooltipDiv>
      );
    }
    if (tooltipShow == "XOR gate" || tooltipShow == "XOR") {
      return (
        <TooltipDiv>
          <h2>{tooltipShow}</h2>
          Outputs a signal when only 1 of the inputs is high.
          <br />
          <TooltipTable>
            <thead>
              <TooltipTableHead>Input A</TooltipTableHead>
              <TooltipTableHead>Input B</TooltipTableHead>
              <TooltipTableHead>Output</TooltipTableHead>
            </thead>
            <tr>
              <TooltipTableData>0</TooltipTableData>
              <TooltipTableData>0</TooltipTableData>
              <TooltipTableData>0</TooltipTableData>
            </tr>
            <tr>
              <TooltipTableData>0</TooltipTableData>
              <TooltipTableData>1</TooltipTableData>
              <TooltipTableData>1</TooltipTableData>
            </tr>
            <tr>
              <TooltipTableData>1</TooltipTableData>
              <TooltipTableData>0</TooltipTableData>
              <TooltipTableData>1</TooltipTableData>
            </tr>
            <tr>
              <TooltipTableData>1</TooltipTableData>
              <TooltipTableData>1</TooltipTableData>
              <TooltipTableData>0</TooltipTableData>
            </tr>
          </TooltipTable>
        </TooltipDiv>
      );
    }
    if (tooltipShow == "NAND gate" || tooltipShow == "NAND") {
      return (
        <TooltipDiv>
          <h2>{tooltipShow}</h2>
          Outputs a signal unless both inputs are high.
          <br />
          <TooltipTable>
            <thead>
              <TooltipTableHead>Input A</TooltipTableHead>
              <TooltipTableHead>Input B</TooltipTableHead>
              <TooltipTableHead>Output</TooltipTableHead>
            </thead>
            <tr>
              <TooltipTableData>0</TooltipTableData>
              <TooltipTableData>0</TooltipTableData>
              <TooltipTableData>1</TooltipTableData>
            </tr>
            <tr>
              <TooltipTableData>0</TooltipTableData>
              <TooltipTableData>1</TooltipTableData>
              <TooltipTableData>1</TooltipTableData>
            </tr>
            <tr>
              <TooltipTableData>1</TooltipTableData>
              <TooltipTableData>0</TooltipTableData>
              <TooltipTableData>1</TooltipTableData>
            </tr>
            <tr>
              <TooltipTableData>1</TooltipTableData>
              <TooltipTableData>1</TooltipTableData>
              <TooltipTableData>0</TooltipTableData>
            </tr>
          </TooltipTable>
        </TooltipDiv>
      );
    }
    if (tooltipShow == "NOR gate" || tooltipShow == "NOR") {
      return (
        <TooltipDiv>
          <h2>{tooltipShow}</h2>
          Outputs a signal only when both inputs are low.
          <br />
          <TooltipTable>
            <thead>
              <TooltipTableHead>Input A</TooltipTableHead>
              <TooltipTableHead>Input B</TooltipTableHead>
              <TooltipTableHead>Output</TooltipTableHead>
            </thead>
            <tr>
              <TooltipTableData>0</TooltipTableData>
              <TooltipTableData>0</TooltipTableData>
              <TooltipTableData>1</TooltipTableData>
            </tr>
            <tr>
              <TooltipTableData>0</TooltipTableData>
              <TooltipTableData>1</TooltipTableData>
              <TooltipTableData>0</TooltipTableData>
            </tr>
            <tr>
              <TooltipTableData>1</TooltipTableData>
              <TooltipTableData>0</TooltipTableData>
              <TooltipTableData>0</TooltipTableData>
            </tr>
            <tr>
              <TooltipTableData>1</TooltipTableData>
              <TooltipTableData>1</TooltipTableData>
              <TooltipTableData>0</TooltipTableData>
            </tr>
          </TooltipTable>
        </TooltipDiv>
      );
    }
    if (tooltipShow == "XNOR gate" || tooltipShow == "XNOR") {
      return (
        <TooltipDiv>
          <h2>{tooltipShow}</h2>
          Outputs a signal when both inputs are high or both inputs are low.
          <br />
          <TooltipTable>
            <thead>
              <TooltipTableHead>Input A</TooltipTableHead>
              <TooltipTableHead>Input B</TooltipTableHead>
              <TooltipTableHead>Output</TooltipTableHead>
            </thead>
            <tr>
              <TooltipTableData>0</TooltipTableData>
              <TooltipTableData>0</TooltipTableData>
              <TooltipTableData>1</TooltipTableData>
            </tr>
            <tr>
              <TooltipTableData>0</TooltipTableData>
              <TooltipTableData>1</TooltipTableData>
              <TooltipTableData>0</TooltipTableData>
            </tr>
            <tr>
              <TooltipTableData>1</TooltipTableData>
              <TooltipTableData>0</TooltipTableData>
              <TooltipTableData>0</TooltipTableData>
            </tr>
            <tr>
              <TooltipTableData>1</TooltipTableData>
              <TooltipTableData>1</TooltipTableData>
              <TooltipTableData>1</TooltipTableData>
            </tr>
          </TooltipTable>
        </TooltipDiv>
      );
    } else {
      return null;
    }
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
      <Toolbox>
        {tooltipShow !== "" ? (
          <ComponentTooltip />
        ) : (
          <ToolBoxImgDiv>
            <LogoIcon src={InvertedChip} />
            <InfoPill
              className={
                running
                  ? "badge rounded-pill text-bg-warning"
                  : "badge rounded-pill text-bg-info"
              }
            >
              {running ? "Running" : "Stopped"}
            </InfoPill>
          </ToolBoxImgDiv>
        )}
        <Buttons
          className="btn-group"
          role="group"
          aria-label="Basic mixed styles example"
        >
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => {
              setRunning(false);
              resetPlay();
            }}
            title="Reset all gates and connections."
          >
            Reset
          </button>

          <button
            type="button"
            className={running ? "btn btn-warning" : "btn btn-success"}
            onClick={() => setRunning(!running)}
            title={running ? "Pause logic" : "Run logic"}
          >
            {running ? "Pause" : "Run"}
          </button>
        </Buttons>
        <Scrollable className="list-group">
          {ImageList.map((item, index) => {
            if (item.name !== "INPUT-ON" && item.name !== "LED-ON") {
              return (
                <ListItem
                  key={item.name}
                  className="list-group-item"
                  title="Drag onto the board, or click to add"
                  onMouseEnter={() => handleMouseEnter(item.name)}
                  onMouseLeave={() => handleMouseLeave()}
                  onClick={() => addFromToolbox(item.type, item.src)}
                >
                  <LeftItem>{item.name}</LeftItem>
                  <RightItem>
                    <GateIcon
                      src={item.src}
                      onDragStart={(event) =>
                        dragStartHandler(event, item.src, "", item.type)
                      }
                    />
                  </RightItem>
                </ListItem>
              );
            }
          })}
        </Scrollable>
      </Toolbox>
      {isHelpHidden && (
        <PlayArea
          id="playArea"
          ref={playAreaRef}
          className={panning ? "panning" : undefined}
          onDragOver={allowDrop}
          onDrop={dropHandler}
          onPointerDown={handlePanStart}
          onPointerMove={handlePanMove}
          onPointerUp={handlePanEnd}
          onPointerCancel={handlePanEnd}
        >
          <World
            style={{
              transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`,
            }}
          >
            {circuit.map((item) => (
              <div key={item.id}>
                <CircuitComponent
                  item={item}
                  onToggleInput={switchInput}
                  onDelete={handleDeleteComponent}
                  onHover={handleMouseEnter}
                  onLeave={handleMouseLeave}
                  onDragStart={dragStartHandler}
                />
                {setupNodes(item.type, item.id, [item.x, item.y])}
              </div>
            ))}
            <Wires>
              {/* Inactive wires first so live signals are drawn on top. */}
              {[...arrows]
                .sort((a, b) => Number(!!a.active) - Number(!!b.active))
                .map((arrow) => {
                  const points = wireLayout.paths.get(arrow.key);
                  if (!points) return null;
                  return (
                    <path
                      key={arrow.key}
                      d={wirePath(points)}
                      stroke={arrow.active ? "#25A07F" : "#444853"}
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
                    fill={active ? "#25A07F" : "#444853"}
                  />
                );
              })}
            </Wires>
          </World>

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
            onClick={handleHideHelp}
          >
            Help
          </HelpButton>
        </PlayArea>
      )}
      {!isHelpHidden && (
        <HelpDiv>
          <h1>Video Tutorials</h1>
          <HelpGrid>
            <div>
              <b>Adding, removing & repositioning components.</b> <br />
              Drag items with left click (or click one in the toolbox to add
              it), remove with middle click. Parts can be moved while the
              circuit runs; adding and removing them needs it paused.
              <br />
              <video controls muted>
                <source src={addMoveVid} type="video/webm" />
                Your browser does not support the video tag.
              </video>
            </div>
            <div>
              <b>Linking components. (Circuit must be paused)</b>
              <br /> Drag from an output node to an input node.
              <br />
              <video controls muted>
                <source src={linkVid} type="video/webm" />
                Your browser does not support the video tag.
              </video>
            </div>
            <div>
              <b>Toggling input components & running the circuit.</b>
              <br /> Left click the component. Inputs can be toggled while the
              circuit runs.
              <br />
              <video controls muted>
                <source src={inputVid} type="video/webm" />
                Your browser does not support the video tag.
              </video>
            </div>
            <div>
              <b>Resetting the circuit.</b>
              <br />
              Clears the entire circuit and stops the circuit running.
              <br />
              <video controls muted>
                <source src={resetVid} type="video/webm" />
                Your browser does not support the video tag.
              </video>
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
            onClick={handleHideHelp}
          >
            Close
          </HelpButton>
        </HelpDiv>
      )}
    </Wrapper>
  );
};

export default Play;
