import { useLayoutEffect, useRef, useState } from "react";
import styled from "styled-components";

const BACKGROUND = "#25a07f";
const CHIP = "#434653";
const TRACE = "#b7bee4";

const Wrapper = styled.section`
  min-height: 100vh;
  /* Clears the fixed navbar. */
  padding: 64px 12px 16px;
  background: ${BACKGROUND};
  display: flex;
  align-items: center;
  justify-content: center;
`;

// The chip and the space around it the traces fan out into.
const Stage = styled.div`
  position: relative;
  padding: clamp(40px, 9vw, 120px);
  max-width: 100%;
`;

const Traces = styled.svg`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  pointer-events: none;
`;

const Body = styled.div`
  position: relative;
  max-width: 820px;
  padding: clamp(28px, 5vw, 56px) clamp(22px, 5vw, 64px);
  border-radius: 10px;
  background: ${CHIP};
  text-align: center;

  /* The pin 1 mark in the corner of a real chip. */
  &::after {
    content: "";
    position: absolute;
    left: 16px;
    bottom: 16px;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: #383a46;
  }

  @media (max-width: 600px) {
    &::after {
      display: none;
    }
  }
`;

const Title = styled.h1`
  margin: 0 0 14px;
  font-size: clamp(2.2rem, 5.5vw, 3.6rem);
  font-weight: 800;
  color: white;
`;

const Lead = styled.p`
  max-width: 32em;
  margin: 0 auto 30px;
  font-size: clamp(1.05rem, 2vw, 1.25rem);
  color: rgba(255, 255, 255, 0.88);
`;

const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 12px;

  .btn-light {
    color: #1d7f65;
    font-weight: 600;
  }
`;

const Features = styled.ul`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px 22px;
  margin: 32px 0 0;
  padding: 0;
  list-style: none;
  color: rgba(255, 255, 255, 0.8);

  li::before {
    content: "●";
    margin-right: 8px;
    color: ${TRACE};
  }
`;

interface Trace {
  pin: [number, number, number, number];
  path: string | null;
  end: { x: number; y: number; hollow: boolean } | null;
}

// A repeatable pseudo-random number in [0, 1) for a given seed, so the
// traces keep their shape when the page is resized.
const random = (seed: number) => {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};

// Pins along every edge of the chip and the traces leading out of them.
// Traces bend away from the middle of their edge, the outer ones first, so
// they fan out without crossing.
function layoutTraces(
  stageWidth: number,
  stageHeight: number,
  body: { left: number; top: number; width: number; height: number }
): Trace[] {
  const margin = Math.min(body.left, body.top);
  const scale = margin / 120;
  const pinLength = 7;
  const inset = 26;
  const spacing = scale < 0.6 ? 16 : 22;
  const right = body.left + body.width;
  const bottom = body.top + body.height;
  // Start of each edge, the direction along it and the outward direction.
  const edges = [
    { x: body.left, y: body.top, tx: 1, ty: 0, nx: 0, ny: -1, length: body.width },
    { x: right, y: body.top, tx: 0, ty: 1, nx: 1, ny: 0, length: body.height },
    { x: body.left, y: bottom, tx: 1, ty: 0, nx: 0, ny: 1, length: body.width },
    { x: body.left, y: body.top, tx: 0, ty: 1, nx: -1, ny: 0, length: body.height },
  ];

  const traces: Trace[] = [];
  edges.forEach((edge, e) => {
    const count = Math.max(2, Math.floor((edge.length - 2 * inset) / spacing) + 1);
    const step = (edge.length - 2 * inset) / (count - 1);
    const half = edge.length / 2;
    for (let i = 0; i < count; i++) {
      const s = inset + i * step;
      const t = (s - half) / half;
      const seed = e * 1000 + i;
      const px = edge.x + edge.tx * s;
      const py = edge.y + edge.ty * s;
      const x0 = px + edge.nx * pinLength;
      const y0 = py + edge.ny * pinLength;
      const trace: Trace = { pin: [px, py, x0, y0], path: null, end: null };
      traces.push(trace);

      const roll = random(seed);
      if (roll < 0.12) continue; // a pin with nothing attached
      const out = scale * (8 + (1 - Math.abs(t)) * 26);
      const side = Math.abs(t) * Math.min(scale * 55, half * 0.35);
      const tail = roll < 0.3 ? 0 : scale * (6 + random(seed + 0.5) * 30);
      const sign = Math.sign(t);
      const x1 = x0 + edge.nx * out;
      const y1 = y0 + edge.ny * out;
      const x2 = x1 + edge.nx * side + edge.tx * sign * side;
      const y2 = y1 + edge.ny * side + edge.ty * sign * side;
      const x3 = x2 + edge.nx * tail;
      const y3 = y2 + edge.ny * tail;
      const r = (n: number) => Math.round(n * 10) / 10;
      trace.path = `M${r(x0)} ${r(y0)}L${r(x1)} ${r(y1)}L${r(x2)} ${r(y2)}L${r(x3)} ${r(y3)}`;
      trace.end = { x: r(x3), y: r(y3), hollow: random(seed + 0.25) < 0.55 };
    }
  });
  // Nothing may poke outside the stage.
  return traces.filter(
    (trace) =>
      !trace.end ||
      (trace.end.x > 4 &&
        trace.end.y > 4 &&
        trace.end.x < stageWidth - 4 &&
        trace.end.y < stageHeight - 4)
  );
}

interface Props {
  onChangeContent: (page: string) => void;
}

const Home = ({ onChangeContent }: Props) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [traces, setTraces] = useState<Trace[]>([]);

  // Redraw the traces whenever the chip changes size.
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const body = bodyRef.current;
    if (!stage || !body) return;
    const update = () =>
      setTraces(
        layoutTraces(stage.clientWidth, stage.clientHeight, {
          left: body.offsetLeft,
          top: body.offsetTop,
          width: body.offsetWidth,
          height: body.offsetHeight,
        })
      );
    update();
    const observer = new ResizeObserver(update);
    observer.observe(stage);
    observer.observe(body);
    return () => observer.disconnect();
  }, []);

  const go = (page: string) => {
    window.location.hash = page;
    onChangeContent(page);
  };

  return (
    <Wrapper>
      <Stage ref={stageRef}>
        <Traces aria-hidden="true">
          {traces.map((trace, k) => (
            <g key={k}>
              <line
                x1={trace.pin[0]}
                y1={trace.pin[1]}
                x2={trace.pin[2]}
                y2={trace.pin[3]}
                stroke={TRACE}
                strokeWidth={5}
              />
              {trace.path && (
                <path d={trace.path} fill="none" stroke={TRACE} strokeWidth={1.6} />
              )}
              {trace.end &&
                (trace.end.hollow ? (
                  <circle
                    cx={trace.end.x}
                    cy={trace.end.y}
                    r={3.4}
                    fill={BACKGROUND}
                    stroke={TRACE}
                    strokeWidth={1.6}
                  />
                ) : (
                  <circle cx={trace.end.x} cy={trace.end.y} r={2.6} fill={TRACE} />
                ))}
            </g>
          ))}
        </Traces>
        <Body ref={bodyRef}>
          <Title>Puzzling Logic</Title>
          <Lead>
            Build circuits from logic gates, flip the switches and watch the
            signals flow. Learn the logic that powers every computer.
          </Lead>
          <Actions>
            <button
              type="button"
              className="btn btn-light btn-lg"
              onClick={() => go("Play")}
            >
              Start building
            </button>
            <button
              type="button"
              className="btn btn-outline-light btn-lg"
              onClick={() => go("Examples")}
            >
              Browse examples
            </button>
          </Actions>
          <Features>
            <li>Drag-and-drop gates</li>
            <li>Live signals</li>
            <li>Make your own components</li>
          </Features>
        </Body>
      </Stage>
    </Wrapper>
  );
};

export default Home;
