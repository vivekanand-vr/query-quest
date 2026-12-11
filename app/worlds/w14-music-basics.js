SQLG.world({
  id: 14,
  title: "StreamBeat: First Listen",
  icon: "play",
  dataset: "music",
  after: 5,
  tagline: "A brand-new database: a music-streaming service. Same SQL skills, data you haven't memorised.",
  keywords: ["SELECT", "WHERE", "ORDER BY", "LIMIT", "LIKE", "IS NULL", "COUNT", "AVG", "GROUP BY", "HAVING", "strftime"],
  lesson: `
<p>Welcome to <b>StreamBeat</b>, a music-streaming service. You already know SQL from ShopVerse, so this world is about <b>transfer</b>: new tables, new column names, new traps.
Reading an unfamiliar schema quickly is a real job skill. Open the schema panel and look around before you start.</p>

<h2>Meet the data</h2>
<table>
<tr><th>Table</th><th>What a row is</th><th>Good to know</th></tr>
<tr><td><code>artists</code></td><td>a musician or band</td><td>6 artists have no albums; a few names exist twice in different capitalisation</td></tr>
<tr><td><code>albums</code></td><td>an album or single</td><td><code>label</code> is NULL for self-released records</td></tr>
<tr><td><code>tracks</code></td><td>one song</td><td><code>duration_sec</code> is in seconds; <code>explicit</code> is 0 or 1</td></tr>
<tr><td><code>listeners</code></td><td>an account</td><td><code>plan</code> is free, premium or family; <code>birth_year</code> may be NULL</td></tr>
<tr><td><code>plays</code></td><td>one listen</td><td><code>seconds_played</code> may be NULL; <code>skipped</code> is 0 or 1</td></tr>
</table>
<p>There are also <code>genres</code>, <code>playlists</code>, <code>playlist_tracks</code> and <code>follows</code>. Dates are text: <code>'YYYY-MM-DD'</code> or <code>'YYYY-MM-DD HH:MM:SS'</code>, so they sort correctly and <code>strftime</code> works on them.</p>

<h2>Warm-up</h2>
<pre class="sql">SELECT name, country, formed_year
FROM artists
WHERE is_active = 1 AND formed_year &gt;= 2010
ORDER BY formed_year DESC, name
LIMIT 5;</pre>
<p>Text search with <code>LIKE</code> (case-insensitive in SQLite for plain English letters), and NULL checks with <code>IS NULL</code>, never <code>= NULL</code>:</p>
<pre class="sql">SELECT title, release_date
FROM albums
WHERE label IS NULL AND title LIKE '%Rain%';</pre>

<h2>Summaries</h2>
<pre class="sql">SELECT COUNT(*) AS plays,
       COUNT(seconds_played) AS plays_with_seconds,
       ROUND(AVG(seconds_played), 1) AS avg_seconds
FROM plays;</pre>
<p><code>COUNT(*)</code> counts rows, <code>COUNT(col)</code> skips NULLs, and <code>AVG</code> ignores NULLs too (they are not treated as zero).</p>
<pre class="sql">SELECT device, COUNT(*) AS plays, SUM(skipped) AS skips
FROM plays
GROUP BY device
HAVING COUNT(*) &gt; 1200
ORDER BY plays DESC;</pre>
<p><code>WHERE</code> filters rows <i>before</i> grouping; <code>HAVING</code> filters groups <i>after</i>.</p>
<pre class="sql">SELECT strftime('%Y', played_at) AS year, COUNT(*) AS plays
FROM plays
GROUP BY year
ORDER BY year;</pre>
`,
  challenges: [
    {
      id: "w14-01",
      title: "The epics",
      difficulty: 1,
      prompt: `<p>Which tracks are longer than <b>6 minutes</b> (more than 360 seconds)? Columns: <b>title, duration_sec</b>. Longest first; for equal lengths, lower <code>track_id</code> first. Order matters.</p>`,
      hint: "<code>WHERE duration_sec &gt; 360</code>, then sort by the length descending and by track_id.",
      ordered: true,
      solutions: [
        { sql: `SELECT title, duration_sec\nFROM tracks\nWHERE duration_sec > 360\nORDER BY duration_sec DESC, track_id;` },
      ],
      traps: [
        { sql: `SELECT title, duration_sec FROM tracks WHERE duration_sec > 300 ORDER BY duration_sec DESC, track_id;` },
        { sql: `SELECT title, duration_sec FROM tracks WHERE duration_sec > 360 ORDER BY duration_sec, track_id;` },
      ],
    },
    {
      id: "w14-02",
      title: "Explicit count",
      difficulty: 1,
      prompt: `<p>How many tracks have explicit lyrics (<code>explicit = 1</code>)? Return one column: <b>explicit_tracks</b>.</p>`,
      hint: "Filter first, then count. Or use the fact that explicit is 0 or 1.",
      solutions: [
        { sql: `SELECT COUNT(*) AS explicit_tracks\nFROM tracks\nWHERE explicit = 1;` },
        { label: "SUM of a 0/1 flag", sql: `SELECT SUM(explicit) AS explicit_tracks\nFROM tracks;`, note: "A 0/1 column adds up to the number of ones. A handy trick, but only for true flags." },
      ],
      traps: [{ sql: `SELECT COUNT(explicit) FROM tracks;` }],
    },
    {
      id: "w14-03",
      title: "Scandinavia and Japan, still active",
      difficulty: 2,
      prompt: `<p>List the <b>active</b> artists (<code>is_active = 1</code>) from <b>Sweden or Japan</b>. Columns: <b>name, country</b>.</p>`,
      hint: "<code>AND</code> binds tighter than <code>OR</code>. Use brackets, or <code>IN (...)</code>.",
      solutions: [
        { sql: `SELECT name, country\nFROM artists\nWHERE country IN ('Sweden', 'Japan') AND is_active = 1;` },
        { label: "OR with brackets", sql: `SELECT name, country\nFROM artists\nWHERE (country = 'Sweden' OR country = 'Japan') AND is_active = 1;` },
      ],
      traps: [{ sql: `SELECT name, country FROM artists WHERE country = 'Sweden' OR country = 'Japan' AND is_active = 1;`, note: "Without brackets this means Sweden (active or not) OR (Japan AND active)." }],
    },
    {
      id: "w14-04",
      title: "Self-released in 2024",
      difficulty: 2,
      prompt: `<p>Which albums were released in <b>2024</b> without a record label (<code>label</code> is NULL)? Columns: <b>title, release_date</b>, earliest first (ties: lower <code>album_id</code> first). Order matters.</p>`,
      hint: ["NULL is \"unknown\", so <code>label = NULL</code> never matches. Use <code>IS NULL</code>.", "Dates are text, so <code>release_date BETWEEN '2024-01-01' AND '2024-12-31'</code> works."],
      ordered: true,
      solutions: [
        { sql: `SELECT title, release_date\nFROM albums\nWHERE label IS NULL\n  AND release_date >= '2024-01-01' AND release_date < '2025-01-01'\nORDER BY release_date, album_id;` },
        { label: "strftime", sql: `SELECT title, release_date\nFROM albums\nWHERE label IS NULL AND strftime('%Y', release_date) = '2024'\nORDER BY release_date, album_id;`, note: "Clear, but it computes a value for every row, so the range version is better on big tables." },
      ],
      traps: [{ sql: `SELECT title, release_date FROM albums WHERE label = NULL AND release_date LIKE '2024%' ORDER BY release_date, album_id;` }],
    },
    {
      id: "w14-05",
      title: "Unknown birth years",
      difficulty: 1,
      prompt: `<p>How many listeners have <b>no</b> <code>birth_year</code> on file? One column: <b>unknown_birth_year</b>.</p>`,
      hint: "Two ways: filter with IS NULL, or compare two counts.",
      solutions: [
        { sql: `SELECT COUNT(*) AS unknown_birth_year\nFROM listeners\nWHERE birth_year IS NULL;` },
        { label: "difference of counts", sql: `SELECT COUNT(*) - COUNT(birth_year) AS unknown_birth_year\nFROM listeners;`, note: "COUNT(*) counts rows, COUNT(col) skips NULLs. The difference is the number of NULLs." },
      ],
      traps: [{ sql: `SELECT COUNT(birth_year) FROM listeners;` }],
    },
    {
      id: "w14-06",
      title: "Moon songs",
      difficulty: 2,
      prompt: `<p>Find the tracks whose title <b>contains the word</b> <code>Moon</code> anywhere. Columns: <b>track_id, title</b>.</p>`,
      hint: "<code>LIKE '%text%'</code>: the <code>%</code> signs match any characters before and after.",
      solutions: [
        { sql: `SELECT track_id, title\nFROM tracks\nWHERE title LIKE '%Moon%';` },
        { label: "instr", sql: `SELECT track_id, title\nFROM tracks\nWHERE instr(title, 'Moon') > 0;`, note: "<code>instr</code> is case-sensitive; that is fine here because every title writes it as Moon." },
      ],
      traps: [{ sql: `SELECT track_id, title FROM tracks WHERE title LIKE 'Moon%';`, note: "Without the leading %, only titles that start with Moon match." }],
    },
    {
      id: "w14-07",
      title: "Same name, different capitals",
      difficulty: 3,
      prompt: `<p>Some artists were entered twice with different capitalisation (<code>Echo Valley</code> and <code>ECHO VALLEY</code>). Find every artist name that appears more than once <b>ignoring capitalisation</b>. Columns: <b>name_lower</b> (the name in lower case) and <b>copies</b> (how many rows share it).</p>`,
      hint: ["Group by the lower-cased name: <code>GROUP BY LOWER(name)</code>.", "Keep only the groups with more than one row using <code>HAVING</code>."],
      solutions: [
        { sql: `SELECT LOWER(name) AS name_lower, COUNT(*) AS copies\nFROM artists\nGROUP BY LOWER(name)\nHAVING COUNT(*) > 1;` },
        { label: "subquery", sql: `SELECT name_lower, copies\nFROM (SELECT LOWER(name) AS name_lower, COUNT(*) AS copies\n      FROM artists\n      GROUP BY name_lower)\nWHERE copies > 1;`, note: "The same idea in two steps: group first, then filter the grouped rows with WHERE." },
      ],
      traps: [{ sql: `SELECT LOWER(name), COUNT(*) FROM artists GROUP BY name HAVING COUNT(*) > 1;`, note: "Grouping by the raw name keeps 'Echo Valley' and 'ECHO VALLEY' apart, so nothing repeats." }],
    },
    {
      id: "w14-08",
      title: "Average listen time",
      difficulty: 2,
      prompt: `<p>For plays that were <b>not skipped</b>, what is the average <code>seconds_played</code>? One column: <b>avg_seconds</b>, rounded to 2 decimals.</p>`,
      hint: ["Filter on <code>skipped = 0</code>.", "<code>AVG</code> already ignores NULL seconds; don't turn them into zeros."],
      solutions: [
        { sql: `SELECT ROUND(AVG(seconds_played), 2) AS avg_seconds\nFROM plays\nWHERE skipped = 0;` },
        { label: "SUM / COUNT(col)", sql: `SELECT ROUND(SUM(seconds_played) * 1.0 / COUNT(seconds_played), 2) AS avg_seconds\nFROM plays\nWHERE skipped = 0;`, note: "This is what AVG does internally: it divides by the number of non-NULL values." },
      ],
      traps: [
        { sql: `SELECT ROUND(AVG(seconds_played), 2) FROM plays;` },
        { sql: `SELECT ROUND(AVG(COALESCE(seconds_played, 0)), 2) FROM plays WHERE skipped = 0;` },
      ],
    },
    {
      id: "w14-09",
      title: "Big markets",
      difficulty: 3,
      prompt: `<p>Which countries have <b>at least 38 listeners</b>? Columns: <b>country, listeners</b>. Most listeners first; ties alphabetically by country. Order matters.</p>`,
      hint: "A condition on a count belongs in <code>HAVING</code>, not <code>WHERE</code>.",
      ordered: true,
      solutions: [
        { sql: `SELECT country, COUNT(*) AS listeners\nFROM listeners\nGROUP BY country\nHAVING COUNT(*) >= 38\nORDER BY listeners DESC, country;` },
        { label: "filter a subquery", sql: `SELECT country, listeners\nFROM (SELECT country, COUNT(*) AS listeners\n      FROM listeners\n      GROUP BY country)\nWHERE listeners >= 38\nORDER BY listeners DESC, country;`, note: "Group first, then filter the result like any other table." },
      ],
      traps: [{ sql: `SELECT country, COUNT(*) AS listeners FROM listeners GROUP BY country HAVING COUNT(*) > 38 ORDER BY listeners DESC, country;` }],
    },
    {
      id: "w14-10",
      title: "Plays per month in 2025",
      difficulty: 2,
      prompt: `<p>How busy was StreamBeat each month of <b>2025</b>? Columns: <b>month</b> (text like <code>2025-03</code>) and <b>plays</b>. Calendar order. Order matters.</p>`,
      hint: "<code>strftime('%Y-%m', played_at)</code> turns a timestamp into a month. Group by it.",
      ordered: true,
      solutions: [
        { sql: `SELECT strftime('%Y-%m', played_at) AS month, COUNT(*) AS plays\nFROM plays\nWHERE played_at >= '2025-01-01' AND played_at < '2026-01-01'\nGROUP BY month\nORDER BY month;` },
        { label: "substr", sql: `SELECT substr(played_at, 1, 7) AS month, COUNT(*) AS plays\nFROM plays\nWHERE played_at LIKE '2025%'\nGROUP BY substr(played_at, 1, 7)\nORDER BY month;`, note: "Timestamps are text in a fixed format, so the first 7 characters are the month." },
      ],
      traps: [{ sql: `SELECT strftime('%m', played_at) AS month, COUNT(*) FROM plays GROUP BY month ORDER BY month;`, note: "Without filtering the year, January 2023, 2024 and 2025 are lumped together." }],
    },
  ],
});
