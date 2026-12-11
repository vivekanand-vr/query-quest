SQLG.world({
  id: 15,
  title: "StreamBeat: Connecting the Dots",
  icon: "shuffle",
  dataset: "music",
  after: 14,
  tagline: "Join artists, albums, tracks, plays and playlists. Find what is missing, and count it properly.",
  keywords: ["JOIN", "LEFT JOIN", "anti-join", "NOT EXISTS", "self-join", "many-to-many", "conditional aggregation", "CASE", "COUNT(col)"],
  lesson: `
<p>Nothing in StreamBeat lives in one table. A play knows its <code>track_id</code>, a track knows its <code>album_id</code>, an album knows its <code>artist_id</code>.
To answer "which artist is played most?" you walk that chain with joins.</p>

<h2>The map</h2>
<pre class="sql norun">artists 1--* albums 1--* tracks 1--* plays *--1 listeners
                         tracks *--* playlists   (through playlist_tracks)
listeners *--* artists                           (through follows)
genres 1--* tracks</pre>
<p>Walk the chain one <code>JOIN ... ON</code> at a time:</p>
<pre class="sql">SELECT t.title AS track, al.title AS album, ar.name AS artist
FROM tracks t
JOIN albums al ON al.album_id  = t.album_id
JOIN artists ar ON ar.artist_id = al.artist_id
WHERE ar.country = 'Japan'
ORDER BY ar.name, al.release_date, t.track_no
LIMIT 6;</pre>

<h2>What is missing? LEFT JOIN and the anti-join</h2>
<p>An inner <code>JOIN</code> keeps only rows that have a partner. A <code>LEFT JOIN</code> keeps every left row and fills the right side with NULL when there is no partner. Filter for that NULL and you find the <b>orphans</b>:</p>
<pre class="sql">SELECT ar.name
FROM artists ar
LEFT JOIN albums al ON al.artist_id = ar.artist_id
WHERE al.album_id IS NULL;</pre>
<p>The same question with <code>NOT EXISTS</code> (often the clearest wording):</p>
<pre class="sql">SELECT name
FROM artists ar
WHERE NOT EXISTS (SELECT 1 FROM albums al WHERE al.artist_id = ar.artist_id);</pre>

<h2>Counting through a LEFT JOIN</h2>
<div class="warn"><b>COUNT(*) lies after a LEFT JOIN.</b> An artist with no albums still produces one row (full of NULLs), so <code>COUNT(*)</code> says 1. Count a column from the right-hand table instead: <code>COUNT(al.album_id)</code> skips the NULLs and says 0.</div>
<pre class="sql">SELECT ar.name, COUNT(*) AS wrong, COUNT(al.album_id) AS albums
FROM artists ar
LEFT JOIN albums al ON al.artist_id = ar.artist_id
GROUP BY ar.artist_id, ar.name
HAVING COUNT(al.album_id) = 0;</pre>

<h2>Conditional aggregation</h2>
<p>Put a <code>CASE</code> inside an aggregate to count or sum only some rows, several different ways in a single pass:</p>
<pre class="sql">SELECT device,
       COUNT(*) AS plays,
       SUM(CASE WHEN skipped = 1 THEN 1 ELSE 0 END) AS skips,
       ROUND(100.0 * SUM(skipped) / COUNT(*), 1)    AS skip_pct
FROM plays
GROUP BY device;</pre>

<h2>Joining a table to itself</h2>
<p>To compare rows of one table with each other, use it twice under two aliases. Add <code>a.id &lt; b.id</code> so each pair shows up once and nobody is paired with themselves:</p>
<pre class="sql">SELECT a.name AS artist_1, b.name AS artist_2, a.country
FROM artists a
JOIN artists b ON b.country = a.country AND b.artist_id &gt; a.artist_id
WHERE a.formed_year = b.formed_year;</pre>
`,
  challenges: [
    {
      id: "w15-01",
      title: "Longest tracks, with credits",
      difficulty: 2,
      prompt: `<p>List the <b>5 longest tracks</b> with who made them. Columns: <b>track</b> (track title), <b>album</b> (album title), <b>artist</b> (artist name), <b>duration_sec</b>. Longest first; equal lengths: lower <code>track_id</code> first. Order matters.</p>`,
      hint: "Three tables in a chain: tracks, albums, artists. Join on the id columns, then ORDER BY and LIMIT.",
      ordered: true,
      solutions: [
        { sql: `SELECT t.title AS track, al.title AS album, ar.name AS artist, t.duration_sec\nFROM tracks t\nJOIN albums al  ON al.album_id  = t.album_id\nJOIN artists ar ON ar.artist_id = al.artist_id\nORDER BY t.duration_sec DESC, t.track_id\nLIMIT 5;` },
        { label: "old comma-join style", sql: `SELECT t.title, al.title, ar.name, t.duration_sec\nFROM tracks t, albums al, artists ar\nWHERE al.album_id = t.album_id AND ar.artist_id = al.artist_id\nORDER BY t.duration_sec DESC, t.track_id\nLIMIT 5;`, note: "Same result. Forgetting one WHERE condition silently gives a huge cross product, which is why explicit JOIN ... ON is preferred." },
      ],
    },
    {
      id: "w15-02",
      title: "Artists with no albums",
      difficulty: 2,
      prompt: `<p>Which artists have <b>no album</b> in the catalogue? Columns: <b>artist_id, name</b>.</p>`,
      hint: "Anti-join: <code>LEFT JOIN</code> albums and keep rows where the album side is NULL. Or use <code>NOT EXISTS</code>.",
      solutions: [
        { sql: `SELECT ar.artist_id, ar.name\nFROM artists ar\nLEFT JOIN albums al ON al.artist_id = ar.artist_id\nWHERE al.album_id IS NULL;` },
        { label: "NOT EXISTS", sql: `SELECT artist_id, name\nFROM artists ar\nWHERE NOT EXISTS (SELECT 1 FROM albums al WHERE al.artist_id = ar.artist_id);`, note: "Reads like the question. NULLs can't trip it up." },
        { label: "NOT IN", sql: `SELECT artist_id, name\nFROM artists\nWHERE artist_id NOT IN (SELECT artist_id FROM albums);`, note: "Safe here because albums.artist_id is NOT NULL. If the subquery could return a NULL, NOT IN would return nothing at all." },
      ],
      traps: [{ sql: `SELECT ar.artist_id, ar.name FROM artists ar JOIN albums al ON al.artist_id = ar.artist_id WHERE al.album_id IS NULL;`, note: "An inner JOIN already throws away artists without albums, so nothing is left to find." }],
    },
    {
      id: "w15-03",
      title: "Never played",
      difficulty: 2,
      prompt: `<p>Which tracks have <b>never been played</b>? Columns: <b>track_id, title</b>.</p>`,
      hint: "Same pattern as the artists without albums, one step further down the chain: tracks without any plays.",
      solutions: [
        { sql: `SELECT t.track_id, t.title\nFROM tracks t\nLEFT JOIN plays p ON p.track_id = t.track_id\nWHERE p.play_id IS NULL;` },
        { label: "NOT EXISTS", sql: `SELECT track_id, title\nFROM tracks t\nWHERE NOT EXISTS (SELECT 1 FROM plays p WHERE p.track_id = t.track_id);` },
        { label: "NOT IN", sql: `SELECT track_id, title\nFROM tracks\nWHERE track_id NOT IN (SELECT track_id FROM plays);` },
      ],
      traps: [{ sql: `SELECT DISTINCT t.track_id, t.title FROM tracks t JOIN plays p ON p.track_id = t.track_id;`, note: "That is the opposite question: tracks that were played." }],
    },
    {
      id: "w15-04",
      title: "Most-played artists",
      difficulty: 3,
      prompt: `<p>Find the <b>5 most-played artists</b>. Columns: <b>artist_id, name, plays</b>. Most plays first; ties: lower <code>artist_id</code> first. Order matters. (Group by <code>artist_id</code>: some names exist twice.)</p>`,
      hint: ["A play reaches its artist through tracks and albums: plays, tracks, albums, artists.", "<code>GROUP BY ar.artist_id, ar.name</code>, <code>COUNT(*)</code>, then ORDER BY plays DESC, artist_id."],
      ordered: true,
      solutions: [
        { sql: `SELECT ar.artist_id, ar.name, COUNT(*) AS plays\nFROM plays p\nJOIN tracks t   ON t.track_id   = p.track_id\nJOIN albums al  ON al.album_id  = t.album_id\nJOIN artists ar ON ar.artist_id = al.artist_id\nGROUP BY ar.artist_id, ar.name\nORDER BY plays DESC, ar.artist_id\nLIMIT 5;` },
        { label: "aggregate first, join later", sql: `SELECT ar.artist_id, ar.name, x.plays\nFROM (SELECT al.artist_id, COUNT(*) AS plays\n      FROM plays p\n      JOIN tracks t  ON t.track_id  = p.track_id\n      JOIN albums al ON al.album_id = t.album_id\n      GROUP BY al.artist_id) x\nJOIN artists ar ON ar.artist_id = x.artist_id\nORDER BY x.plays DESC, ar.artist_id\nLIMIT 5;`, note: "Grouping a narrow id column first and fetching the name afterwards keeps the grouping cheap." },
      ],
      traps: [{ sql: `SELECT ar.artist_id, ar.name, COUNT(DISTINCT p.track_id) AS plays FROM plays p JOIN tracks t ON t.track_id = p.track_id JOIN albums al ON al.album_id = t.album_id JOIN artists ar ON ar.artist_id = al.artist_id GROUP BY ar.artist_id, ar.name ORDER BY plays DESC, ar.artist_id LIMIT 5;`, note: "That counts different tracks, not plays." }],
    },
    {
      id: "w15-05",
      title: "Track counts, zeros included",
      difficulty: 3,
      prompt: `<p>Show every artist that has <b>fewer than 3 tracks</b> in the catalogue, <b>including artists with none</b>. Columns: <b>artist_id, name, tracks</b>.</p>`,
      hint: ["Artists with no albums must survive: use LEFT JOIN, twice (albums, then tracks).", "<code>COUNT(*)</code> would say 1 for them. Count <code>t.track_id</code> instead."],
      solutions: [
        { sql: `SELECT ar.artist_id, ar.name, COUNT(t.track_id) AS tracks\nFROM artists ar\nLEFT JOIN albums al ON al.artist_id = ar.artist_id\nLEFT JOIN tracks t  ON t.album_id   = al.album_id\nGROUP BY ar.artist_id, ar.name\nHAVING COUNT(t.track_id) < 3;` },
        { label: "correlated subquery", sql: `SELECT ar.artist_id, ar.name,\n       (SELECT COUNT(*)\n        FROM tracks t\n        JOIN albums al ON al.album_id = t.album_id\n        WHERE al.artist_id = ar.artist_id) AS tracks\nFROM artists ar\nWHERE (SELECT COUNT(*)\n       FROM tracks t\n       JOIN albums al ON al.album_id = t.album_id\n       WHERE al.artist_id = ar.artist_id) < 3;`, note: "A scalar subquery returns 0 for an empty set, so no outer join is needed. The price: repeating it in WHERE." },
      ],
      traps: [
        { sql: `SELECT ar.artist_id, ar.name, COUNT(*) AS tracks FROM artists ar LEFT JOIN albums al ON al.artist_id = ar.artist_id LEFT JOIN tracks t ON t.album_id = al.album_id GROUP BY ar.artist_id, ar.name HAVING COUNT(*) < 3;`, note: "COUNT(*) counts the NULL-filled row of a childless artist as 1." },
        { sql: `SELECT ar.artist_id, ar.name, COUNT(t.track_id) AS tracks FROM artists ar JOIN albums al ON al.artist_id = ar.artist_id JOIN tracks t ON t.album_id = al.album_id GROUP BY ar.artist_id, ar.name HAVING COUNT(t.track_id) < 3;` },
      ],
    },
    {
      id: "w15-06",
      title: "Skip rate by plan",
      difficulty: 3,
      prompt: `<p>For each subscription plan show <b>plan, plays, skipped_plays, skip_rate_pct</b>, where skip_rate_pct is the percentage of plays that were skipped, rounded to 2 decimals. Order: alphabetical by plan. Order matters.</p>`,
      hint: ["Join plays to listeners, group by plan.", "<code>SUM(skipped)</code> or <code>SUM(CASE WHEN skipped = 1 THEN 1 ELSE 0 END)</code>, and multiply by <code>100.0</code> to avoid integer division."],
      ordered: true,
      solutions: [
        { sql: `SELECT l.plan,\n       COUNT(*) AS plays,\n       SUM(CASE WHEN p.skipped = 1 THEN 1 ELSE 0 END) AS skipped_plays,\n       ROUND(100.0 * SUM(CASE WHEN p.skipped = 1 THEN 1 ELSE 0 END) / COUNT(*), 2) AS skip_rate_pct\nFROM plays p\nJOIN listeners l ON l.listener_id = p.listener_id\nGROUP BY l.plan\nORDER BY l.plan;` },
        { label: "AVG of a flag", sql: `SELECT l.plan, COUNT(*), SUM(p.skipped), ROUND(100.0 * AVG(p.skipped), 2)\nFROM plays p\nJOIN listeners l ON l.listener_id = p.listener_id\nGROUP BY l.plan\nORDER BY l.plan;`, note: "The average of a 0/1 flag is the share of ones." },
        { label: "FILTER", sql: `SELECT l.plan, COUNT(*), COUNT(*) FILTER (WHERE p.skipped = 1),\n       ROUND(100.0 * COUNT(*) FILTER (WHERE p.skipped = 1) / COUNT(*), 2)\nFROM plays p\nJOIN listeners l ON l.listener_id = p.listener_id\nGROUP BY l.plan\nORDER BY l.plan;` },
      ],
      traps: [{ sql: `SELECT l.plan, COUNT(*), SUM(p.skipped), SUM(p.skipped) / COUNT(*) FROM plays p JOIN listeners l ON l.listener_id = p.listener_id GROUP BY l.plan ORDER BY l.plan;`, note: "Integer division: 0.18 becomes 0." }],
    },
    {
      id: "w15-07",
      title: "Twin artists",
      difficulty: 3,
      prompt: `<p>Find pairs of <b>different artists from the same country who formed in the same year</b>. Columns: <b>artist_1, artist_2, country, formed_year</b>, where artist_1 is the one with the lower <code>artist_id</code>. Each pair appears once.</p>`,
      hint: "Join <code>artists</code> to itself: equal country, equal formed_year, and <code>a.artist_id &lt; b.artist_id</code>.",
      solutions: [
        { sql: `SELECT a.name AS artist_1, b.name AS artist_2, a.country, a.formed_year\nFROM artists a\nJOIN artists b ON b.country = a.country\n              AND b.formed_year = a.formed_year\n              AND a.artist_id < b.artist_id;` },
        { label: "conditions in WHERE", sql: `SELECT a.name, b.name, a.country, a.formed_year\nFROM artists a, artists b\nWHERE a.artist_id < b.artist_id\n  AND a.country = b.country AND a.formed_year = b.formed_year;`, note: "The same self-join with the conditions in WHERE." },
      ],
      traps: [{ sql: `SELECT a.name, b.name, a.country, a.formed_year FROM artists a JOIN artists b ON b.country = a.country AND b.formed_year = a.formed_year AND a.artist_id <> b.artist_id;`, note: "With <> every pair appears twice (A,B and B,A)." }],
    },
    {
      id: "w15-08",
      title: "Biggest playlists",
      difficulty: 3,
      prompt: `<p>Which are the <b>5 playlists with the most tracks</b>? Columns: <b>playlist_id, playlist, owner, tracks</b>, where playlist is the playlist name and owner is the listener's name. Most tracks first; ties: lower <code>playlist_id</code> first. Order matters.</p>`,
      hint: "playlist_tracks links playlists to tracks (many-to-many). Count its rows per playlist, and join listeners for the owner's name.",
      ordered: true,
      solutions: [
        { sql: `SELECT pl.playlist_id, pl.name AS playlist, l.name AS owner, COUNT(*) AS tracks\nFROM playlists pl\nJOIN playlist_tracks pt ON pt.playlist_id = pl.playlist_id\nJOIN listeners l        ON l.listener_id  = pl.listener_id\nGROUP BY pl.playlist_id, pl.name, l.name\nORDER BY tracks DESC, pl.playlist_id\nLIMIT 5;` },
        { label: "count in a subquery", sql: `SELECT pl.playlist_id, pl.name, l.name, c.tracks\nFROM (SELECT playlist_id, COUNT(*) AS tracks\n      FROM playlist_tracks\n      GROUP BY playlist_id) c\nJOIN playlists pl ON pl.playlist_id = c.playlist_id\nJOIN listeners l  ON l.listener_id  = pl.listener_id\nORDER BY c.tracks DESC, pl.playlist_id\nLIMIT 5;` },
      ],
    },
    {
      id: "w15-09",
      title: "Followed but never heard",
      difficulty: 4,
      prompt: `<p>A listener follows an artist but has <b>never played a single track</b> by that artist. How many such (listener, artist) follows are there? One column: <b>follows_never_heard</b>.</p>`,
      hint: ["For each row of <code>follows</code>, ask: does a play exist from this listener, on a track of an album of this artist?", "Anti-join again: <code>NOT EXISTS</code> with plays, tracks and albums inside."],
      solutions: [
        { sql: `SELECT COUNT(*) AS follows_never_heard\nFROM follows f\nWHERE NOT EXISTS (\n  SELECT 1\n  FROM plays p\n  JOIN tracks t  ON t.track_id  = p.track_id\n  JOIN albums al ON al.album_id = t.album_id\n  WHERE p.listener_id = f.listener_id\n    AND al.artist_id  = f.artist_id\n);` },
        { label: "LEFT JOIN anti-join", sql: `SELECT COUNT(*) AS follows_never_heard\nFROM follows f\nLEFT JOIN (SELECT DISTINCT p.listener_id, al.artist_id\n           FROM plays p\n           JOIN tracks t  ON t.track_id  = p.track_id\n           JOIN albums al ON al.album_id = t.album_id) heard\n       ON heard.listener_id = f.listener_id AND heard.artist_id = f.artist_id\nWHERE heard.listener_id IS NULL;`, note: "Build the set of heard (listener, artist) pairs once, then keep follows with no match. DISTINCT keeps the join from multiplying rows." },
        { label: "EXCEPT", sql: `SELECT COUNT(*) AS follows_never_heard\nFROM (SELECT listener_id, artist_id FROM follows\n      EXCEPT\n      SELECT p.listener_id, al.artist_id\n      FROM plays p\n      JOIN tracks t  ON t.track_id  = p.track_id\n      JOIN albums al ON al.album_id = t.album_id);`, note: "Set difference: all follows, minus the pairs that were heard." },
      ],
      traps: [{ sql: `SELECT COUNT(*) FROM follows f JOIN plays p ON p.listener_id = f.listener_id JOIN tracks t ON t.track_id = p.track_id JOIN albums al ON al.album_id = t.album_id AND al.artist_id = f.artist_id;`, note: "That counts the follows that were heard, and counts each one once per play." }],
    },
    {
      id: "w15-10",
      title: "Free vs paying, by genre",
      difficulty: 4,
      prompt: `<p>For <b>every genre</b> (even those nobody played) show <b>genre</b> (name), <b>free_plays</b> (plays by listeners on the free plan) and <b>paid_plays</b> (plays by premium or family listeners). Sort by genre name. Order matters.</p>`,
      hint: ["Start from <code>genres</code> and LEFT JOIN down to listeners so empty genres survive.", "<code>SUM(CASE WHEN l.plan = 'free' THEN 1 ELSE 0 END)</code> gives 0 (not NULL) for the NULL-filled rows."],
      ordered: true,
      solutions: [
        { sql: `SELECT g.name AS genre,\n       SUM(CASE WHEN l.plan = 'free' THEN 1 ELSE 0 END) AS free_plays,\n       SUM(CASE WHEN l.plan IN ('premium', 'family') THEN 1 ELSE 0 END) AS paid_plays\nFROM genres g\nLEFT JOIN tracks t    ON t.genre_id    = g.genre_id\nLEFT JOIN plays p     ON p.track_id    = t.track_id\nLEFT JOIN listeners l ON l.listener_id = p.listener_id\nGROUP BY g.genre_id, g.name\nORDER BY g.name;` },
        { label: "correlated subqueries", sql: `SELECT g.name,\n       (SELECT COUNT(*) FROM plays p\n        JOIN tracks t    ON t.track_id    = p.track_id\n        JOIN listeners l ON l.listener_id = p.listener_id\n        WHERE t.genre_id = g.genre_id AND l.plan = 'free'),\n       (SELECT COUNT(*) FROM plays p\n        JOIN tracks t    ON t.track_id    = p.track_id\n        JOIN listeners l ON l.listener_id = p.listener_id\n        WHERE t.genre_id = g.genre_id AND l.plan <> 'free')\nFROM genres g\nORDER BY g.name;`, note: "Each subquery counts zero rows for a genre without plays, so no LEFT JOIN is required." },
      ],
      traps: [{ sql: `SELECT g.name, SUM(CASE WHEN l.plan = 'free' THEN 1 ELSE 0 END), SUM(CASE WHEN l.plan <> 'free' THEN 1 ELSE 0 END) FROM genres g JOIN tracks t ON t.genre_id = g.genre_id JOIN plays p ON p.track_id = t.track_id JOIN listeners l ON l.listener_id = p.listener_id GROUP BY g.genre_id, g.name ORDER BY g.name;`, note: "Inner joins drop every genre without plays; the question asked for all of them." }],
    },
  ],
});
