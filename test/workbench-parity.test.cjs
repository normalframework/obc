/**
 * Workbench ↔ OBC JS parity for the 2026-12-10 Niagara qualification samples.
 *
 * Loads committed out/ elementary Add and Hysteresis (same peer as lockstep.mjs).
 * Does not install an NF app or write BACnet points — that live-hook step stays
 * pending until a local NF instance is available (see fixture nf_station_hook).
 */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const FIXTURE = path.join(__dirname, "fixtures", "workbench-parity.json");

test("workbench parity fixture matches Add samples on out/ JS", () => {
  const fixture = JSON.parse(fs.readFileSync(FIXTURE, "utf8"));
  const add = require(path.join(
    ROOT,
    "out/Buildings/Controls/OBC/CDL/Reals/Add.js"
  ))({});
  for (const sample of fixture.add.samples) {
    assert.equal(
      add({ u1: sample.u1, u2: sample.u2 }).y,
      sample.y,
      `(${sample.u1},${sample.u2})`
    );
  }
});

test("workbench parity fixture matches false-start hysteresis trajectory on out/ JS", () => {
  const fixture = JSON.parse(fs.readFileSync(FIXTURE, "utf8"));
  const { uLow, uHigh, pre_y_start, samples } = fixture.hysteresis;
  const hys = require(path.join(
    ROOT,
    "out/Buildings/Controls/OBC/CDL/Reals/Hysteresis.js"
  ))({ uLow, uHigh, pre_y_start });
  for (const sample of samples) {
    assert.equal(hys({ u: sample.u }).y, sample.y, `u=${sample.u}`);
  }
});

test("live NF station hook remains explicitly pending in the fixture", () => {
  const fixture = JSON.parse(fs.readFileSync(FIXTURE, "utf8"));
  assert.equal(fixture.nf_station_hook, "pending");
});
