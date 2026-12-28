#!/usr/bin/env python3
"""Cambia el dominio público de la wiki en todos los sitios donde aparece.

Uso:
    python3 set-domain.py https://mi-dominio.com
    python3 set-domain.py mi-dominio.com          # se normaliza a https://

Toca: index.html (canonical, og:url, og:image, twitter:image),
robots.txt (Sitemap) y sitemap.xml (loc).

Cómo funciona: primero detecta qué host usa hoy la wiki como dominio propio
(leyendo sólo los sitios de arriba) y luego sustituye ese host por el nuevo.
No toca ningún otro URL, así que el namespace XML del sitemap, los enlaces
externos y las URLs de los diagramas quedan intactos.

El placeholder por defecto es https://wiki-services-ai.onrender.com
(lo que Render asigna a un Static Site llamado wiki-services-ai).
"""
import os
import re
import sys

DEFAULT = "https://wiki-services-ai.onrender.com"

FILES = ["index.html", "robots.txt", "sitemap.xml"]

# Patrones que marcan el dominio propio de la wiki.
TARGETS = [
    re.compile(r'<link rel="canonical" href="(https?://[^"/]+)'),
    re.compile(r'<meta property="og:url" content="(https?://[^"/]+)'),
    re.compile(r'<meta property="og:image" content="(https?://[^"/]+)'),
    re.compile(r'<meta name="twitter:image" content="(https?://[^"/]+)'),
    re.compile(r'^Sitemap:\s*(https?://[^/\s]+)', re.M),
    re.compile(r'<loc>(https?://[^/<]+)'),
]


def normalize(domain: str) -> str:
    d = domain.strip().rstrip("/")
    if not d.startswith("http://") and not d.startswith("https://"):
        d = "https://" + d
    return d


def current_hosts(root: str):
    """Hosts que la wiki usa hoy como dominio propio."""
    hosts = set()
    for name in FILES:
        path = os.path.join(root, name)
        if not os.path.exists(path):
            continue
        with open(path, encoding="utf-8") as fh:
            src = fh.read()
        for rx in TARGETS:
            for m in rx.finditer(src):
                hosts.add(m.group(1))
    return hosts


def main(argv):
    if len(argv) != 2:
        print(__doc__)
        return 2

    new = normalize(argv[1])
    root = os.path.dirname(os.path.abspath(__file__))
    old = current_hosts(root)

    if not old:
        print("[aviso] no se encontró ningún dominio propio en los ficheros")
        old = {DEFAULT}

    changed = []
    for name in FILES:
        path = os.path.join(root, name)
        if not os.path.exists(path):
            print(f"[aviso] {name} no existe, se omite")
            continue
        with open(path, encoding="utf-8") as fh:
            src = fh.read()

        out = src
        for host in old:
            out = out.replace(host, new)

        if out != src:
            with open(path, "w", encoding="utf-8") as fh:
                fh.write(out)
            changed.append(name)

    print(f"dominio anterior: {', '.join(sorted(old))}")
    print(f"dominio nuevo:    {new}")
    print("ficheros actualizados: " + (", ".join(changed) if changed else "ninguno (ya estaban al día)"))
    print("\nComprueba que no queda el dominio viejo:")
    for h in sorted(old):
        print(f"    grep -rn '{h}' index.html robots.txt sitemap.xml")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
