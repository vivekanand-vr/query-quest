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
const Game = require(path.join(ROOT, "app/game.js"));

const ctx = { window: {}, globalThis: {} };
ctx.window = ctx;
vm.createContext(ctx);
const load = (f) => vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx, { filename: f });
load("app/data.js");
const hasMusic = fs.existsSync(path.join(ROOT, "app/data-music.js"));
if (hasMusic) load("app/data-music.js");
const hasPg = fs.existsSync(path.join(ROOT, "app/pg.js"));
if (hasPg) load("app/pg.js");
// FNV-1a over the SQL text: the same hash tools/build_pg.js stores next to each PostgreSQL version
const fnv = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, "0"); };
load("app/worlds.js");
const worldFiles = fs.readdirSync(path.join(ROOT, "app/worlds")).filter((f) => f.endsWith(".js")).sort();
for (const f of worldFiles) load("app/worlds/" + f);

const only = process.argv.slice(2).map(Number);
const unescape = (s) => s.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");

(async () => {
  const b64 = fs.readFileSync(path.join(ROOT, "app/vendor/sql-wasm-binary.js"), "utf8").match(/"([^"]+)"/)[1];
  const SQL = await initSqlJs({ wasmBinary: Buffer.from(b64, "base64") });
  // one pristine copy per dataset (ShopVerse, and StreamBeat when it exists); each check works on a fresh copy
  const seeds = { shop: ctx.SEED_SQL, music: ctx.SEED_SQL_MUSIC };
  const bytesOf = {};
  for (const [name, seed] of Object.entries(seeds)) {
    if (!seed) continue;
    const b = new SQL.Database();
    b.exec(seed);
    bytesOf[name] = b.export();
    b.close();
  }
  const fresh = (ds) => new SQL.Database(bytesOf[ds || "shop"]);

  let errors = 0, warnings = 0, total = 0, explained = 0, explainable = 0;
  const err = (where, msg) => { errors++; console.log(`  ✗ ${where}: ${msg}`); };
  const warn = (where, msg) => { warnings++; console.log(`  ⚠ ${where}: ${msg}`); };
  const ids = new Set();

  function exec(ch, sql, reverse) {
    const db = fresh(ch.world.dataset);
    try {
      if (reverse) db.exec("PRAGMA reverse_unordered_selects = ON");
      return Checker.runChallenge(db, ch, sql).result;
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
      const db = fresh(w.dataset);
      try { Checker.runAll(db, unescape(m[2])); }
      catch (e) { err(`lesson example #${n}`, e.message + "\n      " + unescape(m[2]).trim().split("\n")[0]); }
      finally { db.close(); }
    }

    if (w.dataset && !bytesOf[w.dataset]) err(`world ${w.id}`, `unknown dataset "${w.dataset}"`);
    for (const ch of w.challenges) {
      ch.world = w;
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
      if (ch.plan && !ch.plan.query) err(where, "plan challenge needs plan.query");
      if (ch.ordered && !ch.check && !ch.plan && !/order\s+by/i.test(ch.solutions[0].sql)) warn(where, "ordered=true but no ORDER BY");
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
      // PostgreSQL versions (app/pg.js) must belong to the current solutions; rebuild with tools/build_pg.js
      if (hasPg && !ch.plan) {
        const pg = ctx.PG_SOLUTIONS[ch.id];
        if (!pg) warn(where, "no PostgreSQL versions in app/pg.js (run tools/build_pg.js)");
        else ch.solutions.forEach((s, i) => { if (pg[i] && pg[i].h !== fnv(s.sql)) err(where, `PostgreSQL version of solution ${i + 1} is stale (run tools/build_pg.js)`); });
      }
      // "Explain my query": every step runs, and the last step gives the solution's own result
      ch.solutions.forEach((s, i) => {
        const p = Explain.plan(s.sql);
        if (!p.ok) return;
        explainable++;
        const db = fresh(w.dataset);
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

    // Game rules: classification of real SQLite errors, feature detection, dates, achievements
    const failMsg = (q) => { try { db.exec(q); return null; } catch (e) { return e.message; } };
    for (const [q, key] of [["SELECT * FORM products", "syntax"], ["SELECT 1 +", "incomplete"], ["SELECT nam FROM products", "no-column"],
      ["SELECT * FROM prodcts", "no-table"], ["SELECT FOO(1)", "no-function"], ["SELECT customer_id FROM customers JOIN orders ON 1", "ambiguous"],
      ["SELECT * FROM products WHERE COUNT(*) > 1", "misuse"], ["INSERT INTO coupons(nope) VALUES (1)", "constraint"]]) {
      const msg = failMsg(q);
      if (!msg) { err("game", `expected "${q}" to fail`); continue; }
      const got = Game.classify(msg).key;
      if (got !== key) err("game", `"${msg}" classified as ${got}, wanted ${key}`);
    }
    const checkerCodes = new Set();
    const ex = { columns: ["a"], values: [[1], [2]] };
    for (const [e, a2, o] of [[ex, null, false], [ex, { columns: ["a", "b"], values: [] }, false], [ex, { columns: ["a"], values: [[1]] }, false],
      [ex, { columns: ["a"], values: [[2], [1]] }, true], [ex, { columns: ["a"], values: [[1], [3]] }, true], [ex, { columns: ["a"], values: [[1], [3]] }, false]])
      checkerCodes.add(Checker.compare(e, a2, o).code);
    for (const c of checkerCodes) if (!Game.MISTAKES[c]) err("game", `checker code "${c}" has no mistake-journal entry`);
    if (checkerCodes.size !== 5) err("game", `expected 5 checker codes, saw ${[...checkerCodes]}`);
    for (const k of Game.MISTAKE_ORDER) if (!Game.MISTAKES[k].tip || !Game.MISTAKES[k].title) err("game", `mistake ${k} needs a title and a tip`);

    const feat = (q) => Game.features(q).sort().join(",");
    for (const [q, want] of [
      ["SELECT * FROM a JOIN b ON 1", "join:inner"],
      ["SELECT * FROM a LEFT OUTER JOIN b ON 1 CROSS JOIN c", "join:cross,join:left"],
      ["SELECT * FROM a FULL JOIN b ON 1 RIGHT JOIN c ON 1", "join:full,join:right"],
      ["WITH t AS (SELECT 1) SELECT * FROM t", "cte"],
      ["WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x+1 FROM n) SELECT x FROM n", "cte,recursive,setop"],
      ["SELECT x, ROW_NUMBER() OVER (ORDER BY x) FROM t", "window"],
      ["SELECT * FROM t WHERE x IN (SELECT y FROM u)", "subquery"],
      ["SELECT a, COUNT(*) FROM t GROUP BY a HAVING COUNT(*) > 1", "group,having"],
      ["SELECT DISTINCT CASE WHEN 1 THEN 2 END FROM t WHERE EXISTS (SELECT 1)", "case,distinct,exists,subquery"],
      ["-- LEFT JOIN\nSELECT 'LEFT JOIN' FROM t", ""],
      ["UPDATE t SET a = 1; SELECT 1", "dml"],
    ]) if (feat(q) !== want) err("game", `features(${JSON.stringify(q)}) = "${feat(q)}", wanted "${want}"`);

    const set = (...d) => new Set(d);
    if (Game.streakOf(set("2026-03-01", "2026-02-28", "2026-02-27"), "2026-03-01") !== 3) err("game", "streak across a month end");
    if (Game.streakOf(set("2026-02-28"), "2026-03-01") !== 1) err("game", "streak stays alive until the end of the next day");
    if (Game.streakOf(set("2026-02-27"), "2026-03-01") !== 0) err("game", "streak breaks after a missed day");
    if (Game.longestRun(set("2024-02-28", "2024-02-29", "2024-03-01", "2024-03-05")) !== 3) err("game", "longest run over a leap day");
    const pool = Array.from({ length: 40 }, (_, i) => ({ id: "c" + i }));
    const d1 = Game.dailyPick("2026-05-01", pool);
    if (d1 !== Game.dailyPick("2026-05-01", pool.slice().reverse())) err("game", "daily pick depends on pool order");
    if (new Set(Array.from({ length: 30 }, (_, i) => Game.dailyPick(Game.addDays("2026-05-01", i), pool))).size < 12) err("game", "daily picks barely vary");
    if (Game.fmtTime(125000) !== "2:05" || Game.fmtTime(59600) !== "1:00") err("game", "fmtTime");
    const sh = Game.shuffle([1, 2, 3, 4, 5], () => 0.3);
    if (sh.slice().sort().join() !== "1,2,3,4,5") err("game", "shuffle loses items");

    const icons = fs.readFileSync(path.join(ROOT, "app/vendor/icons.js"), "utf8");
    const hasIcon = (n) => icons.includes(`"${n}":"<`);
    const zero = { solved: 0, clean: 0, firstTry: 0, used: {}, joinTypes: 0, streakBest: 0, worldsDone: 0, worldCount: 13, bossesDone: 0, reviews: 0, dailyDone: 0, dailyBest: 0, speedRuns: 0, bestSpeed: null, mistakes: 0, interviews: 0, bestInterview: 0, plansSolved: 0 };
    const all = { solved: 999, clean: 999, firstTry: 999, used: { cte: 1, recursive: 1, window: 1, subquery: 1, dml: 1 }, joinTypes: 5, streakBest: 99, worldsDone: 13, worldCount: 13, bossesDone: 9, reviews: 99, dailyDone: 99, dailyBest: 99, speedRuns: 9, bestSpeed: 200000, mistakes: 99, interviews: 9, bestInterview: 100, plansSolved: 9 };
    const seenIds = new Set();
    for (const a of Game.ACHIEVEMENTS) {
      if (seenIds.has(a.id)) err("game", `duplicate achievement ${a.id}`);
      seenIds.add(a.id);
      if (!hasIcon(a.icon)) err("game", `achievement ${a.id} uses missing icon "${a.icon}"`);
      if (Game.achievementDone(a, zero)) err("game", `achievement ${a.id} is unlocked with no progress`);
      if (!Game.achievementDone(a, all)) err("game", `achievement ${a.id} can never unlock`);
    }
    for (const [k, v] of Object.entries(Game.MISTAKES)) if (!hasIcon(v.icon)) err("game", `mistake ${k} uses missing icon "${v.icon}"`);
    if (Game.verdict(100).label !== "Strong hire" || Game.verdict(70).label !== "Hire" || Game.verdict(40).label !== "Borderline" || Game.verdict(0).label !== "Not yet") err("game", "interview verdict bands");
    for (const n of ["timer", "calendar-days", "history", "trophy", "music", "gauge", "briefcase"]) if (!hasIcon(n)) err("game", `icon ${n} missing`);
    db.close();
  }
  console.log(`\nExplain: ${explained} of ${explainable} SELECT solutions split into steps that reproduce their result`);
  console.log(`${total} challenges checked · ${errors} errors · ${warnings} warnings`);
  process.exit(errors ? 1 : 0);
})();
