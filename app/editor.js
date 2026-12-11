// Editor upgrades for a plain <textarea>: syntax highlighting while you type, autocomplete
// (tables, columns, keywords, functions) and the exact place of an SQL error.
// The textarea stays the source of truth (ta.value), so the rest of the app doesn't change.
// complete() and locateError() are pure functions, shared with tools/verify.js.
(function (root) {
  const WORD = /\w/;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  // ------------------------------------------------------------ error place
  // SQLite reports `near "X": syntax error` or `no such column: x`, without a position.
  // `probe(sqlPrefix)` (optional) compiles a prefix and returns its error message or null. With it,
  // a repeated token is pinned to the occurrence where the parser really stopped.
  function findToken(sql, needle, from) {
    const hay = sql.toLowerCase(), nd = needle.toLowerCase();
    const startsWord = /^\w/.test(nd), endsWord = /\w$/.test(nd);
    const found = [];
    let i = from - 1;
    while ((i = hay.indexOf(nd, i + 1)) >= 0) {
      if (startsWord && i > 0 && WORD.test(hay[i - 1])) continue;
      const j = i + nd.length;
      if (endsWord && j < hay.length && WORD.test(hay[j])) continue;
      found.push(i);
    }
    return found;
  }
  function locateError(sql, msg, probe) {
    let start = -1, len = 0, m;
    const at = (needle) => {
      let hits = findToken(sql, needle, 0);
      if (!hits.length && needle.includes(".")) { needle = needle.slice(needle.lastIndexOf(".") + 1); hits = findToken(sql, needle, 0); }
      if (!hits.length) return;
      let pick = hits[0];
      if (probe && /^near /.test(msg)) {
        const exact = hits.find((h) => probe(sql.slice(0, h + needle.length)) === msg);
        if (exact !== undefined) pick = exact;
      }
      start = pick; len = needle.length;
    };
    if ((m = msg.match(/^near "([^"]+)"/))) at(m[1]);
    else if ((m = msg.match(/has no column named (\S+)/))) at(m[1]);
    else if ((m = msg.match(/^(?:no such (?:column|table|function|index|view|collation sequence)|ambiguous column name|unrecognized token): ?"?(.+?)"?$/))) at(m[1]);
    else if (/^incomplete input/.test(msg)) {
      const end = sql.replace(/\s+$/, "").length;
      if (end) { start = end - 1; len = 1; }
    }
    if (start < 0) return null;
    const before = sql.slice(0, start);
    return { start, end: start + len, line: before.split("\n").length, col: start - before.lastIndexOf("\n") };
  }

  // ----------------------------------------------------------- autocomplete
  // Is `pos` inside a string, quoted name or comment?
  function inQuoted(text, pos) {
    let st = null;
    for (let i = 0; i < pos; i++) {
      const c = text[i], n = text[i + 1];
      if (st === "line") { if (c === "\n") st = null; }
      else if (st === "block") { if (c === "*" && n === "/") { st = null; i++; } }
      else if (st) { if (c === st) { if (n === st) i++; else st = null; } }
      else if (c === "-" && n === "-") st = "line";
      else if (c === "/" && n === "*") st = "block";
      else if (c === "'" || c === '"' || c === "`") st = c;
    }
    return !!st;
  }

  // alias or table name → table, for every FROM / JOIN / comma-join source in the text
  function sources(text, o) {
    const map = {};
    for (const re of [/\b(?:from|join)\s+([A-Za-z_]\w*)(?:\s+(?:as\s+)?([A-Za-z_]\w*))?/gi, /,\s*([A-Za-z_]\w*)(?:\s+(?:as\s+)?([A-Za-z_]\w*))?/gi]) {
      let m;
      while ((m = re.exec(text))) {
        const t = m[1].toLowerCase();
        if (!o.schema[t]) continue;
        map[t] = t;
        if (m[2] && !o.kwSet.has(m[2].toLowerCase())) map[m[2].toLowerCase()] = t;
      }
    }
    return map;
  }

  // → { start, end, items: [{ label, ins, type, hint?, paren? }] } or null.
  // o: { schema: {table: [columns]}, keywords: [], functions: [], kwSet }
  function complete(text, pos, o, manual) {
    if (inQuoted(text, pos)) return null;
    let s = pos;
    while (s > 0 && WORD.test(text[s - 1])) s--;
    const prefix = text.slice(s, pos), lp = prefix.toLowerCase();
    if (/^\d/.test(prefix)) return null;
    if (!manual && pos < text.length && WORD.test(text[pos])) return null; // caret inside a word
    let qual = null;
    if (s > 0 && text[s - 1] === ".") {
      let q = s - 1;
      while (q > 0 && WORD.test(text[q - 1])) q--;
      qual = text.slice(q, s - 1).toLowerCase();
      if (!qual) return null;
    }
    if (!qual && prefix.length < 2 && !manual) return null;

    const src = sources(text, o);
    let items = [];
    if (qual) {
      const t = src[qual] || (o.schema[qual] ? qual : null);
      if (!t) return null;
      items = o.schema[t].filter((c) => c.toLowerCase().startsWith(lp)).map((c) => ({ label: c, ins: c, type: "col", hint: t, pri: 0 }));
    } else {
      const used = new Set(Object.values(src));
      const prev = ((text.slice(0, s).match(/([A-Za-z_]\w*)\s*$/) || [])[1] || "").toLowerCase();
      const tableCtx = /^(from|join|into|update|table)$/.test(prev);
      const seen = new Map();
      const add = (it) => {
        if (!it.label.toLowerCase().startsWith(lp)) return;
        const key = it.type + it.label.toLowerCase();
        if (!seen.has(key) || seen.get(key).pri > it.pri) seen.set(key, it);
      };
      for (const t of Object.keys(o.schema)) {
        add({ label: t, ins: t, type: "tbl", pri: tableCtx ? 0 : 2 });
        for (const c of o.schema[t]) add({ label: c, ins: c, type: "col", hint: t, pri: used.has(t) ? (tableCtx ? 3 : 0) : 5 });
      }
      for (const k of o.keywords) add({ label: k.toUpperCase(), ins: k.toUpperCase(), type: "kw", pri: tableCtx ? 1 : 1 });
      for (const f of o.functions) add({ label: f.toUpperCase(), ins: f.toUpperCase(), type: "fn", paren: true, pri: 3 });
      items = [...seen.values()];
    }
    // After "alias." the columns keep the table's own order; otherwise exact match, then kind, then shortest.
    items.sort((a, b) =>
      (a.label.toLowerCase() === lp ? 0 : 1) - (b.label.toLowerCase() === lp ? 0 : 1) ||
      (qual ? 0 : a.pri - b.pri || a.label.length - b.label.length || (a.label < b.label ? -1 : 1)));
    items = items.slice(0, 8);
    if (!items.length) return null;
    if (items.length === 1 && items[0].label.toLowerCase() === lp && !items[0].paren) return null;
    return { start: s, end: pos, items };
  }

  // ------------------------------------------------------------------- DOM
  const TYPE_LABEL = { kw: "kw", fn: "fn", tbl: "tbl", col: "col" };

  // o: { highlight(sql) → html, schema, keywords, functions, probe? }
  function attach(ta, o) {
    const opts = { schema: o.schema, keywords: o.keywords, functions: o.functions, kwSet: new Set(o.keywords) };
    const make = (tag, cls) => { const e = document.createElement(tag); e.className = cls; return e; };
    const wrap = make("div", "ed-wrap");
    ta.parentNode.insertBefore(wrap, ta);
    const pre = make("pre", "ed-hl"), mirror = make("pre", "ed-hl ed-mirror"), pop = make("div", "ed-ac hidden");
    pre.setAttribute("aria-hidden", "true");
    mirror.setAttribute("aria-hidden", "true");
    pop.setAttribute("role", "listbox");
    wrap.append(pre, mirror, ta, pop);
    ta.classList.add("ed-on");

    let err = null, suppress = false, st = null;

    function paint() {
      const v = ta.value, hl = o.highlight;
      pre.innerHTML = (err ? hl(v.slice(0, err.start)) + `<span class="tok-err">${hl(v.slice(err.start, err.end))}</span>` + hl(v.slice(err.end)) : hl(v)) + "​";
    }
    // The textarea grows with its text, so the overlay never needs to scroll.
    function size() {
      const minH = parseFloat(getComputedStyle(ta).minHeight) || 0, sy = scrollY;
      ta.style.height = "auto";
      ta.style.height = Math.max(minH, ta.scrollHeight + (ta.offsetHeight - ta.clientHeight)) + "px";
      if (scrollY !== sy) scrollTo(scrollX, sy);
    }
    function refresh() { paint(); size(); }
    if (typeof ResizeObserver !== "undefined") {
      let w = 0;
      new ResizeObserver(() => { if (wrap.clientWidth !== w) { w = wrap.clientWidth; size(); } }).observe(wrap);
    }

    function caretXY(pos) {
      mirror.textContent = ta.value.slice(0, pos);
      const s = document.createElement("span");
      s.textContent = "​";
      mirror.appendChild(s);
      return { x: s.offsetLeft + 1, y: s.offsetTop + 1 };
    }
    function close() { st = null; pop.classList.add("hidden"); }
    function draw() {
      pop.innerHTML = st.items.map((it, i) =>
        `<div class="ac-item${i === st.sel ? " sel" : ""}" role="option" data-i="${i}"><span class="ac-t ${it.type}">${TYPE_LABEL[it.type]}</span><span class="ac-l">${esc(it.label)}</span>${it.hint ? `<span class="ac-h">${esc(it.hint)}</span>` : ""}</div>`).join("");
    }
    function suggest(manual) {
      if (ta.selectionStart !== ta.selectionEnd) return close();
      const r = complete(ta.value, ta.selectionStart, opts, manual);
      if (!r) return close();
      st = { ...r, sel: 0 };
      draw();
      pop.classList.remove("hidden");
      const p = caretXY(st.start), lh = parseFloat(getComputedStyle(ta).lineHeight) || 22;
      pop.style.left = Math.max(0, Math.min(p.x, wrap.clientWidth - pop.offsetWidth)) + "px";
      pop.style.top = p.y + lh + "px";
    }
    function accept(i) {
      const it = st && st.items[i];
      if (!it) return;
      const ins = it.ins + (it.paren && ta.value[st.end] !== "(" ? "(" : "");
      ta.setRangeText(ins, st.start, st.end, "end");
      suppress = true;
      ta.dispatchEvent(new Event("input"));
      close();
    }

    ta.addEventListener("input", () => {
      err = null;
      refresh();
      if (suppress) { suppress = false; return close(); }
      suggest(false);
    });
    // Registered before the app's own key handler, so an open list gets Tab / Enter first.
    ta.addEventListener("keydown", (e) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key === " ") { e.preventDefault(); return suggest(true); }
      if (!st) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        st.sel = (st.sel + (e.key === "ArrowDown" ? 1 : st.items.length - 1)) % st.items.length;
        draw();
      } else if ((e.key === "Enter" || e.key === "Tab") && !mod && !e.shiftKey) {
        e.preventDefault();
        e.stopImmediatePropagation();
        accept(st.sel);
      } else if (e.key === "Escape") { e.stopPropagation(); close(); }
      else if (mod || ["ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown"].includes(e.key)) close();
    });
    ta.addEventListener("blur", close);
    ta.addEventListener("mousedown", close);
    pop.addEventListener("mousedown", (e) => {
      const el = e.target.closest(".ac-item");
      e.preventDefault(); // keep focus in the editor
      if (el) accept(+el.dataset.i);
    });

    const api = {
      refresh,
      clearError() { if (err) { err = null; paint(); } },
      // Underline the place an SQL error points to. Returns { line, col } or null.
      markError(msg) {
        const loc = locateError(ta.value, msg, o.probe);
        if (loc) { err = { start: loc.start, end: loc.end }; paint(); }
        return loc;
      },
    };
    ta._ed = api;
    return api;
  }

  const api = { attach, complete, locateError };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Editor = api;
})(this);
