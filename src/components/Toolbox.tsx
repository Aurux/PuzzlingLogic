import React, { useMemo } from "react";
import styled, { keyframes } from "styled-components";

import { PARTS, PART_BY_TYPE } from "../parts";
import {
  CompositeDef,
  GATE_INPUTS,
  GATE_LOGIC,
  compositeTruthTable,
} from "../simulation";

// What the info panel describes: a built-in part, or a composite by id.
export interface Hovered {
  type: string;
  defId?: string;
}

interface Props {
  running: boolean;
  onToggleRun: () => void;
  speed: number;
  onSpeedChange: (speed: number) => void;
  onReset: () => void;
  defs: CompositeDef[];
  defMap: Map<string, CompositeDef>;
  hovered: Hovered | null;
  onHover: (hovered: Hovered | null) => void;
  onAdd: (type: string, src: string) => void;
  onDragStart: (
    event: React.DragEvent<HTMLElement>,
    src: string,
    id: string,
    type: string
  ) => void;
  onDeleteDef: (defId: string) => void;
}

const Panel = styled.aside`
  flex: 0 0 auto;
  width: clamp(210px, 18vw, 270px);
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: #444853;
  color: white;
  border: solid #444853;
  border-radius: 10px 0 0 10px;
`;

const Controls = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  padding: 8px;
`;

const pulse = keyframes`
  0%, 100% { opacity: 1; }
  50% { opacity: 0.3; }
`;

export const SPEEDS = [0.5, 1, 2, 4, 8];

const StatusRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 10px 6px;
  font-size: 0.85rem;
  color: #c9ccd1;

  select {
    padding: 0 2px;
    border: 1px solid #6c757d;
    border-radius: 4px;
    background: #2b2f36;
    color: white;
    font-size: 0.8rem;
  }
`;

const Status = styled.div<{ running: boolean }>`
  font-size: 0.85rem;
  color: #c9ccd1;

  &::before {
    content: "";
    display: inline-block;
    width: 8px;
    height: 8px;
    margin-right: 6px;
    border-radius: 50%;
    background: ${(props) => (props.running ? "#3ddc97" : "#8a8f98")};
    animation: ${(props) => (props.running ? pulse : "none")} 1s infinite;
  }
`;

const Scroll = styled.div`
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 0 8px 8px;
`;

const SectionTitle = styled.h2`
  margin: 10px 2px 6px;
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #c9ccd1;
`;

const Grid = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
`;

const Tile = styled.div<{ active: boolean }>`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-height: 62px;
  padding: 6px 4px;
  border-radius: 8px;
  background: ${(props) => (props.active ? "#ffffff" : "#e3e5e8")};
  outline: ${(props) => (props.active ? "2px solid #25a07f" : "none")};
  color: #212529;
  cursor: grab;
  user-select: none;
  text-align: center;

  &:hover {
    background: #ffffff;
    outline: 2px solid #25a07f;
  }

  img {
    height: 30px;
    max-width: 100%;
    object-fit: contain;
    pointer-events: none;
  }
`;

const TileName = styled.span`
  font-size: 0.8rem;
  font-weight: 600;
  line-height: 1.1;
  word-break: break-word;
`;

const TileDetail = styled.span`
  font-size: 0.7rem;
  color: #5c636a;
`;

const DeleteButton = styled.button`
  position: absolute;
  top: 2px;
  right: 4px;
  border: none;
  background: none;
  padding: 0 2px;
  font-size: 1rem;
  line-height: 1;
  color: #6c757d;

  &:hover {
    color: #dc3545;
  }
`;

const Hint = styled.p`
  margin: 0;
  font-size: 0.8rem;
  color: #c9ccd1;
`;

const Info = styled.div`
  flex: 0 0 auto;
  min-height: 150px;
  max-height: 45%;
  overflow-y: auto;
  padding: 10px;
  background: rgba(0, 0, 0, 0.18);
  border-radius: 0 0 0 8px;
  font-size: 0.85rem;

  h3 {
    margin: 0 0 4px;
    font-size: 1rem;
    font-weight: 600;
  }
`;

const Table = styled.table`
  width: 100%;
  margin-top: 8px;
  border-collapse: collapse;
  text-align: center;
  font-variant-numeric: tabular-nums;

  th {
    font-weight: 600;
    font-size: 0.75rem;
    color: #c9ccd1;
    padding: 2px;
  }

  td {
    padding: 1px 2px;
    border-top: 1px solid rgba(255, 255, 255, 0.08);
  }

  td.on {
    color: #3ddc97;
    font-weight: 600;
  }

  .divider {
    border-left: 1px solid rgba(255, 255, 255, 0.25);
  }
`;

function TruthTable({
  inputs,
  outputs,
  rows,
}: {
  inputs: string[];
  outputs: string[];
  rows: boolean[][];
}) {
  return (
    <Table>
      <thead>
        <tr>
          {inputs.map((label, k) => (
            <th key={`i${k}`}>{label}</th>
          ))}
          {outputs.map((label, k) => (
            <th key={`o${k}`} className={k === 0 ? "divider" : undefined}>
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, r) => (
          <tr key={r}>
            {row.map((value, c) => (
              <td
                key={c}
                className={
                  [value ? "on" : "", c === inputs.length ? "divider" : ""]
                    .join(" ")
                    .trim() || undefined
                }
              >
                {value ? 1 : 0}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

function gateRows(type: string): boolean[][] {
  const logic = GATE_LOGIC[type];
  if (GATE_INPUTS[type] === 1) {
    return [false, true].map((a) => [a, logic(a, false)]);
  }
  const rows: boolean[][] = [];
  for (const a of [false, true]) {
    for (const b of [false, true]) rows.push([a, b, logic(a, b)]);
  }
  return rows;
}

function PartInfo({
  hovered,
  defMap,
}: {
  hovered: Hovered | null;
  defMap: Map<string, CompositeDef>;
}) {
  const def = hovered?.defId ? defMap.get(hovered.defId) : undefined;
  // Simulating a composite to get its truth table is cheap for small ones,
  // but only worth doing for the one being looked at.
  const compositeRows = useMemo(
    () => (def ? compositeTruthTable(def, defMap) : null),
    [def, defMap]
  );

  if (def) {
    const inputs = def.inputs.map((port) => port.label);
    const outputs = def.outputs.map((port) => port.label);
    return (
      <>
        <h3>{def.name}</h3>
        <div>
          {inputs.length} input{inputs.length === 1 ? "" : "s"},{" "}
          {outputs.length} output{outputs.length === 1 ? "" : "s"}. Made of{" "}
          {def.components.length} parts.
        </div>
        {compositeRows ? (
          <TruthTable inputs={inputs} outputs={outputs} rows={compositeRows} />
        ) : (
          <Hint className="mt-2">
            {inputs.length > 3
              ? `In: ${inputs.join(", ")}. Out: ${outputs.join(", ")}.`
              : "Its outputs depend on what happened before (it has memory or oscillates), so there's no simple truth table."}
          </Hint>
        )}
      </>
    );
  }

  const part = hovered ? PART_BY_TYPE.get(hovered.type) : undefined;
  if (!part) {
    return (
      <Hint>
        Drag a part onto the board, or click it to drop it in the middle. Hover
        over any part to see how it works, and press Help for all the controls.
      </Hint>
    );
  }
  const isGate = part.group === "gate";
  return (
    <>
      <h3>{isGate ? `${part.name} gate` : part.name}</h3>
      <div>{part.description}</div>
      {isGate && (
        <TruthTable
          inputs={GATE_INPUTS[part.type] === 1 ? ["In"] : ["A", "B"]}
          outputs={["Out"]}
          rows={gateRows(part.type)}
        />
      )}
    </>
  );
}

const Toolbox = ({
  running,
  onToggleRun,
  speed,
  onSpeedChange,
  onReset,
  defs,
  defMap,
  hovered,
  onHover,
  onAdd,
  onDragStart,
  onDeleteDef,
}: Props) => {
  const partTile = (type: string) => {
    const part = PART_BY_TYPE.get(type)!;
    return (
      <Tile
        key={type}
        active={hovered?.type === type && !hovered.defId}
        draggable
        title={`${part.name}: drag onto the board, or click to add`}
        onDragStart={(event) => onDragStart(event, part.icon, "", type)}
        onClick={() => onAdd(type, part.icon)}
        onMouseEnter={() => onHover({ type })}
        onMouseLeave={() => onHover(null)}
      >
        <img src={part.icon} alt="" />
        <TileName>{part.name}</TileName>
      </Tile>
    );
  };

  return (
    <Panel>
      <Controls>
        <button
          type="button"
          className={running ? "btn btn-warning" : "btn btn-success"}
          onClick={onToggleRun}
        >
          {running ? "❚❚ Pause" : "▶ Run"}
        </button>
        <button
          type="button"
          className="btn btn-outline-light"
          onClick={onReset}
          title="Remove every part and wire from the board"
        >
          Clear
        </button>
      </Controls>
      <StatusRow>
        <Status running={running}>{running ? "Running" : "Stopped"}</Status>
        <label>
          Speed{" "}
          <select
            value={speed}
            onChange={(event) => onSpeedChange(Number(event.target.value))}
            title="How fast the circuit runs"
          >
            {SPEEDS.map((value) => (
              <option key={value} value={value}>
                {value}×
              </option>
            ))}
          </select>
        </label>
      </StatusRow>

      <Scroll>
        <SectionTitle>Inputs &amp; outputs</SectionTitle>
        <Grid>
          {PARTS.filter((part) => part.group === "io").map((part) =>
            partTile(part.type)
          )}
        </Grid>

        <SectionTitle>Gates</SectionTitle>
        <Grid>
          {PARTS.filter((part) => part.group === "gate").map((part) =>
            partTile(part.type)
          )}
        </Grid>

        <SectionTitle>Labels</SectionTitle>
        <Grid>
          {PARTS.filter((part) => part.group === "note").map((part) =>
            partTile(part.type)
          )}
        </Grid>

        <SectionTitle>My components</SectionTitle>
        {defs.length === 0 ? (
          <Hint>
            Build a circuit, select it with Shift + drag, then choose{" "}
            <b>Make component</b> to reuse it as a single part.
          </Hint>
        ) : (
          <Grid>
            {defs.map((def) => (
              <Tile
                key={def.id}
                active={hovered?.defId === def.id}
                draggable
                title={`${def.name}: drag onto the board, or click to add`}
                onDragStart={(event) =>
                  onDragStart(event, def.id, "", "COMPOSITE")
                }
                onClick={() => onAdd("COMPOSITE", def.id)}
                onMouseEnter={() => onHover({ type: "COMPOSITE", defId: def.id })}
                onMouseLeave={() => onHover(null)}
              >
                <DeleteButton
                  type="button"
                  aria-label={`Delete ${def.name}`}
                  title="Delete this component"
                  onClick={(event) => {
                    event.stopPropagation();
                    onDeleteDef(def.id);
                  }}
                >
                  ×
                </DeleteButton>
                <TileName>{def.name}</TileName>
                <TileDetail>
                  {def.inputs.length} in · {def.outputs.length} out
                </TileDetail>
              </Tile>
            ))}
          </Grid>
        )}
      </Scroll>

      <Info>
        <PartInfo hovered={hovered} defMap={defMap} />
      </Info>
    </Panel>
  );
};

export default Toolbox;
