#!/usr/bin/env python3
"""Adapt an OCE flattened monomorphic CXF document so the obc parser can load it.

OCE fixtures type the composite root as the class IRI and list ports on
containsBlock instances via hasInput/hasOutput/hasParameter. obc expects the
root @type to be S231:Block / S231P:Block, and each contained instance to have
S231:hasInstance links to those ports. Class IRIs on instances are kept so
obc can resolve the elementary CDL class files.
"""
from __future__ import annotations
import json, sys, os, copy

BLOCK_TYPES = {"S231:Block", "S231P:Block", "S231:ElementaryBlock", "S231P:ElementaryBlock"}


def as_list(v):
    if v is None:
        return []
    if isinstance(v, list):
        return v
    return [v]


def ids_of(field):
    out = []
    for item in as_list(field):
        if isinstance(item, dict) and "@id" in item:
            out.append({"@id": item["@id"]})
    return out


def root_node(graph):
    contained = set()
    for n in graph:
        for item in as_list(n.get("S231:containsBlock") or n.get("S231P:containsBlock")):
            if isinstance(item, dict) and "@id" in item:
                contained.add(item["@id"])
    candidates = [n for n in graph if (n.get("S231:containsBlock") or n.get("S231P:containsBlock")) and n.get("@id") not in contained]
    if len(candidates) == 1:
        return candidates[0]
    # fall back: node whose @type is a G36/Utilities class IRI, not a CDL elementary
    for n in graph:
        t = str(n.get("@type") or "")
        if t not in BLOCK_TYPES and "containsBlock" in "".join(n.keys()) and n.get("@id") not in contained:
            return n
    raise SystemExit("could not identify composite root")


def adapt(doc: dict) -> dict:
    doc = copy.deepcopy(doc)
    ctx = doc.setdefault("@context", {})
    if isinstance(ctx, dict):
        ctx.setdefault("S231", "http://data.ashrae.org/S231#")
        # obc normalizeCxf rewrites ex: to this IRI; keep it even if the doc uses `base`.
        ctx.setdefault("ex", ctx.get("base") or "http://example.org#")
    graph = doc["@graph"]
    root = root_node(graph)
    # Remember original class for comments / sidecar
    root["_oce_class"] = root.get("@type")
    # parser's main-node test is @type in {S231P:Block, S231P:ElementaryBlock}
    if root.get("@type") not in BLOCK_TYPES:
        root["@type"] = "S231:Block"
    # drop the helper key from output later
    oce_class = root.pop("_oce_class", None)

    for n in graph:
        # Synthesize hasInstance for every contained block (and any node with ports).
        ports = (
            ids_of(n.get("S231:hasInput") or n.get("S231P:hasInput"))
            + ids_of(n.get("S231:hasOutput") or n.get("S231P:hasOutput"))
            + ids_of(n.get("S231:hasParameter") or n.get("S231P:hasParameter"))
        )
        if ports and "S231:hasInstance" not in n and "S231P:hasInstance" not in n:
            # only for class instances, not the root typed as S231:Block (root uses hasInput etc. directly)
            t = str(n.get("@type") or "")
            if t not in BLOCK_TYPES and t.startswith("http"):
                n["S231:hasInstance"] = ports
    doc["_oce_adapt"] = {"root_id": root.get("@id"), "original_root_type": oce_class}
    # JSON-LD tools may not like unknown keys at the top; keep sidecar out of the file we'll feed obc.
    return doc, {"root_id": root.get("@id"), "original_root_type": oce_class}


def main():
    src, dst = sys.argv[1], sys.argv[2]
    doc = json.load(open(src))
    adapted, meta = adapt(doc)
    adapted.pop("_oce_adapt", None)
    os.makedirs(os.path.dirname(os.path.abspath(dst)) or ".", exist_ok=True)
    json.dump(adapted, open(dst, "w"), indent=2)
    open(dst + ".meta.json", "w").write(json.dumps(meta, indent=2) + "\n")
    print(f"adapted {src} -> {dst}")
    print(json.dumps(meta))


if __name__ == "__main__":
    main()
