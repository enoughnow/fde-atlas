"""Compile the bilingual lesson files into a single self-contained HTML document."""
import argparse
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
HOME = "forward-deployed-engineer"
LANG = ("zh", "en")


def read(path):
    return (ROOT / path).read_text(encoding="utf-8")


def pair(values):
    if not (isinstance(values, list) and len(values) == 2 and
            all(isinstance(x, str) and x.strip() for x in values)):
        raise ValueError(f"Expected [Chinese, English], got {values!r}")
    return dict(zip(LANG, values))


def dump(data):
    return (json.dumps(data, ensure_ascii=False, separators=(",", ":"))
            .replace("<", "\\u003c").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029"))


def empty_map(title):
    return {"map": {"name": pair(title), "nodes": []}, "en": {}, "zh": {}, "resources": {}}


def lesson(path, item, key):
    if key in path["en"] or not re.fullmatch("[a-z0-9-]+", key):
        raise ValueError(f"Duplicate or invalid lesson key {key}")
    label, text = pair(item["title"]), pair(item["body"])
    path["map"]["nodes"].append({"type": "topic", "id": key, **label})
    for lang in LANG:
        path[lang][key] = {"title": label[lang], "body": text[lang]}
    path["resources"][key] = {"free": []}
    return key


def compile_atlas():
    guide = json.loads(read("field-guide.json"))
    catalog = {HOME: empty_map(["FDE 现场手册", "FDE field guide"])}
    branches, sections, links = {}, [], {}
    for file in sorted((ROOT / "content").glob("*.json")):
        page = json.loads(file.read_text(encoding="utf-8"))
        slug = page["slug"]
        if not re.fullmatch("[a-z0-9-]+", slug) or file.stem != slug or slug in catalog:
            raise ValueError(f"Invalid path {slug}")
        path = catalog[slug] = empty_map(page["title"])
        branches[slug] = []
        links[slug] = []
        for i, group in enumerate(page["groups"], 1):
            rows = []
            for j, item in enumerate(group["lessons"], 1):
                key = lesson(path, item, item.get("id", f"g{i}-{j}"))
                rows.append([key, []])
            if not rows:
                raise ValueError(f"Empty group in {file}")
            branches[slug].append({**pair(group["title"]), "rows": rows})
        if not branches[slug]:
            raise ValueError(f"Empty path in {file}")

    for part in guide:
        rows, section_maps = [], []
        for row in part["rows"]:
            key = lesson(catalog[HOME], row, row["id"])
            rows.append({"key": key, "maps": row["maps"]})
            section_maps.extend(row["maps"])
            for slug in row["maps"]:
                if slug not in links:
                    raise ValueError(f"Unknown path {slug}")
                links[slug].extend(s for s in row["maps"] if s != slug)
        sections.append({**pair(part["title"]), "short": pair(part["short"]),
                         "icon": part["icon"], "rows": rows, "maps": section_maps,
                         "ids": [r["key"] for r in rows]})

    assigned = {slug for part in sections for slug in part["maps"]}
    if assigned != set(links):
        raise ValueError(f"Unreachable paths {set(links) - assigned}")
    for a, b in json.loads(read("connections.json")):
        if a == b:
            raise ValueError(f"Self link for {a}")
        links[a].append(b)
        links[b].append(a)
    for slug, neighbors in links.items():
        if not neighbors:
            raise ValueError(f"No connections for {slug}")
        catalog[slug]["map"]["nodes"].append({
            "id": "related", "type": "linksgroup", "zh": "关联路线", "en": "Related paths",
            "links": [{"href": "#" + key, **catalog[key]["map"]["name"]}
                      for key in dict.fromkeys(neighbors)]})
    return catalog, branches, sections


def reference_links():
    """Read the independent, bilingual directory of official roadmap links."""
    result, seen = [], set()
    for group, slug, zh, en, path in json.loads(read("references.json")):
        if group not in {"role", "skill", "beginner", "practice"}:
            raise ValueError(f"Invalid reference category {group}")
        if slug in seen or not re.fullmatch(r"[a-z0-9-]+", slug):
            raise ValueError(f"Duplicate or invalid reference {slug}")
        if not re.fullmatch(r"(?:best-practices/)?[a-z0-9-]+(?:\?r=[a-z0-9-]+)?", path):
            raise ValueError(f"Invalid reference address {path}")
        seen.add(slug)
        result.append({"slug": slug, "category": group, "label": pair([zh, en]),
                       "href": "https://roadmap.sh/" + path})
    return result


def render():
    atlas, branches, sections = compile_atlas()
    counts = {"paths": len(branches), "lessons": sum(len(p["en"]) for p in atlas.values())}
    payload = {"atlas": atlas, "subjectBranches": branches,
               "fieldSections": sections, "stats": counts, "references": reference_links()}
    data = "\n".join(f"const {name} = {dump(value)};" for name, value in payload.items())

    def embed(match):
        file = match[1]
        tag = "style" if file.endswith(".css") else "script"
        text = data if file == "content.js" else read("app/" + file)
        if "</" + tag in text.lower():
            raise ValueError(f"Unexpected closing tag in {file}")
        return f"<{tag}>\n{text.strip()}\n</{tag}>"

    page = re.sub(r'(?:<link rel="stylesheet" href="|<script src=")([^"]+)"(?:></script>|>)',
                  embed, read("app/index.html"))
    page = page.replace("</head>", "<!--\n" + read("LICENSE").strip() + "\n-->\n</head>")
    print(f"{counts['paths']} paths, {counts['lessons']} bilingual lessons")
    return page.encode("utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Verify the checked-in HTML")
    args = parser.parse_args()
    output = ROOT / "docs/index.html"
    html = render()
    if args.check:
        if html != output.read_bytes():
            raise SystemExit("Run python build.py to refresh docs/index.html")
    else:
        output.parent.mkdir(exist_ok=True)
        output.write_bytes(html)
    print(f"{len(html):,} bytes")
