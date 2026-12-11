// Builds app/pg.js: a PostgreSQL version of every official solution, each one PROVEN correct by running it
// on a real PostgreSQL engine (PGlite, WebAssembly) and comparing its result with the SQLite result.
//
//   node tools/build_pg.js [--world N] [--verbose]     build (needs PGlite, see below)
//   node tools/build_pg.js --check                     no PGlite needed; exit 1 if app/pg.js has stale entries
//
// PGlite is looked up in $PGLITE_DIR/node_modules, then in the repo's own node_modules. Install it outside the
// app with:  mkdir pgtest && cd pgtest && npm i @electric-sql/pglite   then   PGLITE_DIR=/path/to/pgtest node tools/build_pg.js
//
// A solution may carry an optional hand-written `pg` string in its world file; it takes precedence and is validated the same way.
// Entry hash `h`: FNV-1a 32 bit over the UTF-16 code units of the ORIGINAL SQLite sql, as 8 lowercase hex digits.
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { pathToFileURL } = require("url");
const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "app/pg.js");
const args = process.argv.slice(2);
const CHECK = args.includes("--check");
const VERBOSE = args.includes("--verbose");
const wi = args.indexOf("--world");
const ONLY = wi >= 0 ? args[wi + 1].split(",").map(Number) : [];

const hash = (s) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, "0");
};

// ---- load the course the way verify.js does --------------------------------------------------
const ctx = { window: {}, globalThis: {} };
ctx.window = ctx;
vm.createContext(ctx);
const load = (f) => vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx, { filename: f });
load("app/data.js");
if (fs.existsSync(path.join(ROOT, "app/data-music.js"))) load("app/data-music.js");
load("app/worlds.js");
for (const f of fs.readdirSync(path.join(ROOT, "app/worlds")).filter((f) => f.endsWith(".js")).sort()) load("app/worlds/" + f);
const worlds = ctx.SQLG.worlds;

function readExisting() {
  if (!fs.existsSync(OUT)) return {};
  const c = { window: {} };
  c.window = c;
  vm.createContext(c);
  try { vm.runInContext(fs.readFileSync(OUT, "utf8"), c); } catch (e) { return {}; }
  return c.PG_SOLUTIONS || {};
}

// ---- --check ---------------------------------------------------------------------------------
if (CHECK) {
  const have = readExisting();
  let stale = 0, missing = 0, ok = 0, nulls = 0;
  for (const w of worlds) for (const ch of w.challenges) {
    const e = have[ch.id];
    if (!e) { missing++; console.log(`  missing: ${ch.id}`); continue; }
    if (e.length !== ch.solutions.length) { stale++; console.log(`  stale: ${ch.id} (solution count changed)`); continue; }
    ch.solutions.forEach((s, i) => {
      if (!e[i]) { nulls++; return; }
      if (e[i].h !== hash(s.sql)) { stale++; console.log(`  stale: ${ch.id} solution ${i + 1}`); } else ok++;
    });
  }
  console.log(`PostgreSQL versions: ${ok} current, ${nulls} null, ${stale} stale, ${missing} challenges missing`);
  if (stale) console.log("Run: node tools/build_pg.js");
  process.exit(stale ? 1 : 0);
}

// ---- build -----------------------------------------------------------------------------------
const { translate, Unsupported } = require("./pg-translate.js");
const Checker = require(path.join(ROOT, "app/checker.js"));
const Explain = require(path.join(ROOT, "app/explain.js"));
const initSqlJs = require(path.join(ROOT, "app/vendor/sql-wasm.js"));

async function loadPglite() {
  const dirs = [process.env.PGLITE_DIR, ROOT].filter(Boolean);
  for (const d of dirs) {
    const p = path.join(d, "node_modules/@electric-sql/pglite/dist/index.js");
    if (fs.existsSync(p)) return (await import(pathToFileURL(p).href)).PGlite;
  }
  console.error("PGlite not found. Install it outside the app, for example:\n  mkdir pgtest && cd pgtest && npm init -y && npm i @electric-sql/pglite\nthen run:\n  PGLITE_DIR=/path/to/pgtest node tools/build_pg.js\n(looked in: " + dirs.map((d) => path.join(d, "node_modules")).join(", ") + ")");
  process.exit(1);
}

const PARSERS = { 20: (v) => Number(v), 1700: (v) => Number(v), 1082: (v) => v, 1114: (v) => v, 1184: (v) => v };
const conv = (v) => (typeof v === "bigint" ? Number(v) : typeof v === "boolean" ? (v ? 1 : 0) : v instanceof Date ? v.toISOString() : v);
async function pgRun(db, sql) {
  const rs = await db.exec(sql, { rowMode: "array", parsers: PARSERS });
  let last = null;
  for (const r of rs) if (r.fields && r.fields.length) last = { columns: r.fields.map((f) => f.name), values: r.rows.map((row) => row.map(conv)) };
  return last;
}

// SQLite dump -> PostgreSQL: only the CREATE statements change (REAL -> DOUBLE PRECISION); INSERTs are portable.
function pgSeed(seed) {
  const stmts = Explain.statements(Explain.stripComments(seed));
  return stmts.map((s) => (/^\s*INSERT\b/i.test(s) ? s : translate(s, { identity: true }).sql.replace(/;\s*$/, ""))).join(";\n") + ";";
}

const isReadOnly = (sql) => Explain.statements(Explain.stripComments(sql)).every((s) => /^\s*(SELECT|WITH|VALUES)\b/i.test(s) && !/\b(INSERT|UPDATE|DELETE)\b/i.test(s));
const short = (m) => String(m).replace(/\s+/g, " ").slice(0, 110);

(async () => {
  const t0 = Date.now();
  const PGlite = await loadPglite();
  const b64 = fs.readFileSync(path.join(ROOT, "app/vendor/sql-wasm-binary.js"), "utf8").match(/"([^"]+)"/)[1];
  const SQL = await initSqlJs({ wasmBinary: Buffer.from(b64, "base64") });

  const seeds = { shop: ctx.SEED_SQL, music: ctx.SEED_SQL_MUSIC };
  const sqliteBytes = {}, pgBase = {};
  for (const [name, seed] of Object.entries(seeds)) {
    if (!seed) { console.log(`dataset "${name}": not present, skipped`); continue; }
    try {
      const b = new SQL.Database();
      b.exec(seed);
      sqliteBytes[name] = b.export();
      b.close();
      const pg = new PGlite();
      await pg.exec(pgSeed(seed));
      // SQLite hands out max(id)+1 for INTEGER PRIMARY KEY; make the identity sequences do the same
      await pg.exec(`DO $$ DECLARE r record; BEGIN FOR r IN SELECT table_name t, column_name c FROM information_schema.columns WHERE table_schema = 'public' AND is_identity = 'YES' LOOP
        EXECUTE format('SELECT setval(pg_get_serial_sequence(%L, %L), COALESCE((SELECT MAX(%I) FROM %I), 0) + 1, false)', r.t, r.c, r.c, r.t); END LOOP; END $$;`);
      pgBase[name] = pg;
    } catch (e) { console.log(`dataset "${name}": could not be loaded into PostgreSQL (${short(e.message)}), skipped`); delete sqliteBytes[name]; }
  }

  const result = readExisting();
  const stats = {}, reasons = {}, nullList = [];
  const target = worlds.filter((w) => !ONLY.length || ONLY.includes(w.id));
  for (const w of target) {
    const ds = w.dataset || "shop";
    const st = (stats[w.id] = { world: w, ok: 0, unchanged: 0, nul: 0, skipped: 0 });
    if (!pgBase[ds]) { for (const ch of w.challenges) st.skipped += ch.solutions.length; console.log(`World ${w.id}: dataset "${ds}" unavailable, skipped`); continue; }
    for (const ch of w.challenges) {
      const entries = [];
      let pgSetup = null, pgCheck = null, ctxErr = null;
      try {
        if (ch.setup) pgSetup = translate(ch.setup, { identity: true }).sql;
        if (ch.check) pgCheck = translate(ch.check, { identity: true }).sql;
        if (ch.plan) ctxErr = "plan challenge (query plans are engine specific)";
      } catch (e) { ctxErr = "setup/check not translatable: " + short(e.message); }

      for (let si = 0; si < ch.solutions.length; si++) {
        const sol = ch.solutions[si];
        const h = hash(sol.sql);
        const fail = (why) => { entries.push(null); st.nul++; const k = why.replace(/"[^"]*"/g, '"…"'); reasons[k] = (reasons[k] || 0) + 1; nullList.push(`${ch.id}#${si + 1}: ${why}`); if (VERBOSE) console.log(`  ${ch.id}#${si + 1} NULL: ${why}`); };
        if (ctxErr) { fail(ctxErr); continue; }
        // SQLite expected result for this very solution
        let expected;
        try {
          const db = new SQL.Database(sqliteBytes[ds]);
          try { expected = Checker.runChallenge(db, ch, sol.sql).result; } finally { db.close(); }
        } catch (e) { fail("SQLite run failed: " + short(e.message)); continue; }

        // candidate translations, tried in order; the first that runs and matches wins
        let cands = [];
        if (typeof sol.pg === "string") cands.push({ sql: sol.pg, notes: ["Hand-written PostgreSQL version"], hand: true });
        else {
          let firstErr = null;
          const seen = new Set();
          const VARIANTS = [{}, { nulls: true }, { truncCast: true }, { nulls: true, truncCast: true }, { jEpoch: true }, { nulls: true, jEpoch: true }];
          for (const opts of [...VARIANTS, ...VARIANTS.map((v) => ({ ...v, identity: true }))]) {
            try {
              const t = translate(sol.sql, opts);
              if (seen.has(t.sql)) continue;
              seen.add(t.sql);
              cands.push(t);
            } catch (e) { if (!(e instanceof Unsupported)) throw e; firstErr = firstErr || "not translatable: " + e.message; break; }
          }
          if (!cands.length) { fail(firstErr); continue; }
        }

        let shipped = null, why = null;
        for (const c of cands) {
          let db = null, clone = false;
          try {
            clone = !!(pgSetup || pgCheck) || !isReadOnly(c.sql);
            db = clone ? await pgBase[ds].clone() : pgBase[ds];
            if (pgSetup) await db.exec(pgSetup);
            let got = await pgRun(db, c.sql);
            if (pgCheck) got = await pgRun(db, pgCheck);
            const cmp = Checker.compare(expected, got, !!ch.ordered);
            if (cmp.ok) { shipped = c; break; }
            why = "result mismatch: " + short(cmp.reason);
          } catch (e) { why = "PostgreSQL error: " + short(e.message); }
          finally { if (clone && db) await db.close(); }
        }
        if (!shipped) { fail(why); continue; }
        const unchanged = !!shipped.unchanged;
        if (unchanged) st.unchanged++; else st.ok++;
        entries.push({ sql: shipped.sql, notes: shipped.notes, h });
        if (VERBOSE) console.log(`  ${ch.id}#${si + 1} ${unchanged ? "same" : "ok  "} ${shipped.notes.join("; ")}`);
      }
      result[ch.id] = entries;
    }
  }
  // drop entries of challenges that no longer exist
  const live = new Set(worlds.flatMap((w) => w.challenges.map((c) => c.id)));
  for (const k of Object.keys(result)) if (!live.has(k)) delete result[k];

  const ids = [];
  for (const w of worlds) for (const c of w.challenges) if (result[c.id]) ids.push(c.id);
  const body = ids.map((id) => `${JSON.stringify(id)}: [${result[id].map((e) => (e ? JSON.stringify(e) : "null")).join(", ")}]`).join(",\n");
  fs.writeFileSync(OUT, `// Auto-generated by tools/build_pg.js - do not edit by hand.\nwindow.PG_SOLUTIONS = {\n${body}\n};\n`, "utf8");

  // ---- report ----
  let T = 0, O = 0, U = 0, N = 0;
  console.log("\nCoverage (solutions): world | translated+validated | unchanged | null");
  for (const s of Object.values(stats)) {
    const t = s.ok + s.unchanged + s.nul + s.skipped;
    console.log(`  w${String(s.world.id).padStart(2)} ${String(s.world.title).padEnd(28).slice(0, 28)} ${String(s.ok).padStart(3)} ${String(s.unchanged).padStart(3)} ${String(s.nul).padStart(3)}${s.skipped ? "  skipped " + s.skipped : ""}   of ${t}`);
    T += t; O += s.ok; U += s.unchanged; N += s.nul;
  }
  console.log(`  TOTAL ${T}: ${O} translated+validated, ${U} unchanged+validated, ${N} null (${(((O + U) / T) * 100).toFixed(1)}% shipped)`);
  if (N) {
    console.log("\nTop reasons for null:");
    for (const [k, n] of Object.entries(reasons).sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log(`  ${n}x ${k}`);
    console.log("\nNull solutions:");
    for (const l of nullList) console.log("  " + l);
  }
  console.log(`\nWrote ${path.relative(ROOT, OUT)} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  for (const d of Object.values(pgBase)) await d.close();
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
