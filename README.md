# Puzzling Logic

A sandbox for building and playing with logic circuits in the browser. Try it at [logic.aurux.org](https://logic.aurux.org).

![A 4-bit counter built from D flip-flops](src/assets/examples/counter.png)

## What you can do

- **Build circuits** from switches, LEDs and AND, OR, NOT, NAND, NOR, XOR and XNOR gates. Wires route themselves around parts.
- **Run them live**: flip switches and watch signals move through the wires. You can keep building while the circuit runs, and change how fast it steps.
- **Use bigger parts**: switch banks and LED banks that show binary numbers, a clock with adjustable speed, and 7-segment displays that stack into multi-digit readouts.
- **Make your own components**: select a circuit, name its inputs and outputs, and reuse it as a single part. For example, turn a full adder into a component and chain eight of them into an 8-bit adder.
- **Label things**: attach labels to parts or drop text notes anywhere on the board.
- **Learn from examples**: latches, flip-flops, a counter, adders, a multiplexer, a 7-segment decoder, and every basic gate built from NAND alone.

Press **Help** in the sandbox for the full list of controls.

![An 8-bit adder built from full adder components](src/assets/examples/adder8.png)

## Run it locally

```sh
npm ci
npm run dev
```

Then open http://localhost:5173.

## Host it yourself

Every push to `main` publishes a Docker image that serves the built site with nginx on port 80:

```sh
docker run -p 8080:80 ghcr.io/aurux/puzzling-logic:latest
```

## History

The original version, built as a university project, is kept on the [`university-project`](https://github.com/Aurux/PuzzlingLogic/tree/university-project) branch.
