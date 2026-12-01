# OCE cross-check fixtures

Repro vectors from running OpenControlEngine (OCE) G36 fixtures through obc at fd280445, plus an OpenModelica
check. Each `.md` is one finding. Status as of the commit that added this folder:

| Finding | File | Status |
|---|---|---|
| Assert message with inner quotes emits invalid JS | assert-message-quotes.md | Fixed (string params go through JSON.stringify; test in test/vector-connections.test.cjs) |
| ActiveAirFlow drops VActMin_flow / misnames actMin.y | active_air_flow_outputs.md | Fixed (execution edges keyed per source+destination; a source wired to two outputs keeps both) |
| TrimAndRespond device-off reseed and respond step | trim_and_respond_reseed.md, trim_and_respond_trace.csv | Open, see below |
| SupplyFan ySupFan 1 s ahead of OCE | supply_fan_1s_shift.md | Open, see below |
| Cooling-only Dampers yDam 22/34 | dampers_command.md | Open, see below |

## OpenModelica ground truth for TrimAndRespond (open)

`TRReseed.mo` + `run.mos` simulate Modelica Buildings (master, MSL 4.1.0) `G36.Generic.TrimAndRespond` with the
trace's requests and device status as zero-order-held table inputs (OpenModelica 1.27.2, dassl, 1 s output).
`trim_and_respond_omc_compare.csv` has the result (post-event value at each trace time).
OpenModelica equals the OCE setpoint at all 83 trace times; obc fd280445 matches 62/83. So both disagreements in
trim_and_respond_reseed.md are obc errors, including the respond step at t=2160 s (OpenModelica 9.5, obc 9.6), where
the .md had guessed obc was right.

Brief: in OpenModelica `uniDel.y` does not take the post-event value of the T&R output at every 120 s instant
(e.g. it stays 10.0 at t=2160 although the output was 10.1 since t=2100; at t=2880, right after a short off window,
it takes the new on-value 8.8, not iniSet). obc's UnitDelay outputs the input from the previous call (`last_u`),
and the T&R loop reads it through `peek()`. Work out the exact event semantics of CDL `UnitDelay` (`when
sampleTrigger then y = pre(u)`) inside this algebraic loop (OpenModelica columns `tr.uniDel.y`, `tr.uniDel.u`,
`tr.swi2.y`), change `standard/.../CDL/Discrete/UnitDelay.js` and/or the held-output loop closing in
`src/translator.ts` to match, and add `trim_and_respond_omc_compare.csv` as a reference test (all 83 points).
Keep the existing T&R tests and the v11 Dymola T&R reference (test/reference/Generic_Validation_TrimAndRespond.txt)
green. Also recheck the third instance (`trimRespondLogic2`, device switching) of that reference, now 56/101.

## SupplyFan 1 s shift (open)

Brief: likely the integrator discretization. `standard/.../CDL/Reals/IntegratorWithReset.js` (used by PID and
PIDWithReset) adds `k*u(t)*dt` before returning y(t), so a step in the error at time t already moves the integral
at t (right-rectangle). The continuous integral, and OCE, move one step later. Change it to integrate the previous
input (y(t) = y(t-dt) + k*u(t-dt)*dt), keep the anti-windup term consistent (it uses the previous step's limited
and unlimited output), and verify on the OCE SupplyFan trace (3001 points, 1 s) and on the v11 references for
CDL Reals PID, PIDWithReset, PIDScale and G36 SetPoints SupplyFan. Note: the reference harness tolerates one step
of timing slack, which hides one-step shifts; check with zero slack too.

## Cooling-only Dampers (open)

Brief: VSet_flow matches 34/34 but yDam is 22/34 (first miss t=360 s, 0.16 vs 0.19). The v11 Dymola references
for G36 TerminalUnits */Subsequences/Validation/Dampers and DamperValves also fail (about 96-99 percent of points).
Start from the damper PID (see the integrator brief above) and the conditional/one-step-delay loop warnings printed
by `translate` for these blocks, then compare against an OpenModelica run of
`G36.TerminalUnits.CoolingOnly.Subsequences.Validation.Dampers`.