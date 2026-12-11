// Verifies every world: solutions run, alternative solutions agree, results are deterministic,
// lesson examples run, and "Explain my query" reproduces every SELECT solution.   Usage:  node tools/verify.js [worldId ...]
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const initSqlJs = require(path.join(ROOT, "app/vendor/sql-wasm.js"));
const Checker = require(path.join(ROOT, "app/checker.js"));
const Explain = require(path.join(ROOT, "app/explain.js"));
const Editor = require(path.join(ROOT, "app/editor.js"));

const ctx = { window: {}, globalThis: {} };
ctx.window = ctx;
vm.createContext(ctx);
const load = (f) => vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx, { filename: f });
load("app/data.js");
load("app/worlds.js");
const worldFiles = fs.readdirSync(path.join(ROOT, "app/worlds")).filter((f) => f.endsWith(".js")).sort();
for (const f of worldFiles) load("app/worlds/" + f);

const only = process.argv.slice(2).map(Number);
const unescape = (s) => s.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");

(async () => {
  const b64 = fs.readFileSync(path.join(ROOT, "app/vendor/sql-wasm-binary.js"), "utf8").match(/"([^"]+)"/)[1];
  const SQL = await initSqlJs({ wasmBinary: Buffer.from(b64, "base64") });
  const base = new SQL.Database();
  base.exec(ctx.SEED_SQL);
  const bytes = base.export();
  const fresh = () => new SQL.Database(bytes);

  let errors = 0, warnings = 0, total = 0, explained = 0, explainable = 0;
  const err = (where, msg) => { errors++; console.log(`  ✗ ${where}: ${msg}`); };
  const warn = (where, msg) => { warnings++; console.log(`  ⚠ ${where}: ${msg}`); };
  const ids = new Set();

  function exec(ch, sql, reverse) {
    const db = fresh();
    try {
      if (reverse) db.exec("PRAGMA reverse_unordered_selects = ON");
      if (ch.setup) db.exec(ch.setup);
      const r = Checker.runAll(db, sql);
      if (ch.check) return Checker.runAll(db, ch.check).result;
      return r.result;
    } finally { db.close(); }
  }

  for (const w of ctx.SQLG.worlds) {
    if (only.length && !only.includes(w.id)) continue;
    console.log(`World ${w.id}: ${w.title} (${w.challenges.length} challenges)`);
    for (const k of ["id", "title", "icon", "tagline", "lesson", "challenges"]) if (w[k] === undefined) err(`world ${w.id}`, `missing ${k}`);

    // lesson examples
    const re = /<pre class="sql"([^>]*)>([\s\S]*?)<\/pre>/g;
    let m, n = 0;
    while ((m = re.exec(w.lesson || ""))) {
      n++;
      if (/norun/.test(m[1])) continue;
      const db = fresh();
      try { Checker.runAll(db, unescape(m[2])); }
      catch (e) { err(`lesson example #${n}`, e.message + "\n      " + unescape(m[2]).trim().split("\n")[0]); }
      finally { db.close(); }
    }

    for (const ch of w.challenges) {
      total++;
      const where = ch.id;
      if (ids.has(ch.id)) err(where, "duplicate id");
      ids.add(ch.id);
      for (const k of ["id", "title", "difficulty", "prompt", "solutions"]) if (ch[k] === undefined) err(where, `missing ${k}`);
      if (![1, 2, 3, 4].includes(ch.difficulty)) err(where, "difficulty must be 1-4");
      if (!ch.solutions || !ch.solutions.length) continue;
      let expected;
      try { expected = exec(ch, ch.solutions[0].sql); }
      catch (e) { err(where, "solution 1 fails: " + e.message); continue; }
      if (!expected) { err(where, "solution 1 returns no table"); continue; }
      if (!expected.values.length && !ch.allowEmpty) warn(where, "solution 1 returns 0 rows");
      if (ch.ordered && !ch.check && !/order\s+by/i.test(ch.solutions[0].sql)) warn(where, "ordered=true but no ORDER BY");
      // determinism: same answer when SQLite scans in reverse order
      try {
        const rev = exec(ch, ch.solutions[0].sql, true);
        const c = Checker.compare(expected, rev, !!ch.ordered);
        if (!c.ok) err(where, "result is not deterministic (ties / missing ORDER BY?): " + c.reason);
      } catch (e) { /* ignore */ }
      ch.solutions.forEach((s, i) => {
        if (i === 0) return;
        try {
          const r = exec(ch, s.sql);
          const c = Checker.compare(expected, r, !!ch.ordered);
          if (!c.ok) err(where, `solution ${i + 1} disagrees with solution 1: ${c.reason}`);
        } catch (e) { err(where, `solution ${i + 1} fails: ${e.message}`); }
      });
      // "Explain my query": every step runs, and the last step gives the solution's own result
      ch.solutions.forEach((s, i) => {
        const p = Explain.plan(s.sql);
        if (!p.ok) return;
        explainable++;
        const db = fresh();
        try {
          if (ch.setup) db.exec(ch.setup);
          const own = Checker.runAll(db, s.sql).result;
          Explain.run(db, p, { keep: Infinity });
          const bad = p.steps.find((st) => st.error);
          if (bad) return warn(where, `explain step "${bad.title}" of solution ${i + 1} fails: ${bad.error}`);
          const last = p.steps[p.steps.length - 1].result;
          const c = Checker.compare(own, last, !!ch.ordered);
          if (!c.ok) return err(where, `explain's last step differs from solution ${i + 1}: ${c.reason}`);
          explained++;
        } catch (e) { err(where, `explain crashed on solution ${i + 1}: ${e.message}`); }
        finally { db.close(); }
      });
      // also check that each wrong answer in 'traps' is rejected (optional field)
      (ch.traps || []).forEach((t, i) => {
        try {
          const r = exec(ch, t.sql);
          if (Checker.compare(expected, r, !!ch.ordered).ok) err(where, `trap ${i + 1} is accepted as correct`);
        } catch (e) { /* a failing trap is fine */ }
      });
    }
  }
  // Editor: error positions come from SQLite's real messages; autocomplete uses the real schema.
  if (!only.length) {
    const db = fresh();
    const probe = (q) => { try { for (const s of db.iterateStatements(q)) s.free(); return null; } catch (e) { return e.message; } };
    const errCases = [
      ["SELECT * FORM products", "FORM"],
      ["SELECT name FROM products WHERE price > 10 ORDER price", "price", true],
      ["SELECT nam FROM products", "nam"],
      ["SELECT * FROM prodcts", "prodcts"],
      ["SELECT p.nme FROM products p", "p.nme"],
      ["SELECT 1;\nSELECT * FORM products", "FORM"],
      ["SELECT name,\n  price\nFROM products\nWHERE", "E", true],
    ];
    for (const [sql, token, last] of errCases) {
      const msg = probe(sql);
      if (!msg) { err("editor", `expected "${sql}" to fail`); continue; }
      const loc = Editor.locateError(sql, msg, probe);
      const want = last ? sql.lastIndexOf(token) : sql.indexOf(token);
      if (!loc || loc.start !== want || sql.slice(loc.start, loc.end) !== token) err("editor", `error "${msg}" in ${JSON.stringify(sql)} located at ${loc ? loc.start : "nothing"}, wanted ${want}`);
    }
    if (Editor.locateError("SELECT 1", "some other message")) err("editor", "unknown error messages should not be located");

    const schema = {};
    for (const [t] of db.exec("SELECT name FROM sqlite_master WHERE type='table'")[0].values)
      schema[t] = db.exec(`PRAGMA table_info("${t}")`)[0].values.map((c) => c[1]);
    const o = { schema, keywords: ["select", "from", "where", "order", "group", "having"], functions: ["count", "round"], kwSet: new Set(["select", "from", "where", "order", "group", "having", "on", "join"]) };
    const top = (sql, pos, manual) => { const r = Editor.complete(sql, pos ?? sql.length, o, manual); return r && r.items.map((i) => i.label); };
    const expect = (name, got, test) => { if (!got || !test(got)) err("editor", `autocomplete ${name}: got ${JSON.stringify(got)}`); };
    expect("table after FROM", top("SELECT * FROM cust"), (g) => g[0] === "customers");
    expect("keyword", top("SEL"), (g) => g[0] === "SELECT");
    expect("function gets a paren", Editor.complete("SELECT coun", 11, o).items[0].paren, (g) => g === true);
    expect("column through an alias", top("SELECT c.fir FROM customers c", 12), (g) => g[0] === "first_name");
    expect("all columns after a dot", top("SELECT o. FROM orders o", 9), (g) => g.includes("order_id") && g.length === 8);
    expect("column of a table in the query first", top("SELECT stat FROM orders", 11), (g) => g[0] === "status");
    for (const [name, sql, pos] of [["inside a string", "SELECT 'cust", 12], ["inside a comment", "-- cust", 7], ["one letter", "SELECT c", 8], ["inside a word", "SELECT cust FROM customers", 9]])
      if (Editor.complete(sql, pos, o, false)) err("editor", `autocomplete should stay quiet ${name}`);
    db.close();
  }
  console.log(`\nExplain: ${explained} of ${explainable} SELECT solutions split into steps that reproduce their result`);
  console.log(`${total} challenges checked · ${errors} errors · ${warnings} warnings`);
  process.exit(errors ? 1 : 0);
})();
