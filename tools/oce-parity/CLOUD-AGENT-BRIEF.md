# Cloud-agent brief: obc vs OCE parity suite

Do this work from the repo alone. Do not open issues or PRs against
Open Control Engine, and do not modify `src/` of the obc translator
(that tree is being fixed on another branch). Add only under
`tools/oce-parity/` (or extend what is already here).

## Goal

A reusable parity check, in the spirit of an independent-engine
cross-check: one fixture list, an adapter/flatten step, a replay
through **both** engines, step-by-step diffs with documented
tolerances, and a plain pass/fail table in Markdown and JSON. Suitable
to become a CI job on this fork later.

## What is already in this folder

- `scripts/flatten_cxf.py` — modelica-json CXF → monomorphic S231/base
  inline form that `oce` 0.6.x will load. Handles composite inlining,
  conditional specialization, array expansion (Rule 7), MultiAnd width
  ports (`u` → `u1..unin`), parameter hoist, dangling-connection cleanup.
  Use `--lib` for the CXF library root, `--param name=value`,
  `--drop-inactive`, `--root-id`.
- `scripts/oce_catalog_ports.json` — port kinds dumped from `oce catalog`.
- `scripts/adapt_oce_cxf.py` — OCE flattened CXF → the shape the obc
  parser expects (`S231:Block` root, synthesized `hasInstance`).
- `scripts/translate_adapted.mjs` and `scripts/replay_obc.cjs` — drive
  the obc translator and compare against an OCE golden CSV.
- `oce-tick/` — small Rust host (`oce-api`) that loads a flattened
  document and replays LBNL closed-loop (OptimalStart) or pulse/table
  (ChilledWaterPlantReset) vectors. Pin Rust 1.97.1 (`rust-toolchain.toml`). Build: `cargo build --release`. The `oce-api` path in `oce-tick/Cargo.toml` assumes an Open Control Engine checkout cloned as a sibling of this repository; edit the path if your layout differs.
- `fixtures/` — flattened documents that already `oce id` cleanly
  (OptimalStart four specializations, ChilledWaterPlantReset, T&R
  have_hol=false).
- `reports/` and `MATCH-TABLE.md` — results from the first LBNL ticks
  and an earlier reverse cross-check of OCE's own G36 fixtures through obc.

## What to build

1. **Fixture list** (`fixtures.yaml` or JSON): each entry names
   - source CXF (OCE flattened fixture, or a flatten_cxf.py product, or
     one of the 7 raw modelica-json documents OCE can load),
   - engine A (oce-tick or `oce verify`),
   - engine B (obc translate + replay_obc.cjs),
   - input map, output map, time grid, tolerances,
   - optional LBNL reference or OCE golden CSV.
2. **Harness** that, for every fixture: flatten/adapt as needed, load
   both engines, step the same inputs, write a per-tick diff and a
   roll-up JSON + Markdown table (pass if every compared signal is
   within tolerance, or within one event-edge step where documented).
3. **The 7 raw loadable modelica-json documents** (see MATCH-TABLE.md)
   ticked through both engines against OCE goldens and/or LBNL
   validation traces. Watch for host-frame vs Modelica event-iteration
   on `CDL.Logical.Pre` (already noted on SupplyFan / negative-start
   OptimalStart).
4. **CI sketch only** (draft a workflow file under this folder or
   `.github/workflows/oce-parity.yml` as a proposal): install Node and
   the pinned Rust, build oce or use a cached `oce` + `oce-tick`, run
   the harness, publish the Markdown table. Do not enable it as a
   required check without a human review. Generic wording, no site names.
5. Fill the two OptimalStart LBNL cases whose plants were not ported
   (HeatingCooling and NoHeatingNoCooling) and investigate the
   negative-start-time tOpt misses (67/101 and 37/101) vs the perfect
   101/101 positive-start cooling result.

## Rules

- Do not change `src/` of the translator; other work is landing there.
- Do not push to, issue, or PR the Open Control Engine repo.
- Keep names generic (G36, OptimalStart, TrimAndRespond, no facility names).
- Treat OCE mismatches as notes or draft contribution text, not outreach.
