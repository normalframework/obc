# OCE vs LBNL match table (2026-12-01, America/Chicago)

Flattened monomorphic CXF was produced from modelica-json 3.x class documents
with `scripts/flatten_cxf.py`, then loaded by `oce id` (OCE 0.6.0) and ticked
with `oce-tick` against LBNL/Dymola reference results. Tolerances match the
obc fork tests: OptimalStart `tOpt` within `max(60, 0.02*|ref|)` s, `optOn`
exact; ChilledWaterPlantReset `yChiWatPlaRes` within `1e-3` or one 1 s step
(event-edge).

## Load

| Sequence | Specialization | `oce id` |
|---|---|---|
| Buildings.Controls.OBC.Utilities.OptimalStart | computeHeating=true, computeCooling=false | yes `oce:canon1:a6e77da9…` |
| OptimalStart | computeHeating=false, computeCooling=true | yes `oce:canon1:0b66ff15…` |
| OptimalStart | both true | yes `oce:canon1:46eb8f60…` |
| OptimalStart | both false | yes `oce:canon1:f7960a0b…` |
| G36.Plants.Chillers.SetPoints.ChilledWaterPlantReset | nPum=2, arrays expanded to scalars, T&R inlined, have_hol=true | yes `oce:canon1:0d2777fc…` |
| G36.Generic.TrimAndRespond | have_hol=false, official validation parameter set | yes `oce:canon1:f0b75028…` (not the same id as OCE's vendored fixture; graph is equivalent in ports) |

## LBNL tick

| Sequence | Reference | Points | Result |
|---|---|---|---|
| OptimalStart heating | Validation.OptimalStartHeating (`optStaHea`, t0=−172800 s) | 101 | **tOpt 67/101, optOn 99/101**. First miss t=−71712 s: tOpt 10800 vs 7345.85, optOn 1 vs 0 |
| OptimalStart cooling, positive start | Validation.OptimalStartCoolingPositiveStartTime (`optStaCoo`, t0=0) | 101 | **tOpt 101/101, optOn 101/101** |
| OptimalStart cooling, negative start | Validation.OptimalStartCoolingNegativeStartTime (`optStaCoo`, t0=−691200 s) | 101 | **tOpt 37/101, optOn 98/101**. First miss t=−415800 s: tOpt 10800 vs 8693.29, optOn 1 vs 0 |
| OptimalStart heating+cooling | Validation.OptimalStartHeatingCooling | — | Flattened document loads. Closed-loop plant not ported in oce-tick this round |
| OptimalStart no heat/cool | Validation.OptimalStartNoHeatingNoCooling | — | Flattened document loads. Closed-loop plant not ported in oce-tick this round |
| ChilledWaterPlantReset `plaRes` | Validation.ChilledWaterPlantReset (`uChiWatPum=[true,false]`) | 101 | **yChiWatPlaRes 101/101** |
| ChilledWaterPlantReset `devRes` | same file, plant-off pulse + request table | 101 | **yChiWatPlaRes 101/101** |

Heating and negative-start cooling use the same plant and schedule as the
obc tests. Positive-start cooling matches LBNL exactly, so the flattened
graph and OCE tick are doing the right work when the simulation starts at
t=0. The misses cluster on long negative start times (tOpt stuck at
tOptMax=10800 where Dymola has already come off the cap). Likely
candidates: `CDL.Logical.Pre` / HostTick vs Modelica event iteration,
or SampleTrigger / civil-time origin at t≪0. Worth an OCE note, not a
flatten typo — the same binary matches 101/101 from t=0.

## Seven raw modelica-json documents OCE already loads (unflattened)

These are the only 7 of 44 vendored G36 translations under
`third_party/modelica-buildings-cdl/cxf/…/G36` that `oce id` accepts today.
They were loaded and their boundary ports listed; they were **not** fully
replayed through both engines in this pass (the cloud-agent brief covers that).

| Document | `oce id` | Boundary inputs |
|---|---|---|
| ThermalZones/ZoneStates.jsonld | yes | uCoo Real, uHea Real |
| Generic/TimeSuppression.jsonld | yes | TSet Real, TZon Real |
| ThermalZones/ControlLoops.jsonld | yes | TCooSet, THeaSet, TZon Real |
| AHUs/MultiZone/VAV/SetPoints/ReliefDamper.jsonld | yes | dpBui Real, u1SupFan Boolean |
| AHUs/MultiZone/VAV/SetPoints/ReliefFan.jsonld | yes | dpBui Real, u1SupFan Boolean |
| AHUs/MultiZone/VAV/SetPoints/SupplySignals.jsonld | yes | TAirSup, TAirSupSet Real, u1SupFan Boolean |
| TerminalUnits/Reheat/Subsequences/Overrides.jsonld | yes | oveDamPos Integer, uDam Real, uHeaOff Boolean, uVal Real |

OCE already has flattened fixtures + goldens for most of these names
(`thermal_zones_zone_states`, `generic_time_suppression`,
`thermal_zones_control_loops`, `multizone_vav_relief_damper`,
`multizone_vav_relief_fan`, `multizone_vav_supply_signals`,
`reheat_overrides`). An earlier reverse cross-check of those flattened
fixtures through the obc translator is in `reports/` (zone_states,
time_suppression, and related files).
