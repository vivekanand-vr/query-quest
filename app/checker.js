// Shared by the browser game and tools/verify.js.
// Runs SQL and compares a player's result with the expected one.
(function (root) {
  // Run every statement in `sql`; return the last result that has columns.
  function runAll(db, sql) {
    let last = null;
    let count = 0;
    for (const stmt of db.iterateStatements(sql)) {
      count++;
      try {
        const columns = stmt.getColumnNames();
        const values = [];
        while (stmt.step()) values.push(stmt.get());
        if (columns.length) last = { columns, values };
      } finally {
        stmt.free();
      }
    }
    return { result: last, statements: count };
  }

  function norm(v) {
    if (v === null || v === undefined) return "∅";
    if (typeof v === "number") {
      const r = Math.round(v * 100) / 100;
      return String(Object.is(r, -0) ? 0 : r);
    }
    if (v instanceof Uint8Array) return "blob:" + Array.from(v).join(",");
    return String(v);
  }

  const rowKey = (row) => row.map(norm).join("␟");

  // ---- Challenges that grade a query plan ("make this query use an index").
  // ch.plan = { query (one SQL string, or a list), metrics? }. After the player's statements run,
  // EXPLAIN QUERY PLAN is read for each query and boiled down to counts, compared like any other result.
  const PLAN_METRICS = {
    full_scans: (p) => p.filter((d) => /^SCAN (?!CONSTANT)/.test(d) && !/USING (COVERING )?INDEX/.test(d)).length, // whole table read
    any_scans: (p) => p.filter((d) => /^SCAN (?!CONSTANT)/.test(d)).length,
    index_uses: (p) => p.filter((d) => /USING (COVERING )?INDEX|USING INTEGER PRIMARY KEY/.test(d)).length,
    covering: (p) => p.filter((d) => /COVERING INDEX/.test(d)).length,
    temp_sorts: (p) => p.filter((d) => /USE TEMP B-TREE/.test(d)).length,
  };
  function planOf(db, query) {
    const r = db.exec("EXPLAIN QUERY PLAN " + query);
    return r.length ? r[0].values.map((v) => String(v[3])) : [];
  }
  function planSummary(plan, metrics) {
    const ms = metrics || ["full_scans"];
    return { columns: ms, values: [ms.map((m) => PLAN_METRICS[m](plan))] };
  }

  // Run a challenge's SQL on `db` (a fresh copy of its dataset) the way the game grades it.
  // → { result, own?, statements, plan? }   result is what gets compared with the expected result.
  function runChallenge(db, ch, sql) {
    if (ch.setup) db.exec(ch.setup);
    const r = runAll(db, sql);
    if (ch.plan) {
      const plans = [].concat(ch.plan.query).map((query) => ({ query, lines: planOf(db, query) }));
      const plan = plans.flatMap((p) => p.lines);
      return { result: planSummary(plan, ch.plan.metrics), own: r.result, statements: r.statements, plan, plans };
    }
    if (ch.check) return { result: runAll(db, ch.check).result, own: r.result, statements: r.statements };
    return r;
  }

  // expected/actual: {columns, values} or null
  function compare(expected, actual, ordered) {
    if (!actual) return { ok: false, code: "no-result", reason: "Your SQL did not return any table. Did you write a SELECT?" };
    const ec = expected ? expected.columns.length : 0;
    const ac = actual.columns.length;
    if (ec !== ac)
      return { ok: false, code: "columns", reason: `Expected ${ec} column${ec === 1 ? "" : "s"}, you returned ${ac}. Check what you put after SELECT.` };
    const ev = expected.values.map(rowKey);
    const av = actual.values.map(rowKey);
    if (ev.length !== av.length)
      return { ok: false, code: "rows", reason: `Expected ${ev.length} row${ev.length === 1 ? "" : "s"}, you returned ${av.length}. Check your filters / joins / grouping.` };
    if (ordered) {
      for (let i = 0; i < ev.length; i++) {
        if (ev[i] !== av[i]) {
          const es = [...ev].sort(), as = [...av].sort();
          const sameSet = es.every((x, j) => x === as[j]);
          return {
            ok: false,
            code: sameSet ? "order" : "values",
            reason: sameSet
              ? "Right rows, wrong order. Check your ORDER BY."
              : `Row ${i + 1} differs from the expected result. Check your columns and calculations.`,
          };
        }
      }
      return { ok: true };
    }
    const es = [...ev].sort(), as = [...av].sort();
    for (let i = 0; i < es.length; i++)
      if (es[i] !== as[i]) return { ok: false, code: "values", reason: "Same number of rows, but some values differ. Check calculations, rounding and filters." };
    return { ok: true };
  }

  // Row-level difference between two results with the same number of columns.
  // missing: indexes of expected rows your result lacks; extra: indexes of your rows that shouldn't be there.
  // Rows are matched as a multiset, so a duplicated row counts once per copy.
  // firstMisplaced: for ordered challenges with the same rows, the first position that differs.
  function diff(expected, actual) {
    const ev = expected.values.map(rowKey), av = actual.values.map(rowKey);
    const pool = new Map();
    ev.forEach((k, i) => { if (!pool.has(k)) pool.set(k, []); pool.get(k).push(i); });
    const extra = [];
    av.forEach((k, i) => {
      const left = pool.get(k);
      if (left && left.length) left.shift(); else extra.push(i);
    });
    const missing = [];
    for (const idx of pool.values()) missing.push(...idx);
    missing.sort((a, b) => a - b);
    let firstMisplaced = -1;
    if (!missing.length && !extra.length) firstMisplaced = ev.findIndex((k, i) => k !== av[i]);
    return { missing, extra, firstMisplaced };
  }

  const api = { runAll, compare, diff, norm, runChallenge, planOf, planSummary, PLAN_METRICS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Checker = api;
})(this);
