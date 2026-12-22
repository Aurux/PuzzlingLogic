import React, { useState } from "react";
import styled from "styled-components";

export interface PortDraft {
  componentId: string;
  label: string;
}

export interface MakeComponentResult {
  name: string;
  inputs: PortDraft[];
  outputs: PortDraft[];
  replace: boolean;
}

interface Props {
  // The switches and LEDs in the selection, in pin order (top to bottom).
  inputs: PortDraft[];
  outputs: PortDraft[];
  partCount: number;
  onCancel: () => void;
  onCreate: (result: MakeComponentResult) => void;
}

const Backdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: 1050;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(0, 0, 0, 0.45);
`;

const Dialog = styled.form`
  width: min(560px, 100%);
  max-height: 100%;
  overflow-y: auto;
  padding: 20px;
  border-radius: 10px;
  background: white;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
`;

const Columns = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
`;

const PinRow = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 6px;

  span {
    flex: 0 0 1.6em;
    color: #6c757d;
    font-size: 0.85rem;
    text-align: right;
  }
`;

const MakeComponentDialog = ({
  inputs,
  outputs,
  partCount,
  onCancel,
  onCreate,
}: Props) => {
  const [name, setName] = useState("");
  const [inputLabels, setInputLabels] = useState(inputs.map((p) => p.label));
  const [outputLabels, setOutputLabels] = useState(
    outputs.map((p) => p.label)
  );
  const [replace, setReplace] = useState(true);

  const trimmedName = name.trim();
  const canCreate = trimmedName !== "" && outputs.length > 0;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canCreate) return;
    const label = (value: string, fallback: string) =>
      value.trim() === "" ? fallback : value.trim();
    onCreate({
      name: trimmedName,
      inputs: inputs.map((port, k) => ({
        ...port,
        label: label(inputLabels[k], `In ${k + 1}`),
      })),
      outputs: outputs.map((port, k) => ({
        ...port,
        label: label(outputLabels[k], `Out ${k + 1}`),
      })),
      replace,
    });
  };

  const pinList = (
    labels: string[],
    setLabels: (labels: string[]) => void,
    prefix: string
  ) =>
    labels.map((value, k) => (
      <PinRow key={k}>
        <span>{k + 1}</span>
        <input
          className="form-control form-control-sm"
          value={value}
          placeholder={`${prefix} ${k + 1}`}
          aria-label={`${prefix} ${k + 1} label`}
          maxLength={16}
          onChange={(event) =>
            setLabels(
              labels.map((old, i) => (i === k ? event.target.value : old))
            )
          }
        />
      </PinRow>
    ));

  return (
    <Backdrop
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") onCancel();
      }}
    >
      <Dialog onSubmit={submit} aria-labelledby="make-component-title">
        <h2 id="make-component-title" className="h4">
          Make a component
        </h2>
        <p className="text-muted small">
          The {partCount} selected parts become one reusable part. Its inputs
          are the <b>Input</b> switches and switch banks in the selection and
          its outputs are the <b>Output</b> LEDs and LED banks, both in
          top-to-bottom order, with one pin for each switch or LED in a bank.
          Wires to parts outside the selection aren't included.
        </p>

        <label className="form-label fw-semibold" htmlFor="component-name">
          Name
        </label>
        <input
          id="component-name"
          className="form-control mb-3"
          value={name}
          placeholder="e.g. Full adder"
          maxLength={24}
          autoFocus
          onChange={(event) => setName(event.target.value)}
        />

        <Columns>
          <div>
            <div className="fw-semibold mb-2">Inputs</div>
            {inputs.length === 0 ? (
              <p className="small text-muted">
                None. Add Input switches to the selection to give it inputs.
              </p>
            ) : (
              pinList(inputLabels, setInputLabels, "In")
            )}
          </div>
          <div>
            <div className="fw-semibold mb-2">Outputs</div>
            {outputs.length === 0 ? (
              <p className="small text-danger">
                A component needs at least one output. Add an Output LED to
                the selection for each signal it should give out.
              </p>
            ) : (
              pinList(outputLabels, setOutputLabels, "Out")
            )}
          </div>
        </Columns>

        <div className="form-check mt-2">
          <input
            id="replace-selection"
            className="form-check-input"
            type="checkbox"
            checked={replace}
            onChange={(event) => setReplace(event.target.checked)}
          />
          <label className="form-check-label" htmlFor="replace-selection">
            Replace the selection with the new component
          </label>
        </div>

        <div className="d-flex justify-content-end gap-2 mt-3">
          <button type="button" className="btn btn-outline-secondary" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="btn btn-success" disabled={!canCreate}>
            Make component
          </button>
        </div>
      </Dialog>
    </Backdrop>
  );
};

export default MakeComponentDialog;
