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
  let SQL, sandboxDb;
  // Datasets: ShopVerse (the course) and StreamBeat (a second one, when its files are present).
  // key -> { key, name, bytes (pristine copy), schema: table -> columns (for autocomplete), info() }
  const DS = {};
  const sandboxDbs = {};
  let activeDs = "shop"; // the dataset the Schema panel shows by default
  try {
    const bin = Uint8Array.from(atob(window.SQL_WASM_B64), (c) => c.charCodeAt(0));
    SQL = await initSqlJs({ wasmBinary: bin });
    const loadDataset = (key, name, seed, info) => {
      const base = new SQL.Database();
      base.exec(seed);
      const schema = {};
      for (const [t] of base.exec("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")[0].values)
        schema[t] = base.exec(`PRAGMA table_info("${t}")`)[0].values.map((c) => c[1]);
      DS[key] = { key, name, bytes: base.export(), schema, info };
      base.close();
    };
    loadDataset("shop", "ShopVerse", window.SEED_SQL, () => TABLE_INFO);
    if (window.SEED_SQL_MUSIC) loadDataset("music", "StreamBeat", window.SEED_SQL_MUSIC, () => window.MUSIC_TABLE_INFO || {});
  } catch (e) {
    view.innerHTML = `<div class="feedback err">${I("triangle-alert")}<div>Could not start the SQL engine: ${esc(e.message)}</div></div>`;
    return;
  }
  function freshDb(ds = "shop") { return new SQL.Database(DS[ds].bytes); }
  function sandboxFor(ds) { return sandboxDbs[ds] || (sandboxDbs[ds] = freshDb(ds)); }
  const dsOfWorld = (w) => w.dataset || "shop";
  const dsOf = (ch) => dsOfWorld(ch.world);

  // ------------------------------------------------------------------- state
  const state = Object.assign(
    { solved: {}, revealed: {}, hints: {}, drafts: {}, days: [], unlockAll: false, sandbox: "", sandboxMusic: "", sandboxDs: "shop", review: {}, history: {},
      ach: {}, used: {}, stats: { reviews: 0, firstTry: 0, speedRuns: 0 }, daily: { pick: {}, done: {} },
      speed: { run: null, last: null, best: null, log: [] }, mistakes: { counts: {}, recent: [] },
      interview: { run: null, last: null, best: 0, log: [] }, settings: { sound: false, compact: false, pg: false } },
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

  const xpNow = () => [state.solved, state.daily.done].reduce((t, o) => t + Object.values(o).reduce((s, v) => s + (v.xp || 0), 0), 0);
  const solvedIn = (w) => w.challenges.filter((c) => state.solved[c.id]).length;
  // A world opens when 60% of the world before it (or the one named in its `after` field) is solved.
  const prevWorld = (w) => (w.after !== undefined ? WORLDS.find((x) => x.id === w.after) : WORLDS[WORLDS.indexOf(w) - 1]);
  const leftToUnlock = (w) => { const p = prevWorld(w); return p ? Math.max(0, Math.ceil(p.challenges.length * UNLOCK_RATIO) - solvedIn(p)) : 0; };
  const isUnlocked = (w) => state.unlockAll || leftToUnlock(w) === 0;
  function nextWorld(w) {
    const n = WORLDS[WORLDS.indexOf(w) + 1];
    return n && n.after === undefined ? n : WORLDS.find((x) => x.after === w.id) || null;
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
    const frac = Math.min(1, xp / totalXP);
    let idx = 0;
    RANKS.forEach((r, i) => { if (frac >= r[0]) idx = i; });
    const next = RANKS[idx + 1];
    const lo = RANKS[idx][0] * totalXP, hi = next ? next[0] * totalXP : totalXP;
    $("#rankName").innerHTML = next ? esc(RANKS[idx][1]) : `${I("crown")} ${esc(RANKS[idx][1])}`;
    $("#xpFill").style.width = Math.min(100, ((xp - lo) / Math.max(1, hi - lo)) * 100) + "%";
    $("#xpText").textContent = next ? `${xp} XP · ${Math.ceil(hi - xp)} to next` : xp > totalXP ? `${xp} XP` : `${xp} / ${totalXP} XP`;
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

  // ---------------------------------------------- query-plan challenges ("make this use an index")
  const planClass = (d) => (/^SCAN (?!CONSTANT)/.test(d) && !/USING (COVERING )?INDEX/.test(d) ? "bad" : /USE TEMP B-TREE/.test(d) ? "warn" : /^SEARCH|USING/.test(d) ? "ok" : "");
  function planHTML(r) {
    return `<div class="result-meta">Query plan after your statements</div>` + r.plans.map((p) =>
      `<div class="plan"><pre class="sql plan-q">${highlight(p.query)}</pre>${p.lines.map((l) => `<div class="plan-line ${planClass(l)}">${esc(l)}</div>`).join("")}</div>`).join("");
  }
  const GOAL_TEXT = {
    full_scans: (n) => (n ? `at most ${n} whole-table scan${n === 1 ? "" : "s"} (a plain SCAN)` : "no whole-table scan (no plain SCAN)"),
    any_scans: (n) => (n ? `at most ${n} SCAN step${n === 1 ? "" : "s"}` : "no SCAN at all: every table is reached with SEARCH"),
    temp_sorts: (n) => (n ? `${n} separate sort step${n === 1 ? "" : "s"}` : "no separate sort step (no USE TEMP B-TREE)"),
    covering: (n) => (n ? "a COVERING INDEX, so the table itself isn't opened" : "no covering index needed"),
    index_uses: (n) => `${n} index lookup${n === 1 ? "" : "s"}`,
  };
  function planGoalsHTML(ch) {
    const e = expectedFor(ch);
    return `<ul class="plan-goals">${e.columns.map((m, i) => `<li>${esc(GOAL_TEXT[m](e.values[0][i]))}</li>`).join("")}</ul>`;
  }
  function planMiss(exp, act) {
    const msg = { full_scans: "A table is still being read in full (a plain SCAN).", any_scans: "The plan still has a SCAN step. Aim for a SEARCH on every table.",
      temp_sorts: "There is still a separate sort step (USE TEMP B-TREE).", covering: "The index isn't covering: SQLite still has to open the table.", index_uses: "The plan doesn't use the index lookups it should." };
    const out = exp.columns.filter((m, i) => exp.values[0][i] !== act.values[0][i]).map((m) => msg[m]);
    return (out.join(" ") || "The plan isn't what the challenge asks for.") + " Compare with the plan below.";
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

  // A themed replacement for window.confirm(): resolves true (confirm) or false (cancel, Esc, click outside).
  // opts: { title, text (plain text), ok, cancel, danger }
  function askConfirm(opts) {
    return new Promise((resolve) => {
      const opener = document.activeElement;
      const scrim = document.createElement("div");
      scrim.className = "modal-scrim";
      scrim.innerHTML = `<div class="modal" role="alertdialog" aria-modal="true" aria-labelledby="mTitle" aria-describedby="mText">
        <div class="modal-head">${I(opts.danger ? "triangle-alert" : "info", "lg")}<h3 id="mTitle">${esc(opts.title)}</h3></div>
        <p id="mText">${esc(opts.text || "")}</p>
        <div class="modal-actions"><button class="ghost" data-act="no">${esc(opts.cancel || "Cancel")}</button>
          <button class="${opts.danger ? "danger" : "primary"}" data-act="yes">${esc(opts.ok || "OK")}</button></div></div>`;
      document.body.appendChild(scrim);
      const yes = $('[data-act="yes"]', scrim), no = $('[data-act="no"]', scrim);
      const done = (v) => {
        removeEventListener("keydown", onKey, true);
        scrim.remove();
        if (opener && opener.focus) opener.focus();
        resolve(v);
      };
      const onKey = (e) => {
        if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); done(false); }
        else if (e.key === "Tab") { // keep focus inside the dialog
          e.preventDefault();
          (document.activeElement === yes ? no : yes).focus();
        }
      };
      addEventListener("keydown", onKey, true);
      yes.onclick = () => done(true);
      no.onclick = () => done(false);
      scrim.addEventListener("mousedown", (e) => { if (e.target === scrim) done(false); });
      (opts.danger ? no : yes).focus(); // a destructive action is never the default
    });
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
  function probeIn(ds, sql) {
    try { for (const s of sandboxFor(ds).iterateStatements(sql)) s.free(); return null; }
    catch (e) { return e.message; }
  }
  const editorFor = (ds) => ({ highlight, schema: DS[ds].schema, keywords: [...KW], functions: [...FN], probe: (q) => probeIn(ds, q) });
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
    const db = freshDb(dsOf(ch));
    try { return Checker.runChallenge(db, ch, sql); }
    finally { db.close(); }
  }
  const expectedCache = {};
  function expectedFor(ch) {
    if (!expectedCache[ch.id]) expectedCache[ch.id] = execFor(ch, ch.solutions[0].sql).result;
    return expectedCache[ch.id];
  }

  // Lessons: highlight <pre class="sql"> and give each a Run button with an inline result.
  function enhanceCode(root, ds = "shop") {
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
        const db = freshDb(ds);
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
  const mapWorlds = () => WORLDS.filter((w) => dsOfWorld(w) === "shop" || DS.music);
  // "You are here": the world of the latest solve, or the first open one with something left to do.
  function currentWorld() {
    const open = mapWorlds().filter((w) => isUnlocked(w) && solvedIn(w) < w.challenges.length);
    const lastSolve = (w) => Math.max(0, ...w.challenges.map((c) => (state.solved[c.id] && state.solved[c.id].at) || 0));
    return open.reduce((best, w) => (lastSolve(w) > lastSolve(best) ? w : best), open[0]);
  }

  function renderMap() {
    setActiveNav("map");
    const solvedTotal = Object.keys(state.solved).length;
    const due = dueList().length;
    let h = `<div class="hero"><div><div class="eyebrow">An SQL adventure in ${mapWorlds().length} worlds</div><h1>Uncharted data ahead. <em>Bring a query.</em></h1>
      <p>ShopVerse is afloat on a sea of orders, customers and clicks, and you're its new data analyst. Set out from your first <code>SELECT</code>,
      answer real business questions on every island, and work your way to the Boss Volcano. Solve ${Math.round(UNLOCK_RATIO * 100)}% of a world to open the route to the next.</p></div>
      <div class="summary"><div><b>${solvedTotal}<span style="font-size:.9rem;color:var(--faint)">/${allChallenges.length}</span></b><span>challenges</span></div>
      <div><b>${xpNow()}</b><span>XP earned</span></div><div><b>${streak()}</b><span>day streak</span></div>
      <div class="${due ? "due-stat" : ""}" ${due ? `role="button" tabindex="0" id="dueStat" title="Start reviewing"` : ""}><b>${due}</b><span>due for review</span></div></div></div>
      <div class="daily-banner" id="dailyBanner" role="button" tabindex="0">${I("calendar-days")}<div><b>Daily challenge</b>
        <span>${state.daily.done[today()] ? "Done for today. Come back tomorrow." : esc(dailyToday().title)}</span></div><span class="streak-note">${I("flame")}${dailyStreak()}</span>${I("chevron-right")}</div>
      `;
    h += `<div class="qmap" id="questMap" role="group" aria-label="World map"></div>`;
    h += `<div class="settings">
      <label class="switch"><input type="checkbox" id="unlockAll" ${state.unlockAll ? "checked" : ""}> Unlock all worlds</label>
      <label class="switch"><input type="checkbox" id="optSound" ${state.settings.sound ? "checked" : ""}> Sound</label>
      <label class="switch"><input type="checkbox" id="optCompact" ${state.settings.compact ? "checked" : ""}> Compact layout</label>
      ${window.PG_SOLUTIONS ? `<label class="switch"><input type="checkbox" id="optPg" ${state.settings.pg ? "checked" : ""}> PostgreSQL versions</label>` : ""}
      <span class="spacer"></span>
      <button class="ghost" id="exportBtn">${I("download")}Export progress</button>
      <button class="ghost" id="importBtn">${I("upload")}Import</button>
      <button class="ghost" id="resetBtn">${I("trash-2")}Reset</button></div>`;
    view.innerHTML = h;
    const here = currentWorld();
    QuestMap.draw($("#questMap"), mapWorlds().map((w) => {
      const solved = solvedIn(w), total = w.challenges.length, need = leftToUnlock(w);
      return {
        id: w.id, title: w.title, icon: w.icon, tagline: w.tagline, keywords: w.keywords || [], after: w.after, music: dsOfWorld(w) === "music",
        solved, total, xp: w.challenges.reduce((s, c) => s + XP[c.difficulty], 0), done: total > 0 && solved === total,
        unlocked: isUnlocked(w), here: w === here, lockNote: need ? `Solve ${need} more in World ${prevWorld(w).id} to unlock` : "",
      };
    }), {
      onOpen(id) {
        const w = WORLDS.find((x) => x.id === id);
        if (!isUnlocked(w)) return toast(`Solve ${leftToUnlock(w)} more in World ${prevWorld(w).id} to unlock this one`, "lock");
        location.hash = `#/w/${id}`;
      },
    });
    if (due) {
      $("#dueStat").onclick = practice;
      $("#dueStat").onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); practice(); } };
    }
    $("#dailyBanner").onclick = () => (location.hash = "#/arcade");
    $("#dailyBanner").onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); location.hash = "#/arcade"; } };
    $("#unlockAll").onchange = (e) => { state.unlockAll = e.target.checked; save(); renderMap(); };
    $("#optSound").onchange = (e) => { state.settings.sound = e.target.checked; save(); sfx("ok"); };
    $("#optCompact").onchange = (e) => { state.settings.compact = e.target.checked; save(); applyDensity(); };
    if ($("#optPg")) $("#optPg").onchange = (e) => { state.settings.pg = e.target.checked; save(); };
    $("#resetBtn").onclick = async () => {
      if (await askConfirm({ title: "Erase all progress?", text: "This removes your XP, solved challenges, achievements, history and saved drafts from this browser, and it can't be undone. Use Export progress first if you want a backup.", ok: "Erase everything", cancel: "Keep my progress", danger: true })) { localStorage.removeItem(STORE); location.reload(); }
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
    const nw = nextWorld(w);
    if (nw) h += `<div class="side-sep"></div><div class="ch-item" data-go="#/w/${nw.id}"><span class="st">${I("arrow-right")}</span><span class="t">Next world</span></div>`;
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

  // Each <h2> of a lesson starts a new section, shown as its own card.
  function lessonSections(html) {
    const t = document.createElement("template");
    t.innerHTML = html;
    const parts = [[]];
    for (const n of t.content.childNodes) {
      if (n.nodeName === "H2") parts.push([]);
      parts[parts.length - 1].push(n.outerHTML ?? esc(n.textContent));
    }
    return { intro: parts[0].join(""), sections: parts.slice(1).map((p) => p.join("")) };
  }

  // "On this page": jumps to a section and marks the one being read. A side column on wide windows,
  // a collapsed box above the lesson on narrow ones. (Plain #anchors would clash with the router.)
  const tocWide = matchMedia("(min-width: 1180px)");
  function wireToc() {
    const toc = $(".toc"), links = [...toc.querySelectorAll("button")], cards = [...view.querySelectorAll(".lesson > .card")];
    let picked = -1; // a clicked section stays marked until the reader scrolls, even if it can't reach the top
    const mark = () => {
      let i = picked;
      if (i < 0) {
        const atEnd = scrollY > 0 && innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
        i = atEnd ? cards.length - 1 : Math.max(0, cards.findLastIndex((c) => c.getBoundingClientRect().top < 140));
      }
      links.forEach((b, k) => {
        if (b.classList.toggle("on", k === i)) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current");
      });
    };
    const fit = () => { toc.open = tocWide.matches; };
    const events = new AbortController();
    const on = (target, type, fn) => target.addEventListener(type, () => (toc.isConnected ? fn() : events.abort()), { signal: events.signal, passive: true });
    on(window, "scroll", mark);
    for (const type of ["wheel", "touchmove", "keydown"]) on(window, type, () => { picked = -1; });
    on(tocWide, "change", fit);
    links.forEach((b, i) => (b.onclick = () => {
      picked = i;
      if (!tocWide.matches) toc.open = false;
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      cards[i].scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
      cards[i].focus({ preventScroll: true });
      mark();
    }));
    fit();
    mark();
  }

  function renderLesson(w) {
    const { intro, sections } = lessonSections(w.lesson);
    const heading = (html) => { const t = document.createElement("template"); t.innerHTML = html; return t.content.querySelector("h2").textContent; };
    setActiveNav("map");
    view.innerHTML = `<div class="world-layout with-toc"><aside class="sidebar">${sidebarHTML(w, "lesson")}</aside>
      <details class="toc"><summary>${I("list-ordered")}On this page${I("chevron-right")}</summary>
        <nav aria-label="Lesson sections">${["Introduction", ...sections.map(heading)].map((t) => `<button>${esc(t)}</button>`).join("")}</nav></details>
      <div class="lesson"><div class="card lesson-intro" tabindex="-1"><div class="eyebrow">World ${w.id} · Lesson</div>
      <h1><span class="tile">${I(w.icon, "lg")}</span>${esc(w.title)}</h1>${intro}</div>
      ${sections.map((s) => `<section class="card lesson-section" tabindex="-1">${s}</section>`).join("")}
      ${w.challenges[0] ? `<div class="actions"><button class="primary" id="startBtn">Start the challenges${I("arrow-right")}</button></div>` : ""}
      </div></div>`;
    wireSidebar();
    wireToc();
    activeDs = dsOfWorld(w);
    enhanceCode(view, activeDs);
    const sb = $("#startBtn");
    if (sb) sb.onclick = () => (location.hash = `#/w/${w.id}/c/${(w.challenges.find((c) => !state.solved[c.id]) || w.challenges[0]).id}`);
  }

  // mode: "review" (Practice), "daily", "speed", or nothing
  function renderChallenge(w, ch, mode) {
    const solved = !!state.solved[ch.id];
    const run0 = mode === "speed" ? speedRun() : null;
    const speed = !!run0 && run0.ids[run0.i] === ch.id;
    const ivRun = mode === "interview" ? state.interview.run : null;
    const iv = !!ivRun && ivRun.ids.includes(ch.id);
    const timed = speed || iv; // timed games: blank editor, no solutions, no sidebar
    const daily = mode === "daily" && ch === dailyToday();
    const review = (mode === "review" || daily || timed) && solved; // solved before: recall it from memory
    const plainReview = review && !daily && !timed;
    setActiveNav(timed || daily ? "arcade" : review ? "practice" : "map");
    const stepDone0 = speed && !!run0.results[run0.i];
    if (speed && !stepDone0 && !run0.stepStart) { run0.stepStart = Date.now(); save(); }
    const idx = w.challenges.indexOf(ch);
    const hints = [].concat(ch.hint || []);
    const rv = review ? reviewOf(ch.id) : null;
    const reviewBanner = plainReview ? `<div class="review-banner">${I("rotate-ccw")}<div><b>Review from memory.</b> You last solved this ${ago(rv.last)}.
      Solve it without hints or the solution and it comes back in ${days(BOX_DAYS[Math.min(rv.box + 1, BOX_DAYS.length - 1)])}; use them and it comes back tomorrow.</div></div>` : "";
    const nextDue = () => dueList().filter((c) => c !== ch);
    const dailyBanner = daily ? `<div class="review-banner daily">${I("calendar-days")}<div><b>Daily challenge.</b> ${solved ? "You've solved this one before, so do it from memory. " : ""}Finish it today for +${R.dailyBonus} bonus XP (none with a hint or the solution) and to keep your daily streak (${dailyStreak()} so far).</div></div>` : "";
    const speedBar = speed ? `<div class="speed-bar">${I("timer")}<b id="speedClock">0:00</b><span>Challenge ${run0.i + 1} of ${run0.ids.length}</span><span class="spacer"></span><span id="speedPen" class="pen"></span></div>` : "";
    const ivBar = iv ? `<div class="speed-bar iv-bar">${I("briefcase")}<b id="ivClock">${Game.fmtTime(Math.max(0, ivRun.deadline - Date.now()))}</b><span class="iv-tabs">${ivRun.ids.map((id, k) => `<button class="iv-tab${id === ch.id ? " on" : ""}${ivRun.results[id] && ivRun.results[id].solved ? " ok" : ""}" data-k="${k}" title="${esc(byId[id].title)}">${k + 1}</button>`).join("")}</span><span class="spacer"></span><span class="pen">No hints · ${IV.minutes} min</span></div>` : "";
    view.innerHTML = `<div class="world-layout${timed ? " solo" : ""}">${timed ? "" : `<aside class="sidebar">${sidebarHTML(w, ch.id)}</aside>`}<section>
      <div class="card">
        ${speedBar}${ivBar}<div class="card-head"><div class="eyebrow">${daily ? "Daily · " : plainReview ? "Review · " : ""}World ${w.id} · Challenge ${idx + 1} of ${w.challenges.length}</div>
          <span class="diff pill d${ch.difficulty}">${DIFF[ch.difficulty]} · ${XP[ch.difficulty]} XP</span></div>
        <h2>${esc(ch.title)}${solved && !review ? `<span class="ok">${I("circle-check", "lg")}</span>` : ""}</h2>
        ${reviewBanner}${dailyBanner}
        <div class="prompt">${ch.prompt}</div>
        <div class="note-line">${ch.plan ? `${I("gauge")}Graded by the query plan: after your statements run, SQLite is asked how it would run the query above.` : `${I(ch.ordered ? "list-ordered" : "info")}${ch.ordered ? "Row order matters for this one." : "Row order and column names don't matter. Column order does."}`}</div>
        ${ch.check ? `<div class="info">This challenge changes data. Your statements run on a fresh copy of the database. Afterwards this check query shows what's in the table:<pre class="sql norun">${esc(ch.check)}</pre></div>` : ""}
      </div>
      <div class="card">
        <textarea class="editor" id="ed" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="-- Write your SQL here, then press Ctrl+Enter"></textarea>
        <div class="actions">
          <button class="primary" id="runBtn">${I("play")}Run &amp; check</button>
          <button id="xBtn" title="Show the rows after each step: FROM, WHERE, GROUP BY, SELECT…">${I("layers")}Explain</button>
          ${review || timed ? "" : `<button id="histBtn" title="Your earlier attempts at this challenge">${I("history")}History</button>`}
          <span class="kbd"><kbd>Ctrl</kbd> <kbd>Enter</kbd></span>
          <span class="spacer"></span>
          <span class="help-btns${iv ? " hidden" : ""}">
            <button class="ghost" id="expBtn" title="See the result a correct answer returns (free)">${I("table-2")}Expected</button>
            <button class="ghost" id="hintBtn" title="${speed ? `Adds ${Game.fmtTime(R.hintPenalty)} to your time` : review ? "Brings this review back tomorrow" : "Halves the XP for this challenge"}">${I("lightbulb")}Hint${hints.length > 1 ? "s" : ""}</button>
            <button class="ghost" id="giveBtn" title="${speed ? `Skip this one: adds ${Game.fmtTime(R.skipPenalty)} to your time` : review ? "Brings this review back tomorrow" : "0 XP for this challenge"}">${I(speed ? "arrow-right" : "flag")}${speed ? "Skip" : "Solution"}</button>
          </span>
        </div>
        <div id="histArea"></div><div id="hintArea"></div><div id="fb"></div><div id="diffArea"></div><div id="out"></div><div id="xArea"></div>
      </div>
      <div id="solArea"></div>
      <div class="pager">
        ${timed ? `<button id="quitRun">${I("x")}Quit ${iv ? "interview" : "run"}</button>` : plainReview || daily ? `<button id="exitReview">${I("book-open")}Open normally</button>` : `<button id="prevBtn" ${idx === 0 ? "disabled" : ""}>${I("chevron-left")}Previous</button>`}
        <button id="nextBtn"${speed ? " disabled" : ""}>${iv ? `${I("check")}Finish &amp; score` : speed ? `${run0.i + 1 >= run0.ids.length ? "See results" : "Next challenge"}${I("chevron-right")}` : daily ? `${I("timer")}Back to Arcade` : plainReview ? `Next practice${I("chevron-right")}` : idx === w.challenges.length - 1 ? `${I("map")}Back to map` : `Next${I("chevron-right")}`}</button></div>
    </section></div>`;
    if (!timed) wireSidebar();
    activeDs = dsOf(ch);
    enhanceCode(view, activeDs);
    const ed = $("#ed");
    const edr = Editor.attach(ed, editorFor(activeDs));
    // A review starts from a blank editor: the point is to recall the query, not to re-run the old one.
    ed.value = iv ? ivRun.drafts[ch.id] ?? ch.starter ?? "" : review || speed ? ch.starter ?? "" : state.drafts[ch.id] ?? ch.starter ?? "";
    edr.refresh();
    let saveT;
    wireEditor(ed, run, iv ? () => { ivRun.drafts[ch.id] = ed.value; save(); } : review || speed ? null : () => { clearTimeout(saveT); saveT = setTimeout(() => { state.drafts[ch.id] = ed.value; save(); }, 400); });
    $("#runBtn").onclick = run;
    $("#xBtn").onclick = explain;
    if (matchMedia("(pointer: fine)").matches) ed.focus();

    let hintShown = 0, misses = 0, helped = false, reviewed = false, stepDone = stepDone0;
    const showHints = () => {
      $("#hintArea").innerHTML = hints.slice(0, hintShown).map((h, i) => `<div class="hintbox">${I("lightbulb")}<div><b>Hint ${i + 1}.</b> ${h}</div></div>`).join("");
    };
    if (state.hints[ch.id] && !review && !timed) { hintShown = state.hints[ch.id] === true ? 1 : state.hints[ch.id]; showHints(); }
    $("#hintBtn").onclick = () => {
      if (!hints.length) return toast("No hint for this one. You've got this.", "lightbulb");
      const before = hintShown;
      hintShown = Math.min(hints.length, hintShown + 1);
      helped = true;
      if (speed && hintShown > before && !stepDone) { run0.penalty += R.hintPenalty; run0.stepHints++; save(); tick(); }
      if (!state.solved[ch.id]) { state.hints[ch.id] = hintShown; save(); }
      showHints();
    };
    $("#giveBtn").onclick = async () => {
      if (speed) return skip();
      if (!state.solved[ch.id] && !state.revealed[ch.id] && !(await askConfirm({ title: "Show the solution?", text: "You'll get 0 XP for this challenge. You can still solve it afterwards to mark it as done.", ok: "Show solution", cancel: "Keep trying" }))) return;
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
      box.innerHTML = ch.plan ? `<div class="result-meta">What the plan should look like</div>${planGoalsHTML(ch)}` : `<div class="result-meta">Expected output: what a correct answer returns</div>${tableHTML(expectedFor(ch), 100)}`;
    };
    if (timed) $("#quitRun").onclick = async () => { if (await askConfirm({ title: iv ? "Quit this mock interview?" : "Quit this speed run?", text: iv ? "It won't be scored." : "Your time is lost.", ok: "Quit", cancel: "Keep going", danger: true })) { state[iv ? "interview" : "speed"].run = null; save(); go("#/arcade"); } };
    if (iv) view.querySelectorAll(".iv-tab").forEach((b) => (b.onclick = () => { ivRun.i = +b.dataset.k; save(); route(); }));
    else if ($("#exitReview")) $("#exitReview").onclick = () => (location.hash = `#/w/${w.id}/c/${ch.id}`);
    else $("#prevBtn").onclick = () => (location.hash = `#/w/${w.id}/c/${w.challenges[idx - 1].id}`);
    if (stepDone0) $("#nextBtn").disabled = false;
    $("#nextBtn").onclick = async () => {
      if (iv) {
        const left = ivRun.ids.filter((id) => !(ivRun.results[id] && ivRun.results[id].solved)).length;
        if (left && !(await askConfirm({ title: "Finish and score now?", text: `${left} problem${left === 1 ? " is" : "s are"} still unsolved. They will score 0.`, ok: "Finish & score", cancel: "Keep working" }))) return;
        return finishInterview("done");
      }
      if (speed) return speedNext();
      if (daily) return go("#/arcade");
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
    // ---- speed run clock and skipping
    function tick() {
      if (iv) {
        const c = $("#ivClock");
        if (!c) return clearInterval(clock);
        const left = ivRun.deadline - Date.now();
        if (left <= 0) { clearInterval(clock); return finishInterview("time"); }
        c.textContent = Game.fmtTime(left);
        c.parentNode.classList.toggle("low", left < 5 * 60000);
        return;
      }
      const c = $("#speedClock");
      if (!c) return clearInterval(clock);
      c.textContent = Game.fmtTime(speedElapsed(run0));
      $("#speedPen").textContent = run0.penalty ? `+${Game.fmtTime(run0.penalty)} penalty` : "";
    }
    if (timed) { tick(); clock = setInterval(tick, 250); }
    function skip() {
      if (stepDone) return;
      stepDone = true;
      speedStepDone("skipped");
      toast(`Skipped · +${Game.fmtTime(R.skipPenalty)}`, "arrow-right");
      speedNext();
    }
    if ($("#histBtn")) $("#histBtn").onclick = () => { if ($("#histArea").innerHTML) $("#histArea").innerHTML = ""; else renderHist(); };

    function explain() {
      const area = $("#xArea");
      if (area.innerHTML) { area.innerHTML = ""; return; }
      const sql = ed.value.trim();
      if (!sql) return toast("Type a SELECT query first", "keyboard");
      const db = freshDb(dsOf(ch));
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
        logMistake(ch.id, Game.classify(e.message));
        if (iv) ivRecord(ch.id, false);
        sfx("bad");
        record(sql, "error");
        return;
      }
      const ms = (performance.now() - t0).toFixed(0);
      out.innerHTML = (ch.plan ? planHTML(r) : `<div class="result-meta">${ch.check ? "Table state after your statements" : "Your result"}</div>` + tableHTML(r.result)) + `<div class="kbd" style="margin-top:6px">${ms} ms</div>`;
      const cmp = Checker.compare(expectedFor(ch), r.result, ch.ordered);
      if (!cmp.ok) {
        misses++;
        record(sql, "wrong");
        logMistake(ch.id, { key: ch.plan ? "plan" : cmp.code || "values" });
        sfx("bad");
        if (iv) {
          ivRecord(ch.id, false);
          box.innerHTML = fb("bad", "circle-x", "<b>Not quite.</b> Your result doesn't match what the question asks for. Re-read it and try again.");
          return;
        }
        if (ch.plan) { box.innerHTML = fb("bad", "circle-x", `<b>Not quite.</b> ${esc(planMiss(expectedFor(ch), r.result))}`); return; }
        box.innerHTML = fb("bad", "circle-x", `<b>Not quite.</b> ${esc(cmp.reason)}`);
        diffArea.innerHTML = diffHTML(expectedFor(ch), r.result, ch.ordered);
        return;
      }
      const priorAttempts = (state.history[ch.id] || []).length;
      let achDelay = 1800; // when achievement toasts start, after the XP / unlock toasts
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
        if (newly.length) { achDelay = 5400; setTimeout(() => toast(`World ${newly[0].id} unlocked: ${esc(newly[0].title)}`, "trophy", 3500), 1800); }
        if ($(".sidebar")) { $(".sidebar").innerHTML = sidebarHTML(w, ch.id); wireSidebar(); }
      }
      let msg = `<b>Correct${first || review ? "" : " (already solved)"}.</b> Below are other ways to write it. Reading them is the fastest way to learn.`;
      if (review && !reviewed) {
        reviewed = true;
        state.stats.reviews++;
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
      sfx("ok");
      if (iv) { ivRecord(ch.id, true); msg = "<b>Correct.</b> Locked in. Switch to another problem, or finish when you're done."; }
      noteFeatures(sql);
      if (first && !priorAttempts && !helped && !state.hints[ch.id] && !state.revealed[ch.id]) state.stats.firstTry++;
      if (daily) {
        const d = completeDaily(helped || (first && !!(state.hints[ch.id] || state.revealed[ch.id])));
        if (d) {
          msg += ` <b>Daily challenge done${d.xp ? `: +${d.xp} bonus XP` : ""}.</b> Daily streak: ${d.streak}.`;
          celebrate($("#runBtn"));
          setTimeout(() => toast(`Daily challenge done · streak ${d.streak}`, "calendar-days"), achDelay);
          achDelay += 2800;
        }
      }
      if (speed) {
        if (!stepDone) {
          stepDone = true;
          const ms = speedStepDone("solved");
          $("#nextBtn").disabled = false;
          msg = `<b>Correct in ${Game.fmtTime(ms)}.</b> ${run0.i + 1 >= run0.ids.length ? "That was the last one: open the results." : "Press Next challenge."}`;
        } else msg = "<b>Correct.</b>";
      }
      checkAchievements(achDelay);
      box.innerHTML = fb("ok", "circle-check", msg);
      if (!timed) showSolutions(ch);
    }
  }

  // The PostgreSQL version of solution i, from app/pg.js (every entry was run on real PostgreSQL and matched).
  function pgBlock(ch, i) {
    const pg = (window.PG_SOLUTIONS[ch.id] || [])[i];
    if (!pg) return `<div class="pg-block none">${I("database")}<span>No PostgreSQL version for this one yet.</span></div>`;
    return `<div class="pg-block"><div class="pg-head">${I("database")}PostgreSQL</div><pre class="sql norun">${esc(dedent(pg.sql))}</pre>` +
      (pg.notes && pg.notes.length ? `<ul class="pg-notes">${pg.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>` : `<div class="note">Runs unchanged in PostgreSQL.</div>`) + `</div>`;
  }

  function showSolutions(ch) {
    const area = $("#solArea");
    const pgOn = !!window.PG_SOLUTIONS && !ch.plan; // plan challenges are about SQLite's planner
    area.innerHTML = `<div class="card solutions"><h3>${I("book-open")}Solutions · ${ch.solutions.length} way${ch.solutions.length > 1 ? "s" : ""}
        ${pgOn ? `<label class="switch pg-switch" title="Show each solution as PostgreSQL SQL too"><input type="checkbox" id="pgOpt" ${state.settings.pg ? "checked" : ""}> PostgreSQL</label>` : ""}</h3>
      ${ch.solutions.map((s, i) => `<div class="solution"><b>Way ${i + 1}${s.label ? ": " + esc(s.label) : ""}</b>
        <pre class="sql">${esc(dedent(s.sql))}</pre>${s.note ? `<div class="note">${s.note}</div>` : ""}${pgOn && state.settings.pg ? pgBlock(ch, i) : ""}</div>`).join("")}
      ${ch.explain ? `<div class="info">${ch.explain}</div>` : ""}</div>`;
    enhanceCode(area, dsOf(ch));
    if (pgOn) $("#pgOpt").onchange = (e) => { state.settings.pg = e.target.checked; save(); showSolutions(ch); };
  }

  function renderSandbox() {
    setActiveNav("sandbox");
    const ds = DS[state.sandboxDs] ? state.sandboxDs : "shop";
    activeDs = ds;
    sandboxDb = sandboxFor(ds);
    const sbKey = ds === "music" ? "sandboxMusic" : "sandbox";
    const seg = Object.keys(DS).length > 1 ? `<div class="seg" id="sbDs">${Object.values(DS).map((d) => `<button data-ds="${d.key}" class="${d.key === ds ? "on" : ""}">${esc(d.name)}</button>`).join("")}</div>` : "";
    view.innerHTML = `<div class="card"><div class="card-head"><div class="eyebrow">Free play</div>${seg}</div><h2>Sandbox</h2>
      <p style="color:var(--muted);margin-top:0">A private copy of the database. Changes (INSERT, UPDATE, CREATE…) last until you reset or reload the page.
      Open Schema to see every table.</p>
      <textarea class="editor" id="sbEd" spellcheck="false" autocapitalize="off" autocomplete="off" style="min-height:220px"></textarea>
      <div class="actions"><button class="primary" id="sbRun">${I("play")}Run</button><button id="sbExplain" title="Show the rows after each step: FROM, WHERE, GROUP BY, SELECT…">${I("layers")}Explain</button><span class="kbd"><kbd>Ctrl</kbd> <kbd>Enter</kbd> run · <kbd>Ctrl</kbd> <kbd>/</kbd> comment</span>
      <span class="spacer"></span><button class="ghost" id="sbReset">${I("rotate-ccw")}Reset database</button></div>
      <div id="sbOut"></div><div id="sbX"></div></div>`;
    const ed = $("#sbEd");
    const edr = Editor.attach(ed, editorFor(ds));
    ed.value = state[sbKey] || (ds === "music" ? "-- Try anything here\nSELECT title, duration_sec\nFROM tracks\nORDER BY duration_sec DESC\nLIMIT 10;" : "-- Try anything here\nSELECT name, price\nFROM products\nORDER BY price DESC\nLIMIT 10;");
    edr.refresh();
    const run = () => {
      edr.clearError(); edr.refresh();
      state[sbKey] = ed.value; save();
      $("#sbX").innerHTML = "";
      const t0 = performance.now();
      try {
        const r = Checker.runAll(sandboxDb, ed.value);
        $("#sbOut").innerHTML = tableHTML(r.result, 1000) + `<div class="kbd" style="margin-top:6px">${r.statements} statement${r.statements === 1 ? "" : "s"} · ${(performance.now() - t0).toFixed(0)} ms · ${sandboxDb.getRowsModified()} rows changed by the last statement</div>`;
      } catch (e) { $("#sbOut").innerHTML = fb("err", "triangle-alert", "SQL error" + where(edr.markError(e.message)) + ": " + esc(e.message)); }
    };
    wireEditor(ed, run, () => { state[sbKey] = ed.value; save(); });
    $("#sbRun").onclick = run;
    $("#sbExplain").onclick = () => {
      const area = $("#sbX");
      if (area.innerHTML) { area.innerHTML = ""; return; }
      if (!ed.value.trim()) return toast("Type a SELECT query first", "keyboard");
      try { area.innerHTML = explainHTML(ed.value, sandboxDb, { lastOnly: true }); }
      catch (e) { area.innerHTML = fb("err", "triangle-alert", esc(e.message)); }
    };
    if ($("#sbDs")) $("#sbDs").querySelectorAll("button").forEach((b) => (b.onclick = () => { state.sandboxDs = b.dataset.ds; save(); renderSandbox(); }));
    $("#sbReset").onclick = () => { sandboxDb.close(); sandboxDb = sandboxDbs[ds] = freshDb(ds); toast("Database reset to the original data", "rotate-ccw"); };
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
  function renderSchema(ds = activeDs) {
    const info = DS[ds].info();
    $("#schemaTitle").textContent = DS[ds].name + " schema";
    const db = freshDb(ds);
    const tables = db.exec("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")[0].values.map((r) => r[0]);
    const order = Object.keys(info);
    const pos = (t) => (order.includes(t) ? order.indexOf(t) : 99);
    tables.sort((a, b) => pos(a) - pos(b));
    let h = Object.keys(DS).length > 1 ? `<div class="seg wide" id="schemaDs">${Object.values(DS).map((d) => `<button data-ds="${d.key}" class="${d.key === ds ? "on" : ""}">${esc(d.name)}</button>`).join("")}</div>` : "";
    h += `<div class="schema-note">Open a table to see its columns. <span style="color:var(--accent)">${I("key-round")}</span> primary key · <span style="color:var(--info)">${I("link")}</span> foreign key (points to another table).</div>`;
    for (const t of tables) {
      const cols = db.exec(`PRAGMA table_info("${t}")`)[0].values;
      const fks = (db.exec(`PRAGMA foreign_key_list("${t}")`)[0] || { values: [] }).values;
      const cnt = db.exec(`SELECT COUNT(*) FROM "${t}"`)[0].values[0][0];
      h += `<details class="tbl"><summary>${t}<small>${cnt.toLocaleString()} rows</small></summary>
        <div class="schema-note" style="padding-top:0">${esc(info[t] || "")}</div><ul>`;
      for (const c of cols) {
        const fk = fks.find((f) => f[3] === c[1]);
        h += `<li>${c[5] ? `<span class="pk">${I("key-round")}</span>` : ""}${esc(c[1])} <span class="ty">${esc(c[2].toLowerCase())}${c[3] ? " not null" : ""}</span>${fk ? ` <span class="fk">${I("link")}${esc(fk[2])}.${esc(fk[4] || "id")}</span>` : ""}</li>`;
      }
      h += `</ul><button class="peek" data-t="${t}">${I("table-2")}Preview rows</button></details>`;
    }
    db.close();
    $("#schemaBody").innerHTML = h;
    if ($("#schemaDs")) $("#schemaDs").querySelectorAll("button").forEach((b) => (b.onclick = () => renderSchema(b.dataset.ds)));
    $("#schemaBody").querySelectorAll(".peek").forEach((b) => (b.onclick = () => {
      state.sandboxDs = ds; save();
      renderSandbox.pending = `SELECT *\nFROM ${b.dataset.t}\nLIMIT 20;`;
      toggleSchema(false);
      if (location.hash === "#/sandbox") renderSandbox(); else location.hash = "#/sandbox";
    }));
  }
  function toggleSchema(show) {
    const open = show ?? $("#schema").classList.contains("hidden");
    if (open && $("#schema").classList.contains("hidden")) renderSchema(activeDs);
    $("#schema").classList.toggle("hidden", !open);
    $("#scrim").classList.toggle("hidden", !open);
    $("#schemaBtn").classList.toggle("active", open);
  }

  // ------------------------------------- achievements, daily challenge, speed runs, journal
  const R = Game.RULES;
  let clock = null; // interval that updates the speed-run timer
  const today = () => dayStr(new Date());

  // -- mistake journal: every error and wrong answer, by kind
  function logMistake(id, { key, detail }) {
    const j = state.mistakes;
    j.counts[key] = (j.counts[key] || 0) + 1;
    j.recent.unshift({ id, key, detail: detail || "", at: Date.now() });
    j.recent.length = Math.min(j.recent.length, 100);
    save();
  }
  const mistakeTotal = () => Object.values(state.mistakes.counts).reduce((s, n) => s + n, 0);

  // Remember which SQL features your accepted answers used (for achievements).
  function noteFeatures(sql) {
    try { for (const f of Game.features(sql)) state.used[f] = (state.used[f] || 0) + 1; save(); }
    catch (_) { /* scanning must never get in the way of a solve */ }
  }

  // -- achievements
  function achCtx() {
    const ids = Object.keys(state.solved).filter((id) => byId[id]);
    const dd = dailyDays();
    return {
      solved: ids.length,
      clean: ids.filter((id) => state.solved[id].xp >= XP[byId[id].difficulty]).length,
      firstTry: state.stats.firstTry,
      used: state.used,
      joinTypes: Object.keys(state.used).filter((k) => k.startsWith("join:")).length,
      streakBest: Game.longestRun(new Set(state.days)),
      worldsDone: WORLDS.filter((w) => w.challenges.length && solvedIn(w) === w.challenges.length).length,
      worldCount: WORLDS.filter((w) => w.challenges.length).length,
      bossesDone: ids.filter((id) => byId[id].difficulty === 4).length,
      reviews: state.stats.reviews,
      dailyDone: dd.size,
      dailyBest: Game.longestRun(dd),
      speedRuns: state.stats.speedRuns,
      bestSpeed: state.speed.best,
      mistakes: mistakeTotal(),
      interviews: state.stats.interviews || 0,
      bestInterview: state.interview.best || 0,
      plansSolved: ids.filter((id) => byId[id].plan).length,
    };
  }
  // delay: ms before the first toast; null = unlock quietly (used on page load for old progress)
  function checkAchievements(delay) {
    const ctx = achCtx(), fresh = [];
    for (const a of Game.ACHIEVEMENTS) if (!state.ach[a.id] && Game.achievementDone(a, ctx)) { state.ach[a.id] = Date.now(); fresh.push(a); }
    if (!fresh.length) return;
    save();
    if (delay != null) fresh.forEach((a, k) => setTimeout(() => { sfx("win"); toast(`Achievement unlocked: <b>${esc(a.title)}</b>`, a.icon, 3200); }, delay + k * 3400));
  }

  // -- daily challenge: one per day, picked once from the worlds you have unlocked
  function dailyToday() {
    const t = today();
    if (!byId[state.daily.pick[t]]) {
      state.daily.pick[t] = Game.dailyPick(t, allChallenges.filter((c) => isUnlocked(c.world) && c.difficulty <= 3));
      save();
    }
    return byId[state.daily.pick[t]];
  }
  const dailyDays = () => new Set(Object.keys(state.daily.done));
  const dailyStreak = () => Game.streakOf(dailyDays(), today());
  function completeDaily(helped) {
    const t = today();
    if (state.daily.done[t]) return null;
    const xp = helped ? 0 : R.dailyBonus;
    state.daily.done[t] = { id: dailyToday().id, at: Date.now(), xp };
    save();
    renderStats();
    return { xp, streak: dailyStreak() };
  }

  // -- speed run: 5 random challenges, one clock. Hints and skips add time.
  const speedRun = () => state.speed.run;
  const speedElapsed = (r) => r.spent + r.penalty + (r.stepStart ? Date.now() - r.stepStart : 0);
  function startSpeed() {
    const pool = allChallenges.filter((c) => isUnlocked(c.world) && c.difficulty < 4);
    const ids = Game.shuffle(pool, Math.random).slice(0, R.speedCount).map((c) => c.id);
    state.speed.run = { ids, i: 0, spent: 0, penalty: 0, stepStart: null, stepHints: 0, results: [], startedAt: Date.now() };
    save();
    go("#/speed");
  }
  function speedStepDone(status) {
    const r = state.speed.run;
    const ms = r.stepStart ? Date.now() - r.stepStart : 0;
    r.spent += ms;
    if (status === "skipped") r.penalty += R.skipPenalty;
    r.results[r.i] = { id: r.ids[r.i], ms, status, hints: r.stepHints };
    r.stepStart = null;
    r.stepHints = 0;
    save();
    return ms;
  }
  function speedNext() {
    const r = state.speed.run;
    r.i++;
    if (r.i < r.ids.length) { save(); return route(); }
    finishSpeed();
  }
  function finishSpeed() {
    const r = state.speed.run, total = r.spent + r.penalty;
    const solved = r.results.filter((x) => x.status === "solved").length;
    const skipped = r.results.length - solved;
    const sum = { at: Date.now(), total, solved, skipped, hints: r.results.reduce((s, x) => s + x.hints, 0), results: r.results, prevBest: state.speed.best };
    sum.newBest = skipped === 0 && (state.speed.best == null || total < state.speed.best);
    if (sum.newBest) state.speed.best = total;
    state.speed.log.unshift({ at: sum.at, total, solved, skipped });
    state.speed.log.length = Math.min(state.speed.log.length, 8);
    state.stats.speedRuns++;
    state.speed.last = sum;
    state.speed.run = null;
    save();
    checkAchievements(1200);
    go("#/speed/result");
  }

  // -- mock interview: 3 Hard or Boss challenges, one 45 minute clock, no hints, scored at the end
  const IV = { count: 3, minutes: 45, points: { 3: 30, 4: 40 } };
  const ivPool = () => allChallenges.filter((c) => isUnlocked(c.world) && c.difficulty >= 3);
  function startInterview() {
    const pool = Game.shuffle(ivPool(), Math.random);
    if (pool.length < IV.count) return toast("Unlock a few more worlds first: an interview needs 3 Hard or Boss challenges.", "lock");
    const ids = [], worlds = new Set();
    for (const c of pool) if (ids.length < IV.count && !worlds.has(c.world.id)) { ids.push(c.id); worlds.add(c.world.id); } // different worlds first
    for (const c of pool) if (ids.length < IV.count && !ids.includes(c.id)) ids.push(c.id);
    const now = Date.now();
    state.interview.run = { ids, i: 0, startedAt: now, deadline: now + IV.minutes * 60000, results: {}, drafts: {} };
    save();
    go("#/interview");
  }
  function ivRecord(id, ok) {
    const run = state.interview.run, r = run.results[id] || (run.results[id] = { solved: false, wrong: 0, at: null });
    if (ok && !r.solved) { r.solved = true; r.at = Date.now() - run.startedAt; }
    else if (!ok && !r.solved) r.wrong++;
    save();
  }
  function finishInterview(reason) {
    const run = state.interview.run;
    const items = run.ids.map((id) => {
      const r = run.results[id] || { solved: false, wrong: 0, at: null }, possible = IV.points[byId[id].difficulty];
      // each wrong try before the right answer costs 10% of the problem, down to half
      return { id, solved: r.solved, wrong: r.wrong, at: r.at, possible, earned: r.solved ? Math.round(possible * Math.max(0.5, 1 - 0.1 * r.wrong)) : 0 };
    });
    const score = Math.round((100 * items.reduce((s, x) => s + x.earned, 0)) / items.reduce((s, x) => s + x.possible, 0));
    state.interview.last = { at: Date.now(), score, verdict: Game.verdict(score), used: Math.min(Date.now(), run.deadline) - run.startedAt, timedOut: reason === "time", items };
    state.interview.best = Math.max(state.interview.best || 0, score);
    state.interview.log.unshift({ at: Date.now(), score });
    state.interview.log.length = Math.min(state.interview.log.length, 8);
    state.stats.interviews = (state.stats.interviews || 0) + 1;
    state.interview.run = null;
    save();
    sfx("win");
    checkAchievements(1200);
    go("#/interview/result");
  }

  // -- settings: sound, compact layout, PostgreSQL versions of solutions
  function applyDensity() {
    const d = state.settings.compact ? "compact" : "comfortable";
    document.documentElement.dataset.density = d;
    localStorage.setItem("queryquest.density", d);
  }
  let audioCtx = null;
  // Short synthesized tones (no sound files). Off unless the Sound setting is on.
  function sfx(kind) {
    if (!state.settings.sound) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const notes = { ok: [[660, 0], [880, 0.09]], bad: [[220, 0], [165, 0.1]], win: [[523, 0], [659, 0.1], [784, 0.2], [1046, 0.3]] }[kind];
      for (const [f, t] of notes) {
        const o = audioCtx.createOscillator(), g = audioCtx.createGain(), at = audioCtx.currentTime + t;
        o.type = kind === "bad" ? "triangle" : "sine";
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(0.06, at + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
        o.connect(g).connect(audioCtx.destination);
        o.start(at);
        o.stop(at + 0.18);
      }
    } catch (_) { /* sound is optional */ }
  }

  const pageHead = (eyebrow, title, text) => `<div class="hero"><div><div class="eyebrow">${eyebrow}</div><h1>${title}</h1><p>${text}</p></div></div>`;
  const chLink = (id) => `<a href="#/w/${byId[id].world.id}/c/${id}">${esc(byId[id].title)}</a>`;

  function renderArcade() {
    setActiveNav("arcade");
    const dc = dailyToday(), t = today(), done = state.daily.done[t], dd = dailyDays();
    let dots = "";
    for (let k = 13; k >= 0; k--) { const d = Game.addDays(t, -k); dots += `<span class="dot${dd.has(d) ? " on" : ""}${k === 0 ? " today" : ""}" title="${d}"></span>`; }
    const run = state.speed.run, best = state.speed.best, log = state.speed.log, ivRun = state.interview.run;
    view.innerHTML = pageHead("Arcade", "Daily challenge, speed runs &amp; mock interviews", "Short games on top of the course. Everything here uses challenges from the worlds you've unlocked.") + `<div class="arcade">
      <div class="card arcade-card">
        <div class="card-head"><div class="eyebrow">${I("calendar-days")}Daily challenge</div><span class="diff pill d${dc.difficulty}">${DIFF[dc.difficulty]}</span></div>
        <h2>${esc(dc.title)}</h2>
        <p class="muted">World ${dc.world.id}: ${esc(dc.world.title)}. One new challenge a day. Finish it for +${R.dailyBonus} bonus XP (none if you use a hint or the solution) and to extend your daily streak.</p>
        <div class="stat-row"><div><b>${dailyStreak()}</b><span>day streak</span></div><div><b>${Game.longestRun(dd)}</b><span>best streak</span></div><div><b>${dd.size}</b><span>finished</span></div></div>
        <div class="dots" aria-label="The last 14 days">${dots}</div>
        <div class="actions"><button class="primary" id="dailyGo">${I("play")}${done ? "Play it again" : "Play today's challenge"}</button>
          ${done ? `<span class="ok-note">${I("circle-check")}Done today${done.xp ? ` · +${done.xp} XP` : ""}</span>` : ""}</div>
      </div>
      <div class="card arcade-card">
        <div class="card-head"><div class="eyebrow">${I("timer")}Speed run</div>${best != null ? `<span class="pill-stat">Best ${Game.fmtTime(best)}</span>` : ""}</div>
        <h2>${R.speedCount} challenges, one clock</h2>
        <ul class="rules">
          <li>${R.speedCount} random challenges (Easy to Hard) from your unlocked worlds.</li>
          <li>A hint adds ${Game.fmtTime(R.hintPenalty)}. Skipping a challenge adds ${Game.fmtTime(R.skipPenalty)}.</li>
          <li>Solutions stay hidden until the run is over. Your best time counts only if you skip nothing.</li>
        </ul>
        ${log.length ? `<div class="runs">${log.slice(0, 4).map((x) => `<div><span>${ago(x.at)}</span><b>${Game.fmtTime(x.total)}</b><span>${x.solved}/${R.speedCount} solved</span></div>`).join("")}</div>` : ""}
        <div class="actions">${run
          ? `<button class="primary" id="speedGo">${I("timer")}Resume run (${run.i + 1}/${run.ids.length} · ${Game.fmtTime(speedElapsed(run))})</button><button class="ghost" id="speedQuit">${I("x")}Abandon</button>`
          : `<button class="primary" id="speedGo">${I("timer")}Start a speed run</button>`}</div>
      </div>
      <div class="card arcade-card">
        <div class="card-head"><div class="eyebrow">${I("briefcase")}Mock interview</div>${state.interview.best ? `<span class="pill-stat">Best ${state.interview.best}/100</span>` : ""}</div>
        <h2>${IV.count} hard problems, ${IV.minutes} minutes</h2>
        <ul class="rules">
          <li>${IV.count} random Hard or Boss challenges from your unlocked worlds, one problem from each world where possible.</li>
          <li>No hints, no solutions and no expected output. Switch between problems freely while the clock runs.</li>
          <li>Each problem is worth 30 (Hard) or 40 (Boss) points. A wrong try before the right answer costs 10% of that problem. You get a score out of 100 and a verdict.</li>
        </ul>
        ${state.interview.log.length ? `<div class="runs">${state.interview.log.slice(0, 4).map((x) => `<div><span>${ago(x.at)}</span><b>${x.score}/100</b><span>${esc(Game.verdict(x.score).label)}</span></div>`).join("")}</div>` : ""}
        <div class="actions">${ivRun
          ? `<button class="primary" id="ivGo">${I("briefcase")}Resume (${Game.fmtTime(Math.max(0, ivRun.deadline - Date.now()))} left)</button><button class="ghost" id="ivQuit">${I("x")}Abandon</button>`
          : ivPool().length >= IV.count ? `<button class="primary" id="ivGo">${I("briefcase")}Start a mock interview</button>` : `<button class="primary" id="ivGo" disabled>${I("lock")}Locked</button><span class="muted">Needs ${IV.count} Hard or Boss challenges in unlocked worlds.</span>`}</div>
      </div>
    </div>`;
    $("#dailyGo").onclick = () => (location.hash = "#/daily");
    $("#speedGo").onclick = () => (run ? go("#/speed") : startSpeed());
    $("#ivGo").onclick = () => (ivRun ? go("#/interview") : startInterview());
    if (ivRun) $("#ivQuit").onclick = async () => { if (await askConfirm({ title: "Abandon this mock interview?", text: "It won't be scored.", ok: "Abandon", cancel: "Keep it", danger: true })) { state.interview.run = null; save(); renderArcade(); } };
    if (run) $("#speedQuit").onclick = async () => { if (await askConfirm({ title: "Abandon this speed run?", text: "Your time so far is lost.", ok: "Abandon", cancel: "Keep it", danger: true })) { state.speed.run = null; save(); renderArcade(); } };
  }

  function renderSpeedResult() {
    setActiveNav("arcade");
    const s = state.speed.last;
    if (!s) return renderArcade();
    const pen = (x) => x.hints * R.hintPenalty + (x.status === "skipped" ? R.skipPenalty : 0);
    view.innerHTML = pageHead("Speed run", "Finished", s.newBest ? "A new personal best." : s.skipped ? "Skips count against your time, and a run with a skip can't set a best time." : "Nicely done.") + `<div class="card">
      <div class="stat-row big"><div><b>${Game.fmtTime(s.total)}</b><span>total time</span></div><div><b>${s.solved}/${s.results.length}</b><span>solved</span></div>
        <div><b>${s.skipped}</b><span>skipped</span></div><div><b>${s.hints}</b><span>hints</span></div>
        <div><b>${state.speed.best != null ? Game.fmtTime(state.speed.best) : "-"}</b><span>best time${s.newBest ? " (new!)" : ""}</span></div></div>
      <div class="table-wrap"><table class="result plain"><thead><tr><th>#</th><th>Challenge</th><th>Result</th><th>Time</th><th>Penalty</th></tr></thead><tbody>
        ${s.results.map((x, i) => `<tr><td>${i + 1}</td><td>${chLink(x.id)}</td><td>${x.status === "solved" ? `<span class="hs ok">${I("circle-check")}</span> solved` : `<span class="hs error">${I("arrow-right")}</span> skipped`}</td><td>${Game.fmtTime(x.ms)}</td><td>${pen(x) ? "+" + Game.fmtTime(pen(x)) : ""}</td></tr>`).join("")}
      </tbody></table></div>
      <p class="muted">Open a challenge above to read its solutions.</p>
      <div class="actions"><button class="primary" id="againBtn">${I("rotate-ccw")}Run again</button><button id="arcadeBtn">${I("timer")}Back to Arcade</button></div></div>`;
    $("#againBtn").onclick = startSpeed;
    $("#arcadeBtn").onclick = () => (location.hash = "#/arcade");
  }

  function renderInterviewResult() {
    setActiveNav("arcade");
    const s = state.interview.last;
    if (!s) return renderArcade();
    const level = (id) => DIFF[byId[id].difficulty];
    view.innerHTML = pageHead("Mock interview", esc(s.verdict.label), esc(s.verdict.text)) + `<div class="card">
      <div class="stat-row big"><div><b>${s.score}</b><span>score out of 100</span></div><div><b>${s.items.filter((x) => x.solved).length}/${s.items.length}</b><span>solved</span></div>
        <div><b>${Game.fmtTime(s.used)}</b><span>time used${s.timedOut ? " (time ran out)" : ""}</span></div><div><b>${state.interview.best}</b><span>best score</span></div></div>
      <div class="table-wrap"><table class="result plain"><thead><tr><th>#</th><th>Problem</th><th>Level</th><th>Result</th><th>Wrong tries</th><th>Points</th></tr></thead><tbody>
        ${s.items.map((x, i) => `<tr><td>${i + 1}</td><td>${chLink(x.id)}</td><td>${level(x.id)}</td><td>${x.solved ? `<span class="hs ok">${I("circle-check")}</span> solved at ${Game.fmtTime(x.at)}` : `<span class="hs wrong">${I("circle-x")}</span> not solved`}</td><td>${x.wrong}</td><td>${x.earned}/${x.possible}</td></tr>`).join("")}
      </tbody></table></div>
      <p class="muted">Open a problem to read its solutions.</p>
      <div class="actions"><button class="primary" id="againBtn">${I("rotate-ccw")}Try another interview</button><button id="arcadeBtn">${I("timer")}Back to Arcade</button></div></div>`;
    $("#againBtn").onclick = startInterview;
    $("#arcadeBtn").onclick = () => (location.hash = "#/arcade");
  }

  function renderProgress() {
    setActiveNav("progress");
    const ctx = achCtx(), A = Game.ACHIEVEMENTS, got = A.filter((a) => state.ach[a.id]).length;
    let h = pageHead("Progress", "Achievements &amp; mistake journal", `${got} of ${A.length} achievements unlocked. The journal below learns from your errors.`);
    h += `<h2 class="section-title">${I("trophy")}Achievements</h2><div class="ach-grid">`;
    for (const a of A) {
      const on = state.ach[a.id], val = Math.min(a.goal, Math.max(0, a.get(ctx)));
      h += `<div class="ach${on ? " on" : ""}"><span class="tile">${I(on ? a.icon : "lock", "lg")}</span><div><b>${esc(a.title)}</b><p>${esc(a.desc)}</p>
        ${on ? `<span class="when">Unlocked ${ago(on)}</span>` : a.goal > 1 ? `<div class="progress"><div style="width:${(val / a.goal) * 100}%"></div></div><span class="when">${val} / ${a.goal}</span>` : ""}</div></div>`;
    }
    h += `</div><h2 class="section-title">${I("book-open")}Mistake journal</h2>`;
    const j = state.mistakes, total = mistakeTotal();
    if (!total) h += `<div class="card"><p class="muted" style="margin:0">Nothing here yet. Whenever a query errors or gives the wrong result in a challenge, it's logged here by kind, with the ones you make most often first and a tip for each.</p></div>`;
    else {
      const keys = Game.MISTAKE_ORDER.filter((k) => j.counts[k]).sort((a, b) => j.counts[b] - j.counts[a]);
      const max = j.counts[keys[0]];
      h += `<div class="card journal"><div class="journal-top"><span><b>${total}</b> mistake${total === 1 ? "" : "s"} logged</span><button class="ghost" id="clearJournal">${I("trash-2")}Clear journal</button></div>`;
      for (const k of keys) {
        const info = Game.MISTAKES[k], recent = j.recent.filter((x) => x.key === k);
        const details = {};
        recent.forEach((x) => { if (x.detail) details[x.detail] = (details[x.detail] || 0) + 1; });
        const often = Object.entries(details).sort((a, b) => b[1] - a[1]).slice(0, 3);
        const seen = [...new Set(recent.map((x) => x.id))].filter((id) => byId[id]).slice(0, 3);
        h += `<div class="mrow"><div class="mhead">${I(info.icon)}<b>${esc(info.title)}</b><span class="mcount">${j.counts[k]}</span></div>
          <div class="mbar"><div style="width:${(j.counts[k] / max) * 100}%"></div></div><p class="mtip">${esc(info.tip)}</p>
          ${often.length ? `<div class="mmeta">Often: ${often.map(([d, n]) => `<code>${esc(d.length > 40 ? d.slice(0, 40) + "…" : d)}</code>${n > 1 ? ` ×${n}` : ""}`).join(" ")}</div>` : ""}
          ${seen.length ? `<div class="mmeta">Seen in: ${seen.map(chLink).join(", ")}</div>` : ""}</div>`;
      }
      h += `<h3 class="recent-title">Latest</h3>` + j.recent.slice(0, 8).filter((x) => byId[x.id]).map((x) =>
        `<div class="recent"><span class="hs ${["syntax", "incomplete", "no-column", "no-table", "no-function", "ambiguous", "misuse", "constraint", "other"].includes(x.key) ? "error" : "wrong"}">${I(Game.MISTAKES[x.key].icon)}</span><span>${chLink(x.id)}</span><span class="muted">${esc(Game.MISTAKES[x.key].title)}${x.detail ? `: <code>${esc(x.detail.length > 30 ? x.detail.slice(0, 30) + "…" : x.detail)}</code>` : ""}</span><span class="when">${since(x.at)}</span></div>`).join("") + `</div>`;
    }
    view.innerHTML = h;
    if (total) $("#clearJournal").onclick = async () => { if (await askConfirm({ title: "Clear the mistake journal?", text: "The counts and the latest mistakes are erased. Achievements stay unlocked.", ok: "Clear journal", cancel: "Keep it", danger: true })) { state.mistakes = { counts: {}, recent: [] }; save(); renderProgress(); } };
  }

  // ----------------------------------------------------------------- router
  function route() {
    const h = location.hash || "#/map";
    let m;
    window.scrollTo(0, 0);
    clearInterval(clock);
    if (h === "#/sandbox") return renderSandbox();
    if (h === "#/arcade") return renderArcade();
    if (h === "#/progress") return renderProgress();
    if (h === "#/daily") { const c = dailyToday(); return renderChallenge(c.world, c, "daily"); }
    if (h === "#/speed") {
      const r = speedRun();
      if (!r) return renderArcade();
      const c = byId[r.ids[r.i]];
      return renderChallenge(c.world, c, "speed");
    }
    if (h === "#/speed/result") return renderSpeedResult();
    if (h === "#/interview") {
      const r = state.interview.run;
      if (!r) return renderArcade();
      if (Date.now() >= r.deadline) return finishInterview("time");
      const c = byId[r.ids[r.i]];
      return renderChallenge(c.world, c, "interview");
    }
    if (h === "#/interview/result") return renderInterviewResult();
    if ((m = h.match(/^#\/w\/(\d+)(?:\/(lesson|c\/([^/]+)(\/review)?))?$/))) {
      const w = WORLDS.find((x) => x.id == m[1]);
      if (w && isUnlocked(w)) {
        if (m[3] && byId[m[3]]) return renderChallenge(w, byId[m[3]], m[4] ? "review" : null);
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
  applyDensity();
  renderSchema();
  checkAchievements(null); // progress from before achievements existed unlocks quietly
  renderStats();
  route();
})();
