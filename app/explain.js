// "Explain my query": splits one SELECT into the steps SQL logically runs it in
// (WITH → FROM / JOINs → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT)
// and builds, for each step, a query that shows the intermediate result.
// Shared by the browser game and tools/verify.js.
(function (root) {
  // Replace comments with a space; strings and quoted names are kept as they are.
  function stripComments(sql) {
    let out = "", i = 0;
    while (i < sql.length) {
      const c = sql[i], n = sql[i + 1];
      if (c === "-" && n === "-") { while (i < sql.length && sql[i] !== "\n") i++; out += " "; continue; }
      if (c === "/" && n === "*") { const e = sql.indexOf("*/", i + 2); i = e < 0 ? sql.length : e + 2; out += " "; continue; }
      if (c === "'" || c === '"' || c === "`" || c === "[") {
        const close = c === "[" ? "]" : c;
        let j = i + 1;
        while (j < sql.length) {
          if (sql[j] === close) { if (close !== "]" && sql[j + 1] === close) { j += 2; continue; } break; }
          j++;
        }
        out += sql.slice(i, j + 1); i = j + 1; continue;
      }
      out += c; i++;
    }
    return out;
  }

  // Tokens: { t: "word" | "str" | "name" | "num" | "punct", v, s (start), e (end), d (paren depth) }
  function tokenize(sql) {
    const toks = [];
    let i = 0, d = 0;
    while (i < sql.length) {
      const c = sql[i];
      if (/\s/.test(c)) { i++; continue; }
      const s = i;
      if (c === "'" || c === '"' || c === "`" || c === "[") {
        const close = c === "[" ? "]" : c;
        i++;
        while (i < sql.length) {
          if (sql[i] === close) { if (close !== "]" && sql[i + 1] === close) { i += 2; continue; } i++; break; }
          i++;
        }
        toks.push({ t: c === "'" ? "str" : "name", v: sql.slice(s, i), s, e: i, d });
      } else if (/[A-Za-z_]/.test(c)) {
        while (i < sql.length && /[A-Za-z0-9_$]/.test(sql[i])) i++;
        toks.push({ t: "word", v: sql.slice(s, i), u: sql.slice(s, i).toUpperCase(), s, e: i, d });
      } else if (/[0-9]/.test(c) || (c === "." && /[0-9]/.test(sql[i + 1]))) {
        while (i < sql.length && /[0-9.eE]/.test(sql[i])) i++;
        toks.push({ t: "num", v: sql.slice(s, i), s, e: i, d });
      } else {
        if (c === ")") d--;
        toks.push({ t: "punct", v: c, s, e: i + 1, d });
        if (c === "(") d++;
        i++;
      }
    }
    return toks;
  }

  // Split at top-level semicolons; drop empty statements.
  function statements(sql) {
    const out = [];
    let last = 0;
    for (const tk of tokenize(sql)) if (tk.v === ";" && tk.d === 0) { out.push(sql.slice(last, tk.s)); last = tk.e; }
    out.push(sql.slice(last));
    return out.map((s) => s.trim()).filter(Boolean);
  }

  // Split `text` at top-level commas.
  function splitCommas(text) {
    const parts = [];
    let last = 0;
    for (const tk of tokenize(text)) if (tk.v === "," && tk.d === 0) { parts.push(text.slice(last, tk.s)); last = tk.e; }
    parts.push(text.slice(last));
    return parts.map((s) => s.trim());
  }

  const unquote = (n) => (/^["`[]/.test(n) ? n.slice(1, -1) : n).toLowerCase();

  // A select-list item → { expr, alias }.
  function selectItem(text) {
    const tks = tokenize(text).filter((t) => t.d === 0);
    const last = tks[tks.length - 1], prev = tks[tks.length - 2];
    if (last && prev && (last.t === "word" || last.t === "name")) {
      if (prev.t === "word" && prev.u === "AS") return { expr: text.slice(0, prev.s).trim(), alias: unquote(last.v) };
      const implicit = last.t === "name" || !CLAUSE_WORDS.has(last.u);
      if (implicit && (prev.v === ")" || prev.t === "str" || prev.t === "num" || prev.t === "name" || (prev.t === "word" && !OPS.has(prev.u))) && prev.v !== ".")
        return { expr: text.slice(0, last.s).trim(), alias: unquote(last.v) };
    }
    return { expr: text.trim(), alias: null };
  }
  const OPS = new Set(["AND", "OR", "NOT", "IS", "IN", "LIKE", "GLOB", "BETWEEN", "CASE", "WHEN", "THEN", "ELSE", "DISTINCT", "ALL", "COLLATE", "ESCAPE"]);
  const CLAUSE_WORDS = new Set(["END", "NULL", "TRUE", "FALSE", "CURRENT_DATE", "CURRENT_TIME", "CURRENT_TIMESTAMP", "ASC", "DESC", "ISNULL", "NOTNULL"]);

  // Replace bare references to select-list aliases with the aliased expression.
  function subAliases(text, items) {
    const map = new Map(items.filter((x) => x.alias).map((x) => [x.alias, x.expr]));
    if (!map.size) return text;
    const tks = tokenize(text);
    let out = "", pos = 0;
    tks.forEach((tk, k) => {
      if (tk.t !== "word" && tk.t !== "name") return;
      const key = unquote(tk.v);
      if (!map.has(key)) return;
      const before = tks[k - 1], after = tks[k + 1];
      if ((before && before.v === ".") || (after && (after.v === "." || after.v === "("))) return;
      out += text.slice(pos, tk.s) + "(" + map.get(key) + ")";
      pos = tk.e;
    });
    return out + text.slice(pos);
  }

  const JOIN_MODS = new Set(["NATURAL", "LEFT", "RIGHT", "FULL", "INNER", "CROSS", "OUTER"]);

  // Split a FROM clause into its first source and each JOIN (or comma join) after it.
  function splitJoins(from) {
    const tks = tokenize(from);
    const starts = [];
    tks.forEach((tk, k) => {
      if (tk.d !== 0) return;
      if (tk.v === ",") starts.push({ at: tk.s, kind: "CROSS JOIN (comma)" });
      if (tk.t === "word" && tk.u === "JOIN") {
        let j = k;
        while (j > 0 && tks[j - 1].t === "word" && JOIN_MODS.has(tks[j - 1].u) && tks[j - 1].d === 0) j--;
        const kind = tks.slice(j, k + 1).map((t) => t.u).join(" ");
        starts.push({ at: tks[j].s, kind: kind === "JOIN" ? "INNER JOIN" : kind.replace(" OUTER", "") });
      }
    });
    const pieces = [];
    let prev = 0;
    for (const st of starts) { pieces.push(from.slice(prev, st.at).trim()); prev = st.at; }
    pieces.push(from.slice(prev).trim());
    return { pieces, kinds: starts.map((s) => s.kind) };
  }

  const CLAUSES = ["FROM", "WHERE", "GROUP", "HAVING", "WINDOW", "ORDER", "LIMIT"];
  const AGG = /\b(count|sum|avg|min|max|total|group_concat|string_agg)\s*\(/i;

  // → { ok: true, steps: [{ kind, title, sql, note, alt? }], note? } or { ok: false, reason }
  // opts.lastOnly: with several statements, explain the last one (the Sandbox keeps earlier ones' effects).
  function plan(rawSql, opts = {}) {
    const stmts = statements(stripComments(rawSql));
    if (!stmts.length) return { ok: false, reason: "Write a SELECT query first." };
    if (stmts.length > 1 && !opts.lastOnly) return { ok: false, reason: "Explain works on one SELECT statement at a time. Remove the other statements (or try them in the Sandbox)." };
    const sql = stmts[stmts.length - 1];
    const res = build(sql);
    if (res.ok && stmts.length > 1) res.note = "Your editor has several statements, so this explains the last one.";
    return res;
  }

  function build(sql) {
    const tks = tokenize(sql);
    const first = tks[0];
    if (!first || first.t !== "word" || (first.u !== "SELECT" && first.u !== "WITH"))
      return { ok: false, reason: `Explain works on SELECT queries. This statement starts with ${first ? first.v.toUpperCase() : "nothing"}.` };

    // WITH … : the prefix (kept for every step) and the CTE names.
    let prefix = "", ctes = [], bodyStart = 0;
    if (first.u === "WITH") {
      const main = tks.findIndex((t) => t.d === 0 && t.t === "word" && t.u === "SELECT");
      if (main < 0) return { ok: false, reason: "Explain works on SELECT queries. This WITH does not end in a SELECT." };
      prefix = sql.slice(0, tks[main].s);
      for (let k = 1; k < main; k++) {
        const t = tks[k], p = tks[k - 1];
        if (t.d === 0 && (t.t === "word" || t.t === "name") && t.u !== "RECURSIVE" && (p.v === "," || p.u === "WITH" || p.u === "RECURSIVE") && p.d === 0)
          ctes.push(t.v);
      }
      bodyStart = main;
    }
    const body = tks.slice(bodyStart);
    for (const t of body)
      if (t.d === 0 && t.t === "word" && ["UNION", "INTERSECT", "EXCEPT"].includes(t.u))
        return { ok: false, reason: `Explain can't split ${t.u} queries yet. Explain each SELECT on its own instead.` };

    // Find each clause's keyword at depth 0.
    const found = {};
    let order = -1;
    body.forEach((t, k) => {
      if (t.d !== 0 || t.t !== "word") return;
      let name = t.u;
      if (!CLAUSES.includes(name)) return;
      if ((name === "GROUP" || name === "ORDER") && !(body[k + 1] && body[k + 1].u === "BY")) return;
      if (name === "FROM" && body[k - 1] && body[k - 1].u === "DISTINCT" && body[k - 2] && /^(IS|NOT)$/.test(body[k - 2].u)) return;
      const idx = CLAUSES.indexOf(name);
      if (found[name] || idx < order) { found.__bad = true; return; }
      order = idx;
      found[name] = { s: t.s, e: name === "GROUP" || name === "ORDER" ? body[k + 1].e : t.e };
    });
    if (found.__bad) return { ok: false, reason: "This query's clauses are in an unusual order, so it can't be split into steps." };

    const selTok = body[0];
    const present = CLAUSES.filter((c) => found[c]);
    const clauseText = (name) => {
      const i = present.indexOf(name);
      return sql.slice(found[name].e, i + 1 < present.length ? found[present[i + 1]].s : sql.length).trim();
    };
    let selectList = sql.slice(selTok.e, present.length ? found[present[0]].s : sql.length).trim();
    let distinct = "";
    const m = selectList.match(/^(DISTINCT|ALL)\b\s*/i);
    if (m) { if (m[1].toUpperCase() === "DISTINCT") distinct = "DISTINCT "; selectList = selectList.slice(m[0].length); }
    const items = splitCommas(selectList).map(selectItem);

    const C = Object.fromEntries(present.map((c) => [c, clauseText(c)]));
    const P = prefix;
    const steps = [];

    for (const name of ctes)
      steps.push({ kind: "with", title: `WITH ${name}`, sql: `${P}SELECT * FROM ${name}`, note: `The CTE <code>${esc(name)}</code> is computed first. Later steps can read it like a table.` });

    if (!C.FROM) {
      steps.push({ kind: "select", title: "SELECT", sql: `${P}SELECT ${distinct}${selectList}`, note: "No FROM clause, so SELECT computes its expressions once, giving a single row." });
      return { ok: true, steps };
    }

    // FROM and each JOIN
    const { pieces, kinds } = splitJoins(C.FROM);
    let acc = pieces[0];
    steps.push({ kind: "from", title: `FROM ${short(pieces[0])}`, sql: `${P}SELECT * FROM ${acc}`, note: "SQL starts with the table(s) in FROM: every row, every column." });
    pieces.slice(1).forEach((p, i) => {
      acc += " " + p;
      const kind = kinds[i];
      const what = p.replace(/^,\s*/, "").replace(/^(NATURAL\s+|LEFT\s+|RIGHT\s+|FULL\s+|INNER\s+|CROSS\s+|OUTER\s+)*JOIN\s+/i, "");
      const notes = {
        "INNER JOIN": "Keeps only the pairs of rows that match the ON condition. Rows without a partner disappear.",
        "LEFT JOIN": "Keeps every row from the left side. Where nothing matches, the right side's columns are NULL.",
        "RIGHT JOIN": "Keeps every row from the right side. Where nothing matches, the left side's columns are NULL.",
        "FULL JOIN": "Keeps every row from both sides, filling the missing side with NULLs.",
        "CROSS JOIN": "Pairs every row on the left with every row on the right.",
        "CROSS JOIN (comma)": "A comma pairs every row on the left with every row on the right; the WHERE clause usually filters the pairs.",
      };
      steps.push({ kind: "join", title: `${kind.replace(" (comma)", "")} ${short(what)}`, sql: `${P}SELECT * FROM ${acc}`, note: notes[kind] || "Combines the rows so far with another table." });
    });

    const where = C.WHERE ? ` WHERE ${C.WHERE}` : "";
    const whereAlt = C.WHERE ? ` WHERE ${subAliases(C.WHERE, items)}` : "";
    if (C.WHERE)
      steps.push({ kind: "where", title: "WHERE", sql: `${P}SELECT * FROM ${C.FROM}${where}`, alt: `${P}SELECT * FROM ${C.FROM}${whereAlt}`,
        note: "Keeps only the rows where the condition is true. Rows where it is false or NULL are dropped." });

    // GROUP BY: positions (GROUP BY 1) and aliases point back at the select list.
    let group = "", groupAlt = "";
    if (C["GROUP"]) {
      const g = splitCommas(C["GROUP"]).map((x) => (/^\d+$/.test(x) && items[+x - 1] ? items[+x - 1].expr : x));
      const gAlt = g.map((x) => subAliases(x, items));
      group = ` GROUP BY ${g.join(", ")}`;
      groupAlt = ` GROUP BY ${gAlt.join(", ")}`;
      const label = (x) => {
        const it = items.find((i) => i.expr === x || i.alias === unquote(x));
        return it && it.alias ? `${x} AS "${it.alias}"` : x;
      };
      const cols = g.map(label).join(", ") + `, COUNT(*) AS "rows in group"`;
      const colsAlt = gAlt.map((x, i) => `${x} AS "${g[i].replace(/"/g, "")}"`).join(", ") + `, COUNT(*) AS "rows in group"`;
      steps.push({ kind: "group", title: "GROUP BY", sql: `${P}SELECT ${cols} FROM ${C.FROM}${where}${group}`, alt: `${P}SELECT ${colsAlt} FROM ${C.FROM}${whereAlt}${groupAlt}`,
        note: "Rows with the same value(s) collapse into one group. From here on there is one row per group, so every column must be grouped or aggregated." });
      if (C.HAVING)
        steps.push({ kind: "having", title: "HAVING", sql: `${P}SELECT ${cols} FROM ${C.FROM}${where}${group} HAVING ${C.HAVING}`,
          alt: `${P}SELECT ${colsAlt} FROM ${C.FROM}${whereAlt}${groupAlt} HAVING ${subAliases(C.HAVING, items)}`,
          note: "Like WHERE, but for groups: keeps only the groups where the condition (often on an aggregate) is true." });
    }
    const having = C.HAVING ? ` HAVING ${C.HAVING}` : "";
    const windowC = C.WINDOW ? ` WINDOW ${C.WINDOW}` : "";
    const core = `${P}SELECT ${distinct}${selectList} FROM ${C.FROM}${where}${group}${having}${windowC}`;

    const aggNoGroup = !C["GROUP"] && AGG.test(selectList) && !/\bover\b/i.test(selectList);
    let selNote = "Computes the output columns for each row" + (C["GROUP"] ? " (each group)" : "") + ".";
    if (aggNoGroup) selNote = "Aggregate functions without GROUP BY treat all the rows as one group, so the result is a single row.";
    if (/\bover\s*[(\w]/i.test(selectList)) selNote += " Window functions (OVER) are calculated here, after WHERE and GROUP BY.";
    if (distinct) selNote += " DISTINCT then removes duplicate rows.";
    if (C.ORDER) selNote += " The rows are not sorted yet.";
    steps.push({ kind: "select", title: distinct ? "SELECT DISTINCT" : "SELECT", sql: core, note: selNote,
      before: distinct ? `${P}SELECT ${selectList} FROM ${C.FROM}${where}${group}${having}${windowC}` : null });

    if (C.ORDER)
      steps.push({ kind: "order", title: "ORDER BY", sql: `${core} ORDER BY ${C.ORDER}`, note: "Sorts the rows. It runs after SELECT, which is why ORDER BY can use column aliases." });
    if (C.LIMIT)
      steps.push({ kind: "limit", title: "LIMIT", sql: `${core}${C.ORDER ? ` ORDER BY ${C.ORDER}` : ""} LIMIT ${C.LIMIT}`, note: "Keeps only the requested number of rows. It runs last." });
    return { ok: true, steps };
  }

  function short(s) {
    s = s.replace(/\s+/g, " ").trim();
    return s.length > 48 ? s.slice(0, 45) + "…" : s;
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]); }

  // Run one query, keeping at most `keep` rows and counting up to `countMax`.
  // Intermediate steps (a comma join, say) can be far larger than the final result.
  function capped(db, sql, keep, countMax) {
    const stmt = db.prepare(sql);
    try {
      const columns = stmt.getColumnNames();
      const values = [];
      let rows = 0;
      while (rows < countMax && stmt.step()) {
        if (rows < keep) values.push(stmt.get());
        rows++;
      }
      return { columns, values, rows, more: rows >= countMax && stmt.step() };
    } finally { stmt.free(); }
  }

  // Run every step of a plan on `db`.
  // Each step gets { result: {columns, values, rows, more} } or { error }.
  // A step whose SQL fails is retried with select-list aliases expanded (SQLite lets WHERE/GROUP BY use them).
  function run(db, p, opts = {}) {
    const keep = opts.keep ?? 200, countMax = opts.countMax ?? 100000;
    for (const st of p.steps) {
      try { st.result = capped(db, st.sql, keep, countMax); }
      catch (e) {
        if (st.alt) {
          try { st.result = capped(db, st.alt, keep, countMax); st.sql = st.alt; } catch (_) { /* report the original error */ }
        }
        if (!st.result) st.error = e.message;
      }
      if (st.before && st.result) {
        try { st.beforeRows = capped(db, st.before, 0, countMax).rows; } catch (_) { /* optional */ }
      }
    }
    return p;
  }

  const api = { plan, run, stripComments, tokenize, statements };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Explain = api;
})(this);
