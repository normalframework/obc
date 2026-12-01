# Draft notes for a possible Open Control Engine contribution

Draft only. Do not open issues or PRs or contact anyone.

## 1. Flattened fixtures + LBNL vectors worth upstreaming

These documents were produced from modelica-json 3.x translations of
Buildings OBC, in OCE's monomorphic S231/base inline form, and `oce id`
on 0.6.0 accepts them.

- OptimalStart, four specializations (heating only, cooling only, both,
  neither). Cooling with a non-negative start time ticks the LBNL
  Validation.OptimalStartCoolingPositiveStartTime trace at 101/101 for
  both `tOpt` and `optOn` (same plant and tolerances as the well-known
  Dymola comparison). Heating and negative-start cooling load but
  diverge — see (3).
- ChilledWaterPlantReset, with `nPum=2` array connectors expanded to
  scalar `uChiWatPum_1` / `uChiWatPum_2` and `Logical.MultiAnd` rewritten
  to named `u1,u2` (Rule 7). The Validation.ChilledWaterPlantReset
  `plaRes` and `devRes` traces both match 101/101 on `yChiWatPlaRes`.
- TrimAndRespond have_hol=false, parameterized like OCE's own fixture
  (iniSet=10, samplePeriod=120, …). Loads. Content id differs from the
  vendored fixture because of root IRI and a few remaining encoding
  differences (see message-string quoting, optional parameter nodes).

A clean upstream PR would be: fixtures under `crates/oce-cxf/tests/fixtures/`,
goldens under `tools/golden-gen/goldens/`, plus a short provenance note
that the source is the Buildings library validation models (cite version).

## 2. TrimAndRespond 9.5 vs 9.6 golden

Earlier reverse cross-check: on OCE's own
`trim_and_respond_have_hol_false` fixture, in a trim+respond window the
OCE golden `setpoint` sits at 9.5 (respond-only) while the `.mo` graph
and the obc-translated execution go to 9.6 (trim+respond). Worth
re-generating that golden against the fixture's own graph, or
documenting the divergence in the provenance file. Do not treat this
as an obc bug.

## 3. Negative start time on OptimalStart

Same flattened cooling sequence is 101/101 against LBNL when t0=0, and
37/101 `tOpt` (98/101 `optOn`) when t0=−691200 s. Heating (t0=−172800 s)
is 67/101 `tOpt`, 99/101 `optOn`. First misses show `tOpt` still at
tOptMax (10800 s) after Dymola has already come off the cap. Suggested
investigation: `CDL.Logical.Pre` under HostTick vs Modelica event
iteration, and SampleTrigger / discrete sample origin with t≪0.

## 4. Loader gaps (the #369 family)

Most raw modelica-json G36 class documents still do not load (37 of 44
in the vendored tree). The failures that blocked us, and that a
flattener had to work around, are worth keeping in the loader-gap
writeup:

- Cross-document class libraries (composites not inlined).
- Array connectors / array instances (Rule 7) — e.g. `not1[nPum]`,
  `uChiWatPum[nPum]`, `MultiAnd.u[nin]`.
- Inactive conditional *blocks* that remain wired (inactive-conditional-node).
  Official T&R fixtures keep inactive `truHol`/`uHol` but **drop their
  wires**. Leaving the wires is rejected.
- Width ports left as a single array `u` instead of `u1..unin`.
- Symbolic parameter names that are inlined-class constants
  (`tReaMin`, `temSloDef`) not present at the sequence root.
- `ex:CDL.Reals.Sources.Constant` (missing Buildings prefix) and
  conversion port families (`IntegerToReal.u` must be Integer).
- Assert `message` values must be quoted string literals typed
  `S231:String`, or they are parsed as expressions.
- Dangling `isConnectedTo` targets after specializing conditionals.

A flattener that performs those steps (in this folder's
`flatten_cxf.py`) is one path; teaching the loader to do some of them
is another. Either way, OptimalStart and ChilledWaterPlantReset are
useful new coverage.

## 5. Suggested PR shape (when someone is ready)

One PR for fixtures + LBNL-derived goldens + provenance (including the
T&R 9.5/9.6 note). A second, later PR or issue for negative-start
OptimalStart semantics, if the investigation confirms an engine
difference rather than a fixture typo. Keep discussion on the graph
and the traces; no need to mention downstream projects.
