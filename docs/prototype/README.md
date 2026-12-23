# Prototype (reference only)

Merlin's prototype of the new Mouseion front, approved by Kurt on 2026-12-23. It is the spec for behaviour and layout of COT-391 and COT-392.

- Not part of the build. Nothing imports it, nothing serves it.
- Not code to paste. One HTML file with string-built markup and hash routes, made to be judged.
- `data.json` is a snapshot of the catalog at `9de1072`. The site reads `public/pinakes.json`, never this file.

To look at it: `cd docs/prototype && python3 -m http.server 8000`, then open http://localhost:8000.
