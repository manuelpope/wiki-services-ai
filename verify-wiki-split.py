#!/usr/bin/env python3
"""
Verificador para la wiki split-file (index.html + assets/styles.css + assets/app.js).

Deriva de scripts/verify-wiki.py del skill static-html-wiki-with-svg-diagrams,
adaptado a la sección 15 (split-file layout): resuelve los assets externos
primero y luego aplica los mismos gates contra los archivos reales.
"""
import os
import re
import sys
import shutil
import subprocess
import xml.etree.ElementTree as ET

from bs4 import BeautifulSoup

PASS = 0
FAIL = 0
LOG = []


def ok(msg):
    global PASS
    print(f"[OK]   {msg}")
    PASS += 1


def bad(msg):
    global FAIL, LOG
    print(f"[FAIL] {msg}")
    FAIL += 1
    LOG.append(msg)


def main(root: str) -> int:
    global PASS, FAIL, LOG
    PASS = FAIL = 0
    LOG = []

    html_path = os.path.join(root, "index.html")
    css_path = os.path.join(root, "assets", "styles.css")
    js_path = os.path.join(root, "assets", "app.js")

    for p in (html_path, css_path, js_path):
        if not os.path.exists(p):
            bad(f"falta: {p}")
            return 1

    with open(html_path, "rb") as f:
        raw_bytes = f.read()
    raw = raw_bytes.decode("utf-8")
    css = open(css_path, encoding="utf-8").read()
    js = open(js_path, encoding="utf-8").read()
    sz = len(raw_bytes)

    # 1. Size (wikis largos legítimamente superan 100 KB)
    if sz > 20000:
        ok(f"size {sz} bytes")
    else:
        bad(f"size {sz} bytes (demasiado pequeño)")

    # 2. WebKit round-trip (sólo macOS: en Linux el check se omite)
    if shutil.which("textutil"):
        r = subprocess.run(
            ["textutil", "-convert", "html", "-output", "/tmp/_ms_check.html", html_path],
            capture_output=True,
        )
        if r.returncode == 0:
            ok("textutil round-trip")
        else:
            bad(f"textutil failed rc={r.returncode}")
    else:
        ok("textutil round-trip (omitido: no es macOS)")

    # 3. CSS + JS externos resueltos
    if len(css) > 8000:
        ok(f"CSS {len(css)} bytes (assets/styles.css)")
    else:
        bad(f"CSS solo {len(css)} bytes")

    ob, cb = js.count("{"), js.count("}")
    op, cp = js.count("("), js.count(")")
    if ob == cb:
        ok(f"JS braces {ob}/{cb}")
    else:
        bad(f"JS braces {ob}/{cb}")
    if op == cp:
        ok(f"JS parens {op}/{cp}")
    else:
        bad(f"JS parens {op}/{cp}")

    # 3b. node --check (todos los scripts del proyecto)
    js_files = sorted(set(re.findall(r'<script[^>]+src="(assets/[^"]+\.js)"', raw)))
    for jf in js_files:
        r = subprocess.run(["node", "--check", jf], capture_output=True)
        if r.returncode == 0:
            ok(f"node --check {jf}")
        else:
            bad(f"node --check falló ({jf}): " + r.stderr.decode()[:200])

    # 3c. paths relativos (nunca absolutos)
    absolute = re.findall(r'(?:src|href)="/(?:Users|home|var|tmp|opt)', raw)
    if not absolute:
        ok("sin paths absolutos")
    else:
        bad(f"paths absolutos: {absolute}")

    # 3d. links a assets presentes
    for rel in re.findall(r'(?:src|href)="(assets/[^"]+)"', raw):
        if os.path.exists(os.path.join(root, rel)):
            ok(f"asset referenciado existe: {rel}")
        else:
            bad(f"asset referenciado NO existe: {rel}")

    # 4. Structure: sections + nav links + anchors
    soup = BeautifulSoup(raw, "html.parser")
    sections = [s.get("id") for s in soup.find_all("section") if s.get("id")]
    aside = soup.find("aside")
    nav_hrefs = [a.get("href", "").lstrip("#") for a in aside.find_all("a")] if aside else []
    missing = [h for h in nav_hrefs if h and h not in sections]
    if missing:
        bad(f"missing anchors: {missing}")
    elif len(sections) < 8:
        bad(f"solo {len(sections)} sections")
    else:
        ok(f"{len(sections)} sections, {len(nav_hrefs)} nav links, 0 missing anchors")

    # 5. SVG XML validity
    svgs = re.findall(r"<svg [^>]*>.*?</svg>", raw, re.DOTALL)
    valid = 0
    bad_idx = []
    for i, s in enumerate(svgs, 1):
        try:
            ET.fromstring(s)
            valid += 1
        except ET.ParseError as e:
            bad_idx.append((i, str(e)))
    if valid == len(svgs):
        ok(f"{valid}/{len(svgs)} SVGs XML-valid")
    else:
        bad(f"SVG {valid}/{len(svgs)} XML-valid -> {bad_idx[:3]}")

    # 5b. var() dentro de SVG con fallback literal
    no_fallback = []
    for i, s in enumerate(svgs, 1):
        if re.search(r'viewBox="0 0 \d+ \d+"', s):
            for m in re.finditer(r"var\((--[a-z0-9-]+)\)", s):
                no_fallback.append((i, m.group(1)))
    if not no_fallback:
        ok("todo var() en SVG tiene fallback literal")
    else:
        bad(f"var() sin fallback en SVG: {sorted(set(no_fallback))[:8]}")

    # 5c. Tags HTML dentro de <text> de SVG — el parser HTML abandona el modo SVG
    #     y todo lo que viene después se renderiza como HTML roto.
    HTML_TAGS = ["br", "b", "strong", "em", "i", "p", "table", "tr", "td",
                 "span", "div", "code", "ul", "li", "a"]
    html_in_svg = []
    for i, s in enumerate(svgs, 1):
        sid_m = re.search(r'id="([^"]+)"', s)
        sid = sid_m.group(1) if sid_m else f"svg#{i}"
        for t in re.findall(r"<text\b[^>]*>(.*?)</text>", s, re.DOTALL):
            for tag in HTML_TAGS:
                if re.search(r"<%s\b" % tag, t):
                    html_in_svg.append((sid, tag, t[:60]))
    if not html_in_svg:
        ok("sin tags HTML dentro de <text> de SVG")
    else:
        bad(f"tags HTML en <text> de SVG (rompe el parser): {html_in_svg[:4]}")

    # 5d. Textos que se salen del viewBox — se dibujan fuera del marco y se
    #     superponen con el borde o con el siguiente bloque.
    overflow = []
    for idx, s in enumerate(svgs, 1):
        sid_m = re.search(r'id="([^"]+)"', s)
        sid = sid_m.group(1) if sid_m else f"svg#{idx}"
        vb = re.search(r'viewBox="0 0 (\d+) (\d+)"', s)
        if not vb:
            continue
        W, H = int(vb.group(1)), int(vb.group(2))
        if W <= 200:            # iconos 24x24: no aplica
            continue
        for m in re.finditer(r'<text\b([^>]*)>(.*?)</text>', s, re.DOTALL):
            attrs, body = m.group(1), m.group(2)
            body = re.sub(r'<[^>]+>', '', body).strip()
            if not body:
                continue
            xm = re.search(r'\bx="([\d.]+)"', attrs)
            ym = re.search(r'\by="([\d.]+)"', attrs)
            if not xm or not ym:
                continue
            x, y = float(xm.group(1)), float(ym.group(1))
            fs_m = re.search(r'font-size="([\d.]+)"', attrs)
            fs = float(fs_m.group(1)) if fs_m else 12
            ancho = len(body) * fs * 0.52
            if 'text-anchor="middle"' in attrs:
                izq, der = x - ancho / 2, x + ancho / 2
            elif 'text-anchor="end"' in attrs:
                izq, der = x - ancho, x
            else:
                izq, der = x, x + ancho
            if der > W - 2 or izq < 2 or y > H - 2:
                overflow.append((sid, body[:40], round(izq), round(der), W, round(y), H))
    if not overflow:
        ok("0 textos fuera del viewBox")
    else:
        bad(f"{len(overflow)} textos fuera del viewBox: {overflow[:4]}")

    # 6. CJK scan
    cjk = sum(
        1
        for ch in raw
        if (0x3400 <= ord(ch) <= 0x4DBF)
        or (0x4E00 <= ord(ch) <= 0x9FFF)
        or (0x3040 <= ord(ch) <= 0x309F)
        or (0x30A0 <= ord(ch) <= 0x30FF)
        or (0xAC00 <= ord(ch) <= 0xD7AF)
        or (0xFF00 <= ord(ch) <= 0xFFEF)
    )
    if cjk == 0:
        ok("0 CJK contamination")
    else:
        bad(f"{cjk} CJK hits")

    # 6b. splice scan sobre prosa renderizada
    prose = re.sub(r"<svg\b.*?</svg>", "", raw, flags=re.DOTALL)
    prose = re.sub(r"<style>.*?</style>", "", prose, flags=re.DOTALL)
    prose = re.sub(r"<script>.*?</script>", "", prose, flags=re.DOTALL)
    # El código literal (logs, excepciones, nombres de métrica, identificadores)
    # es camelCase por naturaleza: el splice scan busca corruptelas de prosa,
    # no nombres propios de una biblioteca. Se excluye del análisis.
    prose = re.sub(r"<pre\b.*?</pre>", " ", prose, flags=re.DOTALL)
    prose = re.sub(r"<code\b.*?</code>", " ", prose, flags=re.DOTALL)
    prose = re.sub(r"<[^>]+>", " ", prose)
    splices = re.findall(r"\b[a-záéíóúñ]{2,}[A-ZÁÉÍÓÚÑ][a-záéíóúñ]{1,}\b", prose)
    if not splices:
        ok("0 mixed-case splices")
    else:
        bad(f"mixed-case splices: {sorted(set(splices))[:8]}")

    # 7. Sequence diagram overlap (ninguna con viewBox 820 520, pero se corre igual)
    seq_match = re.search(r'<svg viewBox="0 0 820 520".*?</svg>', raw, re.DOTALL)
    if seq_match:
        seq = seq_match.group(0)
        lanes = [160, 410, 660]
        overlaps = 0
        for x, y, t in re.findall(
            r'<text class="msg-text" x="([^"]+)" y="([^"]+)">(.*?)</text>', seq
        ):
            x, y = float(x), float(y)
            text = t.replace("&amp;", "&")
            w = len(text) * 5.5
            for lane in lanes:
                if x - w / 2 - 3 <= lane <= x + w / 2 + 3:
                    overlaps += 1
        if overlaps == 0:
            ok("0 lifeline/texto overlaps")
        else:
            bad(f"{overlaps} overlaps in sequence diagram")
    else:
        ok("no sequence diagram (skipping overlap check)")

    # 8. Theme toggle present (JS handler + data-theme override en CSS)
    if "theme-toggle" in raw and "data-theme" in css and "toggleTheme" in js:
        ok("theme toggle present (html + css + js)")
    else:
        bad("theme toggle missing")

    # 9. No auto dark-mode
    n_pref = raw.count("prefers-color-scheme") + css.count("prefers-color-scheme")
    if n_pref == 0:
        ok("no auto dark-mode (light by default)")
    else:
        bad(f"{n_pref} prefers-color-scheme blocks")

    # 10. WebKit render to PNG (sólo macOS: en Linux el check se omite)
    if shutil.which("qlmanage"):
        r3 = subprocess.run(["qlmanage", "-t", "-s", "1400", "-o", "/tmp/", html_path], capture_output=True)
        png_path = f"/tmp/{os.path.basename(html_path)}.png"
        if os.path.exists(png_path) and os.path.getsize(png_path) > 5000:
            ok(f"PNG render {os.path.getsize(png_path)} bytes")
        else:
            bad("PNG render missing or too small")
    else:
        ok("PNG render (omitido: no es macOS)")

    # 11. Elementos interactivos esperados
    expected_dom = [
        "theme-toggle", "to-top", "progress-bar", "nav-filter",
        "anat-select", "contract-change", "sim-latency", "sim-errors", "sim-protection",
    ]
    miss = [d for d in expected_dom if f'id="{d}"' not in raw]
    if not miss:
        ok(f"{len(expected_dom)} controles interactivos presentes")
    else:
        bad(f"controles interactivos ausentes: {miss}")

    # 12. Clases de animación CSS presentes
    anim_classes = ["flow-dash", "d-box", "d-led", "d-bar", "d-gear", "wave", "anim-paused"]
    miss_c = [c for c in anim_classes if f".{c}" not in css]
    if not miss_c:
        ok(f"{len(anim_classes)} clases de animación definidas")
    else:
        bad(f"clases de animación ausentes: {miss_c}")

    # 13. keyframes
    kf = re.findall(r"@keyframes\s+([a-zA-Z0-9_-]+)", css)
    if len(kf) >= 8:
        ok(f"{len(kf)} @keyframes definidos: {', '.join(kf[:6])}…")
    else:
        bad(f"solo {len(kf)} @keyframes")

    # 14. Dominio público consistente en las etiquetas de publicación
    def host_de(url):
        return re.sub(r"^https?://", "", url).split("/")[0].split(":")[0]

    hosts = set()
    for rx in (
        r'<link rel="canonical" href="(https?://[^"]+)"',
        r'<meta property="og:url" content="(https?://[^"]+)"',
        r'<meta property="og:image" content="(https?://[^"]+)"',
        r'<meta name="twitter:image" content="(https?://[^"]+)"',
    ):
        for m in re.finditer(rx, raw):
            hosts.add(host_de(m.group(1)))

    for fname, rx in (
        ("robots.txt", r"^Sitemap:\s*(https?://\S+)"),
        ("sitemap.xml", r"<loc>(https?://[^<]+)</loc>"),
    ):
        fpath = os.path.join(root, fname)
        if os.path.exists(fpath):
            with open(fpath, encoding="utf-8") as fh:
                for m in re.finditer(rx, fh.read(), re.M):
                    hosts.add(host_de(m.group(1)))

    if len(hosts) == 1:
        ok(f"dominio único en las etiquetas: {hosts.pop()}")
    elif not hosts:
        bad("no se encontró ningún dominio en canonical / og / sitemap")
    else:
        bad(f"varios dominios en las etiquetas de publicación: {sorted(hosts)} (usa set-domain.py)")

    # 15. Etiquetas en línea sin contenido de bloque dentro
    #     Un <strong> sin cerrar deja todo lo que viene después en negrita
    #     y anida las secciones dentro del elemento de línea.
    INLINE = {"strong", "em", "b", "i", "code", "a", "kbd", "span", "small", "sup", "sub"}
    BLOCK = {"p", "div", "section", "table", "thead", "tbody", "tr", "td", "th",
             "ul", "ol", "li", "h1", "h2", "h3", "h4", "h5", "h6", "pre", "blockquote"}
    intruders = []
    for tag in soup.find_all(list(INLINE)):
        for child in tag.find_all(list(BLOCK)):
            intruders.append(f"<{tag.name}> contiene <{child.name}>")
            break
    if not intruders:
        ok("ninguna etiqueta en línea contiene bloques")
    else:
        bad(f"etiquetas en línea con bloques dentro: {sorted(set(intruders))[:5]}")

    # 16. Cada <section> cuelga directamente de <main>
    orphans = [s.get("id") for s in soup.find_all("section")
               if s.get("id") and s.parent.name != "main"]
    if not orphans:
        ok("todas las secciones cuelgan de <main>")
    else:
        bad(f"secciones anidadas dentro de otro elemento: {orphans[:6]}")

    print()
    print("=" * 64)
    print(f"Resumen: {PASS} OK / {FAIL} FAIL")
    if FAIL:
        print(f"Fallos: {LOG}")
        return 1
    return 0


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("usage: verify-wiki-split.py <project-dir>", file=sys.stderr)
        sys.exit(2)
    sys.exit(main(sys.argv[1]))
