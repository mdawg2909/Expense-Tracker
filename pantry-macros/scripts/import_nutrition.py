#!/usr/bin/env python3
"""
Builds shared/nutrition.generated.json from the original source files in data/raw:
  - CoFID 2021 (UK Composition of Foods Integrated Dataset), sheet "1.3 Proximates"
  - FoodData Central SR Legacy (April 2018 release), food_nutrient.csv
using data/foods.map.json to say which row each app food comes from.

Carbohydrate is reported as *available* carbohydrate, the UK label convention.
CoFID gives that directly. FDC gives carbohydrate by difference, which includes
fibre, so fibre is subtracted and the food's carbBasis records "by-difference".

Run:  python3 scripts/import_nutrition.py         (checks SHA256SUMS first)
"""
import csv, hashlib, io, json, os, sys, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "data", "raw")
COFID = "cofid-2021.xlsx"
SR = "FoodData_Central_sr_legacy_food_csv_2018-04.zip"
OUT = os.path.join(ROOT, "shared", "nutrition.generated.json")


def verify():
    sums = {}
    for line in open(os.path.join(RAW, "SHA256SUMS")):
        digest, name = line.split()
        sums[name] = digest
    for name in (COFID, SR):
        h = hashlib.sha256(open(os.path.join(RAW, name), "rb").read()).hexdigest()
        if h != sums.get(name):
            sys.exit(f"{name}: checksum does not match SHA256SUMS; download it again")
    return {n: sums[n] for n in (COFID, SR)}


def num(v, what):
    if v is None or v == "N" or v == "":
        raise ValueError(f"missing {what}")
    if v == "Tr":
        return 0.0
    return float(v)


def load_cofid():
    import openpyxl  # only the import needs it

    rows = openpyxl.load_workbook(os.path.join(RAW, COFID), read_only=True)["1.3 Proximates"].iter_rows(values_only=True)
    header = next(rows)
    col = {name: i for i, name in enumerate(header)}
    need = {"code": "Food Code", "name": "Food Name", "water": "Water (g)", "protein": "Protein (g)", "fat": "Fat (g)", "carbs": "Carbohydrate (g)", "kcal": "Energy (kcal) (kcal)"}
    for v in need.values():
        if v not in col:
            sys.exit(f"CoFID sheet has no column {v!r}")
    out = {}
    for r in rows:
        code = r[col["Food Code"]]
        if code:
            out[str(code)] = {k: r[col[v]] for k, v in need.items()}
    return out


def load_sr(ids):
    z = zipfile.ZipFile(os.path.join(RAW, SR))
    names = {os.path.basename(n): n for n in z.namelist()}
    foods = {}
    with z.open(names["food.csv"]) as f:
        for r in csv.DictReader(io.TextIOWrapper(f, "utf-8")):
            if r["fdc_id"] in ids:
                foods[r["fdc_id"]] = {"name": r["description"]}
    # 1008 energy kcal, 1003 protein, 1004 fat, 1005 carbohydrate by difference, 1079 fibre, 1051 water
    want = {"1008": "kcal", "1003": "protein", "1004": "fat", "1005": "carbs", "1079": "fibre", "1051": "water"}
    with z.open(names["food_nutrient.csv"]) as f:
        for r in csv.DictReader(io.TextIOWrapper(f, "utf-8")):
            if r["fdc_id"] in foods and r["nutrient_id"] in want:
                foods[r["fdc_id"]][want[r["nutrient_id"]]] = float(r["amount"])
    return foods


def row(ref, cofid, sr):
    """One source row as {macros, water, source, basis}."""
    if "cofid" in ref:
        c = cofid.get(ref["cofid"])
        if not c:
            raise ValueError(f"no CoFID row {ref['cofid']}")
        if c["name"] != ref["name"]:
            raise ValueError(f"CoFID {ref['cofid']} is {c['name']!r}, map expects {ref['name']!r}")
        macros = {k: num(c[k], f"{k} for CoFID {ref['cofid']}") for k in ("kcal", "protein", "carbs", "fat")}
        return macros, num(c["water"], "water"), {"db": "CoFID 2021", "code": ref["cofid"], "name": c["name"]}, "available"
    f = sr.get(ref["fdc"])
    if not f:
        raise ValueError(f"no SR Legacy food {ref['fdc']}")
    if f["name"] != ref["name"]:
        raise ValueError(f"FDC {ref['fdc']} is {f['name']!r}, map expects {ref['name']!r}")
    for k in ("kcal", "protein", "fat", "carbs"):
        if k not in f:
            raise ValueError(f"FDC {ref['fdc']} has no {k}")
    available = max(0.0, f["carbs"] - f.get("fibre", 0.0))
    macros = {"kcal": f["kcal"], "protein": f["protein"], "carbs": available, "fat": f["fat"]}
    return macros, f.get("water"), {"db": "FDC SR Legacy", "code": ref["fdc"], "name": f["name"]}, "by-difference"


def main():
    sums = verify()
    mapping = {k: v for k, v in json.load(open(os.path.join(ROOT, "data", "foods.map.json"))).items() if not k.startswith("_")}
    ids = {r["fdc"] for m in mapping.values() for r in (m, m.get("cooked") or {}) if "fdc" in r}
    cofid, sr = load_cofid(), load_sr(ids)
    foods, problems = {}, []
    for fid in sorted(mapping):
        m = mapping[fid]
        try:
            macros, water, source, basis = row(m, cofid, sr)
            entry = {
                "per100g": {"kcal": round(macros["kcal"]), "protein": round(macros["protein"], 1), "carbs": round(macros["carbs"], 1), "fat": round(macros["fat"], 1)},
                "source": source,
                "carbBasis": basis,
            }
            if "cooked" in m:
                cm, cwater, csource, _ = row(m["cooked"], cofid, sr)
                if m["yieldBy"] == "protein":
                    y = macros["protein"] / cm["protein"]
                elif m["yieldBy"] == "dryMatter":
                    y = (100 - water) / (100 - cwater)
                else:
                    raise ValueError(f"unknown yieldBy {m['yieldBy']}")
                entry["cookedYield"] = round(y, 2)
                entry["cookedSource"] = {**csource, "by": m["yieldBy"]}
            foods[fid] = entry
        except ValueError as e:
            problems.append(f"{fid}: {e}")
    if problems:
        sys.exit("Import stopped:\n  " + "\n  ".join(problems))
    doc = {"_generated": "by scripts/import_nutrition.py from data/raw; do not edit by hand", "sources": {"CoFID 2021": {"file": COFID, "sha256": sums[COFID]}, "FDC SR Legacy": {"file": SR, "sha256": sums[SR]}}, "foods": foods}
    with open(OUT, "w") as f:
        json.dump(doc, f, indent=1, sort_keys=True)
        f.write("\n")
    print(f"Wrote {len(foods)} foods to {os.path.relpath(OUT, ROOT)}")


if __name__ == "__main__":
    main()
