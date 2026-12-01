# OCE-xcheck: TrimAndRespond have_hol=false vs OCE golden (83 samples, 60 s)

Fixture: OCE flattened `trim_and_respond_have_hol_false.jsonld`, translated through obc
(fd280445) after the S231:Block / hasInstance adapter. Assert-message strings were
escaped in a scratch copy of the generated JS only, so the model could run.

Full compare: `trim_and_respond_trace.csv` (time, requests, device, oce_setpoint, obc_setpoint).
Parameters: iniSet=10, minSet=0, maxSet=20, delTim=600, samplePeriod=120, numIgnReq=2,
triAmo=0.1, resAmo=-0.2, maxRes=-0.6, have_hol=false.

## 62 / 83 samples match. Two separate disagreements.

### 1. Respond steps: trim+respond vs respond-only (OCE note; obc matches the .mo graph)

The vendored TrimAndRespond.mo graph does `add2 = triAmo + clamped_respond` and feeds that
to `netRes.u1` when `and2` (delay elapsed AND requests > numIgnReq). G36 §5.1.14.3 prose
says the same: every samplePeriod trim by triAmo, and *also* respond if requests exceed
numIgnReq. The OCE fixture wiring is the same (`triAmoCon.y -> add2.u1`, `swi3.y -> add2.u2`).

At t=2160 s (5 requests, delay elapsed, previous setpoint 10.1 at 2100 s, which both engines
agreed on):
- graph / prose / obc: 10.1 + 0.1 + (5-2)*(-0.2) = 10.1 + 0.1 - 0.6 = 9.6
- OCE golden and OCE engine: 9.5 (respond only, no trim)

From 2160 through 2760 s obc stays 0.1 above the OCE golden, then both go to iniSet=10
while the device is off.

OCE's own test `g36_trim_and_respond_outputs_match_determinism_golden` matches the 9.5
golden. The flattened fixture graph says 9.6. This looks like an OCE execution/golden
error vs the .mo graph, not an obc error. Do not open an OCE issue unless Ben wants to.

### 2. Device-off UnitDelay reseed (obc disagrees with the .mo graph / issue #354)

The .mo documentation says the setpoint is iniSet while the device is off. The graph only
reseeds `uniDel` through a sampled UnitDelay (`swi2` feeds iniSet while off; the sample is
taken only at a `samplePeriod` instant). OCE issue #354 and tests
`short_trip_without_a_sample_instant_resumes_from_the_stale_value` /
`trip_holding_a_sample_instant_resumes_from_ini_set` pin that.

- Short off window 2820–2879 s (strictly between the 2760 and 2880 instants): no sample
  inside the off window, so the UnitDelay should keep the stale pre-trip value.
  After the re-armed delay, t=3600 s: OCE = 8.9 (stale 8.8 + trim), obc = 10.1 (reseeded
  iniSet + trim). obc reseeds when the graph says it should not.
- Boundary off window 3960–4019 s (holds the 3960 s instant): should reseed.
  After the re-armed delay, t=4740 s: OCE = 10.1 (reseeded), obc = 9.2 (did not reseed;
  continues from the earlier stale path). obc does not reseed when the graph says it should.

The two windows are inverted on the obc side, consistent with UnitDelay / sampler /
device-off sampling being off by a sample instant (or a HostTick vs sample-time issue).

OCE's behavior on these two windows matches its #354 reseed tests and the .mo graph.
