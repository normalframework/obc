# OCE-xcheck: SupplyFan ySupFan is 1 s ahead of the OCE golden

OCE flattened `multizone_vav_supply_fan.jsonld` translated through obc fd280445
(nested TrimAndRespond satisfied by copying the already-translated official
`Generic/TrimAndRespond.js` into the scratch out tree).

Replay of OCE golden `multizone_vav_supply_fan` (3001 samples, 1 s steps, 0..3000 s):
- supply_fan_status (y1SupFan): 3001 / 3001 exact
- supply_fan_speed (ySupFan): 1683 / 3001, maxAbs ≈ 0.0060
- first mismatch t=720 s: OCE 0.10975609756097561, obc 0.10991869918699188
- t=721 s OCE expected equals t=720 s obc got, and the next several mismatches
  walk the same way: obc at t is OCE at t+1 s.

720 s is also when zone pressure reset requests go from 0 to 3 (T&R sample).
This looks like a one-second PID/HostTick offset, not a large control-logic error.
Which engine matches OpenModelica on this trace was not independently checked.
