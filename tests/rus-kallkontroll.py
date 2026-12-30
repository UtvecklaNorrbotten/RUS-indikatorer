"""Jämför källornas nya värden med de publicerade serierna före uppdatering."""
import json
import math
import subprocess
from pathlib import Path


def observations(data):
    points = {}
    for region, *codes, values in data["series"]:
        labels = tuple(options[i] for options, i in zip((data["dimensions"] or {}).values(), codes, strict=True))
        for year, value in zip(data["years"], values, strict=True):
            if value is not None:
                key = (region, year, *labels)
                assert key not in points and math.isfinite(value) and value >= 0, key
                points[key] = value
    return points


for page in ("3.3/1", "3.4/1", "3.4/2", "4.1/1", "4.2/4", "4.2/4/punktlighet", "4.3/1"):
    path = Path(page, "data.json")
    before = observations(json.loads(subprocess.check_output(["git", "show", f"HEAD:{path}"])))
    after = observations(json.loads(path.read_text(encoding="utf-8")))
    missing = before.keys() - after.keys()
    assert not missing, (page, "Tidigare värden saknas", len(missing), sorted(missing)[:3])
    revised = [k for k, v in before.items() if not math.isclose(after[k], v, abs_tol=1e-8)]
    print(page, len(before), "jämförda värden,", len(revised), "reviderade,", len(after)-len(before), "nya")
    for key in revised[:3]:
        print(key, before[key], "→", after[key])
    if page in {"3.4/1", "4.1/1", "4.2/4/punktlighet", "4.3/1"}:
        assert max(after.values()) <= 100, page
    if page == "4.2/4":
        assert all(v == int(v) for v in after.values())
