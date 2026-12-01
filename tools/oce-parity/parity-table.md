# obc vs OCE parity table

OCE pin: `21ef42ebe9298ed3d4feece13cdea99c3d934054`

| Case | Signal | obc vs ref | OCE vs ref | obc vs OCE | Reference |
|---|---|---:|---:|---:|---|
| optimal_start_heating | tOpt | 101/101 | 67/101 | 23/101 | LBNL Dymola v11 |
| optimal_start_heating | optOn | 101/101 | 99/101 | 99/101 | LBNL Dymola v11 |
| optimal_start_cooling_positive | tOpt | 101/101 | 101/101 | 101/101 | LBNL Dymola v11 |
| optimal_start_cooling_positive | optOn | 101/101 | 101/101 | 101/101 | LBNL Dymola v11 |
| optimal_start_cooling_negative | tOpt | 101/101 | 37/101 | 37/101 | LBNL Dymola v11 |
| optimal_start_cooling_negative | optOn | 101/101 | 98/101 | 98/101 | LBNL Dymola v11 |
| chilled_water_plant_reset_plaRes | yChiWatPlaRes | 97/101 | 97/101 | 101/101 | LBNL Dymola v11 |
| chilled_water_plant_reset_devRes | yChiWatPlaRes | 98/101 | 98/101 | 101/101 | LBNL Dymola v11 |
| trim_and_respond_omc_trace | setpoint | 62/83 | 83/83 | 62/83 | OpenModelica |
| time_suppression_positive_lbnl | yAftSup_coo | 101/101 | skip (No OCE replay of the LBNL validation wrapper; OCE oracle is sequence-only.) | skip (No OCE trace) | LBNL Dymola v11 |
| time_suppression_positive_lbnl | yAftSup_ala | 101/101 | skip (No OCE replay of the LBNL validation wrapper; OCE oracle is sequence-only.) | skip (No OCE trace) | LBNL Dymola v11 |
| supply_fan_lbnl | ySupFan | 101/101 | skip (OCE oracle trace is not the LBNL Validation.SupplyFan harness.) | skip (No OCE trace) | LBNL Dymola v11 |
| zone_states_golden | (skipped) | skip (PARITY_SKIP_TRANSLATE) | skip (PARITY_SKIP_TRANSLATE) | skip (PARITY_SKIP_TRANSLATE) | none |
| generic_time_suppression_golden | (skipped) | skip (PARITY_SKIP_TRANSLATE) | skip (PARITY_SKIP_TRANSLATE) | skip (PARITY_SKIP_TRANSLATE) | none |
| trim_and_respond_have_hol_golden | (skipped) | skip (PARITY_SKIP_TRANSLATE) | skip (PARITY_SKIP_TRANSLATE) | skip (PARITY_SKIP_TRANSLATE) | none |
| economizer_enable_golden | (skipped) | skip (PARITY_SKIP_TRANSLATE) | skip (PARITY_SKIP_TRANSLATE) | skip (PARITY_SKIP_TRANSLATE) | none |
| cooling_only_active_air_flow_golden | (skipped) | skip (PARITY_SKIP_TRANSLATE) | skip (PARITY_SKIP_TRANSLATE) | skip (PARITY_SKIP_TRANSLATE) | none |
| cooling_only_dampers_golden | (skipped) | skip (PARITY_SKIP_TRANSLATE) | skip (PARITY_SKIP_TRANSLATE) | skip (PARITY_SKIP_TRANSLATE) | none |
| multizone_vav_supply_fan_golden | (skipped) | skip (PARITY_SKIP_TRANSLATE) | skip (PARITY_SKIP_TRANSLATE) | skip (PARITY_SKIP_TRANSLATE) | none |