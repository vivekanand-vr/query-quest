// SQLite -> PostgreSQL translator used by tools/build_pg.js.
// Rule based and tokenizer aware: nothing inside string literals or quoted names is ever rewritten.
// translate(sql, opts) -> { sql, notes[] }   (throws Unsupported when a construct has no safe translation)
//   opts.nulls     add NULLS FIRST / NULLS LAST to every ORDER BY (SQLite sorts NULL as the smallest value)
//   opts.jEpoch    julianday(x) via epoch seconds instead of a date cast (keeps the time of day)
//   opts.identity  INTEGER PRIMARY KEY becomes an identity column (so INSERTs may leave the id out)
//   opts.truncCast CAST(x AS INTEGER) truncates like SQLite instead of rounding
const path = require("path");
const Explain = require(path.join(__dirname, "../app/explain.js"));
const { tokenize, stripComments, statements } = Explain;

class Unsupported extends Error {}
const bad = (m) => { throw new Unsupported(m); };

const norm = (s) => s.replace(/\s+/g, " ").trim();

// ---- helpers over token streams -------------------------------------------------------------
function matchParen(tks, i) {
  const d = tks[i].d;
  for (let j = i + 1; j < tks.length; j++) if (tks[j].t === "punct" && tks[j].v === ")" && tks[j].d === d) return j;
  return -1;
}
function splitTop(text) {
  const tks = tokenize(text);
  const parts = [];
  let last = 0;
  for (const tk of tks) if (tk.t === "punct" && tk.v === "," && tk.d === 0) { parts.push(text.slice(last, tk.s)); last = tk.e; }
  parts.push(text.slice(last));
  return parts.map((p) => p.trim());
}
const isStrLit = (s) => /^'(?:[^']|'')*'$/.test(s.trim());
const strVal = (s) => s.trim().slice(1, -1).replace(/''/g, "'");
const paren = (s) => (/^[\w.]+$/.test(s) || /^\(.*\)$/.test(s) && matchWhole(s) ? s : `(${s})`);
function matchWhole(s) { const tks = tokenize(s); return tks.length && tks[0].v === "(" && matchParen(tks, 0) === tks.length - 1; }

// ---- date helpers ---------------------------------------------------------------------------
const UNIT = { day: "day", days: "day", month: "month", months: "month", year: "year", years: "year", hour: "hour", hours: "hour", minute: "minute", minutes: "minute", second: "second", seconds: "second" };
function applyMods(base, mods, cx) {
  // base: SQL expression of any date-ish text; returns an expression of type date
  let cur = base === "'now'" ? "CURRENT_DATE" : `CAST(${base} AS date)`;
  if (base === "'now'") cx.note("'now' -> CURRENT_DATE");
  for (const m of mods) {
    if (isStrLit(m)) {
      const v = strVal(m).trim().toLowerCase();
      let x;
      if ((x = v.match(/^([+-]?\d+)\s+(\w+)$/)) && UNIT[x[2]]) {
        cur = `(${cur} + INTERVAL '${x[1]} ${UNIT[x[2]]}')::date`;
        cx.note("date modifiers like '+1 month' -> + INTERVAL '1 month'");
      } else if (v === "start of month" || v === "start of year") {
        cur = `DATE_TRUNC('${v.slice(9)}', ${cur})::date`;
        cx.note("'start of month' -> DATE_TRUNC('month', ...)");
      } else if ((x = v.match(/^weekday\s+([0-6])$/))) {
        cur = `(${cur} + ((${x[1]} - EXTRACT(DOW FROM ${cur})::int + 7) % 7) * INTERVAL '1 day')::date`;
        cx.note("'weekday N' -> add days until that weekday (EXTRACT(DOW ...))");
      } else if (v === "start of day" || v === "localtime" || v === "utc") { /* dates already have no time part here */ }
      else bad("date modifier " + m);
    } else {
      cur = `(${cur} + (${m})::interval)::date`;
      cx.note("date modifiers like '+1 month' -> + INTERVAL '1 month'");
    }
  }
  return cur;
}

const FMT = { Y: "YYYY", m: "MM", d: "DD", H: "HH24", M: "MI", S: "SS", j: "DDD" };
function strftimeRule(args, cx) {
  if (args.length < 2 || !isStrLit(args[0])) bad("strftime with a non-literal format");
  const fmt = strVal(args[0]);
  const x = args[1] === "'now'" || args.length > 2 ? applyMods(args[1], args.slice(2), cx) : args[1];
  if (fmt === "%w") { cx.note("strftime -> to_char / EXTRACT"); return `EXTRACT(DOW FROM CAST(${x} AS timestamp))::int::text`; }
  let out = "";
  for (let i = 0; i < fmt.length; i++) {
    const c = fmt[i];
    if (c === "%") {
      const n = fmt[++i];
      if (n === "%") out += "%";
      else if (FMT[n]) out += FMT[n];
      else bad("strftime format %" + n);
    } else if (/[-\/: .,]/.test(c)) out += c;
    else bad("strftime literal " + c);
  }
  cx.note("strftime -> to_char / EXTRACT");
  return `TO_CHAR(CAST(${x} AS timestamp), '${out}')`;
}

function printfRule(args, cx) {
  if (!args.length || !isStrLit(args[0])) bad("printf with non-literal format");
  const fmt = strVal(args[0]);
  const parts = [];
  let ai = 1, lit = "";
  const flush = () => { if (lit) { parts.push(`'${lit.replace(/'/g, "''")}'`); lit = ""; } };
  for (let i = 0; i < fmt.length; i++) {
    if (fmt[i] !== "%") { lit += fmt[i]; continue; }
    const m = fmt.slice(i).match(/^%(?:\.(\d+)f|(0\d+)d|(d)|(s)|(%))/);
    if (!m) bad("printf format " + fmt.slice(i, i + 4));
    i += m[0].length - 1;
    if (m[5]) { lit += "%"; continue; }
    flush();
    const a = args[ai++];
    if (a === undefined) bad("printf missing argument");
    if (m[1] !== undefined) parts.push(`TO_CHAR(${a}, 'FM999999999990${+m[1] ? "." + "0".repeat(+m[1]) : ""}')`);
    else if (m[2]) parts.push(`LPAD(CAST(${a} AS text), ${+m[2].slice(1)}, '0')`);
    else parts.push(`CAST(${a} AS text)`);
  }
  flush();
  cx.note("printf -> TO_CHAR / || (PostgreSQL has no printf)");
  return parts.length ? `(${parts.join(" || ")})` : "''";
}

function castRule(inner, cx) {
  const tks = tokenize(inner);
  const k = tks.findIndex((t) => t.d === 0 && t.u === "AS");
  if (k < 0) bad("CAST without AS");
  const expr = tr(inner.slice(0, tks[k].s), cx).trim();
  const type = norm(inner.slice(tks[k].e));
  const T = type.toUpperCase();
  if (/^(REAL|FLOAT|DOUBLE|DOUBLE PRECISION)$/.test(T)) { cx.note("CAST(x AS REAL) -> CAST(x AS DOUBLE PRECISION)"); return `CAST(${expr} AS DOUBLE PRECISION)`; }
  if (/^(INTEGER|INT|BIGINT)$/.test(T)) {
    if (cx.opts.truncCast) { cx.note("CAST to INTEGER rounds in PostgreSQL but truncates in SQLite, so TRUNC first"); return `CAST(TRUNC(CAST(${expr} AS NUMERIC)) AS ${T})`; }
    return `CAST(${expr} AS ${T})`;
  }
  return `CAST(${expr} AS ${type})`;
}

// SQLite comparisons are the integers 0/1; PostgreSQL has a real boolean type that SUM/AVG/+ refuse.
const CMP_WORDS = new Set(["IN", "LIKE", "ILIKE", "BETWEEN", "IS", "AND", "OR", "NOT", "EXISTS"]);
function isBoolExpr(text) {
  const tks = tokenize(text);
  if (!tks.length || tks[0].u === "CASE") return false;
  return tks.some((t) => t.d === 0 && ((t.t === "punct" && "<>=!".includes(t.v)) || (t.t === "word" && CMP_WORDS.has(t.u))));
}
const boolToInt = (x, cx) => { cx.note("PostgreSQL booleans are not numbers, so cast the comparison to INTEGER"); return `CAST(${x} AS INTEGER)`; };
const aggRule = (name) => (a, cx) => {
  let x = a[0];
  const m = x.match(/^DISTINCT\s+([\s\S]*)$/i);
  const d = m ? "DISTINCT " : "";
  if (m) x = m[1];
  if (a.length === 1 && isBoolExpr(x)) x = boolToInt(x, cx);
  return `${name}(${d}${[x, ...a.slice(1)].join(", ")})`;
};

// ---- function rules: name -> (args already translated, context) -> string -------------------
const RULES = {
  substr: (a) => `substr(${a.join(", ")})`,
  substring: (a) => `substring(${a.join(", ")})`,
  ifnull: (a, cx) => { cx.note("IFNULL -> COALESCE"); return `COALESCE(${a.join(", ")})`; },
  iif: (a, cx) => { if (a.length !== 3) bad("iif"); cx.note("IIF -> CASE WHEN"); return `CASE WHEN ${a[0]} THEN ${a[1]} ELSE ${a[2]} END`; },
  instr: (a, cx) => { cx.note("instr -> strpos"); return `strpos(${a.join(", ")})`; },
  group_concat: (a, cx) => {
    let x = a[0], d = "";
    const m = x.match(/^DISTINCT\s+([\s\S]*)$/i);
    if (m) { d = "DISTINCT "; x = m[1]; }
    cx.note("group_concat -> string_agg (the order of the joined values is not guaranteed)");
    return `string_agg(${d}CAST(${x} AS text), ${a[1] || "','"})`;
  },
  string_agg: (a) => `string_agg(CAST(${a[0]} AS text), ${a.slice(1).join(", ")})`,
  total: (a, cx) => { cx.note("total() -> COALESCE(SUM(...), 0)"); return `CAST(COALESCE(SUM(${a[0]}), 0) AS DOUBLE PRECISION)`; },
  round: (a, cx) => {
    cx.note("ROUND(x, n) needs a numeric cast in PostgreSQL");
    return a.length === 1 ? `ROUND(CAST(${a[0]} AS NUMERIC))` : `ROUND(CAST(${a[0]} AS NUMERIC), ${a[1]})`;
  },
  julianday: (a, cx) => {
    if (a.length !== 1) bad("julianday modifiers");
    const x = a[0] === "'now'" ? "CURRENT_DATE" : a[0];
    if (cx.opts.jEpoch) { cx.note("julianday -> days from EXTRACT(EPOCH ...)"); return `(EXTRACT(EPOCH FROM CAST(${x} AS timestamp)) / 86400.0)`; }
    cx.note("julianday difference -> date subtraction");
    return `CAST(${x} AS date)`;
  },
  unixepoch: (a, cx) => { cx.note("unixepoch -> EXTRACT(EPOCH FROM ...)"); return `CAST(EXTRACT(EPOCH FROM CAST(${a[0]} AS timestamp)) AS BIGINT)`; },
  date: (a, cx) => {
    cx.note("date(x) -> CAST(x AS date)");
    return `${applyMods(a[0], a.slice(1), cx)}::text`;
  },
  strftime: (a, cx) => strftimeRule(a, cx),
  printf: (a, cx) => printfRule(a, cx),
  format: (a, cx) => printfRule(a, cx),
  sum: aggRule("SUM"), avg: aggRule("AVG"),
  min: (a, cx) => (a.length > 1 ? (cx.note("scalar min(a, b) -> LEAST"), `LEAST(${a.join(", ")})`) : aggRule("min")(a, cx)),
  max: (a, cx) => (a.length > 1 ? (cx.note("scalar max(a, b) -> GREATEST"), `GREATEST(${a.join(", ")})`) : aggRule("max")(a, cx)),
  random: (a, cx) => bad("random() differs between engines"),
  pragma_table_info: (a, cx) => {
    cx.note("PRAGMA table_info -> information_schema.columns");
    return `(SELECT ordinal_position - 1 AS cid, column_name AS name, data_type AS type FROM information_schema.columns WHERE table_schema = 'public' AND table_name = ${a[0]})`;
  },
  pragma_index_info: (a, cx) => {
    cx.note("PRAGMA index_info -> pg_index");
    return `(SELECT (k.ord - 1) AS seqno, at.attname AS name FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid CROSS JOIN LATERAL unnest(i.indkey) WITH ORDINALITY AS k(attnum, ord) JOIN pg_attribute at ON at.attrelid = i.indrelid AND at.attnum = k.attnum WHERE c.relname = ${a[0]})`;
  },
};
const NO_ARGS_SPLIT = new Set(["cast"]);

// ---- main expression rewriter ---------------------------------------------------------------
function tr(text, cx) {
  const tks = tokenize(text);
  let out = "", pos = 0, i = 0;
  const put = (from, to, rep) => { out += text.slice(pos, from) + rep; pos = to; };
  while (i < tks.length) {
    const tk = tks[i], nx = tks[i + 1];
    if (tk.t === "punct" && tk.v === "(") {
      const j = matchParen(tks, i);
      if (j < 0) bad("unbalanced parentheses");
      const innerText = text.slice(tk.e, tks[j].s);
      let rep = "(" + tr(innerText, cx) + ")";
      const ar = (t) => t && t.t === "punct" && "+-*/".includes(t.v);
      const prevName = tks[i - 1] && tks[i - 1].t === "word" && !["AND", "OR", "NOT", "WHERE", "ON", "WHEN", "THEN", "ELSE", "CASE", "HAVING", "SELECT"].includes(tks[i - 1].u);
      if (!prevName && (ar(tks[i - 1]) || ar(tks[j + 1])) && isBoolExpr(innerText)) rep = boolToInt(rep, cx);
      put(tk.s, tks[j].e, rep);
      i = j + 1; continue;
    }
    if (tk.t === "word") {
      const name = tk.v.toLowerCase();
      if (nx && nx.t === "punct" && nx.v === "(" && (RULES[name] || name === "cast")) {
        const j = matchParen(tks, i + 1);
        if (j < 0) bad("unbalanced parentheses");
        const inner = text.slice(nx.e, tks[j].s);
        let rep;
        if (name === "cast") rep = castRule(inner, cx);
        else {
          const args = inner.trim() === "" ? [] : splitTop(inner).map((x) => tr(x, cx).trim());
          rep = RULES[name](args, cx);
        }
        const ar = (t) => t && t.t === "punct" && "+-*/".includes(t.v);
        if ((name === "substr" || name === "substring") && (ar(tks[i - 1]) || ar(tks[j + 1]))) { cx.note("text used in arithmetic needs an explicit CAST in PostgreSQL"); rep = `CAST(${rep} AS INTEGER)`; }
        put(tk.s, tks[j].e, rep);
        i = j + 1; continue;
      }
      if (tk.u === "LIKE") { cx.note("LIKE is case-sensitive in PostgreSQL, so ILIKE keeps SQLite's behaviour"); put(tk.s, tk.e, "ILIKE"); }
      else if (tk.u === "GLOB") {
        if (!nx || nx.t !== "str") bad("GLOB with a non-literal pattern");
        const pat = strVal(nx.v);
        let re = "";
        for (const c of pat) re += c === "*" ? ".*" : c === "?" ? "." : /[.^$+(){}|\\]/.test(c) ? "\\" + c : c;
        const neg = tks[i - 1] && tks[i - 1].u === "NOT";
        cx.note("GLOB -> regular expression match (~)");
        put(neg ? tks[i - 1].s : tk.s, nx.e, `${neg ? "!~" : "~"} '^${re.replace(/'/g, "''")}$'`);
        i += 2; continue;
      }
      else if (tk.u === "LIMIT") {
        let k = i + 1, comma = -1;
        for (; k < tks.length; k++) { if (tks[k].t === "word" && tks[k].u === "OFFSET") break; if (tks[k].t === "punct" && tks[k].v === ",") { comma = k; break; } }
        if (comma > 0) {
          let end = comma + 1;
          while (end < tks.length && !(tks[end].t === "punct" && tks[end].v === ";")) end++;
          const a1 = text.slice(tk.e, tks[comma].s).trim(), b1 = text.slice(tks[comma].e, end < tks.length ? tks[end].s : text.length).trim();
          cx.note("LIMIT a, b -> LIMIT b OFFSET a");
          put(tk.s, end < tks.length ? tks[end].s : text.length, `LIMIT ${tr(b1, cx)} OFFSET ${tr(a1, cx)}`);
          i = end; continue;
        }
      }
      else if (tk.u === "REAL" && cx.ddl) { cx.note("REAL -> DOUBLE PRECISION"); put(tk.s, tk.e, "DOUBLE PRECISION"); }
      else if (tk.u === "IS") {
        let k = i + 1;
        if (tks[k] && tks[k].u === "NOT") k++;
        const n2 = tks[k];
        if (n2 && !["NULL", "TRUE", "FALSE", "DISTINCT", "UNKNOWN"].includes(n2.u)) {
          cx.note("a IS b -> a IS NOT DISTINCT FROM b");
          put(tk.s, tks[k - 1].e, tks[k - 1].u === "NOT" ? "IS DISTINCT FROM" : "IS NOT DISTINCT FROM");
        }
      }
      i++; continue;
    }
    if (tk.t === "name" && (tk.v[0] === "`" || tk.v[0] === "[")) { put(tk.s, tk.e, `"${tk.v.slice(1, -1)}"`); i++; continue; }
    if (tk.t === "punct" && tk.v === "=" && nx && nx.t === "punct" && nx.v === "=" && nx.s === tk.e) { cx.note("== -> ="); put(tk.s, nx.e, "="); i += 2; continue; }
    i++;
  }
  return out + text.slice(pos);
}

// ---- NULLS FIRST / LAST ---------------------------------------------------------------------
const ORDER_END = new Set(["LIMIT", "OFFSET", "FETCH", "ROWS", "RANGE", "GROUPS", "UNION", "INTERSECT", "EXCEPT", "FOR"]);
function addNulls(text, cx) {
  // recurse into parentheses first
  let tks = tokenize(text), out = "", pos = 0;
  for (let i = 0; i < tks.length; i++) {
    if (tks[i].t === "punct" && tks[i].v === "(") {
      const j = matchParen(tks, i);
      if (j < 0) break;
      out += text.slice(pos, tks[i].e) + addNulls(text.slice(tks[i].e, tks[j].s), cx);
      pos = tks[j].s; i = j - 1 + 0;
      i = j - 1;
    }
  }
  text = out + text.slice(pos);
  tks = tokenize(text);
  const edits = [];
  for (let i = 0; i < tks.length - 1; i++) {
    if (!(tks[i].d === 0 && tks[i].u === "ORDER" && tks[i + 1].u === "BY" && tks[i + 1].d === 0)) continue;
    let end = tks.length;
    for (let k = i + 2; k < tks.length; k++) if (tks[k].d === 0 && ((tks[k].t === "word" && ORDER_END.has(tks[k].u)) || tks[k].v === ";")) { end = k; break; }
    const items = [];
    let cur = [];
    for (let k = i + 2; k < end; k++) {
      if (tks[k].d === 0 && tks[k].t === "punct" && tks[k].v === ",") { items.push(cur); cur = []; } else cur.push(tks[k]);
    }
    items.push(cur);
    for (const it of items) {
      if (!it.length) continue;
      const last = it[it.length - 1], prev = it[it.length - 2];
      if (prev && prev.u === "NULLS") continue;
      const desc = last.u === "DESC";
      edits.push([last.e, desc ? " NULLS LAST" : " NULLS FIRST"]);
    }
    i = end - 1;
  }
  if (!edits.length) return text;
  cx.note("SQLite sorts NULL first, PostgreSQL last, so NULLS FIRST / NULLS LAST keeps the order");
  edits.sort((a, b) => b[0] - a[0]);
  for (const [p, s] of edits) text = text.slice(0, p) + s + text.slice(p);
  return text;
}

// ---- statements -----------------------------------------------------------------------------
function translateStatement(stmt, cx) {
  let s = stmt.trim();
  const first = (s.match(/^\w+/) || [""])[0].toUpperCase();
  if (first === "PRAGMA") bad("PRAGMA has no PostgreSQL equivalent");
  if (/^REPLACE\s+INTO/i.test(s) || /^INSERT\s+OR\s+REPLACE/i.test(s)) bad("REPLACE INTO needs an ON CONFLICT target");
  let tail = "";
  if (/^INSERT\s+OR\s+IGNORE\s+INTO/i.test(s)) {
    s = s.replace(/^INSERT\s+OR\s+IGNORE\s+INTO/i, "INSERT INTO");
    tail = " ON CONFLICT DO NOTHING";
    cx.note("INSERT OR IGNORE -> INSERT ... ON CONFLICT DO NOTHING");
  } else if (/^INSERT\s+OR\s+\w+/i.test(s)) bad("INSERT OR ... variant");
  cx.ddl = /^(CREATE\s+(TEMP(ORARY)?\s+)?TABLE|ALTER\s+TABLE)/i.test(s) && !/^CREATE\s+(TEMP(ORARY)?\s+)?TABLE[\s\S]*?\bAS\s+(SELECT|WITH)\b/i.test(s);
  if (cx.ddl) {
    if (/\bWITHOUT\s+ROWID\b/i.test(s)) { s = s.replace(/\s*\bWITHOUT\s+ROWID\b/gi, ""); cx.note("WITHOUT ROWID is not needed in PostgreSQL"); }
    if (cx.opts.identity && !/\bPRIMARY\s+KEY\s*\(/i.test(s)) {
      const before = s;
      s = s.replace(/\bINTEGER\s+PRIMARY\s+KEY\b(\s+AUTOINCREMENT\b)?/gi, "INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY");
      if (s !== before) cx.note("INTEGER PRIMARY KEY numbers itself in SQLite; PostgreSQL needs GENERATED ... AS IDENTITY");
    }
    if (/\bINTEGER\s+PRIMARY\s+KEY\s+AUTOINCREMENT\b/i.test(s)) {
      s = s.replace(/\bINTEGER\s+PRIMARY\s+KEY\s+AUTOINCREMENT\b/gi, "INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY");
      cx.note("AUTOINCREMENT -> GENERATED BY DEFAULT AS IDENTITY");
    }
  }
  let r = tr(s, cx);
  cx.ddl = false;
  if (cx.opts.nulls) r = addNulls(r, cx);
  return r.trim() + tail;
}

function translate(sql, opts = {}) {
  const notes = [];
  const cx = { opts, ddl: false, note: (n) => { if (!notes.includes(n)) notes.push(n); } };
  const src = stripComments(sql);
  const stmts = statements(src);
  if (!stmts.length) bad("empty statement");
  const out = stmts.map((st) => translateStatement(st, cx)).join(";\n") + ";";
  // untouched apart from comments / layout: keep the author's text exactly
  const original = norm(src).replace(/;\s*$/, "");
  const same = !notes.length;
  return { sql: same ? sql.trim() : out, notes, unchanged: same };
}

module.exports = { translate, Unsupported };
