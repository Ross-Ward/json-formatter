/* FOUNDRY-BUILT · JSON Formatter & Validator — Foundry Tools
   Hand-written, zero dependencies. Own tolerant tokenizer for precise error
   locations (line/column), pretty-print at chosen indent, minify, key sort. */
(function () {
  "use strict";
  const { el, copy, download } = RW;
  const app = document.getElementById("app");

  /* ---- tiny JSON parser that reports line/column on error ---- */
  function parse(src) {
    let i = 0, line = 1, col = 1;
    const err = msg => { const e = new Error(msg); e.line = line; e.col = col; throw e; };
    const adv = () => { const c = src[i++]; if (c === "\n") { line++; col = 1; } else col++; return c; };
    const peek = () => src[i];
    function ws() { while (i < src.length && " \t\n\r".includes(peek())) adv(); }
    function value() {
      ws(); const c = peek();
      if (c === "{") return obj();
      if (c === "[") return arr();
      if (c === '"') return str();
      if (c === "-" || (c >= "0" && c <= "9")) return number();
      if (src.startsWith("true", i)) { for (let k = 0; k < 4; k++) adv(); return true; }
      if (src.startsWith("false", i)) { for (let k = 0; k < 5; k++) adv(); return false; }
      if (src.startsWith("null", i)) { for (let k = 0; k < 4; k++) adv(); return null; }
      err(c === undefined ? "Unexpected end of input" : `Unexpected character '${c}'`);
    }
    function obj() {
      adv(); const o = {}; ws();
      if (peek() === "}") { adv(); return o; }
      for (;;) {
        ws(); if (peek() !== '"') err("Expected string key");
        const k = str(); ws();
        if (adv() !== ":") err("Expected ':' after key");
        o[k] = value(); ws();
        const c = adv();
        if (c === "}") return o;
        if (c !== ",") err("Expected ',' or '}'");
      }
    }
    function arr() {
      adv(); const a = []; ws();
      if (peek() === "]") { adv(); return a; }
      for (;;) {
        a.push(value()); ws();
        const c = adv();
        if (c === "]") return a;
        if (c !== ",") err("Expected ',' or ']'");
      }
    }
    function str() {
      adv(); let s = "";
      for (;;) {
        const c = adv();
        if (c === undefined) err("Unterminated string");
        if (c === '"') return s;
        if (c === "\\") {
          const e = adv();
          if (e === "u") { let h = ""; for (let k = 0; k < 4; k++) h += adv(); s += String.fromCharCode(parseInt(h, 16)); }
          else s += { '"': '"', "\\": "\\", "/": "/", b: "\b", f: "\f", n: "\n", r: "\r", t: "\t" }[e] ?? err("Bad escape");
        } else s += c;
      }
    }
    function number() {
      let n = "";
      while (i < src.length && "-+.eE0123456789".includes(peek())) n += adv();
      const v = Number(n);
      if (Number.isNaN(v)) err("Invalid number");
      return v;
    }
    const v = value(); ws();
    if (i < src.length) err("Unexpected trailing content");
    return v;
  }

  let parsed, hasValue = false;

  function render() {
    app.replaceChildren(
      el("div.rw-card", null,
        el("div.rw-row", { style: { marginBottom: ".6rem", gap: ".5rem" } },
          el("button.rw-btn", { onclick: () => format(2) }, "Format (2)"),
          el("button.rw-btn.ghost", { onclick: () => format(4) }, "Format (4)"),
          el("button.rw-btn.ghost", { onclick: () => format("\t") }, "Tabs"),
          el("button.rw-btn.ghost", { onclick: minify }, "Minify"),
          el("button.rw-btn.ghost", { onclick: sortKeys }, "Sort keys"),
          el("button.rw-btn.ghost", { onclick: doCopy }, "Copy"),
          el("button.rw-btn.ghost", { onclick: () => download(io().value, "data.json", "application/json") }, "Download")),
        el("textarea", { id: "io", placeholder: '{ "paste": "your JSON here" }', style: { minHeight: "300px" }, oninput: validate }),
        el("div", { id: "status", style: { marginTop: ".6rem" } })));
    document.getElementById("rw-year").textContent = new Date().getFullYear();
    validate();
  }

  const io = () => document.getElementById("io");

  function validate() {
    const txt = io().value.trim();
    const st = document.getElementById("status");
    if (!txt) { hasValue = false; st.replaceChildren(el("span.rw-note", null, "Waiting for input…")); return false; }
    try {
      parsed = parse(txt); hasValue = true;
      const size = new Blob([txt]).size;
      st.replaceChildren(el("span.rw-ok", null, "✓ Valid JSON"),
        el("span.rw-note", null, `  ·  ${count(parsed)} nodes · ${RW.bytes(size)}`));
      return true;
    } catch (e) {
      hasValue = false;
      st.replaceChildren(el("span.rw-err", null, `✗ ${e.message}`),
        e.line ? el("span.rw-note", null, `  ·  line ${e.line}, column ${e.col}`) : "");
      return false;
    }
  }

  function count(v) {
    if (Array.isArray(v)) return 1 + v.reduce((a, x) => a + count(x), 0);
    if (v && typeof v === "object") return 1 + Object.values(v).reduce((a, x) => a + count(x), 0);
    return 1;
  }

  function format(indent) { if (validate()) io().value = JSON.stringify(parsed, null, indent), validate(); }
  function minify() { if (validate()) io().value = JSON.stringify(parsed), validate(); }
  function sortKeys() {
    if (!validate()) return;
    const sort = v => Array.isArray(v) ? v.map(sort)
      : (v && typeof v === "object")
        ? Object.keys(v).sort().reduce((o, k) => (o[k] = sort(v[k]), o), {})
        : v;
    io().value = JSON.stringify(sort(parsed), null, 2); validate();
  }
  async function doCopy() { await copy(io().value); }

  render();
})();
