//! Tick an OCE-loaded CXF sequence, optionally against an LBNL Dymola reference.
use oce_api::{Engine, Value};
use serde_json::{json, Value as Json};
use std::collections::BTreeMap;
use std::env;
use std::fs;
use std::process::ExitCode;

fn short(path: &str) -> String {
    path.rsplit(['.', '#', '/']).next().unwrap_or(path).to_string()
}

fn as_f64(v: &Value) -> f64 {
    match v {
        Value::Real(x) => *x,
        Value::Integer(x) => *x as f64,
        Value::Boolean(x) => {
            if *x {
                1.0
            } else {
                0.0
            }
        }
        _ => f64::NAN,
    }
}

fn parse_lbnl(path: &str) -> BTreeMap<String, Vec<f64>> {
    let mut out = BTreeMap::new();
    for line in fs::read_to_string(path).expect("ref").lines() {
        let Some((name, rest)) = line.split_once("=[") else {
            continue;
        };
        let Some(body) = rest.strip_suffix(']') else {
            continue;
        };
        if !name
            .chars()
            .next()
            .map(|c| c.is_ascii_alphabetic() || c == '_')
            .unwrap_or(false)
        {
            continue;
        }
        let vals: Vec<f64> = body
            .split(',')
            .filter(|s| !s.trim().is_empty())
            .map(|s| s.trim().parse::<f64>().expect("num"))
            .collect();
        out.insert(name.to_string(), vals);
    }
    out
}

fn resolve_key(engine: &Engine, name: &str, outputs: bool) -> String {
    if outputs {
        // probe via a dry definition list is only for inputs; outputs come from a frame
        return name.to_string();
    }
    let defs = engine.input_definitions().expect("defs");
    if defs.iter().any(|d| d.path == name) {
        return name.to_string();
    }
    if let Some(d) = defs.iter().find(|d| short(&d.path) == name) {
        return d.path.clone();
    }
    name.to_string()
}

fn output_map(frame: &oce_api::CompletedFrame) -> BTreeMap<String, f64> {
    let mut m = BTreeMap::new();
    for (k, v) in frame.outputs() {
        m.insert(k.clone(), as_f64(v));
        m.insert(short(k), as_f64(v));
    }
    m
}

fn schedule(t: f64) -> (bool, f64) {
    let s = ((t % 86400.0) + 86400.0) % 86400.0;
    let occupied = s >= 7.0 * 3600.0 && s < 19.0 * 3600.0;
    let t_nex = if s < 7.0 * 3600.0 {
        7.0 * 3600.0 - s
    } else {
        7.0 * 3600.0 + 86400.0 - s
    };
    (occupied, t_nex)
}

struct OsCfg {
    t_roo0: f64,
    k: f64,
    ua: f64,
    q: f64,
    ti: f64,
    sign: f64,
    t_set_hea: f64,
    t_set_coo: f64,
    t_out: fn(f64) -> f64,
    setpoint: fn(bool, bool) -> f64,
}

fn tick_os(cxf: &str, ref_path: &str, prefix: &str, cfg: OsCfg) -> Json {
    let bytes = fs::read(cxf).expect("cxf");
    let mut engine = Engine::new();
    engine.load_cxf(&bytes).expect("load");
    let defs = engine.input_definitions().expect("defs");
    let key = |n: &str| {
        defs.iter()
            .find(|d| short(&d.path) == n)
            .map(|d| d.path.clone())
            .unwrap_or_else(|| n.to_string())
    };
    let k_tzon = key("TZon");
    let k_tnex = key("tNexOcc");
    let k_hea = defs
        .iter()
        .find(|d| short(&d.path) == "TSetZonHea")
        .map(|d| d.path.clone());
    let k_coo = defs
        .iter()
        .find(|d| short(&d.path) == "TSetZonCoo")
        .map(|d| d.path.clone());

    let r = parse_lbnl(ref_path);
    let t0 = r["time"][0];
    let t1 = *r["time"].last().unwrap();
    let t_opt_ref = &r[&format!("{prefix}.tOpt")];
    let opt_on_ref = &r[&format!("{prefix}.optOn")];
    let n = t_opt_ref.len();
    let grid: Vec<f64> = (0..n)
        .map(|i| t0 + (t1 - t0) * (i as f64) / ((n - 1) as f64))
        .collect();

    let mut t_roo = cfg.t_roo0;
    let mut i_term = 0.0;
    let mut gi = 0usize;
    let mut rows: Vec<(f64, f64, f64)> = Vec::new(); // t, tOpt, optOn
    let mut t = t0;
    while t <= t1 + 1e-6 {
        let (occupied, t_nex) = schedule(t);
        let mut inputs = vec![
            (k_tnex.as_str(), Value::Real(t_nex)),
            (k_tzon.as_str(), Value::Real(t_roo)),
        ];
        if let Some(ref k) = k_hea {
            inputs.push((k.as_str(), Value::Real(cfg.t_set_hea)));
        }
        if let Some(ref k) = k_coo {
            inputs.push((k.as_str(), Value::Real(cfg.t_set_coo)));
        }
        let plan = engine
            .prepare_frame(t, &inputs)
            .unwrap_or_else(|e| panic!("prepare t={t}: {e:?}"));
        let done = engine
            .execute_frame(plan)
            .unwrap_or_else(|e| panic!("exec t={t}: {e:?}"));
        let out = output_map(&done);
        let t_opt = *out.get("tOpt").expect("tOpt");
        let opt_on = *out.get("optOn").expect("optOn") != 0.0;
        while gi < n && grid[gi] <= t + 1e-6 {
            rows.push((grid[gi], t_opt, if opt_on { 1.0 } else { 0.0 }));
            gi += 1;
        }
        let sp = (cfg.setpoint)(occupied, opt_on);
        let t_out = (cfg.t_out)(t);
        for _ in 0..20 {
            let e = cfg.sign * (sp - t_roo);
            let y_un = e + i_term / cfg.ti;
            let y = y_un.clamp(0.0, 1.0);
            i_term += 0.05 * (e + (y - y_un) / 0.9);
            t_roo += cfg.k * 0.05 * (cfg.ua * (t_out - t_roo) + cfg.q * y);
        }
        t += 1.0;
    }

    let mut t_opt_ok = 0usize;
    let mut opt_on_ok = 0usize;
    let mut first_topt = Json::Null;
    let mut first_opt_on = Json::Null;
    for (i, (_tg, got_topt, got_on)) in rows.iter().enumerate() {
        let exp_t = t_opt_ref[i];
        let exp_on = opt_on_ref[i];
        let tol = (60.0_f64).max(0.02 * exp_t.abs());
        if (got_topt - exp_t).abs() <= tol {
            t_opt_ok += 1;
        } else if first_topt.is_null() {
            first_topt = json!({"i": i, "t": _tg, "got": got_topt, "exp": exp_t, "tol": tol});
        }
        if (*got_on - exp_on).abs() < 0.5 {
            opt_on_ok += 1;
        } else if first_opt_on.is_null() {
            first_opt_on = json!({"i": i, "t": _tg, "got": got_on, "exp": exp_on});
        }
    }
    json!({
        "sequence": cxf,
        "reference": ref_path,
        "N": n,
        "tOpt": {"matched": t_opt_ok, "points": n, "first_mismatch": first_topt},
        "optOn": {"matched": opt_on_ok, "points": n, "first_mismatch": first_opt_on},
        "ok": t_opt_ok == n && opt_on_ok == n
    })
}

fn pulse(width: f64, period: f64, shift: f64, t: f64) -> bool {
    let t0 = ((shift % period) + period) % period;
    let s = (((t - t0) % period) + period) % period;
    s < width * period
}

fn requests(t: f64) -> i64 {
    const TABLE: [i64; 12] = [0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1];
    let s = ((t % 1800.0) + 1800.0) % 1800.0;
    TABLE[(s / 150.0).floor() as usize]
}

fn tick_chw(cxf: &str, ref_path: &str, which: &str) -> Json {
    let bytes = fs::read(cxf).expect("cxf");
    let mut engine = Engine::new();
    engine.load_cxf(&bytes).expect("load");
    let defs = engine.input_definitions().expect("defs");
    let key = |n: &str| {
        defs.iter()
            .find(|d| short(&d.path) == n)
            .map(|d| d.path.clone())
            .unwrap_or_else(|| n.to_string())
    };
    let k1 = key("uChiWatPum_1");
    let k2 = key("uChiWatPum_2");
    let k_req = key("TChiWatSupResReq");
    let k_cha = key("chaPro");
    let r = parse_lbnl(ref_path);
    let col = if which == "plaRes" {
        "plaRes.yChiWatPlaRes"
    } else {
        "devRes.yChiWatPlaRes"
    };
    let yref = &r[col];
    let n = yref.len();
    let t1 = 9000.0;
    let grid: Vec<f64> = (0..n)
        .map(|i| t1 * (i as f64) / ((n - 1) as f64))
        .collect();
    let mut gi = 0usize;
    let mut rows: Vec<(f64, f64, Option<f64>)> = Vec::new();
    let mut prev: Option<f64> = None;
    for t in 0..=9000 {
        let tf = t as f64;
        let off = pulse(0.3, 9500.0, -2000.0, tf);
        let (p1, p2, req, cha) = if which == "plaRes" {
            (true, false, requests(tf), pulse(0.5, 3600.0, 0.0, tf))
        } else {
            let on = !off;
            (
                on,
                on,
                if off { 0 } else { requests(tf) },
                if on {
                    pulse(0.4, 4800.0, 0.0, tf)
                } else {
                    false
                },
            )
        };
        let inputs = [
            (k1.as_str(), Value::Boolean(p1)),
            (k2.as_str(), Value::Boolean(p2)),
            (k_req.as_str(), Value::Integer(req)),
            (k_cha.as_str(), Value::Boolean(cha)),
        ];
        let plan = engine
            .prepare_frame(tf, &inputs)
            .unwrap_or_else(|e| panic!("prepare t={tf}: {e:?}"));
        let done = engine
            .execute_frame(plan)
            .unwrap_or_else(|e| panic!("exec t={tf}: {e:?}"));
        let y = *output_map(&done)
            .get("yChiWatPlaRes")
            .expect("yChiWatPlaRes");
        while gi < n && grid[gi] <= tf {
            rows.push((grid[gi], y, prev));
            gi += 1;
        }
        prev = Some(y);
    }
    let near = |a: f64, b: f64| (a - b).abs() < 1e-3;
    let mut ok_n = 0usize;
    let mut first = Json::Null;
    for (i, (tg, y, before)) in rows.iter().enumerate() {
        let exp = yref[i];
        let ok = near(*y, exp) || before.map(|b| near(b, exp)).unwrap_or(false);
        if ok {
            ok_n += 1;
        } else if first.is_null() {
            first = json!({"i": i, "t": tg, "got": y, "exp": exp, "before": before});
        }
    }
    json!({
        "sequence": cxf,
        "reference": ref_path,
        "instance": which,
        "N": n,
        "yChiWatPlaRes": {"matched": ok_n, "points": n, "first_mismatch": first},
        "ok": ok_n == n
    })
}

fn parse_combi(path: &str) -> (Vec<String>, Vec<Vec<f64>>) {
    let mut columns: Option<Vec<String>> = None;
    let mut rows = Vec::new();
    for line in fs::read_to_string(path).expect("csv").lines() {
        if let Some(rest) = line.strip_prefix("# columns:") {
            columns = Some(rest.trim().split_whitespace().map(String::from).collect());
            continue;
        }
        if line.is_empty() || line.starts_with('#') || line.starts_with("double ") {
            continue;
        }
        let vals: Vec<f64> = line
            .split_whitespace()
            .filter_map(|s| s.parse().ok())
            .collect();
        if vals.len() >= 2 {
            rows.push(vals);
        }
    }
    let cols = columns.expect("combi columns");
    (cols, rows)
}

fn port_key(engine: &Engine, port: &str) -> String {
    let defs = engine.input_definitions().expect("defs");
    if defs.iter().any(|d| d.path == port || short(&d.path) == port) {
        return resolve_key(engine, port, false);
    }
    port.to_string()
}

fn push_value(kind: &str, v: f64) -> Value {
    match kind {
        "boolean" => Value::Boolean(v != 0.0),
        "integer" => Value::Integer(v as i64),
        _ => Value::Real(v),
    }
}

fn tick_replay_trace(cxf: &str, csv: &str, spec_path: &str) -> Json {
    let spec: Json = serde_json::from_str(&fs::read_to_string(spec_path).expect("spec")).unwrap();
    let inputs = spec["inputs"].as_object().expect("inputs");
    let outputs = spec["outputs"].as_object().expect("outputs");
    let bytes = fs::read(cxf).expect("cxf");
    let mut engine = Engine::new();
    engine.load_cxf(&bytes).expect("load");
    let (columns, rows) = parse_combi(csv);
    let col_idx: BTreeMap<String, usize> = columns
        .iter()
        .enumerate()
        .map(|(i, c)| (c.clone(), i))
        .collect();
    let mut out_cols = vec!["time".to_string()];
    for k in outputs.keys() {
        out_cols.push(k.clone());
    }
    let mut trace_rows: Vec<Vec<f64>> = Vec::new();
    for row in &rows {
        let t = row[0];
        let mut keys: Vec<String> = Vec::new();
        let mut vals: Vec<Value> = Vec::new();
        for (col, meta) in inputs {
            let port = meta["port"].as_str().unwrap();
            let kind = meta["type"].as_str().unwrap_or("real");
            let v = row[*col_idx.get(col).expect(col)];
            keys.push(port_key(&engine, port));
            vals.push(push_value(kind, v));
        }
        let frame_inputs: Vec<(&str, Value)> = keys.iter().zip(vals.iter()).map(|(k, v)| (k.as_str(), v.clone())).collect();
        let plan = engine
            .prepare_frame(t, &frame_inputs)
            .unwrap_or_else(|e| panic!("prepare t={t}: {e:?}"));
        let done = engine
            .execute_frame(plan)
            .unwrap_or_else(|e| panic!("exec t={t}: {e:?}"));
        let omap = output_map(&done);
        let mut out_row = vec![t];
        for (_, meta) in outputs {
            let port = meta["port"].as_str().unwrap();
            let v = omap.get(port).copied().or_else(|| {
                omap.iter()
                    .find(|(k, _)| short(k) == port)
                    .map(|(_, v)| *v)
            });
            out_row.push(v.unwrap_or(f64::NAN));
        }
        trace_rows.push(out_row);
    }
    json!({
        "engine": "oce",
        "cxf": cxf,
        "golden": csv,
        "columns": out_cols,
        "n": trace_rows.len(),
        "rows": trace_rows
    })
}

fn os_trace_json(cxf: &str, ref_path: &str, prefix: &str, cfg: OsCfg) -> Json {
    let bytes = fs::read(cxf).expect("cxf");
    let mut engine = Engine::new();
    engine.load_cxf(&bytes).expect("load");
    let defs = engine.input_definitions().expect("defs");
    let key = |n: &str| {
        defs.iter()
            .find(|d| short(&d.path) == n)
            .map(|d| d.path.clone())
            .unwrap_or_else(|| n.to_string())
    };
    let k_tzon = key("TZon");
    let k_tnex = key("tNexOcc");
    let k_hea = defs
        .iter()
        .find(|d| short(&d.path) == "TSetZonHea")
        .map(|d| d.path.clone());
    let k_coo = defs
        .iter()
        .find(|d| short(&d.path) == "TSetZonCoo")
        .map(|d| d.path.clone());
    let r = parse_lbnl(ref_path);
    let t0 = r["time"][0];
    let t1 = *r["time"].last().unwrap();
    let n = r[&format!("{prefix}.tOpt")].len();
    let grid: Vec<f64> = (0..n)
        .map(|i| t0 + (t1 - t0) * (i as f64) / ((n - 1) as f64))
        .collect();
    let mut t_roo = cfg.t_roo0;
    let mut i_term = 0.0;
    let mut gi = 0usize;
    let mut rows: Vec<Vec<f64>> = Vec::new();
    let mut t = t0;
    while t <= t1 + 1e-6 {
        let (occupied, t_nex) = schedule(t);
        let mut inputs = vec![
            (k_tnex.as_str(), Value::Real(t_nex)),
            (k_tzon.as_str(), Value::Real(t_roo)),
        ];
        if let Some(ref k) = k_hea {
            inputs.push((k.as_str(), Value::Real(cfg.t_set_hea)));
        }
        if let Some(ref k) = k_coo {
            inputs.push((k.as_str(), Value::Real(cfg.t_set_coo)));
        }
        let plan = engine
            .prepare_frame(t, &inputs)
            .unwrap_or_else(|e| panic!("prepare t={t}: {e:?}"));
        let done = engine
            .execute_frame(plan)
            .unwrap_or_else(|e| panic!("exec t={t}: {e:?}"));
        let out = output_map(&done);
        let t_opt = *out.get("tOpt").expect("tOpt");
        let opt_on = *out.get("optOn").expect("optOn") != 0.0;
        while gi < n && grid[gi] <= t + 1e-6 {
            rows.push(vec![grid[gi], t_opt, if opt_on { 1.0 } else { 0.0 }]);
            gi += 1;
        }
        let sp = (cfg.setpoint)(occupied, opt_on);
        let t_out = (cfg.t_out)(t);
        for _ in 0..20 {
            let e = cfg.sign * (sp - t_roo);
            let y_un = e + i_term / cfg.ti;
            let y = y_un.clamp(0.0, 1.0);
            i_term += 0.05 * (e + (y - y_un) / 0.9);
            t_roo += cfg.k * 0.05 * (cfg.ua * (t_out - t_roo) + cfg.q * y);
        }
        t += 1.0;
    }
    json!({
        "engine": "oce",
        "columns": ["time", "tOpt", "optOn"],
        "n": rows.len(),
        "rows": rows
    })
}

fn chw_trace_json(cxf: &str, ref_path: &str, which: &str) -> Json {
    let bytes = fs::read(cxf).expect("cxf");
    let mut engine = Engine::new();
    engine.load_cxf(&bytes).expect("load");
    let defs = engine.input_definitions().expect("defs");
    let key = |n: &str| {
        defs.iter()
            .find(|d| short(&d.path) == n)
            .map(|d| d.path.clone())
            .unwrap_or_else(|| n.to_string())
    };
    let k1 = key("uChiWatPum_1");
    let k2 = key("uChiWatPum_2");
    let k_req = key("TChiWatSupResReq");
    let k_cha = key("chaPro");
    let r = parse_lbnl(ref_path);
    let col = if which == "plaRes" {
        "plaRes.yChiWatPlaRes"
    } else {
        "devRes.yChiWatPlaRes"
    };
    let yref = &r[col];
    let n = yref.len();
    let t1 = 9000.0;
    let grid: Vec<f64> = (0..n)
        .map(|i| t1 * (i as f64) / ((n - 1) as f64))
        .collect();
    let mut gi = 0usize;
    let mut rows: Vec<Vec<f64>> = Vec::new();
    for t in 0..=9000 {
        let tf = t as f64;
        let off = pulse(0.3, 9500.0, -2000.0, tf);
        let (p1, p2, req, cha) = if which == "plaRes" {
            (true, false, requests(tf), pulse(0.5, 3600.0, 0.0, tf))
        } else {
            let on = !off;
            (
                on,
                on,
                if off { 0 } else { requests(tf) },
                if on {
                    pulse(0.4, 4800.0, 0.0, tf)
                } else {
                    false
                },
            )
        };
        let inputs = [
            (k1.as_str(), Value::Boolean(p1)),
            (k2.as_str(), Value::Boolean(p2)),
            (k_req.as_str(), Value::Integer(req)),
            (k_cha.as_str(), Value::Boolean(cha)),
        ];
        let plan = engine
            .prepare_frame(tf, &inputs)
            .unwrap_or_else(|e| panic!("prepare t={tf}: {e:?}"));
        let done = engine
            .execute_frame(plan)
            .unwrap_or_else(|e| panic!("exec t={tf}: {e:?}"));
        let y = *output_map(&done)
            .get("yChiWatPlaRes")
            .expect("yChiWatPlaRes");
        while gi < n && grid[gi] <= tf {
            rows.push(vec![grid[gi], y]);
            gi += 1;
        }
    }
    json!({
        "engine": "oce",
        "columns": ["time", "yChiWatPlaRes"],
        "n": rows.len(),
        "rows": rows
    })
}

fn io_report(cxf: &str) -> Json {
    let bytes = fs::read(cxf).expect("cxf");
    let mut engine = Engine::new();
    let (_rep, _loaded) = engine.load_cxf(&bytes).expect("load");
    let inputs: Vec<_> = engine
        .input_definitions()
        .expect("defs")
        .into_iter()
        .map(|d| json!({"path": d.path, "short": short(&d.path), "type": format!("{:?}", d.value_type)}))
        .collect();
    json!({"sequence": cxf, "inputs": inputs})
}

fn main() -> ExitCode {
    let args: Vec<String> = env::args().collect();
    if args.len() < 3 {
        eprintln!(
            "usage: oce-tick io <cxf>\n       oce-tick replay <cxf> <combi.csv> <spec.json>\n       oce-tick os-heat|os-cool|os-cool-neg|os-heatcool|os-none <cxf> <lbnl>\n       oce-tick os-*-trace … (same args; JSON trace stdout)\n       oce-tick chw-plaRes|chw-devRes|chw-*-trace <cxf> <lbnl>"
        );
        return ExitCode::from(2);
    }
    let report = match args[1].as_str() {
        "io" => io_report(&args[2]),
        "replay" => tick_replay_trace(&args[2], &args[3], &args[4]),
        "os-heat-trace" => os_trace_json(
            &args[2],
            &args[3],
            "optStaHea",
            OsCfg {
                t_roo0: 294.15,
                k: 0.000005,
                ua: 10.0,
                q: 500.0,
                ti: 1.5,
                sign: 1.0,
                t_set_hea: 294.15,
                t_set_coo: 297.15,
                t_out: |t| 283.15 + 10.0 * ((2.0 * std::f64::consts::PI * (t + 172800.0)) / 86400.0 + std::f64::consts::PI).sin(),
                setpoint: |occ, on| (if occ { 294.15 } else { 288.15 }) + (if on { 6.0 } else { 0.0 }),
            },
        ),
        "os-cool-pos-trace" => os_trace_json(
            &args[2],
            &args[3],
            "optStaCoo",
            OsCfg {
                t_roo0: 297.15,
                k: 0.0000005,
                ua: 100.0,
                q: -2000.0,
                ti: 1.0,
                sign: -1.0,
                t_set_hea: 294.15,
                t_set_coo: 297.15,
                t_out: |t| 301.15 + 5.0 * ((2.0 * std::f64::consts::PI * t) / 86400.0).sin(),
                setpoint: |occ, on| (if occ { 297.15 } else { 303.15 }) + (if on { -6.0 } else { 0.0 }),
            },
        ),
        "os-cool-neg-trace" => os_trace_json(
            &args[2],
            &args[3],
            "optStaCoo",
            OsCfg {
                t_roo0: 297.15,
                k: 0.0000005,
                ua: 100.0,
                q: -2000.0,
                ti: 1.0,
                sign: -1.0,
                t_set_hea: 294.15,
                t_set_coo: 297.15,
                t_out: |t| 301.15 + 5.0 * ((2.0 * std::f64::consts::PI * (t + 691200.0)) / 86400.0).sin(),
                setpoint: |occ, on| (if occ { 297.15 } else { 303.15 }) + (if on { -6.0 } else { 0.0 }),
            },
        ),
        "chw-plaRes-trace" => chw_trace_json(&args[2], &args[3], "plaRes"),
        "chw-devRes-trace" => chw_trace_json(&args[2], &args[3], "devRes"),
        "os-heat" => tick_os(
            &args[2],
            &args[3],
            "optStaHea",
            OsCfg {
                t_roo0: 294.15,
                k: 0.000005,
                ua: 10.0,
                q: 500.0,
                ti: 1.5,
                sign: 1.0,
                t_set_hea: 294.15,
                t_set_coo: 297.15,
                t_out: |t| 283.15 + 10.0 * ((2.0 * std::f64::consts::PI * (t + 172800.0)) / 86400.0 + std::f64::consts::PI).sin(),
                setpoint: |occ, on| (if occ { 294.15 } else { 288.15 }) + (if on { 6.0 } else { 0.0 }),
            },
        ),
        "os-cool" | "os-cool-pos" => tick_os(
            &args[2],
            &args[3],
            "optStaCoo",
            OsCfg {
                t_roo0: 297.15,
                k: 0.0000005,
                ua: 100.0,
                q: -2000.0,
                ti: 1.0,
                sign: -1.0,
                t_set_hea: 294.15,
                t_set_coo: 297.15,
                t_out: |t| 301.15 + 5.0 * ((2.0 * std::f64::consts::PI * t) / 86400.0).sin(),
                setpoint: |occ, on| (if occ { 297.15 } else { 303.15 }) + (if on { -6.0 } else { 0.0 }),
            },
        ),
        "os-cool-neg" => tick_os(
            &args[2],
            &args[3],
            "optStaCoo",
            OsCfg {
                t_roo0: 297.15,
                k: 0.0000005,
                ua: 100.0,
                q: -2000.0,
                ti: 1.0,
                sign: -1.0,
                t_set_hea: 294.15,
                t_set_coo: 297.15,
                t_out: |t| 301.15 + 5.0 * ((2.0 * std::f64::consts::PI * (t + 691200.0)) / 86400.0).sin(),
                setpoint: |occ, on| (if occ { 297.15 } else { 303.15 }) + (if on { -6.0 } else { 0.0 }),
            },
        ),
        "os-heatcool" => tick_os(
            &args[2],
            &args[3],
            "optSta",
            OsCfg {
                // Validation.OptimalStartHeatingCooling — fill from test if present; placeholder heat+cool
                t_roo0: 294.15,
                k: 0.000005,
                ua: 10.0,
                q: 500.0,
                ti: 1.5,
                sign: 1.0,
                t_set_hea: 294.15,
                t_set_coo: 297.15,
                t_out: |t| 283.15 + 10.0 * ((2.0 * std::f64::consts::PI * (t + 172800.0)) / 86400.0 + std::f64::consts::PI).sin(),
                setpoint: |occ, on| (if occ { 294.15 } else { 288.15 }) + (if on { 6.0 } else { 0.0 }),
            },
        ),
        "os-none" => tick_os(
            &args[2],
            &args[3],
            "optSta",
            OsCfg {
                t_roo0: 294.15,
                k: 0.000005,
                ua: 10.0,
                q: 0.0,
                ti: 1.5,
                sign: 1.0,
                t_set_hea: 294.15,
                t_set_coo: 297.15,
                t_out: |_| 294.15,
                setpoint: |occ, _| if occ { 294.15 } else { 288.15 },
            },
        ),
        "chw-plaRes" => tick_chw(&args[2], &args[3], "plaRes"),
        "chw-devRes" => tick_chw(&args[2], &args[3], "devRes"),
        other => {
            eprintln!("unknown command {other}");
            return ExitCode::from(2);
        }
    };
    println!("{}", serde_json::to_string_pretty(&report).unwrap());
    if args[1].ends_with("-trace") || args[1] == "replay" {
        return ExitCode::SUCCESS;
    }
    if report.get("ok").and_then(|v| v.as_bool()).unwrap_or(true) {
        ExitCode::SUCCESS
    } else {
        ExitCode::from(1)
    }
}
