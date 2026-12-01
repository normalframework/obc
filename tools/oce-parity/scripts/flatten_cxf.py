#!/usr/bin/env python3
"""Flatten a modelica-json CXF class into OCE's monomorphic S231/base inline form.

Inlines composite class libraries, specializes conditional components from
parameter values, expands array connectors/instances (OCE composite Rule 7),
and rewrites MultiAnd/MultiOr-style width ports to named u1..unin.
"""
from __future__ import annotations

import argparse
import copy
import json
import os
import re
import sys
from typing import Any

BASE = "http://example.org#"
S231 = "http://data.ashrae.org/S231#"
XSD_DOUBLE = "http://www.w3.org/2001/XMLSchema#double"
XSD_INT = "http://www.w3.org/2001/XMLSchema#integer"
XSD_BOOL = "http://www.w3.org/2001/XMLSchema#boolean"

BLOCK_TYPES = {
    "S231:Block",
    "S231:ElementaryBlock",
    "S231P:Block",
    "S231P:ElementaryBlock",
    f"{S231}Block",
    f"{S231}ElementaryBlock",
}

INPUT_TYPES = {
    "S231:RealInput",
    "S231:BooleanInput",
    "S231:IntegerInput",
    "S231P:RealInput",
    "S231P:BooleanInput",
    "S231P:IntegerInput",
    f"{S231}RealInput",
    f"{S231}BooleanInput",
    f"{S231}IntegerInput",
}
OUTPUT_TYPES = {
    "S231:RealOutput",
    "S231:BooleanOutput",
    "S231:IntegerOutput",
    "S231P:RealOutput",
    "S231P:BooleanOutput",
    "S231P:IntegerOutput",
    f"{S231}RealOutput",
    f"{S231}BooleanOutput",
    f"{S231}IntegerOutput",
}
PARAM_TYPES = {"S231:Parameter", "S231P:Parameter", f"{S231}Parameter"}

WIDTH_CLASSES = {
    "CDL.Logical.MultiAnd",
    "CDL.Logical.MultiOr",
    "CDL.Reals.MultiSum",
    "CDL.Reals.MultiMax",
    "CDL.Reals.MultiMin",
}

DROP_KEYS = {
    "S231:graphics",
    "S231:documentation",
    "S231:accessSpecifier",
    "S231:isFinal",
    "S231:min",
    "S231:max",
    "S231:start",
    "S231:hasDisplayUnit",
    "S231:isArray",
    "S231:numberDimensions",
    "S231:sizeOfDimensions",
    "S231:hasInstance",
    "S231P:graphics",
    "S231P:documentation",
    "S231P:accessSpecifier",
    "S231P:isFinal",
    "S231P:isArray",
    "S231P:numberDimensions",
    "S231P:sizeOfDimensions",
    "S231P:hasInstance",
    "qudt:hasUnit",
    "qudt:hasQuantityKind",
}

# Ports we always expect on common CDL classes when the instance list is incomplete.
FALLBACK_PORTS: dict[str, dict[str, list[str]]] = {
    "CDL.Reals.Sources.Constant": {"parameters": ["k"], "outputs": ["y"]},
    "CDL.Logical.Sources.Constant": {"parameters": ["k"], "outputs": ["y"]},
    "CDL.Integers.Sources.Constant": {"parameters": ["k"], "outputs": ["y"]},
    "CDL.Discrete.UnitDelay": {"parameters": ["samplePeriod", "y_start"], "inputs": ["u"], "outputs": ["y"]},
    "CDL.Discrete.Sampler": {"parameters": ["samplePeriod"], "inputs": ["u"], "outputs": ["y"]},
    "CDL.Discrete.TriggeredSampler": {"inputs": ["u", "trigger"], "outputs": ["y"]},
    "CDL.Discrete.TriggeredMovingMean": {
        "parameters": ["n"],
        "inputs": ["u", "trigger"],
        "outputs": ["y"],
    },
    "CDL.Logical.Sources.SampleTrigger": {"parameters": ["period", "shift"], "outputs": ["y"]},
    "CDL.Logical.TrueFalseHold": {
        "parameters": ["trueHoldDuration", "falseHoldDuration"],
        "inputs": ["u"],
        "outputs": ["y"],
    },
    "CDL.Logical.TrueDelay": {"parameters": ["delayTime", "delayOnInit"], "inputs": ["u"], "outputs": ["y"]},
    "CDL.Logical.Timer": {"inputs": ["u"], "outputs": ["y"]},
    "CDL.Logical.Pre": {"parameters": ["pre_u_start"], "inputs": ["u"], "outputs": ["y"]},
    "CDL.Logical.Latch": {"inputs": ["u", "clr"], "outputs": ["y"]},
    "CDL.Reals.Hysteresis": {"parameters": ["uLow", "uHigh"], "inputs": ["u"], "outputs": ["y"]},
    "CDL.Reals.GreaterThreshold": {"parameters": ["t", "h"], "inputs": ["u"], "outputs": ["y"]},
    "CDL.Reals.AddParameter": {"parameters": ["p"], "inputs": ["u"], "outputs": ["y"]},
    "CDL.Utilities.Assert": {"parameters": ["message"], "inputs": ["u"]},
}

CATALOG_PORTS_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "oce_catalog_ports.json")
try:
    with open(CATALOG_PORTS_PATH, encoding="utf-8") as _f:
        CATALOG_PORTS: dict = json.load(_f)
except FileNotFoundError:
    CATALOG_PORTS = {}


def kind_to_s231(kind: str, role: str) -> str:
    k = (kind or "Real")
    if k.lower().startswith("bool"):
        fam = "Boolean"
    elif k.lower().startswith("int"):
        fam = "Integer"
    elif k.lower().startswith("str"):
        fam = "String"
    else:
        fam = "Real"
    if role == "inputs":
        return f"S231:{fam}Input"
    if role == "outputs":
        return f"S231:{fam}Output"
    return "S231:Parameter"


def catalog_member_type(class_path: str | None, name: str) -> str | None:
    if not class_path or class_path not in CATALOG_PORTS:
        return None
    entry = CATALOG_PORTS[class_path]
    for role in ("inputs", "outputs", "parameters"):
        for p in entry.get(role) or []:
            if p.get("name") == name:
                return kind_to_s231(p.get("kind") or "", role)
    return None



def as_list(v: Any) -> list:
    if v is None:
        return []
    if isinstance(v, list):
        return v
    return [v]


def key_term(k: str) -> str:
    for sep in (":", "#", "/"):
        if sep in k:
            k = k.rsplit(sep, 1)[-1]
    return k


def getf(node: dict, *names: str, default=None):
    for k, v in node.items():
        if key_term(k) in names:
            return v
    return default


def expand_id(s: str | None) -> str | None:
    if s is None:
        return None
    if not isinstance(s, str):
        return s
    if s.startswith("ex:"):
        return BASE + s[3:]
    if s.startswith("S231:") and s[5:14] == "Buildings.":
        # modelica-json sometimes types class documents as S231:Buildings...
        return BASE + s[5:]
    return s


def compact_type(t: str | None) -> str | None:
    if not t:
        return t
    raw = t
    # modelica-json sometimes writes ex:CDL.Reals.Add (no Buildings prefix)
    def normalize_cdl(s: str) -> str | None:
        for prefix in ("ex:CDL.", "CDL.", BASE + "CDL.", "S231:CDL.", S231 + "CDL."):
            if s.startswith(prefix):
                return BASE + "Buildings.Controls.OBC.CDL." + s[len(prefix):]
        return None
    cdl = normalize_cdl(raw)
    if cdl:
        return cdl
    t = expand_id(t) or t
    cdl = normalize_cdl(t)
    if cdl:
        return cdl
    if t.startswith(BASE):
        return t
    if t.startswith("ex:"):
        return BASE + t[3:]
    return t


def catalog_path(t: str | None) -> str | None:
    """Buildings.Controls.OBC.CDL.Reals.Add -> CDL.Reals.Add"""
    if not t:
        return None
    raw = t
    t = expand_id(t) or t
    for prefix in (BASE, "ex:", "S231:", S231, "http://data.ashrae.org/S231#"):
        if t.startswith(prefix):
            t = t[len(prefix) :]
            break
    if t.startswith("Buildings.Controls.OBC.CDL."):
        return "CDL." + t[len("Buildings.Controls.OBC.CDL.") :]
    if t.startswith("CDL."):
        return t
    # already a short class path?
    if raw.startswith("CDL."):
        return raw
    return None


def is_cdl_elementary(t: str | None) -> bool:
    p = catalog_path(t)
    return bool(p and p.startswith("CDL."))


def class_relpath(t: str) -> str:
    t = expand_id(t) or t
    for prefix in (BASE, "ex:", "S231:", S231, "http://data.ashrae.org/S231#"):
        if t.startswith(prefix):
            t = t[len(prefix) :]
            break
    if t.endswith(".jsonld"):
        return t
    return t.replace(".", "/") + ".jsonld"


def find_class_file(typ: str, lib_dirs: list[str]) -> str | None:
    rel = class_relpath(typ)
    for d in lib_dirs:
        p = os.path.join(d, rel)
        if os.path.isfile(p):
            return p
        # some trees nest under cxf/
        p2 = os.path.join(d, "cxf", rel)
        if os.path.isfile(p2):
            return p2
    return None


def load_jsonld(path: str) -> dict:
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def index_graph(graph: list[dict]) -> dict[str, dict]:
    out = {}
    for n in graph:
        i = expand_id(n.get("@id"))
        if i:
            n["@id"] = i
            if "@type" in n and isinstance(n["@type"], str):
                n["@type"] = compact_type(n["@type"])
            out[i] = n
    return out


def root_node(graph: list[dict]) -> dict:
    contained = set()
    for n in graph:
        for item in as_list(getf(n, "containsBlock")):
            if isinstance(item, dict) and "@id" in item:
                contained.add(expand_id(item["@id"]))
            elif isinstance(item, str):
                contained.add(expand_id(item))
    candidates = []
    for n in graph:
        if getf(n, "containsBlock") and n.get("@id") not in contained:
            candidates.append(n)
    if len(candidates) == 1:
        return candidates[0]
    for n in graph:
        t = n.get("@type")
        if t in BLOCK_TYPES and n.get("@id") not in contained:
            return n
    raise SystemExit("could not identify composite root")


def local_name(node_id: str, parent_id: str | None = None) -> str:
    if parent_id and node_id.startswith(parent_id + "."):
        return node_id[len(parent_id) + 1 :]
    if "#" in node_id:
        node_id = node_id.rsplit("#", 1)[-1]
    return node_id.rsplit(".", 1)[-1]


def ref_id(item: Any) -> str | None:
    if item is None:
        return None
    if isinstance(item, str):
        return expand_id(item)
    if isinstance(item, dict) and "@id" in item:
        return expand_id(item["@id"])
    return None


def set_list(node: dict, term: str, ids: list[str]) -> None:
    key = "S231:" + term
    # drop any prefixed variant
    for k in list(node.keys()):
        if key_term(k) == term:
            del node[k]
    if not ids:
        return
    node[key] = {"@id": ids[0]} if len(ids) == 1 else [{"@id": i} for i in ids]


def parse_literal(v: Any, env: dict[str, Any]) -> Any:
    if v is None:
        return None
    if isinstance(v, bool) or isinstance(v, int) or isinstance(v, float):
        return v
    if isinstance(v, dict):
        if "@value" in v:
            return parse_literal(v["@value"], env)
        return v
    if isinstance(v, str):
        s = v.strip()
        if s in env:
            return env[s]
        if s.lower() in ("true", "false"):
            return s.lower() == "true"
        # simple 'not ident'
        if s.startswith("not "):
            return not bool(parse_literal(s[4:].strip(), env))
        try:
            if re.fullmatch(r"[+-]?\d+", s):
                return int(s)
            if re.fullmatch(r"[+-]?(\d+\.\d*|\d*\.\d+|\d+)([eE][+-]?\d+)?", s):
                return float(s)
        except ValueError:
            pass
        return s
    return v


def eval_bool(expr: Any, env: dict[str, Any]) -> bool:
    v = parse_literal(expr, env)
    if isinstance(v, bool):
        return v
    if isinstance(v, (int, float)):
        return bool(v)
    if isinstance(v, str):
        s = v.strip()
        # very small expression language: not, and, or, identifiers
        s2 = s.replace("&&", " and ").replace("||", " or ").replace("!", " not ")
        tokens = re.findall(r"not|and|or|\(|\)|[A-Za-z_][A-Za-z0-9_]*", s2)
        if tokens and all(t in ("not", "and", "or", "(", ")") or t in env for t in tokens):
            try:
                return bool(eval(s2, {"__builtins__": {}}, env))  # noqa: S307
            except Exception:
                pass
        if s in env:
            return bool(env[s])
        raise SystemExit(f"cannot evaluate conditional {expr!r}")
    raise SystemExit(f"cannot evaluate conditional {expr!r}")


def encode_value(v: Any, dtype: str | None = None) -> Any:
    if isinstance(v, dict) and "@value" in v:
        return v
    if isinstance(v, bool):
        return v
    if isinstance(v, str):
        return v
    if isinstance(v, int) and not isinstance(v, bool):
        if dtype and "Real" in str(dtype):
            return {"@value": f"{float(v)}", "@type": XSD_DOUBLE}
        return {"@value": str(v), "@type": XSD_INT}
    if isinstance(v, float):
        return {"@value": repr(v) if v != int(v) else f"{v}", "@type": XSD_DOUBLE}
    return v


def datatype_of(node: dict) -> str | None:
    dt = getf(node, "isOfDataType")
    rid = ref_id(dt) if dt is not None else None
    if rid:
        return rid
    t = node.get("@type")
    if t:
        return t
    return None


CONV_PORT_TYPES = {
    "CDL.Conversions.IntegerToReal": {"u": "S231:IntegerInput", "y": "S231:RealOutput"},
    "CDL.Conversions.BooleanToReal": {"u": "S231:BooleanInput", "y": "S231:RealOutput"},
    "CDL.Conversions.BooleanToInteger": {"u": "S231:BooleanInput", "y": "S231:IntegerOutput"},
    "CDL.Conversions.RealToInteger": {"u": "S231:RealInput", "y": "S231:IntegerOutput"},
    "CDL.Conversions.IntegerToBoolean": {"u": "S231:IntegerInput", "y": "S231:BooleanOutput"},
    "CDL.Conversions.RealToBoolean": {"u": "S231:RealInput", "y": "S231:BooleanOutput"},
}


def infer_port_type(name: str, class_path: str | None, existing: dict | None) -> str:
    ct = catalog_member_type(class_path, name)
    if ct:
        return ct
    if class_path and class_path in CONV_PORT_TYPES and name in CONV_PORT_TYPES[class_path]:
        return CONV_PORT_TYPES[class_path][name]
    if name == "message":
        return "S231:Parameter"
    if existing and existing.get("@type") in INPUT_TYPES | OUTPUT_TYPES | PARAM_TYPES:
        # still override clearly-wrong RealInput on IntegerToReal.u
        return existing["@type"]
    # name heuristics + class family
    family = "Real"
    if class_path:
        if ".Logical." in class_path or class_path.startswith("CDL.Logical"):
            family = "Boolean"
        elif ".Integers." in class_path or class_path.startswith("CDL.Integers"):
            family = "Integer"
        elif "BooleanToReal" in class_path or "IntegerToReal" in class_path:
            family = None  # mixed
    if name in ("trigger", "clr", "uDevSta", "uHol", "pre_u_start", "delayOnInit") or name.startswith("have_"):
        kind = "Boolean"
        role = "Input" if name in ("trigger", "clr", "uDevSta", "uHol") else "Parameter"
        if name in ("trigger", "clr", "uDevSta", "uHol"):
            return f"S231:BooleanInput"
        return "S231:Parameter"
    if name in ("n", "nin", "numOfReq", "numIgnReq", "nDay", "nPum") or name.startswith("pre_u"):
        if name in ("n", "nin", "numOfReq", "numIgnReq", "nDay", "nPum"):
            return "S231:Parameter"
    if name in ("k", "p", "t", "h", "samplePeriod", "y_start", "period", "shift",
                "delayTime", "trueHoldDuration", "falseHoldDuration", "message",
                "uLow", "uHigh"):
        return "S231:Parameter"
    if name == "y" or name.startswith("y") and name[1:2].isupper() or name in ("tOpt", "optOn"):
        if family == "Boolean" or name in ("optOn", "y") and class_path and "Logical" in (class_path or ""):
            return "S231:BooleanOutput" if (family == "Boolean" or (class_path or "").find("Logical") >= 0) else "S231:RealOutput"
        if family == "Integer":
            return "S231:IntegerOutput"
        if name == "optOn":
            return "S231:BooleanOutput"
        return "S231:RealOutput"
    # default inputs
    if name in ("u", "u1", "u2", "u3") or name.startswith("u"):
        if name in ("u") and class_path and "Logical" in class_path and "Conversions" not in class_path:
            return "S231:BooleanInput"
        if family == "Boolean":
            return "S231:BooleanInput"
        if family == "Integer":
            return "S231:IntegerInput"
        return "S231:RealInput"
    return "S231:Parameter"


def is_of_for_type(t: str, name: str | None = None) -> dict:
    if name == "message" or (t and "String" in t):
        return {"@id": "S231:String"}
    if t and "Boolean" in t:
        return {"@id": "S231:Boolean"}
    if t and "Integer" in t:
        return {"@id": "S231:Integer"}
    return {"@id": "S231:Real"}


CONSTANT_TYPES = {"S231:Constant", "S231P:Constant", f"{S231}Constant"}

def collect_params(root: dict, by_id: dict[str, dict], overrides: dict[str, Any]) -> dict[str, Any]:
    env: dict[str, Any] = {}
    for item in as_list(getf(root, "hasParameter")) + as_list(getf(root, "hasInstance")):
        pid = ref_id(item)
        if not pid or pid not in by_id:
            continue
        node = by_id[pid]
        name = getf(node, "label") or local_name(pid, root["@id"])
        if getf(node, "value") is not None or node.get("@type") in PARAM_TYPES | CONSTANT_TYPES:
            env[name] = parse_literal(getf(node, "value"), {})
    # also scan children named as parameters on the root
    prefix = root["@id"] + "."
    for pid, node in by_id.items():
        if pid.startswith(prefix) and "." not in pid[len(prefix):]:
            name = local_name(pid, root["@id"])
            if node.get("@type") in PARAM_TYPES | CONSTANT_TYPES or (getf(node, "value") is not None and not getf(node, "isConnectedTo") and node.get("@type") not in INPUT_TYPES | OUTPUT_TYPES):
                if name not in env or env[name] is None:
                    env[name] = parse_literal(getf(node, "value"), env)
    for k, v in overrides.items():
        env[k] = parse_literal(v, env)
    return env


def member_ids(block: dict) -> list[str]:
    ids = []
    for term in ("hasInstance", "hasInput", "hasOutput", "hasParameter"):
        for item in as_list(getf(block, term)):
            i = ref_id(item)
            if i:
                ids.append(i)
    return ids


def conditional_of(node: dict) -> str | None:
    return getf(node, "conditionalExpression")


class FlattenCtx:
    def __init__(self, lib_dirs: list[str]):
        self.lib_dirs = lib_dirs
        self.class_cache: dict[str, list[dict]] = {}
        self.warnings: list[str] = []

    def load_class_graph(self, typ: str) -> list[dict]:
        path = find_class_file(typ, self.lib_dirs)
        if not path:
            raise SystemExit(f"class file not found for {typ} in {self.lib_dirs}")
        if path not in self.class_cache:
            doc = load_jsonld(path)
            graph = doc["@graph"] if "@graph" in doc else (doc if isinstance(doc, list) else [doc])
            # expand ids in place
            index_graph(graph)
            self.class_cache[path] = graph
        return copy.deepcopy(self.class_cache[path])


def remap_id(nid: str, src_root: str, dst_root: str) -> str:
    nid = expand_id(nid) or nid
    src_root = expand_id(src_root) or src_root
    dst_root = expand_id(dst_root) or dst_root
    if nid == src_root:
        return dst_root
    if nid.startswith(src_root + "."):
        return dst_root + nid[len(src_root) :]
    return nid


def remap_graph(graph: list[dict], src_root: str, dst_root: str) -> list[dict]:
    def walk(obj):
        if isinstance(obj, dict):
            out = {}
            for k, v in obj.items():
                if k == "@id" and isinstance(v, str):
                    out[k] = remap_id(v, src_root, dst_root)
                elif k == "@type" and isinstance(v, str):
                    out[k] = compact_type(v)
                else:
                    out[k] = walk(v)
            return out
        if isinstance(obj, list):
            return [walk(x) for x in obj]
        if isinstance(obj, str) and obj.startswith(("ex:", "http://example.org#", "S231:Buildings.")):
            return remap_id(obj, src_root, dst_root)
        return obj

    return walk(graph)


def drop_inactive(graph: list[dict], env: dict[str, Any]) -> list[dict]:
    by = index_graph(graph)
    drop = set()
    for n in graph:
        expr = conditional_of(n)
        if expr is None:
            continue
        if not eval_bool(expr, env):
            drop.add(n["@id"])
            # drop descendants
            prefix = n["@id"] + "."
            for oid in list(by):
                if oid.startswith(prefix):
                    drop.add(oid)
    # also drop connections to dropped ids (handled later by filtering dests)
    kept = [n for n in graph if n["@id"] not in drop]
    for n in kept:
        conn = getf(n, "isConnectedTo")
        if conn is None:
            continue
        dests = [ref_id(x) for x in as_list(conn)]
        dests = [d for d in dests if d and d not in drop]
        for k in list(n.keys()):
            if key_term(k) == "isConnectedTo":
                del n[k]
        if dests:
            n["S231:isConnectedTo"] = {"@id": dests[0]} if len(dests) == 1 else [{"@id": d} for d in dests]
    return kept




def strip_dangling(graph: list[dict]) -> list[dict]:
    """Drop isConnectedTo targets that are no longer in the graph."""
    ids = {n["@id"] for n in graph}
    for n in graph:
        conn = getf(n, "isConnectedTo")
        if conn is None:
            continue
        dests = [ref_id(x) for x in as_list(conn)]
        dests = [d for d in dests if d in ids]
        for k in list(n.keys()):
            if key_term(k) == "isConnectedTo":
                del n[k]
        if dests:
            n["S231:isConnectedTo"] = {"@id": dests[0]} if len(dests) == 1 else [{"@id": d} for d in dests]
    return graph


def disconnect_inactive(graph: list[dict], env: dict[str, Any]) -> list[dict]:
    """Keep inactive conditional nodes (as official OCE fixtures do) but drop
    wires to and from them so the engine does not see a live inactive node."""
    by = index_graph(graph)
    inactive = set()
    for n in graph:
        expr = conditional_of(n)
        if expr is None:
            continue
        try:
            active = eval_bool(expr, env)
        except SystemExit:
            continue
        if not active:
            inactive.add(n["@id"])
            prefix = n["@id"] + "."
            for oid in list(by):
                if oid.startswith(prefix):
                    inactive.add(oid)
    if not inactive:
        return graph
    for n in graph:
        if n["@id"] in inactive:
            for k in list(n.keys()):
                if key_term(k) == "isConnectedTo":
                    del n[k]
            continue
        conn = getf(n, "isConnectedTo")
        if conn is None:
            continue
        dests = [ref_id(x) for x in as_list(conn)]
        dests = [d for d in dests if d and d not in inactive]
        for k in list(n.keys()):
            if key_term(k) == "isConnectedTo":
                del n[k]
        if dests:
            n["S231:isConnectedTo"] = {"@id": dests[0]} if len(dests) == 1 else [{"@id": d} for d in dests]
    return graph


def overlay_instance_values(class_graph: list[dict], instance_nodes: dict[str, dict], inst_id: str) -> None:
    """Copy value/connection annotations from the parent instance onto remapped class nodes."""
    by = index_graph(class_graph)
    for iid, node in instance_nodes.items():
        if not (iid == inst_id or iid.startswith(inst_id + ".")):
            continue
        if iid not in by:
            class_graph.append(copy.deepcopy(node))
            continue
        dest = by[iid]
        # prefer instance values and connections
        for term in ("value", "isConnectedTo", "label", "description"):
            val = getf(node, term)
            if val is not None:
                for k in list(dest.keys()):
                    if key_term(k) == term:
                        del dest[k]
                dest["S231:" + term] = copy.deepcopy(val)
        if node.get("@type") and dest.get("@type") in (None,):
            dest["@type"] = node["@type"]


def inline_composites(graph: list[dict], env: dict[str, Any], ctx: FlattenCtx) -> tuple[list[dict], set[str]]:
    """Replace composite instances with their elementary children. Returns junction ids."""
    junctions: set[str] = set()
    changed = True
    while changed:
        changed = False
        by = index_graph(graph)
        # find composite instances (have @type that is not CDL elementary and not a S231 port/param)
        composites = []
        for n in graph:
            t = n.get("@type")
            if not t or t in BLOCK_TYPES or t in INPUT_TYPES | OUTPUT_TYPES | PARAM_TYPES:
                continue
            if is_cdl_elementary(t):
                continue
            # a typed instance of a class
            if getf(n, "containsBlock") or getf(n, "hasInstance") or t.startswith(BASE) or t.startswith("http"):
                composites.append(n)
        if not composites:
            break
        for inst in composites:
            typ = inst["@type"]
            inst_id = inst["@id"]
            expr = conditional_of(inst)
            if expr is not None:
                try:
                    if not eval_bool(expr, env):
                        # Do not inline an inactive composite; drop it and its members.
                        drop = {inst_id}
                        prefix = inst_id + "."
                        graph = [n for n in graph if n["@id"] != inst_id and not n["@id"].startswith(prefix)]
                        # strip wires to the dropped subtree
                        for n in graph:
                            conn = getf(n, "isConnectedTo")
                            if conn is None:
                                continue
                            dests = [ref_id(x) for x in as_list(conn)]
                            dests = [d for d in dests if d and d not in drop and not d.startswith(prefix)]
                            for k in list(n.keys()):
                                if key_term(k) == "isConnectedTo":
                                    del n[k]
                            if dests:
                                n["S231:isConnectedTo"] = {"@id": dests[0]} if len(dests) == 1 else [{"@id": d} for d in dests]
                        changed = True
                        break
                except SystemExit:
                    pass
            try:
                class_graph = ctx.load_class_graph(typ)
            except SystemExit as e:
                ctx.warnings.append(str(e))
                continue
            class_root = root_node(class_graph)
            class_id = class_root["@id"]
            # specialize class with instance-bound params
            inst_env = dict(env)
            for mid in member_ids(inst):
                node = by.get(mid)
                if not node:
                    continue
                name = local_name(mid, inst_id)
                if getf(node, "value") is not None:
                    inst_env[name] = parse_literal(getf(node, "value"), env)
            # also parameters declared on the class root
            class_env = collect_params(class_root, index_graph(class_graph), {})
            class_env.update({k: v for k, v in inst_env.items() if v is not None})
            for k, v in class_env.items():
                if k not in env or env[k] is None:
                    env[k] = v
            class_graph = drop_inactive(class_graph, class_env)
            class_graph = remap_graph(class_graph, class_id, inst_id)
            # overlay parent instance values/connections
            overlay_instance_values(class_graph, by, inst_id)
            remapped_root = next(n for n in class_graph if n["@id"] == inst_id)
            # children to lift
            child_ids = [ref_id(x) for x in as_list(getf(remapped_root, "containsBlock"))]
            child_ids = [c for c in child_ids if c]
            # boundary ports of the composite become junctions
            for term in ("hasInput", "hasOutput"):
                for item in as_list(getf(remapped_root, term)):
                    i = ref_id(item)
                    if i:
                        junctions.add(i)
            # also treat leftover typeless/boundary ids that equal inst_id.Port
            for n in class_graph:
                if n["@id"] == inst_id:
                    continue
                if n["@id"].startswith(inst_id + ".") and "." not in n["@id"][len(inst_id) + 1 :]:
                    t = n.get("@type")
                    if t in INPUT_TYPES | OUTPUT_TYPES or t is None:
                        # only mark as junction if it's a class-level port, not a top-level elementary
                        if n["@id"] not in child_ids:
                            junctions.add(n["@id"])
            # drop the remapped class root node; keep children and other nodes
            lifted = [n for n in class_graph if n["@id"] != inst_id]
            # remove the composite instance from the parent graph, keep its member nodes if already present (overlay)
            graph = [n for n in graph if n["@id"] != inst_id]
            have = {n["@id"] for n in graph}
            for n in lifted:
                if n["@id"] in have:
                    # merge connections/values
                    dest = next(x for x in graph if x["@id"] == n["@id"])
                    overlay_instance_values([dest], {n["@id"]: n}, n["@id"])
                    # also copy contains/type if missing
                    for k, v in n.items():
                        if k not in dest:
                            dest[k] = v
                else:
                    graph.append(n)
            changed = True
            break  # restart scan after each inline
    return graph, junctions


def parse_size(expr: Any, env: dict[str, Any]) -> int | None:
    if expr is None:
        return None
    if isinstance(expr, int):
        return expr
    if isinstance(expr, float):
        return int(expr)
    s = str(expr).strip()
    if s.startswith("(") and s.endswith(")"):
        s = s[1:-1].strip()
    v = parse_literal(s, env)
    if isinstance(v, (int, float)):
        return int(v)
    if isinstance(v, str) and v in env and isinstance(env[v], (int, float)):
        return int(env[v])
    return None


def is_array_node(node: dict) -> bool:
    if getf(node, "isArray") is True:
        return True
    if getf(node, "sizeOfDimensions") is not None:
        return True
    return False


def expand_arrays(graph: list[dict], env: dict[str, Any], ctx: FlattenCtx) -> list[dict]:
    by = index_graph(graph)
    # First: width-parameterized elementaries — rewrite u to u1..unin
    width_ports: dict[str, list[str]] = {}  # old array port id -> [u1, u2, ...]
    for n in list(graph):
        t = n.get("@type")
        cp = catalog_path(t) if t else None
        if not cp or cp not in WIDTH_CLASSES:
            continue
        inst_id = n["@id"]
        nin_id = inst_id + ".nin"
        nin_val = env.get("nin")
        if nin_id in by and getf(by[nin_id], "value") is not None:
            nin_val = parse_literal(getf(by[nin_id], "value"), env)
        if not isinstance(nin_val, (int, float)):
            # try name nin on env from parent binding already copied
            pass
        if not isinstance(nin_val, (int, float)):
            # default 0 is useless; search any member
            ctx.warnings.append(f"{inst_id} MultiAnd-like missing nin; leaving as-is")
            continue
        nin = int(nin_val)
        # write typed nin value
        if nin_id not in by:
            graph.append({"@id": nin_id, "@type": "S231:Parameter", "S231:isOfDataType": {"@id": "S231:Integer"}})
            by[nin_id] = graph[-1]
        by[nin_id]["@type"] = "S231:Parameter"
        by[nin_id]["S231:isOfDataType"] = {"@id": "S231:Integer"}
        by[nin_id]["S231:value"] = encode_value(nin, "Integer")
        old_u = inst_id + ".u"
        new_ports = []
        for i in range(1, nin + 1):
            pid = f"{inst_id}.u{i}"
            new_ports.append(pid)
            if pid not in by:
                node = {
                    "@id": pid,
                    "@type": "S231:BooleanInput" if "Logical" in cp else "S231:RealInput",
                    "S231:isOfDataType": {"@id": "S231:Boolean" if "Logical" in cp else "S231:Real"},
                }
                graph.append(node)
                by[pid] = node
        if old_u in by:
            width_ports[old_u] = new_ports
        set_list(n, "hasParameter", [nin_id] + [x for x in member_ids(n) if local_name(x, inst_id) not in ("u", "nin") and not local_name(x, inst_id).startswith("u") or local_name(x, inst_id) in ("y",)])
        # rebuild port lists below after we know y
    # Array instances (e.g. not1[nPum])
    inst_map: dict[str, list[str]] = {}  # old inst -> [inst_1, ...]
    port_map: dict[str, list[str]] = dict(width_ports)  # old port -> new ports
    for n in list(graph):
        if not is_array_node(n):
            continue
        t = n.get("@type")
        # skip already-handled MultiAnd.u
        if n["@id"] in width_ports:
            continue
        size_expr = getf(n, "sizeOfDimensions")
        size = parse_size(size_expr, env)
        if size is None:
            # maybe nPum in label not1[nPum]
            label = getf(n, "label") or ""
            m = re.search(r"\[([A-Za-z_][A-Za-z0-9_]*)\]", str(label))
            if m:
                size = parse_size(m.group(1), env)
        if size is None:
            raise SystemExit(f"cannot size array node {n['@id']} expr={size_expr} label={getf(n,'label')}")
        # instance vs connector
        is_inst = bool(t) and t not in INPUT_TYPES | OUTPUT_TYPES | PARAM_TYPES and t not in BLOCK_TYPES
        if is_inst:
            new_ids = []
            members = member_ids(n)
            for i in range(1, size + 1):
                nid = f"{n['@id']}_{i}"
                new = copy.deepcopy(n)
                new["@id"] = nid
                for k in list(new.keys()):
                    if key_term(k) in ("isArray", "numberDimensions", "sizeOfDimensions"):
                        del new[k]
                # remap members
                new_members = []
                for mid in members:
                    suffix = mid[len(n["@id"]) :] if mid.startswith(n["@id"]) else "." + local_name(mid)
                    new_mid = nid + suffix
                    new_members.append(new_mid)
                    port_map.setdefault(mid, []).append(new_mid)
                    src = by.get(mid, {"@id": mid})
                    cloned = copy.deepcopy(src)
                    cloned["@id"] = new_mid
                    for k in list(cloned.keys()):
                        if key_term(k) in ("isArray", "numberDimensions", "sizeOfDimensions"):
                            del cloned[k]
                    graph.append(cloned)
                    by[new_mid] = cloned
                set_list(new, "hasInstance", [])  # will rebuild later as hasInput etc.
                # store members on a private key
                new["_members"] = new_members
                graph.append(new)
                by[nid] = new
                new_ids.append(nid)
            inst_map[n["@id"]] = new_ids
            # drop original instance and its ports (ports remapped)
            # keep original ports only as keys in port_map
        else:
            # array connector (root or instance port)
            new_ids = []
            for i in range(1, size + 1):
                nid = f"{n['@id']}_{i}"
                cloned = copy.deepcopy(n)
                cloned["@id"] = nid
                for k in list(cloned.keys()):
                    if key_term(k) in ("isArray", "numberDimensions", "sizeOfDimensions", "isConnectedTo"):
                        del cloned[k]
                label = getf(cloned, "label")
                if label:
                    cloned["S231:label"] = re.sub(r"\[.*\]", f"_{i}", str(label))
                graph.append(cloned)
                by[nid] = cloned
                new_ids.append(nid)
            port_map[n["@id"]] = new_ids
    # Rewrite connections involving mapped ports (elementwise)
    # First collect original connections
    orig_conns: list[tuple[str, str]] = []
    for n in graph:
        for d in [ref_id(x) for x in as_list(getf(n, "isConnectedTo"))]:
            if d:
                orig_conns.append((n["@id"], d))

    def expanded(pid: str) -> list[str]:
        if pid in port_map:
            return port_map[pid]
        return [pid]

    # clear all isConnectedTo then rewrite
    for n in graph:
        for k in list(n.keys()):
            if key_term(k) == "isConnectedTo":
                del n[k]
    new_conns: list[tuple[str, str]] = []
    for src, dst in orig_conns:
        ss, dd = expanded(src), expanded(dst)
        if src in inst_map or dst in inst_map:
            continue  # instance ids themselves shouldn't be endpoints
        if len(ss) == len(dd) and len(ss) > 1:
            for a, b in zip(ss, dd):
                new_conns.append((a, b))
        elif len(ss) == 1 and len(dd) > 1:
            # scalar to array — only legal if src was not expanded and dest is width port?
            # shouldn't generally happen; skip or fan-out
            for b in dd:
                new_conns.append((ss[0], b))
            ctx.warnings.append(f"fan-out connection {src} -> {dst}")
        elif len(dd) == 1 and len(ss) > 1:
            for a in ss:
                new_conns.append((a, dd[0]))
            ctx.warnings.append(f"fan-in connection {src} -> {dst}")
        else:
            # if src/dst were array instance ports already in port_map we're good;
            # if they were dropped instance ids, skip
            if src in inst_map or dst in inst_map:
                continue
            new_conns.append((ss[0], dd[0]))
    by = index_graph(graph)
    for src, dst in new_conns:
        if src not in by:
            continue
        n = by[src]
        dests = [ref_id(x) for x in as_list(getf(n, "isConnectedTo"))]
        dests = [d for d in dests if d]
        if dst not in dests:
            dests.append(dst)
        n["S231:isConnectedTo"] = {"@id": dests[0]} if len(dests) == 1 else [{"@id": d} for d in dests]
    # drop original array instances and original array connector nodes that were expanded
    drop_ids = set(inst_map) | set(port_map)
    # but keep? no, replaced
    graph = [n for n in graph if n["@id"] not in drop_ids]
    return graph


def retarget_junctions(graph: list[dict], junctions: set[str]) -> list[dict]:
    by = index_graph(graph)
    # adjacency from isConnectedTo
    fwd: dict[str, list[str]] = {}
    for n in graph:
        for d in [ref_id(x) for x in as_list(getf(n, "isConnectedTo"))]:
            if d:
                fwd.setdefault(n["@id"], []).append(d)

    def finals(start: str, seen: set[str] | None = None) -> list[str]:
        if seen is None:
            seen = set()
        if start in seen:
            return []
        seen.add(start)
        if start not in junctions:
            return [start]
        out = []
        for d in fwd.get(start, []):
            out.extend(finals(d, seen))
        return out

    # rewrite
    for n in graph:
        for k in list(n.keys()):
            if key_term(k) == "isConnectedTo":
                del n[k]
    for src, dests in fwd.items():
        if src in junctions:
            continue
        new_d = []
        for d in dests:
            new_d.extend(finals(d))
        # unique preserve order
        seen = set()
        uniq = []
        for d in new_d:
            if d not in seen and d != src:
                seen.add(d)
                uniq.append(d)
        if uniq and src in by:
            by[src]["S231:isConnectedTo"] = {"@id": uniq[0]} if len(uniq) == 1 else [{"@id": d} for d in uniq]
    # drop junction nodes that are not root ports (root ports handled separately)
    return graph


def normalize_connection_direction(graph: list[dict], root: dict) -> None:
    """Flip elementary-input → output connections to output → input."""
    by = index_graph(graph)
    root_ids = set()
    for term in ("hasInput", "hasOutput", "hasParameter"):
        for item in as_list(getf(root, term)):
            i = ref_id(item)
            if i:
                root_ids.add(i)
    # also containsBlock instances are not endpoints usually

    def role(nid: str) -> str:
        n = by.get(nid)
        if not n:
            return "unknown"
        t = n.get("@type")
        if nid in root_ids and t in INPUT_TYPES:
            return "root_in"
        if nid in root_ids and t in OUTPUT_TYPES:
            return "root_out"
        if t in OUTPUT_TYPES:
            return "out"
        if t in INPUT_TYPES:
            return "in"
        return "unknown"

    flips = []
    for n in graph:
        src = n["@id"]
        dests = [ref_id(x) for x in as_list(getf(n, "isConnectedTo"))]
        keep = []
        for d in dests:
            if not d:
                continue
            rs, rd = role(src), role(d)
            if rs == "in" and rd in ("out", "root_in"):
                flips.append((d, src))
            elif rs == "in" and rd == "in" and src not in root_ids and d not in root_ids:
                # both elementary inputs; leave
                keep.append(d)
            else:
                keep.append(d)
        for k in list(n.keys()):
            if key_term(k) == "isConnectedTo":
                del n[k]
        if keep:
            n["S231:isConnectedTo"] = {"@id": keep[0]} if len(keep) == 1 else [{"@id": x} for x in keep]
    by = index_graph(graph)
    for src, dst in flips:
        if src not in by:
            continue
        n = by[src]
        dests = [ref_id(x) for x in as_list(getf(n, "isConnectedTo"))]
        dests = [d for d in dests if d]
        if dst not in dests:
            dests.append(dst)
        n["S231:isConnectedTo"] = {"@id": dests[0]} if len(dests) == 1 else [{"@id": d} for d in dests]


def type_ports_and_params(graph: list[dict], root: dict) -> None:
    by = index_graph(graph)
    for n in graph:
        t = n.get("@type")
        if not t or not is_cdl_elementary(t):
            continue
        cp = catalog_path(t)
        inst_id = n["@id"]
        members = member_ids(n)
        # Add missing input/output names from the catalog or fallback tables.
        # Do not invent optional parameters the instance did not declare.
        extra: list[str] = []
        if cp and cp in CATALOG_PORTS:
            for role in ("inputs", "outputs"):
                for p in CATALOG_PORTS[cp].get(role) or []:
                    if p.get("name"):
                        extra.append(p["name"])
        fb = FALLBACK_PORTS.get(cp or "", {})
        for role in ("inputs", "outputs"):
            extra.extend(fb.get(role) or [])
        for name in extra:
            mid = f"{inst_id}.{name}"
            if mid not in members:
                members.append(mid)
                if mid not in by:
                    node = {"@id": mid}
                    graph.append(node)
                    by[mid] = node
        inputs, outputs, params = [], [], []
        for mid in members:
            if mid not in by:
                by[mid] = {"@id": mid}
                graph.append(by[mid])
            node = by[mid]
            name = local_name(mid, inst_id)
            inferred = infer_port_type(name, cp, node)
            # Catalog/CONV types win over a typeless or wrongly-family typed node.
            if catalog_member_type(cp, name) or (cp in CONV_PORT_TYPES and name in CONV_PORT_TYPES.get(cp, {})):
                node["@type"] = inferred
            elif node.get("@type") not in INPUT_TYPES | OUTPUT_TYPES | PARAM_TYPES:
                node["@type"] = inferred
            node["S231:isOfDataType"] = is_of_for_type(node.get("@type") or inferred, name)
            if name == "message":
                node["S231:isOfDataType"] = {"@id": "S231:String"}
            # encode existing values
            val = getf(node, "value")
            if val is not None and not (isinstance(val, dict) and "@value" in val):
                dtype = (node.get("S231:isOfDataType") or {}).get("@id")
                if dtype and "String" in dtype and isinstance(val, str):
                    # OCE treats a bare string as an expression; wrap as a literal.
                    if not (val.startswith('"') and val.endswith('"')):
                        val = json.dumps(val)
                    node["S231:value"] = val
                else:
                    node["S231:value"] = encode_value(val, dtype)
                for k in list(node.keys()):
                    if key_term(k) == "value" and k != "S231:value":
                        del node[k]
            role_t = node.get("@type")
            if role_t in INPUT_TYPES:
                inputs.append(mid)
            elif role_t in OUTPUT_TYPES:
                outputs.append(mid)
            else:
                params.append(mid)
        # MultiAnd already has u1.. 
        set_list(n, "hasInput", inputs)
        set_list(n, "hasOutput", outputs)
        set_list(n, "hasParameter", params)
        # drop hasInstance
        for k in list(n.keys()):
            if key_term(k) == "hasInstance":
                del n[k]
        n["@type"] = compact_type(t)





def finalize_width_ports(graph: list[dict], env: dict[str, Any]) -> list[dict]:
    """Rewrite leftover MultiAnd.u (etc.) into named u1..unin and fix wires."""
    by = index_graph(graph)
    for n in list(graph):
        cp = catalog_path(n.get("@type"))
        if cp not in WIDTH_CLASSES:
            continue
        inst_id = n["@id"]
        nin_id = inst_id + ".nin"
        nin_val = None
        if nin_id in by and getf(by[nin_id], "value") is not None:
            nin_val = parse_literal(getf(by[nin_id], "value"), env)
        if not isinstance(nin_val, (int, float)):
            continue
        nin = int(nin_val)
        old_u = inst_id + ".u"
        new_ports = [f"{inst_id}.u{i}" for i in range(1, nin + 1)]
        for pid in new_ports:
            if pid not in by:
                kind = "S231:BooleanInput" if "Logical" in cp else "S231:RealInput"
                node = {"@id": pid, "@type": kind, "S231:isOfDataType": is_of_for_type(kind)}
                graph.append(node)
                by[pid] = node
        # retarget connections to old_u elementwise if several sources, else first
        sources = []
        for src in graph:
            dests = [ref_id(x) for x in as_list(getf(src, "isConnectedTo"))]
            if old_u in dests:
                sources.append(src)
        if sources and len(sources) == nin:
            for src, pid in zip(sources, new_ports):
                dests = [ref_id(x) for x in as_list(getf(src, "isConnectedTo"))]
                dests = [pid if d == old_u else d for d in dests if d]
                src["S231:isConnectedTo"] = {"@id": dests[0]} if len(dests) == 1 else [{"@id": d} for d in dests]
        elif sources:
            # zip what we can
            for i, src in enumerate(sources):
                pid = new_ports[i] if i < nin else new_ports[-1]
                dests = [ref_id(x) for x in as_list(getf(src, "isConnectedTo"))]
                dests = [pid if d == old_u else d for d in dests if d]
                src["S231:isConnectedTo"] = {"@id": dests[0]} if len(dests) == 1 else [{"@id": d} for d in dests]
        # drop old u node
        graph = [x for x in graph if x["@id"] != old_u]
        by.pop(old_u, None)
        # fix port lists; drop duplicate y
        inputs = new_ports
        outputs = []
        seen = set()
        for item in as_list(getf(n, "hasOutput")):
            i = ref_id(item)
            if i and i not in seen:
                seen.add(i)
                outputs.append(i)
        if not outputs:
            outputs = [inst_id + ".y"]
        set_list(n, "hasInput", inputs)
        set_list(n, "hasOutput", outputs)
        set_list(n, "hasParameter", [nin_id])
        if nin_id in by:
            by[nin_id]["@type"] = "S231:Parameter"
            by[nin_id]["S231:isOfDataType"] = {"@id": "S231:Integer"}
    return graph


def hoist_missing_symbols(graph: list[dict], root: dict, env: dict[str, Any]) -> None:
    """If a parameter value names a symbol that is not a root parameter but has a
    known value (inlined class constant or --param), add it as a root parameter."""
    by = index_graph(graph)
    root_names = set()
    for item in as_list(getf(root, "hasParameter")):
        pid = ref_id(item)
        if pid:
            root_names.add(getf(by[pid], "label") or local_name(pid, root["@id"]))
    ident = re.compile(r"^[A-Za-z_][A-Za-z0-9_]*$")
    needed = set()
    for n in graph:
        texts = []
        v = getf(n, "value")
        if isinstance(v, str):
            texts.append(v)
        expr = conditional_of(n)
        if isinstance(expr, str):
            texts.append(expr)
        for text in texts:
            for name in re.findall(r"[A-Za-z_][A-Za-z0-9_]*", text):
                if name not in root_names and name in env and env[name] is not None:
                    needed.add(name)
    for name in sorted(needed):
        pid = root["@id"] + "." + name
        val = env[name]
        dtype = "S231:Integer" if isinstance(val, int) and not isinstance(val, bool) else (
            "S231:Boolean" if isinstance(val, bool) else "S231:Real"
        )
        if isinstance(val, str) and "/" in val:
            dtype = "S231:Real"
        node = {
            "@id": pid,
            "@type": "S231:Parameter",
            "S231:label": name,
            "S231:isOfDataType": {"@id": dtype},
            "S231:value": encode_value(val, dtype) if not (isinstance(val, str) and not ident.match(val)) else val,
        }
        # keep expressions like 1/3600 as strings
        if isinstance(val, str) and not ident.match(val):
            node["S231:value"] = val
        graph.append(node)
        by[pid] = node
        root_names.add(name)
        ids = [ref_id(x) for x in as_list(getf(root, "hasParameter"))]
        ids.append(pid)
        set_list(root, "hasParameter", [i for i in ids if i])
        env[name] = val


def apply_bound_params(graph: list[dict], root: dict, env: dict[str, Any]) -> None:
    """Write resolved --param / default values onto root (and still-unbound) parameters."""
    by = index_graph(graph)
    for item in as_list(getf(root, "hasParameter")):
        pid = ref_id(item)
        if not pid or pid not in by:
            continue
        node = by[pid]
        name = getf(node, "label") or local_name(pid, root["@id"])
        if name in env and env[name] is not None:
            dtype = (node.get("S231:isOfDataType") or {}).get("@id")
            node["S231:value"] = encode_value(env[name], dtype)
            for k in list(node.keys()):
                if key_term(k) == "value" and k != "S231:value":
                    del node[k]


def emit_oce(graph: list[dict], root: dict, orig_class: str, root_id: str | None, junctions: set[str]) -> dict:
    by = index_graph(graph)
    # update root id if requested
    old_root = root["@id"]
    if root_id and root_id != old_root:
        graph = remap_graph(graph, old_root, root_id)
        by = index_graph(graph)
        root = by[root_id]
        junctions = {remap_id(j, old_root, root_id) for j in junctions}
        old_root = root_id
    root["@type"] = compact_type(orig_class) or orig_class
    # contains only remaining elementary instances
    elementaries = []
    for n in graph:
        t = n.get("@type")
        if t and is_cdl_elementary(t):
            elementaries.append(n["@id"])
    elementaries.sort()
    set_list(root, "containsBlock", elementaries)
    # root ports: original hasInput/Output minus conditional-dropped and expanded-replaced
    def existing_ports(term, kinds):
        ids = [ref_id(x) for x in as_list(getf(root, term))]
        ids = [i for i in ids if i and i in by]
        # add any typed nodes directly under root
        prefix = root["@id"] + "."
        for nid, n in by.items():
            if nid.startswith(prefix) and "." not in nid[len(prefix):] and n.get("@type") in kinds:
                if nid not in ids:
                    ids.append(nid)
        return [i for i in ids if i in by]

    inputs = existing_ports("hasInput", INPUT_TYPES)
    outputs = existing_ports("hasOutput", OUTPUT_TYPES)
    params = existing_ports("hasParameter", PARAM_TYPES)
    # drop junctions that were composite boundary (not root ports). Root ports may have been
    # marked junction incorrectly if they share naming; keep those listed on the original root.
    set_list(root, "hasInput", inputs)
    set_list(root, "hasOutput", outputs)
    set_list(root, "hasParameter", params)
    # type root ports
    for pid in inputs + outputs + params:
        n = by[pid]
        if n.get("@type") not in INPUT_TYPES | OUTPUT_TYPES | PARAM_TYPES:
            # infer from role list
            if pid in inputs:
                n["@type"] = "S231:RealInput"
            elif pid in outputs:
                n["@type"] = "S231:RealOutput"
            else:
                n["@type"] = "S231:Parameter"
        if "S231:isOfDataType" not in n:
            n["S231:isOfDataType"] = is_of_for_type(n["@type"], local_name(pid, root["@id"]))
        val = getf(n, "value")
        if val is not None and not (isinstance(val, dict) and "@value" in val):
            n["S231:value"] = encode_value(val, (n.get("S231:isOfDataType") or {}).get("@id"))
            for k in list(n.keys()):
                if key_term(k) == "value" and k != "S231:value":
                    del n[k]
        label = getf(n, "label") or local_name(pid, root["@id"])
        n["S231:label"] = label

    # drop junction nodes that are not root ports or elementary members
    root_keep = set([root["@id"]]) | set(inputs) | set(outputs) | set(params)
    for eid in elementaries:
        root_keep.add(eid)
        e = by[eid]
        for mid in member_ids(e):
            root_keep.add(mid)
    # also keep any node that is an endpoint of a remaining connection and is in keep, plus connection srcs
    # drop obvious junk
    graph = [n for n in graph if n["@id"] in root_keep]
    # clean keys
    cleaned = []
    for n in graph:
        out = {}
        for k, v in n.items():
            if k.startswith("_"):
                continue
            if k in DROP_KEYS or key_term(k) in {key_term(x) for x in DROP_KEYS}:
                if key_term(k) in ("value",) and "S231:value" not in n and k != "S231:value":
                    pass
                else:
                    if key_term(k) not in ("value", "label", "description", "isConnectedTo", "isOfDataType", "hasInput", "hasOutput", "hasParameter", "containsBlock"):
                        continue
            if k.startswith("qudt:") or k.startswith("unit:") or k == "unit":
                continue
            out[k] = v
        # ensure label on elementaries
        if n.get("@type") and is_cdl_elementary(n.get("@type")):
            out.setdefault("S231:label", local_name(n["@id"], root["@id"]))
        cleaned.append(out)
    # put root first
    cleaned.sort(key=lambda n: (0 if n["@id"] == root["@id"] else 1, n["@id"]))
    return {
        "@context": {"S231": S231, "base": BASE},
        "@graph": cleaned,
    }


def flatten(path: str, lib_dirs: list[str], overrides: dict[str, Any], root_id: str | None, drop_inactive_nodes: bool = False) -> tuple[dict, list[str]]:
    doc = load_jsonld(path)
    graph = doc["@graph"]
    index_graph(graph)
    root = root_node(graph)
    orig_type = root.get("@type")
    # if typed as S231:Block, recover class from @id
    if orig_type in BLOCK_TYPES:
        orig_type = root["@id"]
    orig_type = compact_type(orig_type)
    env = collect_params(root, index_graph(graph), overrides)
    ctx = FlattenCtx(lib_dirs)
    if drop_inactive_nodes:
        graph = drop_inactive(graph, env)
    else:
        graph = disconnect_inactive(graph, env)
    graph, junctions = inline_composites(graph, env, ctx)
    if drop_inactive_nodes:
        graph = drop_inactive(graph, env)
    else:
        graph = disconnect_inactive(graph, env)
    graph = expand_arrays(graph, env, ctx)
    index_graph(graph)
    root = next(n for n in graph if n["@id"] == expand_id(root["@id"]))
    graph = retarget_junctions(graph, junctions)
    type_ports_and_params(graph, root)
    graph = finalize_width_ports(graph, env)
    graph = strip_dangling(graph)
    normalize_connection_direction(graph, root)
    graph = strip_dangling(graph)
    # re-get root
    root = next(n for n in graph if n["@id"] == root["@id"] or n["@id"].endswith(root["@id"].rsplit('#',1)[-1]))
    hoist_missing_symbols(graph, root, env)
    apply_bound_params(graph, root, env)
    out = emit_oce(graph, root, orig_type, root_id, junctions)
    return out, ctx.warnings


def parse_overrides(items: list[str]) -> dict[str, Any]:
    env = {}
    for item in items or []:
        if "=" not in item:
            raise SystemExit(f"--param expects name=value, got {item}")
        k, v = item.split("=", 1)
        env[k] = v
    return env


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("src")
    ap.add_argument("dst")
    ap.add_argument("--lib", action="append", default=[], help="CXF library root (repeatable). The src tree is always added.")
    ap.add_argument("--param", action="append", default=[], help="Specialize a parameter, e.g. computeHeating=true")
    ap.add_argument("--root-id", default=None, help="Override the flattened root @id")
    ap.add_argument("--drop-inactive", action="store_true",
                    help="Drop components whose conditionalExpression is false (default: keep them, as OCE fixtures do)")
    args = ap.parse_args()
    src = os.path.abspath(args.src)
    lib_dirs = [os.path.abspath(x) for x in args.lib]
    # walk up from src looking for a 'cxf' root or Buildings/
    cur = os.path.dirname(src)
    for _ in range(12):
        if os.path.isdir(os.path.join(cur, "Buildings")):
            lib_dirs.append(cur)
            break
        if os.path.basename(cur) == "cxf" and os.path.isdir(os.path.join(cur, "Buildings")):
            lib_dirs.append(cur)
            break
        parent = os.path.dirname(cur)
        if parent == cur:
            break
        cur = parent
    # unique preserve
    seen = set()
    libs = []
    for d in lib_dirs:
        if d not in seen:
            seen.add(d)
            libs.append(d)
    out, warnings = flatten(src, libs, parse_overrides(args.param), args.root_id, args.drop_inactive)
    os.makedirs(os.path.dirname(os.path.abspath(args.dst)) or ".", exist_ok=True)
    with open(args.dst, "w", encoding="utf-8") as f:
        json.dump(out, f, indent=2)
        f.write("\n")
    g = out["@graph"]
    root = g[0]
    n_elem = len(as_list(getf(root, "containsBlock")))
    print(f"wrote {args.dst} nodes={len(g)} elementaries={n_elem} root={root['@id']} type={root['@type']}")
    for w in warnings:
        print("warning:", w, file=sys.stderr)


if __name__ == "__main__":
    main()
