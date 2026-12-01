#!/usr/bin/env python3
"""Validate an architecture spec (YAML) and write it as JSON for the journey mechanism.

  python3 tools/spec_to_json.py ../../../specs/hybrid-watsonx-bdc.yaml          # writes specs/hybrid-watsonx-bdc.json
  python3 tools/spec_to_json.py my.yaml --out specs/my.json

Checks: unique ids, every flow/via references a component, every flow stage exists, status values,
zone references. Exit code 1 with a list of problems if anything is wrong. Needs PyYAML.
"""
import argparse, json, sys
from pathlib import Path

import yaml

STATUS = {"confirmed", "assumption", "open"}
TYPES = {"request", "identity", "semantic", "data", "action"}


def validate(d):
    errs = []
    zones = {z["id"] for z in d.get("zones", [])}
    comps = d.get("components", [])
    ids = [c["id"] for c in comps]
    if len(ids) != len(set(ids)):
        errs.append("duplicate component ids")
    idset = set(ids)
    for c in comps:
        if c.get("zone") not in zones:
            errs.append(f"component {c['id']}: unknown zone {c.get('zone')}")
        if c.get("status", "confirmed") not in STATUS:
            errs.append(f"component {c['id']}: bad status")
    stages = {s["n"] for s in d.get("stages", [])}
    fids = [f["id"] for f in d.get("flows", [])]
    if len(fids) != len(set(fids)):
        errs.append("duplicate flow ids")
    for f in d.get("flows", []):
        for k in ("from", "to"):
            if f[k] not in idset:
                errs.append(f"flow {f['id']}: unknown component {f[k]}")
        for v in f.get("via", []):
            if v not in idset:
                errs.append(f"flow {f['id']}: unknown via {v}")
        if f["stage"] not in stages:
            errs.append(f"flow {f['id']}: unknown stage {f['stage']}")
        if f["type"] not in TYPES:
            errs.append(f"flow {f['id']}: bad type {f['type']}")
        if f.get("status", "confirmed") not in STATUS:
            errs.append(f"flow {f['id']}: bad status")
    for s in d.get("stages", []):
        if not any(f["stage"] == s["n"] for f in d.get("flows", [])):
            errs.append(f"stage {s['n']} has no flows")
    return errs


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("spec")
    ap.add_argument("--out")
    a = ap.parse_args()
    d = yaml.safe_load(Path(a.spec).read_text())
    errs = validate(d)
    if errs:
        print("spec problems:\n  " + "\n  ".join(errs))
        sys.exit(1)
    out = Path(a.out) if a.out else Path(__file__).resolve().parent.parent / "specs" / f"{d['meta']['id']}.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(d, indent=1))
    print(f"ok: {len(d['components'])} components, {len(d['flows'])} flows, {len(d['stages'])} stages -> {out}")


if __name__ == "__main__":
    main()
