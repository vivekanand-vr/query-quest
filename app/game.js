// Rules for the extra game modes: achievements, mistake journal, daily challenge and speed runs.
// Pure functions and data only (no DOM, no saved state), so tools/verify.js can test them.
(function (root) {
  const explain = () => (typeof module !== "undefined" && module.exports ? require("./explain.js") : root.Explain);

  // ------------------------------------------------------------------ dates
  const pad = (n) => String(n).padStart(2, "0");
  const dayStr = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const parseDay = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  function addDays(s, n) { const d = parseDay(s); d.setDate(d.getDate() + n); return dayStr(d); }
  // Days in a row ending today (or yesterday: today may not have been played yet). `days` is a Set of "YYYY-MM-DD".
  function streakOf(days, today) {
    let d = days.has(today) ? today : addDays(today, -1), n = 0;
    while (days.has(d)) { n++; d = addDays(d, -1); }
    return n;
  }
  function longestRun(days) {
    let best = 0, cur = 0, prev = null;
    for (const s of [...days].sort()) { cur = prev && addDays(prev, 1) === s ? cur + 1 : 1; best = Math.max(best, cur); prev = s; }
    return best;
  }

  // ---------------------------------------------------------- daily / speed
  function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  // The same date always picks the same challenge from the same pool.
  function dailyPick(date, pool) {
    const ids = pool.map((c) => c.id).sort();
    return ids[hash("queryquest:" + date) % ids.length];
  }
  function shuffle(arr, rnd) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function fmtTime(ms) { const s = Math.round(ms / 1000); return Math.floor(s / 60) + ":" + pad(s % 60); }
  const RULES = { speedCount: 5, hintPenalty: 30000, skipPenalty: 60000, dailyBonus: 10, speedDemon: 300000 };

  // ------------------------------------------------------- which SQL you used
  const JOIN_MODS = new Set(["LEFT", "RIGHT", "FULL", "CROSS", "NATURAL", "INNER", "OUTER"]);
  const DML = new Set(["INSERT", "UPDATE", "DELETE", "CREATE", "ALTER", "DROP"]);
  // → list of feature keys: join:inner|left|right|full|cross|natural, cte, recursive, window, subquery,
  //   group, having, case, setop, distinct, exists, dml
  function features(sql) {
    const E = explain();
    const toks = E.tokenize(E.stripComments(sql));
    const out = new Set();
    toks.forEach((t, k) => {
      if (t.t !== "word") return;
      const prev = toks[k - 1], next = toks[k + 1];
      switch (t.u) {
        case "JOIN": {
          const mods = [];
          for (let j = k - 1; j >= 0 && toks[j].t === "word" && JOIN_MODS.has(toks[j].u); j--) mods.push(toks[j].u);
          const type = ["LEFT", "RIGHT", "FULL", "CROSS"].find((x) => mods.includes(x)) || (mods.includes("NATURAL") ? "NATURAL" : "INNER");
          out.add("join:" + type.toLowerCase());
          break;
        }
        case "WITH": if (!prev || prev.v === ";") out.add("cte"); break;
        case "RECURSIVE": out.add("recursive"); out.add("cte"); break;
        case "OVER": if (next && (next.v === "(" || next.t === "word")) out.add("window"); break;
        case "SELECT": {
          // a SELECT inside brackets, unless the brackets are a CTE body ("name AS (SELECT ...")
          const open = prev && prev.v === "(", before = toks[k - 2];
          if (t.d > 0 && open && !(before && before.u === "AS")) out.add("subquery");
          break;
        }
        case "GROUP": if (next && next.u === "BY") out.add("group"); break;
        case "HAVING": out.add("having"); break;
        case "CASE": out.add("case"); break;
        case "UNION": case "INTERSECT": case "EXCEPT": out.add("setop"); break;
        case "DISTINCT": out.add("distinct"); break;
        case "EXISTS": out.add("exists"); break;
        default: if (DML.has(t.u) && t.d === 0 && (!prev || prev.v === ";")) out.add("dml");
      }
    });
    return [...out];
  }

  // ---------------------------------------------------------- mistake journal
  // Every way a challenge attempt can go wrong, with a short way out.
  const MISTAKES = {
    syntax: { icon: "triangle-alert", title: "Syntax errors", tip: "SQLite stopped at a word it didn't expect. Look just before it: a missing comma, a misspelt keyword, or clauses in the wrong order (SELECT, FROM, WHERE, GROUP BY, HAVING, ORDER BY, LIMIT)." },
    incomplete: { icon: "triangle-alert", title: "Unfinished queries", tip: "The query ends too early. Check for an unclosed bracket or quote, or a clause with nothing after it (WHERE, ON, ORDER BY…)." },
    "no-column": { icon: "search", title: "Unknown columns", tip: "That column doesn't exist where you used it. Open Schema to check the exact spelling, and after a JOIN put the table alias in front (c.name)." },
    "no-table": { icon: "database", title: "Unknown tables", tip: "Check the table name in Schema. Table names are plural here (customers, orders, products)." },
    "no-function": { icon: "wrench", title: "Unknown functions", tip: "SQLite names some functions differently from other databases (SUBSTR, IFNULL, strftime, group_concat). The Functions world lists them." },
    ambiguous: { icon: "link", title: "Ambiguous columns", tip: "Two joined tables have a column with this name. Say which one you mean: orders.customer_id or o.customer_id." },
    misuse: { icon: "chart-column", title: "Aggregates in the wrong place", tip: "An aggregate (COUNT, SUM, AVG…) can't go in WHERE. Filter rows with WHERE, and filter groups with HAVING." },
    constraint: { icon: "key-round", title: "Constraint errors", tip: "The change broke a rule of the table: a missing NOT NULL value, a duplicate key or a missing column. Compare with the table's definition in Schema." },
    other: { icon: "triangle-alert", title: "Other SQL errors", tip: "Read the message: it names the problem. Try the query in the Sandbox, one clause at a time." },
    plan: { icon: "gauge", title: "Query plan not improved", tip: "Look at the columns the query filters and sorts on. An index only helps when its first column is one the WHERE clause compares directly, and wrapping a column in a function (lower(), strftime()) hides it from a plain index." },
    "no-result": { icon: "circle-x", title: "No result table", tip: "The query didn't return rows. Challenges need a SELECT (or, for data changes, a statement the check query can read afterwards)." },
    columns: { icon: "circle-x", title: "Wrong columns", tip: "Compare the columns the prompt names with your SELECT list: how many, and in what order. Column names don't matter, order does." },
    rows: { icon: "circle-x", title: "Wrong number of rows", tip: "Too many rows often means a JOIN repeats rows or a filter is missing (try DISTINCT or GROUP BY); too few means a filter or INNER JOIN is dropping rows, or NULLs are in the way." },
    order: { icon: "list-ordered", title: "Right rows, wrong order", tip: "Check ORDER BY: the direction (ASC / DESC) and the tie-breaker columns the prompt asks for." },
    values: { icon: "circle-x", title: "Right shape, wrong values", tip: "Look at rounding, integer division, NULL handling, and whether you aggregate over the right rows (WHERE before the groups, HAVING after)." },
  };
  const MISTAKE_ORDER = Object.keys(MISTAKES);
  // SQLite error message → { key, detail }
  function classify(msg) {
    let m;
    msg = String(msg);
    if ((m = msg.match(/^near "([^"]+)": syntax error/))) return { key: "syntax", detail: m[1] };
    if (/^(unrecognized token|unterminated|You have more than one statement)/i.test(msg)) return { key: "syntax", detail: msg.replace(/^unrecognized token: /, "") };
    if (/^incomplete input/.test(msg)) return { key: "incomplete" };
    if ((m = msg.match(/^no such column: (.+)$/))) return { key: "no-column", detail: m[1] };
    if ((m = msg.match(/^no such table: (.+)$/))) return { key: "no-table", detail: m[1] };
    if ((m = msg.match(/^no such function: (.+)$/))) return { key: "no-function", detail: m[1] };
    if ((m = msg.match(/^ambiguous column name: (.+)$/))) return { key: "ambiguous", detail: m[1] };
    if (/^misuse of (aggregate|window)/.test(msg)) return { key: "misuse" };
    if (/constraint failed|has no column named|already exists|datatype mismatch/i.test(msg)) return { key: "constraint" };
    return { key: "other", detail: msg };
  }

  // Mock interview verdicts
  function verdict(score) {
    return score >= 85 ? { label: "Strong hire", text: "That would turn heads in a real interview." }
      : score >= 65 ? { label: "Hire", text: "A solid result. Review the one you missed and you're ready." }
      : score >= 40 ? { label: "Borderline", text: "Close. Practise the topics of the problems you missed, then try again." }
      : { label: "Not yet", text: "Interviews are a skill. Read the solutions, practise those worlds, and go again." };
  }

  // ------------------------------------------------------------ achievements
  // ctx (built by the app): solved, clean (no hint or solution), firstTry, used (feature → count),
  // joinTypes, streakBest, worldsDone, worldCount, bossesDone, reviews, dailyDone, dailyBest,
  // speedRuns, bestSpeed (ms of the best run without skips, or null), mistakes, interviews, bestInterview, plansSolved
  const ACHIEVEMENTS = [
    { id: "first-query", icon: "sparkles", title: "First Query", desc: "Solve your first challenge.", goal: 1, get: (c) => c.solved },
    { id: "solved-25", icon: "check", title: "Getting Warm", desc: "Solve 25 challenges.", goal: 25, get: (c) => c.solved },
    { id: "solved-100", icon: "circle-check", title: "Centurion", desc: "Solve 100 challenges.", goal: 100, get: (c) => c.solved },
    { id: "clean-10", icon: "lightbulb", title: "Clean Ten", desc: "Solve 10 challenges without a hint or the solution.", goal: 10, get: (c) => c.clean },
    { id: "clean-50", icon: "crown", title: "No Training Wheels", desc: "Solve 50 challenges without a hint or the solution.", goal: 50, get: (c) => c.clean },
    { id: "first-try-10", icon: "flag", title: "Straight Shooter", desc: "Get 10 challenges right on the very first run.", goal: 10, get: (c) => c.firstTry },
    { id: "join-trio", icon: "link-2", title: "Join Trio", desc: "Use 3 different kinds of JOIN in correct answers (INNER, LEFT, RIGHT, FULL, CROSS).", goal: 3, get: (c) => c.joinTypes },
    { id: "join-all", icon: "combine", title: "Join Collector", desc: "Use INNER, LEFT, RIGHT, FULL and CROSS JOIN in correct answers.", goal: 5, get: (c) => c.joinTypes },
    { id: "first-cte", icon: "layers", title: "CTE Initiate", desc: "Write your first WITH query that is accepted.", goal: 1, get: (c) => c.used.cte || 0 },
    { id: "first-recursive", icon: "network", title: "Down the Rabbit Hole", desc: "Write your first recursive CTE that is accepted.", goal: 1, get: (c) => c.used.recursive || 0 },
    { id: "first-window", icon: "panel-left-open", title: "Window Shopper", desc: "Use a window function (OVER) in a correct answer.", goal: 1, get: (c) => c.used.window || 0 },
    { id: "first-subquery", icon: "database", title: "Query Inception", desc: "Put a subquery inside a correct answer.", goal: 1, get: (c) => c.used.subquery || 0 },
    { id: "first-dml", icon: "hammer", title: "Data Mutator", desc: "Change data (INSERT, UPDATE, DELETE or CREATE) in a correct answer.", goal: 1, get: (c) => c.used.dml || 0 },
    { id: "streak-7", icon: "flame", title: "Week on Fire", desc: "Solve something 7 days in a row.", goal: 7, get: (c) => c.streakBest },
    { id: "streak-30", icon: "flame", title: "Habit Formed", desc: "Solve something 30 days in a row.", goal: 30, get: (c) => c.streakBest },
    { id: "world-1", icon: "map", title: "World Complete", desc: "Solve every challenge in a world.", goal: 1, get: (c) => c.worldsDone },
    { id: "world-all", icon: "trophy", title: "Cartographer", desc: "Solve every challenge in every world.", goal: 1, get: (c) => (c.worldsDone >= c.worldCount ? 1 : 0) },
    { id: "boss-1", icon: "swords", title: "Boss Slayer", desc: "Solve a Boss challenge.", goal: 1, get: (c) => c.bossesDone },
    { id: "review-10", icon: "rotate-ccw", title: "Good Memory", desc: "Remember 10 challenges in Practice reviews.", goal: 10, get: (c) => c.reviews },
    { id: "daily-1", icon: "calendar-days", title: "Daily Driver", desc: "Finish a daily challenge.", goal: 1, get: (c) => c.dailyDone },
    { id: "daily-7", icon: "calendar-days", title: "Daily Habit", desc: "Finish the daily challenge 7 days in a row.", goal: 7, get: (c) => c.dailyBest },
    { id: "speed-1", icon: "timer", title: "Quick Draw", desc: "Finish a speed run.", goal: 1, get: (c) => c.speedRuns },
    { id: "speed-demon", icon: "timer", title: "Speed Demon", desc: "Finish a speed run in under 5:00 without skipping.", goal: 1, get: (c) => (c.bestSpeed != null && c.bestSpeed <= RULES.speedDemon ? 1 : 0) },
    { id: "index-5", icon: "gauge", title: "Index Whisperer", desc: "Solve 5 query-plan challenges: make slow queries use an index.", goal: 5, get: (c) => c.plansSolved },
    { id: "interview-1", icon: "briefcase", title: "Interview Ready", desc: "Finish a mock interview.", goal: 1, get: (c) => c.interviews },
    { id: "interview-hire", icon: "briefcase", title: "You're Hired", desc: "Score 65 or more in a mock interview.", goal: 65, get: (c) => c.bestInterview },
    { id: "interview-perfect", icon: "trophy", title: "Flawless Interview", desc: "Score 100 in a mock interview.", goal: 100, get: (c) => c.bestInterview },
    { id: "mistakes-25", icon: "book-open", title: "Fail Forward", desc: "Make 25 mistakes. Every one is in your journal, and every one taught you something.", goal: 25, get: (c) => c.mistakes },
  ];
  const achievementDone = (a, ctx) => a.get(ctx) >= a.goal;

  const api = { dayStr, parseDay, addDays, streakOf, longestRun, dailyPick, shuffle, fmtTime, RULES, features, MISTAKES, MISTAKE_ORDER, classify, verdict, ACHIEVEMENTS, achievementDone };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Game = api;
})(this);
