/* QueryQuest: game logic. Plain JS, no build step. */
(async function () {
  const $ = (s, el = document) => el.querySelector(s);
  const I = window.icon; // I("name", "lg") → inline Lucide SVG
  const view = $("#view");
  const WORLDS = SQLG.worlds;
  const XP = { 1: 10, 2: 20, 3: 35, 4: 60 };
  const DIFF = { 1: "Easy", 2: "Medium", 3: "Hard", 4: "Boss" };
  const UNLOCK_RATIO = 0.6;
  const STORE = "queryquest.v1";
  const THEME_KEY = "queryquest.theme";
  // One-time move of progress saved under the project's old name (SQL Ground).
  for (const [oldKey, newKey] of [["sqlground.v1", STORE], ["sqlground.theme", THEME_KEY]]) {
    const v = localStorage.getItem(oldKey);
    if (v !== null && localStorage.getItem(newKey) === null) localStorage.setItem(newKey, v);
    localStorage.removeItem(oldKey);
  }

  // Static buttons declare their icon with data-icon="name".
  document.querySelectorAll("[data-icon]").forEach((b) => b.insertAdjacentHTML("afterbegin", I(b.dataset.icon)));

  // ------------------------------------------------------------------ theme
  function applyTheme(t) {
    document.documentElement.dataset.theme = t;
    $("#themeBtn").innerHTML = I(t === "dark" ? "sun" : "moon");
    $('meta[name="theme-color"]').setAttribute("content", t === "dark" ? "#0b0b0c" : "#fafaf9");
  }
  applyTheme(document.documentElement.dataset.theme || "dark");
  $("#themeBtn").onclick = () => {
    const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    localStorage.setItem(THEME_KEY, t);
    applyTheme(t);
  };

  // ------------------------------------------------------------------ engine
  let SQL, baseBytes, sandboxDb;
  const SCHEMA = {}; // table -> column names, for autocomplete
  try {
    const bin = Uint8Array.from(atob(window.SQL_WASM_B64), (c) => c.charCodeAt(0));
    SQL = await initSqlJs({ wasmBinary: bin });
    const base = new SQL.Database();
    base.exec(window.SEED_SQL);
    for (const [t] of base.exec("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")[0].values)
      SCHEMA[t] = base.exec(`PRAGMA table_info("${t}")`)[0].values.map((c) => c[1]);
    baseBytes = base.export();
    base.close();
    sandboxDb = freshDb();
  } catch (e) {
    view.innerHTML = `<div class="feedback err">${I("triangle-alert")}<div>Could not start the SQL engine: ${esc(e.message)}</div></div>`;
    return;
  }
  function freshDb() { return new SQL.Database(baseBytes); }

  // ------------------------------------------------------------------- state
  const state = Object.assign(
    { solved: {}, revealed: {}, hints: {}, drafts: {}, days: [], unlockAll: false, sandbox: "", review: {}, history: {} },
    JSON.parse(localStorage.getItem(STORE) || "{}")
  );
  const save = () => localStorage.setItem(STORE, JSON.stringify(state));

  const allChallenges = WORLDS.flatMap((w) => w.challenges.map((c) => ((c.world = w), c)));
  const byId = Object.fromEntries(allChallenges.map((c) => [c.id, c]));
  const totalXP = allChallenges.reduce((s, c) => s + XP[c.difficulty], 0);
  const RANKS = [
    [0, "Rookie"], [0.04, "Query Cadet"], [0.12, "Data Explorer"], [0.24, "Filter Fighter"],
    [0.36, "Aggregation Ace"], [0.5, "Join Ninja"], [0.62, "Subquery Sage"], [0.75, "Window Wizard"],
    [0.9, "SQL Grandmaster"],
  ];

  const xpNow = () => Object.values(state.solved).reduce((s, v) => s + (v.xp || 0), 0);
  const solvedIn = (w) => w.challenges.filter((c) => state.solved[c.id]).length;
  function isUnlocked(w) {
    const i = WORLDS.indexOf(w);
    if (i <= 0 || state.unlockAll) return true;
    const prev = WORLDS[i - 1];
    return solvedIn(prev) >= Math.ceil(prev.challenges.length * UNLOCK_RATIO);
  }
  function dayStr(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function streak() {
    const days = new Set(state.days);
    let n = 0;
    const d = new Date();
    if (!days.has(dayStr(d))) d.setDate(d.getDate() - 1); // not played yet today: streak still alive
    while (days.has(dayStr(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }

  // ------------------------------------------------------ spaced repetition
  // Leitner boxes: each solved challenge sits in a box that says how many days until it comes back.
  // A clean re-solve moves it up a box, a re-solve after wrong tries keeps it, and using a hint or
  // the solution sends it back to box 0.
  const BOX_DAYS = [1, 3, 7, 14, 30, 60];
  const DAY = 864e5;
  const firstBox = (id) => (state.revealed[id] ? 0 : state.hints[id] ? 1 : 2);
  function reviewOf(id) {
    if (state.review[id]) return state.review[id];
    const s = state.solved[id];
    if (!s) return null;
    // Solved before reviews existed: schedule from the original solve.
    const at = s.at || Date.now(), box = firstBox(id);
    return { box, due: at + BOX_DAYS[box] * DAY, last: at };
  }
  function schedule(id, box) {
    state.review[id] = { box, due: Date.now() + BOX_DAYS[box] * DAY, last: Date.now() };
    return BOX_DAYS[box];
  }
  function reviewable() {
    return allChallenges.filter((c) => state.solved[c.id] && isUnlocked(c.world)).map((c) => ({ c, r: reviewOf(c.id) }));
  }
  // Most urgent first: lowest box (weakest), then the longest overdue.
  function dueList() {
    const now = Date.now();
    return reviewable().filter((x) => x.r.due <= now).sort((a, b) => a.r.box - b.r.box || a.r.due - b.r.due).map((x) => x.c);
  }
  const days = (n) => `${n} day${n === 1 ? "" : "s"}`;
  function ago(ms) {
    const d = Math.floor((Date.now() - ms) / DAY);
    return d <= 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`;
  }
  function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }
  function practice() {
    const due = dueList();
    if (due.length) return go(`#/w/${due[0].world.id}/c/${due[0].id}/review`);
    const unsolved = allChallenges.filter((c) => isUnlocked(c.world) && !state.solved[c.id]);
    if (unsolved.length) {
      const c = unsolved[Math.floor(Math.random() * unsolved.length)];
      return go(`#/w/${c.world.id}/c/${c.id}`);
    }
    const soonest = reviewable().sort((a, b) => a.r.due - b.r.due)[0];
    if (!soonest) return toast("Solve a few challenges first", "lock");
    toast("Nothing is due. Here's the review that's due soonest.", "rotate-ccw");
    go(`#/w/${soonest.c.world.id}/c/${soonest.c.id}/review`);
  }

  function renderStats() {
    const due = dueList().length;
    const badge = $("#dueBadge");
    badge.textContent = due > 99 ? "99+" : due;
    badge.classList.toggle("hidden", !due);
    $("#practiceBtn").title = due ? `${due} challenge${due === 1 ? "" : "s"} due for review` : "Review solved challenges when they're due, otherwise a new one";
    const xp = xpNow();
    const frac = xp / totalXP;
    let idx = 0;
    RANKS.forEach((r, i) => { if (frac >= r[0]) idx = i; });
    const next = RANKS[idx + 1];
    const lo = RANKS[idx][0] * totalXP, hi = next ? next[0] * totalXP : totalXP;
    $("#rankName").innerHTML = next ? esc(RANKS[idx][1]) : `${I("crown")} ${esc(RANKS[idx][1])}`;
    $("#xpFill").style.width = Math.min(100, ((xp - lo) / Math.max(1, hi - lo)) * 100) + "%";
    $("#xpText").textContent = next ? `${xp} XP · ${Math.ceil(hi - xp)} to next` : `${xp} / ${totalXP} XP`;
    const s = streak();
    const el = $("#streak");
    el.innerHTML = `${I("flame")}${s}`;
    el.classList.toggle("on", s > 0);
  }

  // ------------------------------------------------------------- utilities
  function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]); }
  const KW = new Set(("select from where and or not in is null like between as distinct order by asc desc limit offset group having " +
    "join inner left right full outer cross on using union all intersect except with recursive case when then else end " +
    "insert into values update set delete create table view index drop alter add column primary key foreign references " +
    "unique check default constraint begin commit rollback transaction exists over partition rows range preceding following " +
    "current row unbounded filter window if replace conflict do nothing natural collate nocase autoincrement integer text real " +
    "blob numeric explain query plan rename to savepoint release trigger after before for each true false escape glob nulls first last returning").split(" "));
  const FN = new Set(("count sum avg min max round abs upper lower length trim ltrim rtrim substr substring replace instr coalesce ifnull " +
    "nullif cast date time datetime julianday strftime unixepoch iif printf format typeof random row_number rank dense_rank " +
    "ntile lag lead first_value last_value nth_value percent_rank cume_dist group_concat string_agg total char unicode hex " +
    "json_extract json_object json_array json_group_array json_each sign ceil ceiling floor sqrt power pow mod concat concat_ws").split(" "));
  function highlight(sql) {
    const re = /(--[^\n]*)|('(?:[^']|'')*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][A-Za-z0-9_]*)|([\s\S])/g;
    let out = "", m;
    while ((m = re.exec(sql))) {
      if (m[1]) out += `<span class="tok-cmt">${esc(m[1])}</span>`;
      else if (m[2]) out += `<span class="tok-str">${esc(m[2])}</span>`;
      else if (m[3]) out += `<span class="tok-num">${m[3]}</span>`;
      else if (m[4]) {
        const lw = m[4].toLowerCase();
        if (FN.has(lw) && sql[re.lastIndex] === "(") out += `<span class="tok-fn">${esc(m[4])}</span>`;
        else if (KW.has(lw)) out += `<span class="tok-kw">${esc(m[4])}</span>`;
        else out += esc(m[4]);
      } else out += esc(m[5]);
    }
    return out;
  }
  const dedent = (s) => {
    const lines = String(s).replace(/^\n+|\s+$/g, "").split("\n");
    const ind = Math.min(...lines.filter((l) => l.trim()).map((l) => l.match(/^ */)[0].length));
    return lines.map((l) => l.slice(ind)).join("\n");
  };
  const fb = (kind, iconName, html) => `<div class="feedback ${kind}">${I(iconName)}<div>${html}</div></div>`;

  const cellHTML = (v, cls = "") =>
    v === null ? `<td class="null ${cls}">NULL</td>`
      : typeof v === "number" ? `<td class="num ${cls}">${esc(+v.toFixed(6))}</td>`
        : `<td class="${cls}" title="${esc(v)}">${esc(v)}</td>`;
  // rows: [{ values, cls?, marks? (indexes of cells to highlight), n? (row number shown on the left) }]
  function gridHTML(columns, rows, numbered) {
    let h = `<div class="table-wrap"><table class="result"><thead><tr>${numbered ? "<th class=\"rn\">#</th>" : ""}${columns.map((x) => `<th>${esc(x)}</th>`).join("")}</tr></thead><tbody>`;
    for (const r of rows)
      h += `<tr class="${r.cls || ""}">${numbered ? `<td class="rn">${r.n ?? ""}</td>` : ""}${r.values.map((v, i) => cellHTML(v, r.marks && r.marks.has(i) ? "mark" : "")).join("")}</tr>`;
    if (!rows.length) h += `<tr><td class="null" colspan="${columns.length + (numbered ? 1 : 0)}">no rows</td></tr>`;
    return h + "</tbody></table></div>";
  }
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

  // res may carry rows/more when only part of a large result was kept (see Explain.run).
  function tableHTML(res, max = 300) {
    if (!res) return `<div class="result-meta">Statement executed. It returned no table.</div>`;
    const total = res.rows ?? res.values.length, shown = Math.min(max, res.values.length), c = res.columns.length;
    const h = `<div class="result-meta">${total}${res.more ? "+" : ""} row${total === 1 && !res.more ? "" : "s"} · ${plural(c, "column")}${shown < total ? ` · showing first ${shown}` : ""}</div>`;
    return h + gridHTML(res.columns, res.values.slice(0, max).map((values) => ({ values })));
  }

  // ------------------------------------------------- row-level feedback
  // Shown under "Not quite": which rows are missing or extra, next to each other.
  function diffHTML(exp, act, ordered) {
    if (!exp || !act) return "";
    const SHOW = 50;
    const head = (t, n, cls) => `<div class="diff-title ${cls}">${t}<span>${n}</span></div>`;
    if (exp.columns.length !== act.columns.length) {
      const pick = (r) => r.values.slice(0, 5).map((values) => ({ values }));
      return `<div class="diff-wrap"><div class="diff-intro">The columns don't line up yet. Compare the first rows:</div><div class="diff-grid">
        <div>${head("Expected", plural(exp.columns.length, "column"), "")}${gridHTML(exp.columns, pick(exp))}</div>
        <div>${head("Yours", plural(act.columns.length, "column"), "")}${gridHTML(act.columns, pick(act))}</div></div></div>`;
    }
    const d = Checker.diff(exp, act);
    if (d.firstMisplaced >= 0) {
      // Same rows, different order: show the first place where they part ways.
      const from = Math.max(0, d.firstMisplaced - 1), to = Math.min(exp.values.length, d.firstMisplaced + 6);
      const slice = (res) => res.values.slice(from, to).map((values, k) => ({ values, n: from + k + 1, cls: from + k === d.firstMisplaced ? "row-moved" : "" }));
      return `<div class="diff-wrap"><div class="diff-intro">Your rows are all there, but from row ${d.firstMisplaced + 1} on the order differs:</div><div class="diff-grid">
        <div>${head("Expected order", "", "")}${gridHTML(exp.columns, slice(exp), true)}</div>
        <div>${head("Your order", "", "")}${gridHTML(act.columns, slice(act), true)}</div></div></div>`;
    }
    let miss = d.missing.map((i) => ({ values: exp.values[i] }));
    let extra = d.extra.map((i) => ({ values: act.values[i] }));
    // Same count on both sides: line the rows up and mark the cells that differ (rounding, a wrong column…).
    if (miss.length && miss.length === extra.length) {
      const key = (r) => r.values.map(Checker.norm).join("␟");
      miss.sort((a, b) => (key(a) < key(b) ? -1 : 1));
      extra.sort((a, b) => (key(a) < key(b) ? -1 : 1));
      miss.forEach((m, k) => {
        const x = extra[k];
        const diffAt = m.values.map((v, i) => (Checker.norm(v) === Checker.norm(x.values[i]) ? -1 : i)).filter((i) => i >= 0);
        if (diffAt.length < m.values.length) m.marks = x.marks = new Set(diffAt);
      });
    }
    const panel = (title, rows, cols, cls, empty) => `<div>${head(title, rows.length, cls)}${rows.length ? gridHTML(cols, rows.slice(0, SHOW).map((r) => ({ ...r, cls }))) : `<div class="diff-empty">${empty}</div>`}${rows.length > SHOW ? `<div class="result-meta">showing first ${SHOW}</div>` : ""}</div>`;
    return `<div class="diff-wrap"><div class="diff-intro">Row by row${ordered ? " (ignoring order for now)" : ""}:</div><div class="diff-grid">
      ${panel("Missing from your result", miss, exp.columns, "row-missing", "None. Every expected row is there.")}
      ${panel("Extra in your result", extra, act.columns, "row-extra", "None. You have no rows that shouldn't be there.")}</div></div>`;
  }

  // --------------------------------------------------- explain my query
  function explainHTML(sql, db, opts) {
    const p = Explain.plan(sql, opts);
    if (!p.ok) return `<div class="info">${esc(p.reason)}</div>`;
    Explain.run(db, p);
    const flow = new Set(["from", "join", "where", "group", "having", "select", "order", "limit"]);
    let prev = null, h = `<div class="explain"><div class="explain-intro">${I("layers")}<div><b>How SQL runs your query.</b> SQL doesn't read a query top to bottom: it runs the clauses in this order. Each step shows the rows it hands to the next one.${p.note ? ` ${esc(p.note)}` : ""}</div></div>`;
    p.steps.forEach((st, i) => {
      const r = st.result;
      const count = r ? `${r.rows}${r.more ? "+" : ""}` : "";
      let change = "";
      if (r && flow.has(st.kind)) {
        if (prev && st.kind !== "from") {
          const unit = st.kind === "group" ? "groups" : st.kind === "having" ? "groups" : "rows";
          const prevUnit = prev.kind === "group" || prev.kind === "having" ? "groups" : "rows";
          change = prev.count === count && prevUnit === unit ? `still ${count} ${unit}` : `${prev.count} ${prevUnit} → ${count} ${unit}`;
        }
        prev = { count, kind: st.kind };
      }
      if (st.beforeRows != null && r && st.beforeRows !== r.rows) change += ` · DISTINCT removed ${st.beforeRows - r.rows} duplicate${st.beforeRows - r.rows === 1 ? "" : "s"}`;
      h += `<div class="xstep${st.error ? " failed" : ""}">
        <div class="xhead"><span class="xnum">${i + 1}</span><b class="mono">${esc(st.title)}</b><span class="xcount">${change || (r ? `${count} rows` : "")}</span></div>
        <div class="xnote">${st.note}</div>
        ${st.error ? fb("err", "triangle-alert", `This step can't be shown on its own: ${esc(st.error)}`) : tableHTML(r, 50)}
        <details class="xsql"><summary>Query for this step</summary><pre class="sql norun">${highlight(st.sql)}</pre></details></div>`;
    });
    return h + "</div>";
  }

  function toast(msg, iconName = "sparkles", ms = 2600) {
    const t = $("#toast");
    t.innerHTML = I(iconName) + `<span>${msg}</span>`;
    t.classList.remove("hidden");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.add("hidden"), ms);
  }
  function celebrate(anchor) {
    const css = getComputedStyle(document.documentElement);
    const colors = ["--accent", "--success", "--info", "--warning"].map((v) => css.getPropertyValue(v).trim());
    const r = anchor ? anchor.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
    for (let i = 0; i < 28; i++) {
      const s = document.createElement("div");
      s.className = "spark";
      s.style.left = r.left + r.width / 2 + "px";
      s.style.top = r.top + r.height / 2 + "px";
      s.style.background = colors[i % colors.length];
      const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 140;
      s.style.setProperty("--dx", Math.cos(a) * d + "px");
      s.style.setProperty("--dy", Math.sin(a) * d + "px");
      document.body.appendChild(s);
      setTimeout(() => s.remove(), 1000);
    }
  }

  // Compiles (without running) a prefix of a query, to find where the parser stopped.
  function probe(sql) {
    try { for (const s of sandboxDb.iterateStatements(sql)) s.free(); return null; }
    catch (e) { return e.message; }
  }
  const EDITOR = { highlight, schema: SCHEMA, keywords: [...KW], functions: [...FN], probe };
  const where = (loc) => (loc ? ` (line ${loc.line}, column ${loc.col})` : "");
  const since = (ms) => {
    const m = Math.floor((Date.now() - ms) / 6e4);
    return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : ago(ms);
  };

  // Editor behaviour: Tab indents, Ctrl+Enter runs, Ctrl+/ comments lines, plus the
  // highlighting / autocomplete / error marks from editor.js.
  function wireEditor(ta, onRun, onChange) {
    ta.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); onRun(); }
      else if (e.key === "Tab") {
        e.preventDefault();
        ta.setRangeText("  ", ta.selectionStart, ta.selectionEnd, "end");
        ta.dispatchEvent(new Event("input"));
      } else if ((e.ctrlKey || e.metaKey) && e.key === "/") {
        e.preventDefault();
        const v = ta.value;
        const s = v.lastIndexOf("\n", ta.selectionStart - 1) + 1;
        let en = v.indexOf("\n", ta.selectionEnd); if (en < 0) en = v.length;
        const lines = v.slice(s, en).split("\n");
        const all = lines.every((l) => l.startsWith("-- "));
        ta.setRangeText(lines.map((l) => (all ? l.slice(3) : "-- " + l)).join("\n"), s, en, "select");
        ta.dispatchEvent(new Event("input"));
      }
    });
    if (onChange) ta.addEventListener("input", onChange);
  }

  // Run a challenge's SQL in a fresh copy of the database.
  function execFor(ch, sql) {
    const db = freshDb();
    try {
      if (ch.setup) db.exec(ch.setup);
      const r = Checker.runAll(db, sql);
      if (ch.check) return { result: Checker.runAll(db, ch.check).result, own: r.result, statements: r.statements };
      return r;
    } finally { db.close(); }
  }
  const expectedCache = {};
  function expectedFor(ch) {
    if (!expectedCache[ch.id]) expectedCache[ch.id] = execFor(ch, ch.solutions[0].sql).result;
    return expectedCache[ch.id];
  }

  // Lessons: highlight <pre class="sql"> and give each a Run button with an inline result.
  function enhanceCode(root) {
    root.querySelectorAll("pre.sql").forEach((pre) => {
      const code = dedent(pre.textContent);
      pre.innerHTML = highlight(code);
      if (pre.classList.contains("norun")) return;
      const b = document.createElement("button");
      b.className = "try";
      b.innerHTML = I("play") + "Run";
      b.onclick = () => {
        let out = pre.nextElementSibling;
        if (!out || !out.classList.contains("inline-result")) {
          out = document.createElement("div");
          out.className = "inline-result";
          pre.after(out);
        } else if (out.innerHTML) { out.innerHTML = ""; return; }
        const db = freshDb();
        try { out.innerHTML = tableHTML(Checker.runAll(db, code).result, 50); }
        catch (e) { out.innerHTML = fb("err", "triangle-alert", esc(e.message)); }
        finally { db.close(); }
      };
      pre.appendChild(b);
    });
  }

  const setActiveNav = (name) => {
    document.querySelectorAll(".nav [data-nav]").forEach((b) => b.classList.toggle("active", b.dataset.nav === name));
    $("#practiceBtn").classList.toggle("active", name === "practice");
  };

  // ------------------------------------------------------------------ views
  function renderMap() {
    setActiveNav("map");
    const solvedTotal = Object.keys(state.solved).length;
    const due = dueList().length;
    let h = `<div class="hero"><div><div class="eyebrow">ShopVerse · Data team</div><h1>Learn SQL by playing</h1>
      <p>You're the new data analyst at ShopVerse, an online store. Each world teaches a group of SQL keywords through a short lesson and real business questions.
      Solve ${Math.round(UNLOCK_RATIO * 100)}% of a world to unlock the next.</p></div>
      <div class="summary"><div><b>${solvedTotal}<span style="font-size:.9rem;color:var(--faint)">/${allChallenges.length}</span></b><span>challenges</span></div>
      <div><b>${xpNow()}</b><span>XP earned</span></div><div><b>${streak()}</b><span>day streak</span></div>
      <div class="${due ? "due-stat" : ""}" ${due ? `role="button" tabindex="0" id="dueStat" title="Start reviewing"` : ""}><b>${due}</b><span>due for review</span></div></div></div>
      <div class="worlds">`;
    for (const w of WORLDS) {
      const n = solvedIn(w), t = w.challenges.length, un = isUnlocked(w), done = n === t && t > 0;
      const stateHTML = !un ? `<span class="state">${I("lock")}Locked</span>` : done ? `<span class="state done">${I("circle-check")}Complete</span>` : "";
      h += `<div class="world-card ${un ? "" : "locked"} ${done ? "done" : ""}" data-world="${w.id}" tabindex="0" role="button" aria-label="World ${w.id}: ${esc(w.title)}">
        <div class="card-top"><span class="tile">${I(un ? w.icon : "lock", "lg")}</span>${stateHTML}</div>
        <div><div class="eyebrow">World ${String(w.id).padStart(2, "0")}</div><h3>${esc(w.title)}</h3></div>
        <p class="tag">${esc(w.tagline)}</p>
        <div class="chips">${(w.keywords || []).slice(0, 8).map((k) => `<span>${esc(k)}</span>`).join("")}</div>
        <div class="progress"><div style="width:${t ? (n / t) * 100 : 0}%"></div></div>
        <div class="meta"><span>${n} / ${t} solved</span><span>${w.challenges.reduce((s, c) => s + XP[c.difficulty], 0)} XP</span></div></div>`;
    }
    h += `</div><div class="settings">
      <label class="switch"><input type="checkbox" id="unlockAll" ${state.unlockAll ? "checked" : ""}> Unlock all worlds</label>
      <span class="spacer"></span>
      <button class="ghost" id="exportBtn">${I("download")}Export progress</button>
      <button class="ghost" id="importBtn">${I("upload")}Import</button>
      <button class="ghost" id="resetBtn">${I("trash-2")}Reset</button></div>`;
    view.innerHTML = h;
    view.querySelectorAll(".world-card").forEach((el) => {
      const open = () => {
        const w = WORLDS.find((x) => x.id == el.dataset.world);
        if (!isUnlocked(w)) return toast("Solve more of the previous world to unlock this one", "lock");
        location.hash = `#/w/${w.id}`;
      };
      el.addEventListener("click", open);
      el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
    });
    if (due) {
      $("#dueStat").onclick = practice;
      $("#dueStat").onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); practice(); } };
    }
    $("#unlockAll").onchange = (e) => { state.unlockAll = e.target.checked; save(); renderMap(); };
    $("#resetBtn").onclick = () => {
      if (confirm("Erase all progress, XP and saved drafts?")) { localStorage.removeItem(STORE); location.reload(); }
    };
    $("#exportBtn").onclick = () => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(state)], { type: "application/json" }));
      a.download = "queryquest-progress.json";
      a.click();
    };
    $("#importBtn").onclick = () => {
      const inp = document.createElement("input");
      inp.type = "file"; inp.accept = ".json";
      inp.onchange = async () => {
        try { Object.assign(state, JSON.parse(await inp.files[0].text())); save(); location.reload(); }
        catch { toast("That file is not a progress export", "triangle-alert"); }
      };
      inp.click();
    };
  }

  function sidebarHTML(w, activeId) {
    const n = solvedIn(w);
    let h = `<div class="side-head"><span class="tile">${I(w.icon)}</span><div><div class="eyebrow">World ${w.id} · ${n}/${w.challenges.length}</div><b>${esc(w.title)}</b></div><span class="side-toggle">${I("chevron-right")}</span></div>
      <div class="ch-item ${activeId === "lesson" ? "active" : ""}" data-go="#/w/${w.id}/lesson"><span class="st">${I("book-open")}</span><span class="t">Lesson</span></div>
      <div class="side-sep"></div>`;
    w.challenges.forEach((c, i) => {
      const st = state.solved[c.id] ? `<span class="st ok">${I("circle-check")}</span>` : state.revealed[c.id] ? `<span class="st seen">${I("eye")}</span>` : `<span class="st">${I("circle")}</span>`;
      h += `<div class="ch-item ${activeId === c.id ? "active" : ""}" data-go="#/w/${w.id}/c/${c.id}" title="${esc(c.title)}">
        ${st}<span class="t">${i + 1}. ${esc(c.title)}</span><span class="diff d${c.difficulty}" title="${DIFF[c.difficulty]}"></span></div>`;
    });
    const i = WORLDS.indexOf(w);
    if (WORLDS[i + 1]) h += `<div class="side-sep"></div><div class="ch-item" data-go="#/w/${WORLDS[i + 1].id}"><span class="st">${I("arrow-right")}</span><span class="t">Next world</span></div>`;
    return h;
  }
  function wireSidebar() {
    const sb = $(".sidebar");
    view.querySelectorAll("[data-go]").forEach((el) => (el.onclick = () => {
      const m = el.dataset.go.match(/^#\/w\/(\d+)$/);
      if (m && !isUnlocked(WORLDS.find((x) => x.id == m[1]))) return toast("Solve more challenges here first", "lock");
      sb.classList.remove("open");
      location.hash = el.dataset.go;
    }));
    $(".side-head", sb).onclick = () => sb.classList.toggle("open");
  }

  function renderLesson(w) {
    setActiveNav("map");
    view.innerHTML = `<div class="world-layout"><aside class="sidebar">${sidebarHTML(w, "lesson")}</aside>
      <section><div class="card lesson"><div class="eyebrow">World ${w.id} · Lesson</div>
      <h1><span class="tile">${I(w.icon, "lg")}</span>${esc(w.title)}</h1>${w.lesson}
      <div class="actions" style="margin-top:28px">${w.challenges[0] ? `<button class="primary" id="startBtn">Start the challenges${I("arrow-right")}</button>` : ""}</div>
      </div></section></div>`;
    wireSidebar();
    enhanceCode(view);
    const sb = $("#startBtn");
    if (sb) sb.onclick = () => (location.hash = `#/w/${w.id}/c/${(w.challenges.find((c) => !state.solved[c.id]) || w.challenges[0]).id}`);
  }

  function renderChallenge(w, ch, reviewMode) {
    const review = reviewMode && !!state.solved[ch.id];
    setActiveNav(review ? "practice" : "map");
    const idx = w.challenges.indexOf(ch);
    const hints = [].concat(ch.hint || []);
    const solved = !!state.solved[ch.id];
    const rv = review ? reviewOf(ch.id) : null;
    const reviewBanner = review ? `<div class="review-banner">${I("rotate-ccw")}<div><b>Review from memory.</b> You last solved this ${ago(rv.last)}.
      Solve it without hints or the solution and it comes back in ${days(BOX_DAYS[Math.min(rv.box + 1, BOX_DAYS.length - 1)])}; use them and it comes back tomorrow.</div></div>` : "";
    const nextDue = () => dueList().filter((c) => c !== ch);
    view.innerHTML = `<div class="world-layout"><aside class="sidebar">${sidebarHTML(w, ch.id)}</aside><section>
      <div class="card">
        <div class="card-head"><div class="eyebrow">${review ? "Review · " : ""}World ${w.id} · Challenge ${idx + 1} of ${w.challenges.length}</div>
          <span class="diff pill d${ch.difficulty}">${DIFF[ch.difficulty]} · ${XP[ch.difficulty]} XP</span></div>
        <h2>${esc(ch.title)}${solved && !review ? `<span class="ok">${I("circle-check", "lg")}</span>` : ""}</h2>
        ${reviewBanner}
        <div class="prompt">${ch.prompt}</div>
        <div class="note-line">${I(ch.ordered ? "list-ordered" : "info")}${ch.ordered ? "Row order matters for this one." : "Row order and column names don't matter. Column order does."}</div>
        ${ch.check ? `<div class="info">This challenge changes data. Your statements run on a fresh copy of the database. Afterwards this check query shows what's in the table:<pre class="sql norun">${esc(ch.check)}</pre></div>` : ""}
      </div>
      <div class="card">
        <textarea class="editor" id="ed" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="-- Write your SQL here, then press Ctrl+Enter"></textarea>
        <div class="actions">
          <button class="primary" id="runBtn">${I("play")}Run &amp; check</button>
          <button id="xBtn" title="Show the rows after each step: FROM, WHERE, GROUP BY, SELECT…">${I("layers")}Explain</button>
          ${review ? "" : `<button id="histBtn" title="Your earlier attempts at this challenge">${I("history")}History</button>`}
          <span class="kbd"><kbd>Ctrl</kbd> <kbd>Enter</kbd></span>
          <span class="spacer"></span>
          <span class="help-btns">
            <button class="ghost" id="expBtn" title="See the result a correct answer returns (free)">${I("table-2")}Expected</button>
            <button class="ghost" id="hintBtn" title="${review ? "Brings this review back tomorrow" : "Halves the XP for this challenge"}">${I("lightbulb")}Hint${hints.length > 1 ? "s" : ""}</button>
            <button class="ghost" id="giveBtn" title="${review ? "Brings this review back tomorrow" : "0 XP for this challenge"}">${I("flag")}Solution</button>
          </span>
        </div>
        <div id="histArea"></div><div id="hintArea"></div><div id="fb"></div><div id="diffArea"></div><div id="out"></div><div id="xArea"></div>
      </div>
      <div id="solArea"></div>
      <div class="pager">
        ${review ? `<button id="exitReview">${I("book-open")}Open normally</button>` : `<button id="prevBtn" ${idx === 0 ? "disabled" : ""}>${I("chevron-left")}Previous</button>`}
        <button id="nextBtn">${review ? `Next practice${I("chevron-right")}` : idx === w.challenges.length - 1 ? `${I("map")}Back to map` : `Next${I("chevron-right")}`}</button></div>
    </section></div>`;
    wireSidebar();
    enhanceCode(view);
    const ed = $("#ed");
    const edr = Editor.attach(ed, EDITOR);
    // A review starts from a blank editor: the point is to recall the query, not to re-run the old one.
    ed.value = review ? ch.starter ?? "" : state.drafts[ch.id] ?? ch.starter ?? "";
    edr.refresh();
    let saveT;
    wireEditor(ed, run, review ? null : () => { clearTimeout(saveT); saveT = setTimeout(() => { state.drafts[ch.id] = ed.value; save(); }, 400); });
    $("#runBtn").onclick = run;
    $("#xBtn").onclick = explain;
    if (matchMedia("(pointer: fine)").matches) ed.focus();

    let hintShown = 0, misses = 0, helped = false, reviewed = false;
    const showHints = () => {
      $("#hintArea").innerHTML = hints.slice(0, hintShown).map((h, i) => `<div class="hintbox">${I("lightbulb")}<div><b>Hint ${i + 1}.</b> ${h}</div></div>`).join("");
    };
    if (state.hints[ch.id] && !review) { hintShown = state.hints[ch.id] === true ? 1 : state.hints[ch.id]; showHints(); }
    $("#hintBtn").onclick = () => {
      if (!hints.length) return toast("No hint for this one. You've got this.", "lightbulb");
      hintShown = Math.min(hints.length, hintShown + 1);
      helped = true;
      if (!state.solved[ch.id]) { state.hints[ch.id] = hintShown; save(); }
      showHints();
    };
    $("#giveBtn").onclick = () => {
      if (!state.solved[ch.id] && !state.revealed[ch.id] && !confirm("Show the solution? You'll get 0 XP for this challenge (you can still solve it to mark it done).")) return;
      if (!state.solved[ch.id]) { state.revealed[ch.id] = true; save(); }
      if (review && !reviewed) {
        helped = reviewed = true;
        schedule(ch.id, 0);
        save();
        renderStats();
      }
      showSolutions(ch);
      $("#solArea").scrollIntoView({ behavior: "smooth", block: "start" });
    };
    $("#expBtn").onclick = () => {
      const box = $("#fb");
      $("#diffArea").innerHTML = "";
      if (box.dataset.exp) { box.innerHTML = ""; delete box.dataset.exp; return; }
      box.dataset.exp = 1;
      box.innerHTML = `<div class="result-meta">Expected output: what a correct answer returns</div>${tableHTML(expectedFor(ch), 100)}`;
    };
    if (review) $("#exitReview").onclick = () => (location.hash = `#/w/${w.id}/c/${ch.id}`);
    else $("#prevBtn").onclick = () => (location.hash = `#/w/${w.id}/c/${w.challenges[idx - 1].id}`);
    $("#nextBtn").onclick = () => {
      if (review) return practice();
      const nx = w.challenges[idx + 1];
      location.hash = nx ? `#/w/${w.id}/c/${nx.id}` : "#/map";
    };
    if (solved && !review) showSolutions(ch);

    // ---- query history: the last 15 different attempts at this challenge
    function record(sql, status) {
      const list = state.history[ch.id] || (state.history[ch.id] = []);
      if (list[0] && list[0].sql === sql) { list[0].status = status; list[0].at = Date.now(); }
      else list.unshift({ sql, status, at: Date.now() });
      list.length = Math.min(list.length, 15);
      save();
      if ($("#histArea").innerHTML) renderHist();
    }
    function renderHist() {
      const list = state.history[ch.id] || [];
      const first = (q) => { const l = q.split("\n").map((x) => x.trim()).filter(Boolean); return (l[0] || "") + (l.length > 1 ? " …" : ""); };
      const icons = { ok: "circle-check", wrong: "circle-x", error: "triangle-alert" };
      $("#histArea").innerHTML = `<div class="hist"><div class="hist-head"><b>${I("history")}Earlier attempts</b><button class="ghost icon-btn" id="histClose" aria-label="Close">${I("x")}</button></div>` +
        (list.length ? list.map((h, i) => `<div class="hist-item" data-i="${i}" role="button" tabindex="0" title="Put this attempt back in the editor"><span class="hs ${h.status}">${I(icons[h.status])}</span><code>${esc(first(h.sql))}</code><span class="when">${since(h.at)}</span></div>`).join("")
          : `<div class="hist-empty">No earlier attempts yet. Run a query and it shows up here.</div>`) + `</div>`;
      $("#histClose").onclick = () => ($("#histArea").innerHTML = "");
      $("#histArea").querySelectorAll(".hist-item").forEach((el) => {
        const restore = () => {
          ed.value = list[+el.dataset.i].sql;
          edr.clearError(); edr.refresh();
          state.drafts[ch.id] = ed.value; save();
          $("#histArea").innerHTML = "";
          ed.focus();
        };
        el.onclick = restore;
        el.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); restore(); } };
      });
    }
    if (!review) $("#histBtn").onclick = () => { if ($("#histArea").innerHTML) $("#histArea").innerHTML = ""; else renderHist(); };

    function explain() {
      const area = $("#xArea");
      if (area.innerHTML) { area.innerHTML = ""; return; }
      const sql = ed.value.trim();
      if (!sql) return toast("Type a SELECT query first", "keyboard");
      const db = freshDb();
      try {
        if (ch.setup) db.exec(ch.setup);
        area.innerHTML = explainHTML(sql, db);
      } catch (e) { area.innerHTML = fb("err", "triangle-alert", esc(e.message)); }
      finally { db.close(); }
      area.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }

    function run() {
      const sql = ed.value.trim();
      const box = $("#fb"), out = $("#out"), diffArea = $("#diffArea");
      delete box.dataset.exp;
      diffArea.innerHTML = "";
      $("#xArea").innerHTML = "";
      if (!sql) return toast("Type some SQL first", "keyboard");
      edr.clearError(); edr.refresh();
      if (!review) { state.drafts[ch.id] = ed.value; save(); }
      let r;
      const t0 = performance.now();
      try { r = execFor(ch, sql); }
      catch (e) {
        box.innerHTML = fb("err", "triangle-alert", "SQL error" + where(edr.markError(e.message)) + ": " + esc(e.message));
        out.innerHTML = "";
        record(sql, "error");
        return;
      }
      const ms = (performance.now() - t0).toFixed(0);
      out.innerHTML = `<div class="result-meta">${ch.check ? "Table state after your statements" : "Your result"}</div>` + tableHTML(r.result) + `<div class="kbd" style="margin-top:6px">${ms} ms</div>`;
      const cmp = Checker.compare(expectedFor(ch), r.result, ch.ordered);
      if (!cmp.ok) {
        misses++;
        record(sql, "wrong");
        box.innerHTML = fb("bad", "circle-x", `<b>Not quite.</b> ${esc(cmp.reason)}`);
        diffArea.innerHTML = diffHTML(expectedFor(ch), r.result, ch.ordered);
        return;
      }
      record(sql, "ok");
      const first = !state.solved[ch.id];
      const today = dayStr(new Date());
      if (first) {
        const xp = state.revealed[ch.id] ? 0 : state.hints[ch.id] ? Math.floor(XP[ch.difficulty] / 2) : XP[ch.difficulty];
        state.solved[ch.id] = { xp, at: Date.now() };
        schedule(ch.id, firstBox(ch.id));
        if (!state.days.includes(today)) state.days.push(today);
        const wasUnlocked = WORLDS.map(isUnlocked);
        save();
        renderStats();
        celebrate($("#runBtn"));
        const newly = WORLDS.filter((x, i) => !wasUnlocked[i] && isUnlocked(x));
        toast(xp ? `+${xp} XP` : "Solved · 0 XP because the solution was revealed", xp ? "sparkles" : "check");
        if (newly.length) setTimeout(() => toast(`World ${newly[0].id} unlocked: ${esc(newly[0].title)}`, "trophy", 3500), 1800);
        $(".sidebar").innerHTML = sidebarHTML(w, ch.id);
        wireSidebar();
      }
      let msg = `<b>Correct${first || review ? "" : " (already solved)"}.</b> Below are other ways to write it. Reading them is the fastest way to learn.`;
      if (review && !reviewed) {
        reviewed = true;
        const box0 = reviewOf(ch.id).box;
        const nextBox = helped ? 0 : misses ? box0 : Math.min(box0 + 1, BOX_DAYS.length - 1);
        const inDays = schedule(ch.id, nextBox);
        if (!state.days.includes(today)) state.days.push(today);
        save();
        renderStats();
        celebrate($("#runBtn"));
        const left = nextDue().length;
        msg = `<b>${helped ? "Solved" : "Remembered"}.</b> ${helped ? "You used help, so it" : misses ? "It took more than one try, so it" : "It"} comes back in ${days(inDays)}.
          ${left ? `${left} more due for review.` : "No more reviews due."}`;
        toast(`Next review in ${days(inDays)}`, "rotate-ccw");
      }
      box.innerHTML = fb("ok", "circle-check", msg);
      showSolutions(ch);
    }
  }

  function showSolutions(ch) {
    const area = $("#solArea");
    area.innerHTML = `<div class="card solutions"><h3>${I("book-open")}Solutions · ${ch.solutions.length} way${ch.solutions.length > 1 ? "s" : ""}</h3>
      ${ch.solutions.map((s, i) => `<div class="solution"><b>Way ${i + 1}${s.label ? ": " + esc(s.label) : ""}</b>
        <pre class="sql">${esc(dedent(s.sql))}</pre>${s.note ? `<div class="note">${s.note}</div>` : ""}</div>`).join("")}
      ${ch.explain ? `<div class="info">${ch.explain}</div>` : ""}</div>`;
    enhanceCode(area);
  }

  function renderSandbox() {
    setActiveNav("sandbox");
    view.innerHTML = `<div class="card"><div class="eyebrow">Free play</div><h2>Sandbox</h2>
      <p style="color:var(--muted);margin-top:0">A private copy of the database. Changes (INSERT, UPDATE, CREATE…) last until you reset or reload the page.
      Open Schema to see every table.</p>
      <textarea class="editor" id="sbEd" spellcheck="false" autocapitalize="off" autocomplete="off" style="min-height:220px"></textarea>
      <div class="actions"><button class="primary" id="sbRun">${I("play")}Run</button><button id="sbExplain" title="Show the rows after each step: FROM, WHERE, GROUP BY, SELECT…">${I("layers")}Explain</button><span class="kbd"><kbd>Ctrl</kbd> <kbd>Enter</kbd> run · <kbd>Ctrl</kbd> <kbd>/</kbd> comment</span>
      <span class="spacer"></span><button class="ghost" id="sbReset">${I("rotate-ccw")}Reset database</button></div>
      <div id="sbOut"></div><div id="sbX"></div></div>`;
    const ed = $("#sbEd");
    const edr = Editor.attach(ed, EDITOR);
    ed.value = state.sandbox || "-- Try anything here\nSELECT name, price\nFROM products\nORDER BY price DESC\nLIMIT 10;";
    edr.refresh();
    const run = () => {
      edr.clearError(); edr.refresh();
      state.sandbox = ed.value; save();
      $("#sbX").innerHTML = "";
      const t0 = performance.now();
      try {
        const r = Checker.runAll(sandboxDb, ed.value);
        $("#sbOut").innerHTML = tableHTML(r.result, 1000) + `<div class="kbd" style="margin-top:6px">${r.statements} statement${r.statements === 1 ? "" : "s"} · ${(performance.now() - t0).toFixed(0)} ms · ${sandboxDb.getRowsModified()} rows changed by the last statement</div>`;
      } catch (e) { $("#sbOut").innerHTML = fb("err", "triangle-alert", "SQL error" + where(edr.markError(e.message)) + ": " + esc(e.message)); }
    };
    wireEditor(ed, run, () => { state.sandbox = ed.value; save(); });
    $("#sbRun").onclick = run;
    $("#sbExplain").onclick = () => {
      const area = $("#sbX");
      if (area.innerHTML) { area.innerHTML = ""; return; }
      if (!ed.value.trim()) return toast("Type a SELECT query first", "keyboard");
      try { area.innerHTML = explainHTML(ed.value, sandboxDb, { lastOnly: true }); }
      catch (e) { area.innerHTML = fb("err", "triangle-alert", esc(e.message)); }
    };
    $("#sbReset").onclick = () => { sandboxDb.close(); sandboxDb = freshDb(); toast("Database reset to the original data", "rotate-ccw"); };
    if (renderSandbox.pending) { ed.value = renderSandbox.pending; renderSandbox.pending = null; run(); }
    if (matchMedia("(pointer: fine)").matches) ed.focus();
  }

  // ----------------------------------------------------------------- schema
  const TABLE_INFO = {
    customers: "People who signed up. Some never ordered; a few signed up twice. referred_by points to another customer.",
    orders: "One row per order. status: processing, shipped, delivered, cancelled, returned.",
    order_items: "Lines inside an order: product, quantity, price paid, line discount.",
    products: "Everything we sell. price is the current price, cost is what we pay the supplier.",
    categories: "A category tree (parent_category_id points to the parent).",
    suppliers: "Companies that supply our products.",
    payments: "Payment attempts: success, failed, refunded, pending. An order can have 0, 1 or several.",
    reviews: "Star ratings (1 to 5) customers gave products.",
    employees: "ShopVerse staff. manager_id forms the org chart.",
    coupons: "Discount codes. Some orders use codes that are not in this table.",
    web_events: "Website click-stream (Jul to Dec 2025): page_view, add_to_cart, checkout, purchase.",
  };
  function renderSchema() {
    const db = freshDb();
    const tables = db.exec("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")[0].values.map((r) => r[0]);
    const order = Object.keys(TABLE_INFO);
    const pos = (t) => (order.includes(t) ? order.indexOf(t) : 99);
    tables.sort((a, b) => pos(a) - pos(b));
    let h = `<div class="schema-note">Open a table to see its columns. <span style="color:var(--accent)">${I("key-round")}</span> primary key · <span style="color:var(--info)">${I("link")}</span> foreign key (points to another table).</div>`;
    for (const t of tables) {
      const cols = db.exec(`PRAGMA table_info("${t}")`)[0].values;
      const fks = (db.exec(`PRAGMA foreign_key_list("${t}")`)[0] || { values: [] }).values;
      const cnt = db.exec(`SELECT COUNT(*) FROM "${t}"`)[0].values[0][0];
      h += `<details class="tbl"><summary>${t}<small>${cnt.toLocaleString()} rows</small></summary>
        <div class="schema-note" style="padding-top:0">${esc(TABLE_INFO[t] || "")}</div><ul>`;
      for (const c of cols) {
        const fk = fks.find((f) => f[3] === c[1]);
        h += `<li>${c[5] ? `<span class="pk">${I("key-round")}</span>` : ""}${esc(c[1])} <span class="ty">${esc(c[2].toLowerCase())}${c[3] ? " not null" : ""}</span>${fk ? ` <span class="fk">${I("link")}${esc(fk[2])}.${esc(fk[4] || "id")}</span>` : ""}</li>`;
      }
      h += `</ul><button class="peek" data-t="${t}">${I("table-2")}Preview rows</button></details>`;
    }
    db.close();
    $("#schemaBody").innerHTML = h;
    $("#schemaBody").querySelectorAll(".peek").forEach((b) => (b.onclick = () => {
      renderSandbox.pending = `SELECT *\nFROM ${b.dataset.t}\nLIMIT 20;`;
      toggleSchema(false);
      if (location.hash === "#/sandbox") renderSandbox(); else location.hash = "#/sandbox";
    }));
  }
  function toggleSchema(show) {
    const open = show ?? $("#schema").classList.contains("hidden");
    $("#schema").classList.toggle("hidden", !open);
    $("#scrim").classList.toggle("hidden", !open);
    $("#schemaBtn").classList.toggle("active", open);
  }

  // ----------------------------------------------------------------- router
  function route() {
    const h = location.hash || "#/map";
    let m;
    window.scrollTo(0, 0);
    if (h === "#/sandbox") return renderSandbox();
    if ((m = h.match(/^#\/w\/(\d+)(?:\/(lesson|c\/([^/]+)(\/review)?))?$/))) {
      const w = WORLDS.find((x) => x.id == m[1]);
      if (w && isUnlocked(w)) {
        if (m[3] && byId[m[3]]) return renderChallenge(w, byId[m[3]], !!m[4]);
        if (m[2] === "lesson" || !w.challenges.some((c) => state.solved[c.id])) return renderLesson(w);
        const next = w.challenges.find((c) => !state.solved[c.id]);
        return next ? renderChallenge(w, next) : renderLesson(w);
      }
    }
    renderMap();
  }

  document.querySelectorAll("[data-nav]").forEach((b) => (b.onclick = () => (location.hash = "#/" + b.dataset.nav)));
  $("#schemaBtn").onclick = () => toggleSchema();
  $("#schemaClose").onclick = () => toggleSchema(false);
  $("#scrim").onclick = () => toggleSchema(false);
  addEventListener("keydown", (e) => { if (e.key === "Escape") toggleSchema(false); });
  $("#practiceBtn").onclick = practice;
  addEventListener("hashchange", route);
  renderSchema();
  renderStats();
  route();
})();
