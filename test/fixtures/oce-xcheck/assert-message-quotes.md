# OCE-xcheck: Assert message quotes break generated JS

obc `jsValue` (src/translator.ts) does not emit a valid JavaScript string literal for a CDL
`Utilities.Assert` `message` parameter whose CXF value already contains quotes.

OCE flattened TrimAndRespond (have_hol=false) stores:

```
S231:value = "\"Trim amount \\\"triAmo\\\" and respond amount \\\"resAmo\\\" must have opposite signs.\""
```

which is the string: `"Trim amount \"triAmo\" and respond amount \"resAmo\" must have opposite signs."`

The translator emits (invalid JS, SyntaxError on `node --check`):

```
const assMesFn = assert_5d5700df({ message: ""Trim amount \"triAmo\" and respond amount \"resAmo\" must have opposite signs."" });
```

Official modelica-json TrimAndRespond uses messages *without* inner quotes
(`"Trim amount triAmo and respond amount resAmo must have opposite signs."`), so existing
LBNL validation tests do not catch this.

Repro (scratch only; do not write into the live fork tree):
- Adapter: a local adapter (S231:Block + hasInstance rewrite; not in this repo)
- Source fixture: open-control-engine crates/oce-cxf/tests/fixtures/g36/trim_and_respond_have_hol_false.jsonld
- Translate with obc `translateDirectory` after S231:Block + hasInstance adaptation
- `node --check` the generated `trim_and_respond_have_hol_false.js`

Seen on bbartling/obc `fix/feedback-loops-held-output` at fd280445 (2026-11-30 22:23:14 -0600).
