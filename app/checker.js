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

  // expected/actual: {columns, values} or null
  function compare(expected, actual, ordered) {
    if (!actual) return { ok: false, reason: "Your SQL did not return any table. Did you write a SELECT?" };
    const ec = expected ? expected.columns.length : 0;
    const ac = actual.columns.length;
    if (ec !== ac)
      return { ok: false, reason: `Expected ${ec} column${ec === 1 ? "" : "s"}, you returned ${ac}. Check what you put after SELECT.` };
    const ev = expected.values.map(rowKey);
    const av = actual.values.map(rowKey);
    if (ev.length !== av.length)
      return { ok: false, reason: `Expected ${ev.length} row${ev.length === 1 ? "" : "s"}, you returned ${av.length}. Check your filters / joins / grouping.` };
    if (ordered) {
      for (let i = 0; i < ev.length; i++) {
        if (ev[i] !== av[i]) {
          const es = [...ev].sort(), as = [...av].sort();
          const sameSet = es.every((x, j) => x === as[j]);
          return {
            ok: false,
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
      if (es[i] !== as[i]) return { ok: false, reason: "Same number of rows, but some values differ. Check calculations, rounding and filters." };
    return { ok: true };
  }

  const api = { runAll, compare, norm };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Checker = api;
})(this);
