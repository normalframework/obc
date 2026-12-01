# Compiler sweep: open items

Every `*/Validation/*` model in `out/` was run twice (determinism) and compared with the Modelica Buildings
v11.0.0 Dymola reference results (`Buildings/Resources/ReferenceResults/Dymola`), 1e-3 relative, one step of timing
slack. Before the vector-connection fixes: 264 models, 140 full match, 99 partial, 19 errors.

Open, each can be picked up from the repo alone:

1. `standard/` holds 149 hand-written copies of CDL `Validation` models. `translate` copies them into `out/` and then
   skips translating the same models ("Duplicate block id"), so the CDL sweep tests those copies, not the compiler.
   Several copies are stale (MultiSum called with no inputs). Use `translate --translate-validation` to translate
   them from CXF, compare both, and replace or delete the copies.
2. G36 `AHUs/MultiZone/VAV/SetPoints/Validation/ReturnFanDirectPressure`: dpDisSet 65/101 (upstream main 78 percent).
   The old-format CXF in `cxf/` has no `conditionalExpression`, so conditional alternatives are chosen without their
   conditions (translate now warns "Several sources without a condition"). Re-export the model and its
   subsequences from v11 with modelica-json 3.x into `cxf-mj3/` (as done for SupplyFan) and recheck.
3. Missing standard blocks: CDL Logical Proof, VariablePulse; Psychrometrics DewPoint_TDryBulPhi,
   SpecificEnthalpy_TDryBulPhi, WetBulb_TDryBulPhi; Routing BooleanVectorReplicator. TimerAccumulating throws
   "TimeManager is not defined".
4. Matrix and vector blocks: MatrixGain, MatrixMax, MatrixMin, Sort, Integer/Real VectorReplicator fail on array
   dimensions (multi-dimensional parameters throw in the vectorBlock split).
5. Elementary blocks still off the reference: TrueHold (state machine with duration, current file is a latch),
   Reals.Ramp (rate limiter: `when active then reinit`, current file resets while active), PIDWithReset/PIDScale
   (reset value should be y_reset - (P + D)), CalendarTime (epoch/year), Integers Pulse/Stage/OnCounter/Change,
   MovingAverage, LimitSlewRate, Timer threshold, TimeTable, SunRiseSet, sampler offsets at 1e-2.
6. G36 MultiZone/SingleZone ReliefFan (about 28 percent), FreezeProtection, Economizer Enable/Controller, terminal
   unit Dampers/DamperValves (95-99 percent). Several close loops with a one-step delay (translate warns
   "Loop without a held-output block").