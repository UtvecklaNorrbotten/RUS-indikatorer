"""Bygg SVG-banor för Norrbotten från den rikstäckande TopoJSON-filen."""
import json
from pathlib import Path

from pyproj import Transformer
from shapely import Polygon, coverage_is_valid, union_all

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "indata/kartor/Kommun_Sweref99TM_region.json"
OUTPUT = ROOT / "assets/norrbotten-kommuner.json"


def build():
    data = json.loads(SOURCE.read_text(encoding="utf-8"))
    sx, sy = data["transform"]["scale"]
    tx, ty = data["transform"]["translate"]
    project = Transformer.from_crs(4326, 3006, always_xy=True)

    def decode(index):
        x = y = 0
        points = []
        for dx, dy in data["arcs"][index if index >= 0 else ~index]:
            x += dx
            y += dy
            east, north = project.transform(tx + sx * x, ty + sy * y)
            points.append((east, -north))
        return points if index >= 0 else points[::-1]

    polygons = {}
    for region in data["objects"][SOURCE.stem]["geometries"]:
        code = region["properties"]["KnKod"]
        if not code.startswith("25"):
            continue
        if region["type"] != "Polygon" or len(region["arcs"]) != 1 or code in polygons:
            raise ValueError(f"Kontrollera ändrad geometri för {code}")
        ring = []
        for index in region["arcs"][0]:
            points = decode(index)
            if ring and ring[-1] != points[0]:
                raise ValueError(f"Glipa i gränsen för {code}")
            ring.extend(points[1:] if ring else points)
        if ring[0] != ring[-1] or not Polygon(ring).is_valid:
            raise ValueError(f"Ogiltig kommungräns för {code}")
        polygons[code] = Polygon(ring)

    shapes = list(polygons.values())
    if len(shapes) != 14 or not coverage_is_valid(shapes):
        raise ValueError("Kontrollera kommunantal och gemensamma gränser")
    county = union_all(shapes)
    # Både kommun- och länsfilen har en inre ring i västra Norrbotten.
    if county.geom_type != "Polygon" or len(county.interiors) != 1:
        raise ValueError("Kontrollera länets sammanhängande yta")
    left, top, right, bottom = county.bounds
    # Kartans enhet är 100 meter. SVG har positiv y-riktning nedåt.
    features = {}
    for code, shape in polygons.items():
        points = [f"{(x-left)/100:.4f},{(y-top)/100:.4f}" for x, y in shape.exterior.coords[:-1]]
        features[code] = "M" + " ".join(points) + "Z"
    result = dict(viewBox=[0, 0, (right-left)/100, (bottom-top)/100],
                  features=features, source=SOURCE.name)
    OUTPUT.write_text(json.dumps(result, separators=(",", ":")) + "\n", encoding="utf-8")


if __name__ == "__main__":
    build()
