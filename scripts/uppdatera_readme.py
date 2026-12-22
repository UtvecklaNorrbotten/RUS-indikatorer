"""Bygg tabellen från indikatorernas inställningar och sparade filer."""
import json
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
START = "<!-- indikatorer:start -->"
END = "<!-- indikatorer:slut -->"
BASE = "https://utvecklanorrbotten.github.io/RUS-indikatorer/"


def read_json(path):
    return json.loads((ROOT / path).read_text(encoding="utf-8"))


def sort_key(key):
    goal, number, *view = key.split("/")
    return (*map(int, goal.split(".")), int(number), view)


def cell(text):
    return " ".join(text.split()).replace("|", r"\|")


def table():
    pages = read_json("assets/indikatorer.json")
    documents = read_json("assets/dokumentindikatorer.json")
    if pages.keys() & documents.keys():
        raise ValueError("Samma indikator finns i båda registren")
    pages.update(documents)
    details = read_json("scripts/readme_kallor.json")
    rows = ["| Nummer | Öppna indikatorsidan | Källa | Data på GitHub |",
            "| --- | --- | --- | --- |"]
    for key in sorted(pages, key=sort_key):
        folder = ROOT / key
        if not all((folder / f).is_file() for f in ("index.html", "data.json")):
            continue
        page = pages[key]
        title = cell(page["title"]).replace("[", r"\[").replace("]", r"\]")
        source = page["source"]
        # Behåll tabellnummer och länkar bara så länge källan är densamma.
        if key in details and details[key][0] == source:
            source = details[key][1]
        number = "/".join(key.split("/")[:2])
        path = quote(key)
        files = f"[JSON]({path}/data.json)"
        if (folder / "data.csv").is_file():
            files += f" · [CSV]({path}/data.csv)"
        rows.append(f"| {number} | [{title}]({BASE}{path}/) | {cell(source)} | {files} |")
    if len(rows) == 2:
        raise ValueError("Hittade inga indikatorsidor med data")
    return "\n".join(rows)


if __name__ == "__main__":
    path = ROOT / "README.md"
    original = path.read_text(encoding="utf-8")
    if original.count(START) != 1 or original.count(END) != 1:
        raise ValueError("Kontrollera tabellens markörer i README.md")
    before, rest = original.split(START)
    _, after = rest.split(END)
    updated = before + START + "\n\n" + table() + "\n\n" + END + after
    if updated != original:
        path.write_text(updated, encoding="utf-8")
