"""Builds dist/index.html, the version of the app published as a claude.ai artifact.

The artifact host wraps the page in its own <html>, <head> and <body>, so this keeps
index.html's head contents (title, fonts, stylesheet, script) and body contents, and drops
the wrapper tags and the charset/viewport metas the host already provides. The CSS and JS
files are published alongside it unchanged.
"""

import re
from pathlib import Path

ROOT = Path(__file__).parent
HOST_PROVIDED_META = re.compile(r'\s*<meta (charset|name="viewport")[^>]*>')


def inner(html, tag):
    match = re.search(rf"<{tag}[^>]*>(.*)</{tag}>", html, re.DOTALL)
    if not match:
        raise ValueError(f"index.html has no <{tag}> element")
    return match.group(1)


if __name__ == "__main__":
    page = (ROOT / "index.html").read_text(encoding="utf-8")
    head = HOST_PROVIDED_META.sub("", inner(page, "head")).strip()
    body = inner(page, "body").strip()
    output = ROOT / "dist" / "index.html"
    output.parent.mkdir(exist_ok=True)
    output.write_text(f"{head}\n{body}\n", encoding="utf-8")
    print(f"Wrote {output.relative_to(ROOT)}")
