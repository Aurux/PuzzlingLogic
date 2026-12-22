import React, { useEffect } from "react";
import styled from "styled-components";

interface Props {
  onClose: () => void;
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

const Dialog = styled.div`
  width: min(920px, 100%);
  max-height: 100%;
  overflow-y: auto;
  border-radius: 10px;
  background: white;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
`;

const Header = styled.div`
  position: sticky;
  top: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 24px;
  border-bottom: 1px solid #dee2e6;
  background: white;

  h2 {
    margin: 0;
    font-size: 1.25rem;
    font-weight: 600;
  }
`;

const Body = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 32px;
  padding: 20px 24px 24px;

  @media (max-width: 760px) {
    grid-template-columns: minmax(0, 1fr);
  }

  h3 {
    margin: 0 0 12px;
    font-size: 0.75rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #6c757d;
  }
`;

const Controls = styled.dl`
  display: grid;
  grid-template-columns: max-content 1fr;
  margin: 0;
  font-size: 0.9rem;

  dt,
  dd {
    margin: 0;
    padding: 7px 0;
    border-bottom: 1px solid #f1f3f5;
  }

  dt {
    padding-right: 20px;
    font-weight: 600;
  }

  dd {
    color: #495057;
  }

  kbd {
    padding: 1px 6px;
    border: 1px solid #ced4da;
    border-bottom-width: 2px;
    border-radius: 4px;
    background: #f8f9fa;
    color: #212529;
    font-family: inherit;
    font-size: 0.8rem;
    font-weight: 600;
  }
`;

const Topic = styled.div`
  & + & {
    margin-top: 14px;
  }

  h4 {
    margin: 0 0 2px;
    font-size: 0.95rem;
    font-weight: 600;
  }

  p {
    margin: 0;
    font-size: 0.9rem;
    color: #495057;
  }
`;

// What each mouse and key action does on the board.
const CONTROLS: [string, React.ReactNode][] = [
  ["Add a part", "Drag it from the toolbox, or click it"],
  ["Move", "Drag a part, or a selection"],
  ["Wire", "Drag from one pin to another"],
  ["Cancel a wire", <><kbd>Esc</kbd>, or let go away from a pin</>],
  ["Remove wires", "Middle-click a pin"],
  ["Delete", <>Middle-click a part, or select it and press <kbd>Delete</kbd></>],
  ["Select", <><kbd>Shift</kbd> + drag a box, <kbd>Shift</kbd> + click a part</>],
  ["Select all", <><kbd>Ctrl</kbd> + <kbd>A</kbd></>],
  ["Clear selection", <kbd>Esc</kbd>],
  ["Label", "Double-click a part or label"],
  ["Flip a switch", "Click it"],
  ["Pan", "Drag empty space"],
  ["Zoom", <>Mouse wheel, or − and + at the bottom</>],
  ["Show everything", "Press Fit"],
];

const TOPICS: [string, string][] = [
  [
    "Running",
    "Press Run and click switches to turn them on and off. Wires that are on turn green. You can keep building while it runs. Speed sets how fast it steps.",
  ],
  [
    "Banks",
    "A switch bank or LED bank is a row of switches or LEDs; − and + change how many. The title shows the binary number they make, top one as bit 0.",
  ],
  [
    "Clocks",
    "A clock turns itself on and off while the circuit runs, for counters and other circuits that step in time. − and + under it change how fast.",
  ],
  [
    "7-segment displays",
    "Each input lights one segment, a to g. − and + put more digits side by side.",
  ],
  [
    "Labels",
    "Double-click a part to give it a label that moves with it, or add Text from the toolbox to put a note anywhere. Clear a note's text to remove it.",
  ],
  [
    "Your own components",
    "Select a circuit and press Make component. Its switches become the inputs and its LEDs the outputs. It then sits under My components, ready to use like any other part.",
  ],
];

const HelpDialog = ({ onClose }: Props) => {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <Backdrop onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <Dialog role="dialog" aria-modal="true" aria-labelledby="help-title">
        <Header>
          <h2 id="help-title">How it works</h2>
          <button
            type="button"
            className="btn-close"
            aria-label="Close"
            onClick={onClose}
          />
        </Header>
        <Body>
          <section>
            <h3>Controls</h3>
            <Controls>
              {CONTROLS.map(([action, how]) => (
                <React.Fragment key={action}>
                  <dt>{action}</dt>
                  <dd>{how}</dd>
                </React.Fragment>
              ))}
            </Controls>
          </section>
          <section>
            <h3>Parts and features</h3>
            {TOPICS.map(([title, text]) => (
              <Topic key={title}>
                <h4>{title}</h4>
                <p>{text}</p>
              </Topic>
            ))}
          </section>
        </Body>
      </Dialog>
    </Backdrop>
  );
};

export default HelpDialog;
