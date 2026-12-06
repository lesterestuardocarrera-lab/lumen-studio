"""Convierte una Biblia del formato JSON de scrollmapper/bible_databases
al formato compacto de Lumen: {"id","name","books":[[ [versos del cap 1], ... ], ...]}.
Uso: python3 scripts/convert-bible.py ENTRADA.json SALIDA.json ID "Nombre"
"""
import json, re, sys

src, dst, vid, name = sys.argv[1:5]
data = json.load(open(src, encoding="utf-8"))

def clean(text, first):
    t = re.sub(r"\s+", " ", text).strip()
    # La RV1909 escribe en mayúsculas la primera palabra de cada capítulo o salmo
    # ("EN el principio", "JEHOVÁ es mi pastor"): se pasa a formato normal.
    t = re.sub(r"\b([A-ZÁÉÍÓÚÑ])([A-ZÁÉÍÓÚÑ]+)\b", lambda m: m.group(1) + m.group(2).lower(), t)
    return t

books = []
for b in data["books"]:
    chapters = []
    for c in b["chapters"]:
        chapters.append([clean(v["text"], v["verse"] == 1) for v in c["verses"]])
    books.append(chapters)
assert len(books) == 66, len(books)
json.dump({"id": vid, "name": name, "books": books}, open(dst, "w", encoding="utf-8"),
          ensure_ascii=False, separators=(",", ":"))
print(dst, sum(len(v) for b in books for v in b), "versículos")
