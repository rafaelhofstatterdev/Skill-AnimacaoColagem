#!/usr/bin/env python3
"""
Busca e baixa imagens reais do Wikimedia Commons (fotos de pessoas, capas, mapas, gravuras)
para tratar no estilo editorial com stylize_photo.py.

Uso:
  python scripts/fetch_commons.py --query "Caio Prado Júnior" --list
  python scripts/fetch_commons.py --query "Caio Prado Júnior" --pick 0 --out public/doc25d/raw/caio_prado.jpg
  python scripts/fetch_commons.py --query "Caio Prado Júnior" --wikipedia pt --pick 0 --out raw/caio.jpg

--list mostra os candidatos (título, licença, autor, tamanho). --pick N baixa o candidato N e
grava <out>.credits.json com a licença e a atribuição: cite-as na descrição do vídeo.
Prefira licenças livres (Public domain, CC0, CC BY, CC BY-SA). Se o Commons não tiver uma
imagem boa, procure na web, mas confira os direitos de uso antes de publicar.
"""
import argparse
import json
import re
import urllib.parse
import subprocess
from pathlib import Path

API = "https://commons.wikimedia.org/w/api.php"
UA = "animacao-colagem-skill/1.1 (https://github.com/rafaelhofstatterdev/Skill-AnimacaoColagem; editorial collage tool)"


def get(url: str) -> bytes:
    # curl do sistema: evita o erro de certificado SSL do Python instalado pelo python.org no macOS
    return subprocess.run(
        ["curl", "-sSfL", "--max-time", "30", "-A", UA, url], stdout=subprocess.PIPE, check=True
    ).stdout


def strip_html(s: str) -> str:
    return re.sub(r"<[^>]+>", "", s or "").strip()


def search(query: str, limit: int) -> list[dict]:
    params = {
        "action": "query", "format": "json", "generator": "search", "gsrsearch": f"{query} filetype:bitmap",
        "gsrnamespace": "6", "gsrlimit": str(limit), "prop": "imageinfo",
        "iiprop": "url|size|extmetadata|mime", "iiurlwidth": "1600",
    }
    data = json.loads(get(API + "?" + urllib.parse.urlencode(params)))
    pages = sorted(data.get("query", {}).get("pages", {}).values(), key=lambda p: p.get("index", 0))
    out = []
    for p in pages:
        ii = (p.get("imageinfo") or [{}])[0]
        if not ii.get("mime", "").startswith("image/"):
            continue
        md = ii.get("extmetadata", {})
        out.append({
            "title": p["title"],
            "url": ii.get("thumburl") or ii.get("url"),
            "page": ii.get("descriptionurl"),
            "size": f'{ii.get("width")}x{ii.get("height")}',
            "license": strip_html(md.get("LicenseShortName", {}).get("value", "?")),
            "artist": strip_html(md.get("Artist", {}).get("value", "?")),
        })
    return out


def wikipedia_image(title: str, lang: str) -> list[dict]:
    """Imagem principal do verbete (útil para pessoas sem foto no Commons)."""
    api = f"https://{lang}.wikipedia.org/w/api.php"
    q = {"action": "query", "format": "json", "prop": "pageimages", "piprop": "name", "titles": title, "redirects": "1"}
    pages = json.loads(get(api + "?" + urllib.parse.urlencode(q)))["query"]["pages"]
    name = next(iter(pages.values())).get("pageimage")
    if not name:
        return []
    q = {"action": "query", "format": "json", "titles": f"File:{name}", "prop": "imageinfo",
         "iiprop": "url|size|extmetadata", "iiurlwidth": "1600"}
    info = next(iter(json.loads(get(api + "?" + urllib.parse.urlencode(q)))["query"]["pages"].values()))
    ii = info["imageinfo"][0]
    md = ii.get("extmetadata", {})
    return [{
        "title": info["title"], "url": ii.get("url"), "page": ii.get("descriptionurl"),
        "size": f'{ii.get("width")}x{ii.get("height")}',
        "license": strip_html(md.get("LicenseShortName", {}).get("value", "?")),
        "artist": strip_html(md.get("Artist", {}).get("value", "?")),
    }]


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--query", required=True)
    ap.add_argument("--limit", type=int, default=10)
    ap.add_argument("--wikipedia", metavar="LANG", help="usar a imagem principal do verbete --query nesta Wikipédia (ex.: pt)")
    ap.add_argument("--list", action="store_true")
    ap.add_argument("--pick", type=int)
    ap.add_argument("--out", type=Path)
    a = ap.parse_args()

    cands = wikipedia_image(a.query, a.wikipedia) if a.wikipedia else search(a.query, a.limit)
    if a.list or a.pick is None:
        for i, c in enumerate(cands):
            print(f'[{i}] {c["title"]} | {c["size"]} | {c["license"]} | {c["artist"][:60]}\n     {c["page"]}')
        return 0
    if not a.out:
        ap.error("--pick exige --out")
    c = cands[a.pick]
    a.out.parent.mkdir(parents=True, exist_ok=True)
    a.out.write_bytes(get(c["url"]))
    Path(str(a.out) + ".credits.json").write_text(json.dumps(c, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f'[commons] {c["title"]} ({c["license"]}) -> {a.out}')
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
