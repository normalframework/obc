# GAPS — engines vs neutral references

Per-sequence/block gaps: where an engine falls short of **LBNL v11 Dymola** or **OpenModelica** references, cannot load/run, or only has a cross-engine oracle. The **owner** column is which project should land the fix.

| Engine | Case | Signal | vs | Score | Root cause / notes | Owner |
|---|---|---|---|---:|---|---|
| oce | optimal_start_heating | tOpt | LBNL/OMC | 67/101 | Host tick vs Modelica event iteration. | open-control-engine |
| oce | optimal_start_heating | optOn | LBNL/OMC | 99/101 | Host tick vs Modelica event iteration. | open-control-engine |
| oce | optimal_start_cooling_negative | tOpt | LBNL/OMC | 37/101 | Host tick vs Modelica event iteration. | open-control-engine |
| oce | optimal_start_cooling_negative | optOn | LBNL/OMC | 98/101 | Host tick vs Modelica event iteration. | open-control-engine |
| obc | chilled_water_plant_reset_plaRes | yChiWatPlaRes | LBNL/OMC | 97/101 | See reports. | obc |
| oce | chilled_water_plant_reset_plaRes | yChiWatPlaRes | LBNL/OMC | 97/101 | Host tick vs Modelica event iteration. | open-control-engine |
| obc | chilled_water_plant_reset_devRes | yChiWatPlaRes | LBNL/OMC | 98/101 | See reports. | obc |
| oce | chilled_water_plant_reset_devRes | yChiWatPlaRes | LBNL/OMC | 98/101 | Host tick vs Modelica event iteration. | open-control-engine |
| obc | trim_and_respond_omc_trace | setpoint | LBNL/OMC | 62/83 | UnitDelay reseed; trim_and_respond_reseed.md | obc |
| oce | time_suppression_positive_lbnl | yAftSup_coo | LBNL | 0/101 | No OCE replay of the LBNL validation wrapper; OCE oracle is sequence-only. | open-control-engine |
| oce | time_suppression_positive_lbnl | yAftSup_ala | LBNL | 0/101 | No OCE replay of the LBNL validation wrapper; OCE oracle is sequence-only. | open-control-engine |
| oce | supply_fan_lbnl | ySupFan | LBNL | 0/101 | OCE oracle trace is not the LBNL Validation.SupplyFan harness. | open-control-engine |
| obc | zone_states_golden | (harness) | translate | 0/1 | Requires npm install at repo root (translator deps). | obc |
| obc | generic_time_suppression_golden | (harness) | translate | 0/1 | Requires npm install at repo root (translator deps). | obc |
| obc | trim_and_respond_have_hol_golden | (harness) | translate | 0/1 | Requires npm install at repo root (translator deps). | obc |
| obc | economizer_enable_golden | (harness) | translate | 0/1 | Requires npm install at repo root (translator deps). | obc |
| obc | cooling_only_active_air_flow_golden | (harness) | translate | 0/1 | Requires npm install at repo root (translator deps). | obc |
| obc | cooling_only_dampers_golden | (harness) | translate | 0/1 | Requires npm install at repo root (translator deps). | obc |
| obc | multizone_vav_supply_fan_golden | (harness) | translate | 0/1 | Requires npm install at repo root (translator deps). | obc |
| oce | cxf/modelica-buildings/Buildings/Controls/OBC/ASHRAE/G36/ThermalZones/ZoneStates.jsonld | load | flatten | 0/1 | /agent/repos/obc/tools/oce-parity/oce-tick/target/release/oce-tick io /agent/repos/obc/tools/oce-parity/work/flat/ZoneStates.jsonld: 
thread 'main' (4286) panicked at src/main.rs:562:51:
load: Validate(ValidationError { diagnostics: [Diagnostic { severity: Error, code: ParameterKindMismatch, message: "parameter `integerFalse` on block `CDL.Conversions.BooleanToInteger` must have kind Integer; got Real", subject: Some("http://example.org#Buildings.Controls.OBC.ASHRAE.G36.ThermalZones.ZoneStates.booToIntCoo") }, Diagnostic { severity: Error, code: ParameterKindMismatch, message: "parameter `integerFalse` on block `CDL.Conversions.BooleanToInteger` must have kind Integer; got Real", subject: Some("http://example.org#Buildings.Controls.OBC.ASHRAE.G36.ThermalZones.ZoneStates.booToIntDea") }, Diagnostic { severity: Error, code: ParameterKindMismatch, message: "parameter `integerFalse` on block `CDL.Conversions.BooleanToInteger` must have kind Integer; got Real", subject: Some("http://example.org#Buildings.Controls.OBC.ASHRAE.G36.ThermalZones.ZoneStates.booToIntHea") }] })
note: run with `RUST_BACKTRACE=1` environment variable to display a backtrace
 | obc |
| obc | cxf/modelica-buildings/Buildings/Controls/OBC/ASHRAE/G36/Generic/TimeSuppression.jsonld | load | flatten | 0/1 | node --experimental-strip-types /agent/repos/obc/tools/oce-parity/scripts/translate_adapted.mjs: node:internal/modules/package_json_reader:314
  throw new ERR_MODULE_NOT_FOUND(packageName, fileURLToPath(base), null);
        ^

Error [ERR_MODULE_NOT_FOUND]: Cannot find package '@dagrejs/graphlib' imported from /agent/repos/obc/src/translator.ts
    at Object.getPackageJSONURL (node:internal/modules/package_json_reader:314:9)
    at packageResolve (node:internal/modules/esm/resolve:772:81)
    at moduleResolve (node:internal/modules/esm/resolve:859:18)
    at defaultResolve (node:internal/modules/esm/resolve:989:11)
    at #cachedDefaultResolve (node:internal/modules/esm/loader:747:20)
    at ModuleLoader.resolve (node:internal/modules/esm/loader:724:38)
    at ModuleLoader.getModuleJobForImport (node:internal/modules/esm/loader:320:38)
    at ModuleJob._link (node:internal/modules/esm/module_job:182:49) {
  code: 'ERR_MODULE_NOT_FOUND'
}

Node.js v22.23.4
 | obc |
| obc | cxf/modelica-buildings/Buildings/Controls/OBC/ASHRAE/G36/ThermalZones/ControlLoops.jsonld | load | flatten | 0/1 | node --experimental-strip-types /agent/repos/obc/tools/oce-parity/scripts/translate_adapted.mjs: node:internal/modules/package_json_reader:314
  throw new ERR_MODULE_NOT_FOUND(packageName, fileURLToPath(base), null);
        ^

Error [ERR_MODULE_NOT_FOUND]: Cannot find package '@dagrejs/graphlib' imported from /agent/repos/obc/src/translator.ts
    at Object.getPackageJSONURL (node:internal/modules/package_json_reader:314:9)
    at packageResolve (node:internal/modules/esm/resolve:772:81)
    at moduleResolve (node:internal/modules/esm/resolve:859:18)
    at defaultResolve (node:internal/modules/esm/resolve:989:11)
    at #cachedDefaultResolve (node:internal/modules/esm/loader:747:20)
    at ModuleLoader.resolve (node:internal/modules/esm/loader:724:38)
    at ModuleLoader.getModuleJobForImport (node:internal/modules/esm/loader:320:38)
    at ModuleJob._link (node:internal/modules/esm/module_job:182:49) {
  code: 'ERR_MODULE_NOT_FOUND'
}

Node.js v22.23.4
 | obc |
| oce | cxf/modelica-buildings/Buildings/Controls/OBC/ASHRAE/G36/AHUs/MultiZone/VAV/SetPoints/ReliefDamper.jsonld | load | flatten | 0/1 | /agent/repos/obc/tools/oce-parity/oce-tick/target/release/oce-tick io /agent/repos/obc/tools/oce-parity/work/flat/ReliefDamper.jsonld: 
thread 'main' (4308) panicked at src/main.rs:562:51:
load: Cxf(Validation([Diagnostic { severity: Error, code: MalformedDocument, message: "composite/root-count: expected exactly one top composite root after nested classification, found zero candidate roots", subject: None }]))
note: run with `RUST_BACKTRACE=1` environment variable to display a backtrace
 | obc |
| oce | cxf/modelica-buildings/Buildings/Controls/OBC/ASHRAE/G36/AHUs/MultiZone/VAV/SetPoints/ReliefFan.jsonld | load | flatten | 0/1 | /agent/repos/obc/tools/oce-parity/oce-tick/target/release/oce-tick io /agent/repos/obc/tools/oce-parity/work/flat/ReliefFan.jsonld: 
thread 'main' (4310) panicked at src/main.rs:562:51:
load: Cxf(Validation([Diagnostic { severity: Error, code: MalformedDocument, message: "composite/root-count: expected exactly one top composite root after nested classification, found zero candidate roots", subject: None }]))
note: run with `RUST_BACKTRACE=1` environment variable to display a backtrace
 | obc |
| oce | cxf/modelica-buildings/Buildings/Controls/OBC/ASHRAE/G36/AHUs/MultiZone/VAV/SetPoints/SupplySignals.jsonld | load | flatten | 0/1 | /agent/repos/obc/tools/oce-parity/oce-tick/target/release/oce-tick io /agent/repos/obc/tools/oce-parity/work/flat/SupplySignals.jsonld: 
thread 'main' (4312) panicked at src/main.rs:562:51:
load: Cxf(Validation([Diagnostic { severity: Error, code: MalformedDocument, message: "composite/root-count: expected exactly one top composite root after nested classification, found zero candidate roots", subject: None }]))
note: run with `RUST_BACKTRACE=1` environment variable to display a backtrace
 | obc |
| oce | cxf/modelica-buildings/Buildings/Controls/OBC/ASHRAE/G36/TerminalUnits/Reheat/Subsequences/Overrides.jsonld | load | flatten | 0/1 | /agent/repos/obc/tools/oce-parity/oce-tick/target/release/oce-tick io /agent/repos/obc/tools/oce-parity/work/flat/Overrides.jsonld: 
thread 'main' (4314) panicked at src/main.rs:562:51:
load: Validate(ValidationError { diagnostics: [Diagnostic { severity: Error, code: ParameterKindMismatch, message: "parameter `k` on block `CDL.Integers.Sources.Constant` must have kind Integer; got Real", subject: Some("http://example.org#Buildings.Controls.OBC.ASHRAE.G36.TerminalUnits.Reheat.Subsequences.Overrides.conInt3") }, Diagnostic { severity: Error, code: ParameterKindMismatch, message: "parameter `k` on block `CDL.Integers.Sources.Constant` must have kind Integer; got Real", subject: Some("http://example.org#Buildings.Controls.OBC.ASHRAE.G36.TerminalUnits.Reheat.Subsequences.Overrides.conInt4") }] })
note: run with `RUST_BACKTRACE=1` environment variable to display a backtrace
 | obc |

## Static notes

- **OptimalStart (OCE, negative start / heating):** `tOpt` sticks at `tOptMax` when simulation starts far before civil-time origin; likely `CDL.Logical.Pre` / host tick vs Modelica event iteration (`MATCH-TABLE.md`). Owner: **open-control-engine**.
- **OptimalStart heating+cooling / no-heat-no-cool LBNL:** closed-loop plant not ported in `oce-tick` yet. Owner: **obc** parity harness + **open-control-engine** for tick host.
- **Seven raw modelica-json docs:** must flatten (`flatten_cxf.py`) before OCE load; obc needs `adapt_oce_cxf.py`. Owner: **obc** translator/parser on unflattened graphs.