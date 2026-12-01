# OCE-xcheck: Cooling-only Dampers yDam mismatches (VSet_flow matches)

OCE flattened `cooling_only_dampers.jsonld` through obc fd280445 vs OCE golden
(34 samples):
- airflow_setpoint (VSet_flow): 34 / 34 exact
- damper_command (yDam): 22 / 34, first mismatch t=360 s, expected 0.16, got 0.19
  (abs 0.03). Later misses are larger (e.g. t=660 expected 0.831 got 1.0;
  t=1380 expected 0.01 got 0).

Not diagnosed beyond the trace in reports/dampers.json. Airflow setpoint agreement
plus damper disagreement suggests a damper-loop / limiter / hold difference rather
than a bad airflow setpoint path.
