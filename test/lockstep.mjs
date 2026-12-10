#!/usr/bin/env node
/**
 * Stdin/stdout lockstep runner for the deadband cassette.
 * Reads one JSON cassette on stdin; writes { trace: { [t]: { port: value } } }.
 *
 * Also importable from node --test (see deadband-lockstep.test.cjs).
 */
import fs from "fs";
import path from "path";
import { createRequire } from "module";
import { fileURLToPath } from "url";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");

function loadHysteresis() {
  return require(path.join(ROOT, "out/Buildings/Controls/OBC/CDL/Reals/Hysteresis.js"));
}

function loadAdd() {
  return require(path.join(ROOT, "out/Buildings/Controls/OBC/CDL/Reals/Add.js"));
}

export function runCassette(cassette) {
  const uLow = cassette.uLow;
  const uHigh = cassette.uHigh;
  const k1 = cassette.add_k1 ?? 1;
  const k2 = cassette.add_k2 ?? 1;
  const hysteresis = loadHysteresis();
  const addFactory = loadAdd();

  const blocks = {};
  for (const [name, inst] of Object.entries(cassette.instances)) {
    const fn = hysteresis({
      uLow,
      uHigh,
      pre_y_start: !!inst.pre_y_start,
    });
    // Wrap to expose entering pre_y
    let pre = !!inst.pre_y_start;
    blocks[name] = (u) => {
      const preEnter = pre;
      const { y } = fn({ u });
      pre = y;
      return { y, pre_y: preEnter };
    };
  }
  const add = addFactory({ k1, k2 });

  const steps = [
    ...(cassette.steps || []),
    ...((cassette.second_cycle && cassette.second_cycle.steps) || []),
  ];
  const trace = {};
  for (const step of steps) {
    const t = step.t;
    const row = {};
    for (const name of Object.keys(cassette.instances)) {
      const { y, pre_y } = blocks[name](step.inputs.u);
      row[`${name}.y`] = y;
      row[`${name}.pre_y`] = pre_y;
    }
    row["add.y"] = add({ u1: step.inputs.u1, u2: step.inputs.u2 }).y;
    trace[String(t)] = row;
  }
  return { trace };
}

function main() {
  const raw = fs.readFileSync(0, "utf8");
  const cassette = JSON.parse(raw);
  const result = runCassette(cassette);
  process.stdout.write(JSON.stringify(result));
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) main();
