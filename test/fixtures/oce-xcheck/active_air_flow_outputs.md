# OCE-xcheck: ActiveAirFlow drops VActMin_flow and mis-names actMin.y

Translated JS (`out/g36/source/cooling_only_active_air_flow.js`) ends with:

```
const actMin = actMinFn({ u1: booToRea.y, u2: VOccMin_flow });
return { VActCooMax_flow: actCooMax.y, VActHeaMax_flow: actMin.y };
```

The fixture root has three outputs: VActCooMax_flow, VActMin_flow, VActHeaMax_flow.
`actMin.y` is emitted as `VActHeaMax_flow`; `VActMin_flow` is omitted.

On the OCE golden used here, `active_heating_maximum_airflow` equals
`active_minimum_airflow` on every row, so a numeric compare of the misnamed port
against the heating-max column still goes 14/14. The omitted minimum port could
not be compared. The wiring/name bug is still real.
