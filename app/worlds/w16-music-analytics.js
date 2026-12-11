SQLG.world({
  id: 16,
  title: "StreamBeat: The Charts",
  icon: "flask-conical",
  dataset: "music",
  after: 15,
  tagline: "Subqueries, CTEs, a recursive genre tree and window functions: rankings, trends and retention.",
  keywords: ["subquery", "EXISTS", "CTE", "WITH RECURSIVE", "ROW_NUMBER", "RANK", "LAG", "running total", "OVER", "PARTITION BY", "cohort", "retention"],
  lesson: `
<p>Time for the analyst's toolbox on StreamBeat's data. Product managers ask questions like <i>"what is the top song in each genre?"</i>, <i>"are we growing month on month?"</i> and <i>"do new listeners stick around?"</i>.
Every one of them is a subquery, a CTE or a window function away.</p>

<h2>Subqueries and CTEs</h2>
<p>A subquery can supply one value to compare against. A <code>WITH</code> block (CTE) gives an intermediate result a name so the main query reads top to bottom:</p>
<pre class="sql">WITH plays_per_listener AS (
  SELECT listener_id, COUNT(*) AS plays
  FROM plays
  GROUP BY listener_id
)
SELECT COUNT(*) AS above_average_listeners
FROM plays_per_listener
WHERE plays &gt; (SELECT AVG(plays) FROM plays_per_listener);</pre>

<h2>Walking the genre tree</h2>
<p><code>genres</code> points to itself through <code>parent_genre_id</code> (NULL for top-level genres like Rock). A <b>recursive CTE</b> starts from the roots and keeps adding children until nothing new appears:</p>
<pre class="sql">WITH RECURSIVE tree(genre_id, name, depth) AS (
  SELECT genre_id, name, 0 FROM genres WHERE parent_genre_id IS NULL
  UNION ALL
  SELECT g.genre_id, g.name, tree.depth + 1
  FROM genres g
  JOIN tree ON g.parent_genre_id = tree.genre_id
)
SELECT name, depth FROM tree ORDER BY depth, name;</pre>
<p>Here the tree is only two levels deep, so a self-join would do as well. The recursive form keeps working if someone adds a third level.</p>

<h2>Window functions</h2>
<p>A window function calculates across related rows <b>without collapsing them</b>. <code>PARTITION BY</code> restarts the calculation per group; <code>ORDER BY</code> inside <code>OVER</code> defines the sequence:</p>
<pre class="sql">WITH track_plays AS (
  SELECT t.track_id, t.title, t.genre_id, COUNT(*) AS plays
  FROM plays p JOIN tracks t ON t.track_id = p.track_id
  GROUP BY t.track_id, t.title, t.genre_id
)
SELECT genre_id, title, plays,
       ROW_NUMBER() OVER (PARTITION BY genre_id ORDER BY plays DESC, track_id) AS pos
FROM track_plays
ORDER BY genre_id, pos
LIMIT 6;</pre>
<p>Always add a unique tie-breaker (<code>track_id</code> here) to the window's ORDER BY, or equal counts may be ranked in a different order on another run.</p>

<h2>Month over month</h2>
<p><code>LAG(x)</code> reads the previous row's value; <code>SUM(x) OVER (ORDER BY ...)</code> gives a running total:</p>
<pre class="sql">WITH monthly AS (
  SELECT strftime('%Y-%m', played_at) AS month, COUNT(*) AS plays
  FROM plays
  GROUP BY month
)
SELECT month, plays,
       plays - LAG(plays) OVER (ORDER BY month) AS change,
       SUM(plays) OVER (ORDER BY month)         AS running_total
FROM monthly
WHERE month &gt;= '2025-09';</pre>
<div class="warn"><b>Filter after the window.</b> The <code>WHERE month &gt;= ...</code> above runs <i>before</i> the window functions in this query, so the first row has no previous month and its change is NULL. When you need the real previous value, compute the window in a CTE and filter in the outer query.</div>
<p>The data has a story to find: a summer hit, a December spike, and a steady stream of new listeners. These challenges let you dig it out.</p>
`,
  challenges: [
    {
      id: "w16-01",
      title: "Albums with above-average length",
      difficulty: 2,
      prompt: `<p>Show the albums that have <b>more tracks than the average album</b> (average number of tracks per album, over all albums that have tracks). Columns: <b>album_id, title, tracks</b>.</p>`,
      hint: ["First, tracks per album. Then compare with the average of those numbers.", "A CTE avoids writing the grouped query twice."],
      solutions: [
        { sql: `WITH album_tracks AS (\n  SELECT album_id, COUNT(*) AS tracks\n  FROM tracks\n  GROUP BY album_id\n)\nSELECT a.album_id, a.title, x.tracks\nFROM album_tracks x\nJOIN albums a ON a.album_id = x.album_id\nWHERE x.tracks > (SELECT AVG(tracks) FROM album_tracks);` },
        { label: "HAVING with a subquery", sql: `SELECT a.album_id, a.title, COUNT(*) AS tracks\nFROM albums a\nJOIN tracks t ON t.album_id = a.album_id\nGROUP BY a.album_id, a.title\nHAVING COUNT(*) > (SELECT AVG(n)\n                   FROM (SELECT COUNT(*) AS n FROM tracks GROUP BY album_id));`, note: "A subquery inside a subquery: the average of the per-album counts." },
        { label: "window average", sql: `SELECT album_id, title, tracks\nFROM (SELECT a.album_id, a.title, COUNT(*) AS tracks,\n             AVG(COUNT(*)) OVER () AS avg_tracks\n      FROM albums a\n      JOIN tracks t ON t.album_id = a.album_id\n      GROUP BY a.album_id, a.title)\nWHERE tracks > avg_tracks;`, note: "A window over the grouped rows gives each row the overall average next to it." },
      ],
      traps: [{ sql: `SELECT a.album_id, a.title, COUNT(*) FROM albums a JOIN tracks t ON t.album_id = a.album_id GROUP BY a.album_id, a.title HAVING COUNT(*) > (SELECT AVG(duration_sec) FROM tracks);` }],
    },
    {
      id: "w16-02",
      title: "Listeners who tried explicit music",
      difficulty: 2,
      prompt: `<p>How many <b>different listeners</b> have played at least one <b>explicit</b> track? One column: <b>listeners</b>.</p>`,
      hint: "Each listener must be counted once, however many explicit plays they have: use EXISTS or IN, or COUNT(DISTINCT ...).",
      solutions: [
        { sql: `SELECT COUNT(*) AS listeners\nFROM listeners l\nWHERE EXISTS (\n  SELECT 1\n  FROM plays p\n  JOIN tracks t ON t.track_id = p.track_id\n  WHERE p.listener_id = l.listener_id AND t.explicit = 1\n);` },
        { label: "IN", sql: `SELECT COUNT(*) AS listeners\nFROM listeners\nWHERE listener_id IN (SELECT p.listener_id\n                      FROM plays p\n                      JOIN tracks t ON t.track_id = p.track_id\n                      WHERE t.explicit = 1);` },
        { label: "COUNT DISTINCT", sql: `SELECT COUNT(DISTINCT p.listener_id) AS listeners\nFROM plays p\nJOIN tracks t ON t.track_id = p.track_id\nWHERE t.explicit = 1;` },
      ],
      traps: [{ sql: `SELECT COUNT(p.listener_id) FROM plays p JOIN tracks t ON t.track_id = p.track_id WHERE t.explicit = 1;`, note: "That counts plays, so keen listeners are counted many times." }],
    },
    {
      id: "w16-03",
      title: "Above-average listeners",
      difficulty: 3,
      prompt: `<p>Among listeners who have played <b>at least once</b>, who has more plays than the <b>average listener</b> (average of the per-listener play counts)? Columns: <b>listener_id, plays</b>.</p>`,
      hint: ["Plays per listener first (GROUP BY), then compare with their average.", "Listeners with no plays do not appear in <code>plays</code>, so they stay out of the average by themselves."],
      solutions: [
        { sql: `WITH per_listener AS (\n  SELECT listener_id, COUNT(*) AS plays\n  FROM plays\n  GROUP BY listener_id\n)\nSELECT listener_id, plays\nFROM per_listener\nWHERE plays > (SELECT AVG(plays) FROM per_listener);` },
        { label: "window", sql: `SELECT listener_id, plays\nFROM (SELECT listener_id, COUNT(*) AS plays,\n             AVG(COUNT(*)) OVER () AS avg_plays\n      FROM plays\n      GROUP BY listener_id)\nWHERE plays > avg_plays;` },
        { label: "HAVING with nested subquery", sql: `SELECT listener_id, COUNT(*) AS plays\nFROM plays\nGROUP BY listener_id\nHAVING COUNT(*) > (SELECT AVG(n) FROM (SELECT COUNT(*) AS n FROM plays GROUP BY listener_id));` },
      ],
      traps: [{ sql: `SELECT p.listener_id, COUNT(*) FROM plays p GROUP BY p.listener_id HAVING COUNT(*) > (SELECT COUNT(*) * 1.0 / (SELECT COUNT(*) FROM listeners) FROM plays);`, note: "Dividing by all listeners (including those who never played) lowers the bar." }],
    },
    {
      id: "w16-04",
      title: "The genre tree",
      difficulty: 3,
      prompt: `<p>Show every genre with its full path. Columns: <b>genre_id</b> and <b>path</b>: for a top-level genre just its name (<code>Rock</code>), for a sub-genre the parent and the name joined with <code>' &gt; '</code> (<code>Rock &gt; Punk</code>). Use a recursive CTE if you like; a self-join also works for two levels.</p>`,
      hint: ["Anchor: top-level genres (<code>parent_genre_id IS NULL</code>), path = name.", "Recursive part: join genres to the CTE on <code>parent_genre_id</code> and append <code>' &gt; ' || g.name</code>."],
      solutions: [
        { sql: `WITH RECURSIVE tree(genre_id, path) AS (\n  SELECT genre_id, name FROM genres WHERE parent_genre_id IS NULL\n  UNION ALL\n  SELECT g.genre_id, tree.path || ' > ' || g.name\n  FROM genres g\n  JOIN tree ON g.parent_genre_id = tree.genre_id\n)\nSELECT genre_id, path FROM tree;`, note: "Works for any depth: each round adds the children of the rows found in the previous round." },
        { label: "self-join (two levels only)", sql: `SELECT c.genre_id,\n       CASE WHEN p.genre_id IS NULL THEN c.name ELSE p.name || ' > ' || c.name END AS path\nFROM genres c\nLEFT JOIN genres p ON p.genre_id = c.parent_genre_id;`, note: "Fine while the tree is exactly two levels deep. Add a third level and this needs another join; the recursive CTE doesn't." },
      ],
      traps: [{ sql: `SELECT c.genre_id, p.name || ' > ' || c.name FROM genres c JOIN genres p ON p.genre_id = c.parent_genre_id;`, note: "The inner join leaves out the top-level genres." }],
    },
    {
      id: "w16-05",
      title: "Plays by top-level genre",
      difficulty: 3,
      prompt: `<p>Roll sub-genres up into their parent. For each <b>top-level</b> genre show <b>genre</b> (its name) and <b>plays</b>, counting plays of tracks in that genre <b>or any of its sub-genres</b>. Only genres with at least one play. Most plays first; ties alphabetically. Order matters.</p>`,
      hint: ["A track's top-level genre is its genre's parent, or the genre itself when it has no parent: <code>COALESCE(parent_genre_id, genre_id)</code>.", "Or build the genre to root mapping with a recursive CTE."],
      ordered: true,
      solutions: [
        { sql: `SELECT top.name AS genre, COUNT(*) AS plays\nFROM plays p\nJOIN tracks t  ON t.track_id = p.track_id\nJOIN genres g  ON g.genre_id = t.genre_id\nJOIN genres top ON top.genre_id = COALESCE(g.parent_genre_id, g.genre_id)\nGROUP BY top.genre_id, top.name\nORDER BY plays DESC, top.name;` },
        { label: "recursive CTE to the root", sql: `WITH RECURSIVE up(genre_id, root_id) AS (\n  SELECT genre_id, genre_id FROM genres WHERE parent_genre_id IS NULL\n  UNION ALL\n  SELECT g.genre_id, up.root_id\n  FROM genres g\n  JOIN up ON g.parent_genre_id = up.genre_id\n)\nSELECT r.name AS genre, COUNT(*) AS plays\nFROM plays p\nJOIN tracks t ON t.track_id = p.track_id\nJOIN up       ON up.genre_id = t.genre_id\nJOIN genres r ON r.genre_id  = up.root_id\nGROUP BY r.genre_id, r.name\nORDER BY plays DESC, r.name;`, note: "Every genre is mapped to its root once; the final query then needs no knowledge of how deep the tree is." },
      ],
      traps: [{ sql: `SELECT g.name, COUNT(*) AS plays FROM plays p JOIN tracks t ON t.track_id = p.track_id JOIN genres g ON g.genre_id = t.genre_id GROUP BY g.genre_id, g.name ORDER BY plays DESC, g.name;`, note: "That reports sub-genres separately instead of rolling them up." }],
    },
    {
      id: "w16-06",
      title: "Top 2 tracks per genre",
      difficulty: 3,
      prompt: `<p>For every genre, find its <b>2 most-played tracks</b>. Columns: <b>genre</b> (genre name), <b>title</b>, <b>plays</b>, <b>pos</b> (1 or 2). Only tracks that have been played. If plays are tied, the lower <code>track_id</code> ranks higher. Sort by genre name, then pos. Order matters.</p>`,
      hint: ["Count plays per track in a CTE.", "<code>ROW_NUMBER() OVER (PARTITION BY genre_id ORDER BY plays DESC, track_id)</code>, then keep <code>pos &lt;= 2</code> in the outer query."],
      ordered: true,
      solutions: [
        { sql: `WITH track_plays AS (\n  SELECT t.track_id, t.title, t.genre_id, COUNT(*) AS plays\n  FROM plays p\n  JOIN tracks t ON t.track_id = p.track_id\n  GROUP BY t.track_id, t.title, t.genre_id\n),\nranked AS (\n  SELECT *, ROW_NUMBER() OVER (PARTITION BY genre_id ORDER BY plays DESC, track_id) AS pos\n  FROM track_plays\n)\nSELECT g.name AS genre, r.title, r.plays, r.pos\nFROM ranked r\nJOIN genres g ON g.genre_id = r.genre_id\nWHERE r.pos <= 2\nORDER BY g.name, r.pos;` },
        { label: "without windows", sql: `WITH track_plays AS (\n  SELECT t.track_id, t.title, t.genre_id, COUNT(*) AS plays\n  FROM plays p\n  JOIN tracks t ON t.track_id = p.track_id\n  GROUP BY t.track_id, t.title, t.genre_id\n)\nSELECT g.name, x.title, x.plays,\n       1 + (SELECT COUNT(*) FROM track_plays y\n            WHERE y.genre_id = x.genre_id\n              AND (y.plays > x.plays OR (y.plays = x.plays AND y.track_id < x.track_id))) AS pos\nFROM track_plays x\nJOIN genres g ON g.genre_id = x.genre_id\nWHERE (SELECT COUNT(*) FROM track_plays y\n       WHERE y.genre_id = x.genre_id\n         AND (y.plays > x.plays OR (y.plays = x.plays AND y.track_id < x.track_id))) < 2\nORDER BY g.name, pos;`, note: "Position = 1 + the number of tracks that beat me. It works everywhere but is much heavier to read." },
      ],
      traps: [{ sql: `WITH track_plays AS (SELECT t.track_id, t.title, t.genre_id, COUNT(*) AS plays FROM plays p JOIN tracks t ON t.track_id = p.track_id GROUP BY t.track_id, t.title, t.genre_id), ranked AS (SELECT *, ROW_NUMBER() OVER (ORDER BY plays DESC, track_id) AS pos FROM track_plays) SELECT g.name, r.title, r.plays, r.pos FROM ranked r JOIN genres g ON g.genre_id = r.genre_id WHERE r.pos <= 2 ORDER BY g.name, r.pos;`, note: "Without PARTITION BY this is the top 2 overall, not per genre." }],
    },
    {
      id: "w16-07",
      title: "Plays so far",
      difficulty: 3,
      prompt: `<p>For <b>every month</b> from 2023-01 to 2025-12 show <b>month</b> (<code>'YYYY-MM'</code>), <b>plays</b> in that month and <b>cumulative_plays</b> (all plays up to and including that month). Calendar order. Order matters.</p>`,
      hint: "Monthly counts in a CTE, then <code>SUM(plays) OVER (ORDER BY month)</code>.",
      ordered: true,
      solutions: [
        { sql: `WITH monthly AS (\n  SELECT strftime('%Y-%m', played_at) AS month, COUNT(*) AS plays\n  FROM plays\n  GROUP BY month\n)\nSELECT month, plays,\n       SUM(plays) OVER (ORDER BY month ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS cumulative_plays\nFROM monthly\nORDER BY month;` },
        { label: "without windows", sql: `WITH monthly AS (\n  SELECT strftime('%Y-%m', played_at) AS month, COUNT(*) AS plays\n  FROM plays\n  GROUP BY month\n)\nSELECT m.month, m.plays,\n       (SELECT SUM(m2.plays) FROM monthly m2 WHERE m2.month <= m.month) AS cumulative_plays\nFROM monthly m\nORDER BY m.month;`, note: "The correlated subquery re-adds all earlier months for every row: fine for 36 rows, slow for millions." },
      ],
    },
    {
      id: "w16-08",
      title: "Month over month",
      difficulty: 3,
      prompt: `<p>For each month of <b>2024 and 2025</b> show <b>month</b>, <b>plays</b> and <b>change</b>: plays minus the plays of the month before (for 2024-01 that is December 2023, which exists in the data). Calendar order. Order matters.</p>`,
      hint: ["<code>plays - LAG(plays) OVER (ORDER BY month)</code>", "Filter to 2024 and later in the <i>outer</i> query, otherwise January 2024 has no previous month."],
      ordered: true,
      solutions: [
        { sql: `WITH monthly AS (\n  SELECT strftime('%Y-%m', played_at) AS month, COUNT(*) AS plays\n  FROM plays\n  GROUP BY month\n),\nwith_change AS (\n  SELECT month, plays, plays - LAG(plays) OVER (ORDER BY month) AS change\n  FROM monthly\n)\nSELECT month, plays, change\nFROM with_change\nWHERE month >= '2024-01'\nORDER BY month;` },
        { label: "self-join on the previous month", sql: `WITH monthly AS (\n  SELECT strftime('%Y-%m', played_at) AS month, COUNT(*) AS plays\n  FROM plays\n  GROUP BY month\n)\nSELECT m.month, m.plays, m.plays - prev.plays AS change\nFROM monthly m\nJOIN monthly prev ON prev.month = strftime('%Y-%m', date(m.month || '-01', '-1 month'))\nWHERE m.month >= '2024-01'\nORDER BY m.month;`, note: "Works because every month has plays. LAG is simpler and keeps working if a month is missing (it then compares with the previous row that does exist)." },
      ],
      traps: [{ sql: `WITH monthly AS (SELECT strftime('%Y-%m', played_at) AS month, COUNT(*) AS plays FROM plays WHERE played_at >= '2024-01-01' GROUP BY month) SELECT month, plays, plays - LAG(plays) OVER (ORDER BY month) FROM monthly ORDER BY month;`, note: "Filtering first leaves January 2024 with no previous row, so its change is NULL." }],
    },
    {
      id: "w16-09",
      title: "Do the 2024 cohorts stick around?",
      difficulty: 4,
      prompt: `<p>Retention by signup month. For each month of <b>2024</b> show <b>cohort</b> (<code>'YYYY-MM'</code> of the signup date), <b>signups</b> (listeners who signed up that month) and <b>retained</b>: how many of them played something <b>at least 60 days after their signup date</b> (<code>played_at &gt;= date(signup_date, '+60 days')</code>). Sort by cohort. Order matters.</p>`,
      hint: ["Count every listener in the cohort for <code>signups</code>, but only those with a late-enough play for <code>retained</code>.", "<code>EXISTS</code> avoids double counting listeners with many late plays."],
      ordered: true,
      solutions: [
        { sql: `SELECT strftime('%Y-%m', l.signup_date) AS cohort,\n       COUNT(*) AS signups,\n       SUM(EXISTS (SELECT 1 FROM plays p\n                   WHERE p.listener_id = l.listener_id\n                     AND p.played_at >= date(l.signup_date, '+60 days'))) AS retained\nFROM listeners l\nWHERE l.signup_date >= '2024-01-01' AND l.signup_date < '2025-01-01'\nGROUP BY cohort\nORDER BY cohort;`, note: "EXISTS returns 1 or 0 per listener, so SUM adds up the listeners that qualify." },
        { label: "latest play per listener (CTE)", sql: `WITH last_play AS (\n  SELECT listener_id, MAX(played_at) AS last_played\n  FROM plays\n  GROUP BY listener_id\n)\nSELECT strftime('%Y-%m', l.signup_date) AS cohort,\n       COUNT(*) AS signups,\n       SUM(CASE WHEN lp.last_played >= date(l.signup_date, '+60 days') THEN 1 ELSE 0 END) AS retained\nFROM listeners l\nLEFT JOIN last_play lp ON lp.listener_id = l.listener_id\nWHERE l.signup_date >= '2024-01-01' AND l.signup_date < '2025-01-01'\nGROUP BY cohort\nORDER BY cohort;`, note: "If the latest play is 60+ days after signup, some play is. LEFT JOIN keeps listeners who never played in the signup count; the CASE gives NULL comparisons a 0." },
        { label: "JOIN + COUNT DISTINCT", sql: `SELECT strftime('%Y-%m', l.signup_date) AS cohort,\n       COUNT(DISTINCT l.listener_id) AS signups,\n       COUNT(DISTINCT CASE WHEN p.played_at >= date(l.signup_date, '+60 days') THEN l.listener_id END) AS retained\nFROM listeners l\nLEFT JOIN plays p ON p.listener_id = l.listener_id\nWHERE l.signup_date >= '2024-01-01' AND l.signup_date < '2025-01-01'\nGROUP BY cohort\nORDER BY cohort;`, note: "Joining plays multiplies listener rows, so both counts need DISTINCT." },
      ],
      traps: [
        { sql: `SELECT strftime('%Y-%m', l.signup_date) AS cohort, COUNT(*) AS signups, COUNT(*) AS retained FROM listeners l JOIN plays p ON p.listener_id = l.listener_id WHERE l.signup_date >= '2024-01-01' AND l.signup_date < '2025-01-01' AND p.played_at >= date(l.signup_date, '+60 days') GROUP BY cohort ORDER BY cohort;`, note: "Joining first and counting rows counts plays, and drops the cohort members who did not come back from the signup count." },
      ],
    },
    {
      id: "w16-10",
      title: "Artist of the year",
      difficulty: 4,
      prompt: `<p>Boss fight. For each <b>year</b> (2023, 2024, 2025) find the <b>most-played artist</b> (group by <code>artist_id</code>; ties: lower <code>artist_id</code> wins). Columns: <b>year</b> (text like <code>2024</code>), <b>artist</b> (name), <b>plays</b> (that artist's plays that year) and <b>pct_of_year</b> (their share of <b>all</b> plays that year, in percent, rounded to 2 decimals). Sort by year. Order matters.</p>`,
      hint: ["Count plays per (year, artist) in a CTE: plays, tracks, albums, artists.", "In the next step, <code>ROW_NUMBER() OVER (PARTITION BY year ORDER BY plays DESC, artist_id)</code> picks the winner, and <code>SUM(plays) OVER (PARTITION BY year)</code> gives the year's total.", "Keep rank 1 in the outer query."],
      ordered: true,
      solutions: [
        { sql: `WITH artist_year AS (\n  SELECT strftime('%Y', p.played_at) AS year, al.artist_id, COUNT(*) AS plays\n  FROM plays p\n  JOIN tracks t  ON t.track_id  = p.track_id\n  JOIN albums al ON al.album_id = t.album_id\n  GROUP BY year, al.artist_id\n),\nranked AS (\n  SELECT year, artist_id, plays,\n         ROW_NUMBER() OVER (PARTITION BY year ORDER BY plays DESC, artist_id) AS rn,\n         SUM(plays)   OVER (PARTITION BY year) AS year_total\n  FROM artist_year\n)\nSELECT r.year, ar.name AS artist, r.plays,\n       ROUND(100.0 * r.plays / r.year_total, 2) AS pct_of_year\nFROM ranked r\nJOIN artists ar ON ar.artist_id = r.artist_id\nWHERE r.rn = 1\nORDER BY r.year;`, note: "The window SUM sees all artist rows of the year before the filter on rn removes the others, so it equals the year's total plays." },
        { label: "without ROW_NUMBER", sql: `WITH artist_year AS (\n  SELECT strftime('%Y', p.played_at) AS year, al.artist_id, COUNT(*) AS plays\n  FROM plays p\n  JOIN tracks t  ON t.track_id  = p.track_id\n  JOIN albums al ON al.album_id = t.album_id\n  GROUP BY year, al.artist_id\n),\nyear_total AS (\n  SELECT year, SUM(plays) AS total, MAX(plays) AS best FROM artist_year GROUP BY year\n)\nSELECT a.year, ar.name, a.plays, ROUND(100.0 * a.plays / y.total, 2)\nFROM artist_year a\nJOIN year_total y ON y.year = a.year AND y.best = a.plays\nJOIN artists ar   ON ar.artist_id = a.artist_id\nWHERE a.artist_id = (SELECT MIN(b.artist_id) FROM artist_year b WHERE b.year = a.year AND b.plays = y.best)\nORDER BY a.year;`, note: "MAX finds the best play count per year; the MIN(artist_id) subquery resolves a tie." },
      ],
      traps: [{ sql: `WITH artist_year AS (SELECT strftime('%Y', p.played_at) AS year, al.artist_id, COUNT(*) AS plays FROM plays p JOIN tracks t ON t.track_id = p.track_id JOIN albums al ON al.album_id = t.album_id GROUP BY year, al.artist_id), ranked AS (SELECT year, artist_id, plays, ROW_NUMBER() OVER (PARTITION BY year ORDER BY plays DESC, artist_id) AS rn FROM artist_year) SELECT r.year, ar.name, r.plays, ROUND(100.0 * r.plays / SUM(r.plays) OVER (PARTITION BY r.year), 2) FROM ranked r JOIN artists ar ON ar.artist_id = r.artist_id WHERE r.rn = 1 ORDER BY r.year;`, note: "The window SUM runs after the WHERE, so it only sees the winner and every share becomes 100." }],
    },
  ],
});
