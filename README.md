# QueryQuest: learn SQL from zero to advanced by playing

A self-contained SQL course and game. You are the new data analyst at **ShopVerse**, an online store.
Every world teaches a group of SQL keywords with a short interactive lesson, then gives you real business questions to answer against a real database.
Earn XP, climb ranks, unlock worlds, and after every solve read **2–3 different correct answers**.

Want to know what happens under the hood? Read **[How QueryQuest works](docs/HOW-IT-WORKS.md)**.

---

## 1. Setup (about 1 minute)

| What | Why | How |
|---|---|---|
| **The game**: `play.html` | Lessons, challenges, instant checking, XP, hints, sandbox | Double-click `play.html` (Chrome / Edge / Firefox). **Nothing to install, works offline.** |
| **A real SQL tool** (optional, from World 5 on) | Get used to the tools you'll use at work | Install [DB Browser for SQLite](https://sqlitebrowser.org/) **or** the VS Code extension **"SQLite Viewer"** / **"SQLTools + SQLite driver"**, then open `data/shopverse.db` |
| **PostgreSQL** (optional, after World 12) | The most common database in industry. Practise the dialect differences | Install PostgreSQL + DBeaver or pgAdmin. Most queries from this course run unchanged. See §6 for the differences |

The game uses **SQLite** (the real engine, compiled to WebAssembly, running inside the page). SQLite was chosen because it needs zero setup and supports all modern SQL: CTEs, recursive queries, window functions, FULL JOIN, UPSERT and JSON.
Your progress is saved in the browser (localStorage). Use **Export progress** on the map to back it up or move it to another browser.

---

## 2. How to play (and learn fastest)

![The game loop](docs/images/game-loop.png)

1. **Open a world → read the lesson.** Press **Run** on every example and change it a little. Breaking things on purpose is the fastest way to learn.
2. **Do the challenges in order.** Write your query in the editor and press **Ctrl+Enter**. The game compares your result with the correct one: same columns in the same order, same rows. Column names don't matter. Row order matters only when the challenge says so.
3. **Stuck?** A wrong answer shows, row by row, which rows are **missing** and which are **extra** (or where the order goes wrong). Click **Explain** to see the rows after each step of your query: FROM → JOIN → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT. Then **Expected** shows the expected output (free), **Hint** halves the XP, and **Solution** gives 0 XP, but you still learn.
4. **After every solve, read all the solutions.** Each one shows a different technique: `IN` vs `OR`, `JOIN` vs `EXISTS`, CTE vs subquery, window vs self-join. This is the most valuable part.
5. **Practice** every day for 10 minutes. It brings back solved challenges when they are due (spaced repetition): the ones you needed a hint or the solution for come back sooner, the ones you solve cleanly come back later and later (1, 3, 7, 14, 30, 60 days). A badge on **Practice** shows how many are due; when none are, it picks a new challenge. Re-solving from memory beats re-reading.
6. **Sandbox** is a free database to play with: try `DELETE`, `DROP`, anything. **Reset database** restores it. **Explain** works here too.
7. **Schema** (top bar) shows every table and column at any time.
8. **Arcade** has two short games. The **daily challenge** is one challenge a day from the worlds you've unlocked: finish it for +10 bonus XP (none if you use help) and a daily streak. A **speed run** is 5 random challenges against one clock: a hint adds 0:30, a skip adds 1:00, and solutions stay hidden until it's over. Your best time counts only when you skip nothing.
9. **Progress** has your **achievements** (24 of them, such as "10 solved without hints", "First recursive CTE", "Used 3 JOIN types", "7-day streak") and your **mistake journal**. The journal logs every error and wrong answer by kind (syntax errors, unknown columns, wrong order…), shows the ones you make most often first with a short tip for each, and links to the challenges where they happened.

| Difficulty | XP | | Rank | needs |
|---|---|---|---|---|
| Easy | 10 | | Rookie → Query Cadet → Data Explorer | first worlds |
| Medium | 20 | | Filter Fighter → Aggregation Ace | |
| Hard | 35 | | Join Ninja → Subquery Sage | |
| Boss | 60 | | Window Wizard → **SQL Grandmaster** | 90% of all XP |

Solve 60% of a world to unlock the next one. If you already know the basics, tick **Unlock all worlds** on the map.

Use the sun / moon button in the top-right corner to switch between dark and light themes. The layout also works on phones and tablets.

The editor highlights your SQL as you type and suggests table names, column names, keywords and functions (type 2 letters, or `alias.` for that table's columns). Use **↑ ↓** to choose, **Tab** or **Enter** to accept, **Esc** to dismiss. When SQLite reports an error, the exact spot is underlined and the message gives the line and column. **History** (next to Explain) lists your last 15 attempts at a challenge, marked correct, wrong or error, and puts one back in the editor when you click it.

Shortcuts in the editor: **Ctrl+Enter** run · **Ctrl+Space** suggestions · **Tab** indent (or accept a suggestion) · **Ctrl+/** comment/uncomment lines.

---

## 3. The roadmap

| # | World | You learn | Level | Time |
|---|---|---|---|---|
| 0 | Welcome to the Database | tables, rows, columns, keys, NULL, your first `SELECT` | Beginner | 20 min |
| 1 | SELECT | `SELECT` `FROM` `*` `AS` arithmetic `\|\|` `DISTINCT` comments, integer division | Beginner | 45 min |
| 2 | WHERE | `=` `<>` `<` `>` `AND` `OR` `NOT` `BETWEEN` `IN` `LIKE` `IS NULL`, three-valued logic | Beginner | 1 h |
| 3 | ORDER BY & LIMIT | sorting, multiple keys, `NULLS FIRST/LAST`, `LIMIT` `OFFSET`, top-N, pagination | Beginner | 30 min |
| 4 | Functions | text, number and date functions, `CASE`, `COALESCE`, `NULLIF`, `CAST` | Beginner+ | 1.5 h |
| 5 | GROUP BY | `COUNT` `SUM` `AVG` `MIN` `MAX`, `GROUP BY`, `HAVING`, conditional aggregation, query order | Intermediate | 1.5 h |
| 6 | JOINs | `INNER` `LEFT` `RIGHT` `FULL` `CROSS`, self joins, anti-joins, fan-out trap | Intermediate | 2 h |
| 7 | Subqueries | scalar, `IN`, `EXISTS`, correlated, derived tables, NOT IN + NULL trap | Intermediate | 1.5 h |
| 8 | Set operations | `UNION` `UNION ALL` `INTERSECT` `EXCEPT` | Intermediate | 30 min |
| 9 | CTEs & recursion | `WITH`, chained CTEs, `WITH RECURSIVE`, org charts, category trees, calendars | Advanced | 1.5 h |
| 10 | Window functions | `OVER` `PARTITION BY` `ROW_NUMBER` `RANK` `DENSE_RANK` `LAG` `LEAD`, running totals, frames | Advanced | 2.5 h |
| 11 | DDL, DML & transactions | `CREATE` `ALTER` `DROP` `INSERT` `UPDATE` `DELETE`, UPSERT, constraints, views, indexes, `BEGIN/COMMIT/ROLLBACK` | Advanced | 2 h |
| 12 | Boss levels | cohorts, retention, funnels, RFM, gaps & islands, median, pivots, market basket, interview classics | Expert | 3+ h |

### Suggested study plan (the fast track: about 2 weeks at 1–1.5 h/day)

| Day | Do |
|---|---|
| 1 | Worlds 0–1 |
| 2 | Worlds 2–3 |
| 3–4 | World 4 (functions: lots of small things, take your time) |
| 5 | World 5 + 10 min Practice |
| 6–7 | World 6 (JOINs are the most important topic in SQL) |
| 8 | Worlds 7–8 |
| 9 | World 9 |
| 10–11 | World 10 (window functions are what separates intermediate from advanced) |
| 12 | World 11 |
| 13–14 | World 12 boss levels, then redo any challenge you needed a hint for |
| Every day | 10 min of Practice before starting something new |

**Done when:** you can solve the Boss challenges without hints. At that point you are at the level of a typical data analyst / backend SQL interview.

---

## 4. The dataset: ShopVerse

11 tables, around 13,000 rows, January 2023 – December 2025, customers in 7 countries. The data contains the mess you'll meet at work on purpose:
NULLs, duplicate accounts, emails with CAPITALS and spaces, an apostrophe in a name (`O'Brien`), customers who never ordered, products that never sold, a category with no products,
coupon codes that don't exist, failed / split / refunded payments, price changes over time, and seasonal Black Friday spikes.

![ShopVerse database diagram](docs/images/er-diagram.png)

*PK = primary key, FK = foreign key. On the lines, a crow's foot means "many", a bar "exactly one" and a circle "zero or…". The dotted line is a link the database doesn't enforce. More diagrams of the data (order lifecycle, category tree, org chart, website funnel) are in [How QueryQuest works](docs/HOW-IT-WORKS.md#3-the-data).*

| Table | Rows | What's in it |
|---|---|---|
| `customers` | 250 | name, email, phone (NULLs), gender, birth_date, city, country, signup_date, loyalty_tier, referred_by |
| `orders` | 1,780 | customer, order_date, status (processing/shipped/delivered/cancelled/returned), coupon_code, shipping fee & place, delivered_date |
| `order_items` | 3,414 | order, product, quantity, unit_price (price paid), discount |
| `products` | 58 | name, category, supplier, brand, price, cost, stock_qty, launch_date, is_active, weight_kg |
| `categories` | 18 | 3-level tree via parent_category_id |
| `suppliers` | 11 | name, country, rating |
| `payments` | 1,982 | method (card/upi/paypal/wallet/cod), amount, status (success/failed/refunded/pending) |
| `reviews` | 566 | product, customer, rating 1–5, text (NULLs), date |
| `employees` | 30 | job_title, department, manager_id (org chart), hire_date, salary |
| `coupons` | 8 | code, discount_pct, validity window, min_order_value |
| `web_events` | 5,154 | sessions: page_view → add_to_cart → checkout → purchase, device, traffic_source |

**Money rules used throughout:** line revenue = `quantity * unit_price * (1 - discount)`; profit per unit = `price - cost`.

Files:
- `data/shopverse.db`: ready-to-open SQLite database
- `data/shopverse.sql`: the same data as plain SQL (schema + INSERTs)
- `data/build_dataset.py`: the generator (fixed seed, so the data is always the same). `python data/build_dataset.py` rebuilds everything.

---

## 5. Project files

```
play.html                 ← open this
app/
  app.js, style.css       game engine & UI
  checker.js              compares your result with the expected result
  explain.js              "Explain my query": splits a SELECT into its steps
  editor.js               highlighting, autocomplete and error positions for the query box
  game.js                 rules for achievements, the daily challenge, speed runs and the mistake journal
  worlds/w00…w12-*.js     lessons + challenges (one file per world)
  data.js                 the dataset, embedded for the browser
  vendor/                 sql.js (SQLite compiled to WebAssembly) and the Lucide icons
data/                     shopverse.db, shopverse.sql, build_dataset.py
docs/
  HOW-IT-WORKS.md         how the app works, with diagrams
  images/                 the diagrams as PNG images
  diagrams/               their Mermaid sources
tools/
  verify.js               runs every solution and checks that the alternatives agree
  diagram_sources.py      rebuilds the data-driven diagram sources from the database
```

`node tools/verify.js` runs every solution, checks that alternative solutions give identical results, checks that no answer depends on luck (row order / ties), and runs every lesson example.

---

## 6. SQLite vs other databases (cheat sheet)

You'll learn standard SQL. When you move to another database, these are the things that change:

| Thing | SQLite (this course) | PostgreSQL | MySQL | SQL Server |
|---|---|---|---|---|
| Limit rows | `LIMIT 10 OFFSET 20` | same | same / `LIMIT 20, 10` | `TOP 10` / `OFFSET 20 ROWS FETCH NEXT 10 ROWS ONLY` |
| Concatenate | `a \|\| b` | `a \|\| b` | `CONCAT(a, b)` | `a + b` / `CONCAT` |
| Year of a date | `strftime('%Y', d)` | `EXTRACT(YEAR FROM d)` | `YEAR(d)` | `YEAR(d)` |
| First of month | `date(d, 'start of month')` | `date_trunc('month', d)` | `DATE_FORMAT(d, '%Y-%m-01')` | `DATETRUNC(month, d)` |
| Days between | `julianday(b) - julianday(a)` | `b::date - a::date` | `DATEDIFF(b, a)` | `DATEDIFF(day, a, b)` |
| Case-insensitive LIKE | `LIKE` (ASCII) | `ILIKE` | `LIKE` (default collation) | `LIKE` (default collation) |
| If-null | `COALESCE` / `IFNULL` | `COALESCE` | `COALESCE` / `IFNULL` | `COALESCE` / `ISNULL` |
| Auto-increment id | `INTEGER PRIMARY KEY` | `GENERATED ALWAYS AS IDENTITY` / `SERIAL` | `AUTO_INCREMENT` | `IDENTITY(1,1)` |
| Integer ÷ integer | truncates (`7/2 = 3`) | truncates | `7/2 = 3.5` | truncates |
| Upsert | `ON CONFLICT … DO UPDATE` | same | `ON DUPLICATE KEY UPDATE` | `MERGE` |
| String aggregation | `group_concat(x, ',')` | `string_agg(x, ',')` | `GROUP_CONCAT(x)` | `STRING_AGG(x, ',')` |

---

## 7. After this course

- **Practice more:** LeetCode SQL 50, HackerRank SQL, DataLemur (interview questions), StrataScratch.
- **Go deeper:** *SQL Performance Explained* / use-the-index-luke.com (indexes), the PostgreSQL docs on window functions and `EXPLAIN ANALYZE`.
- **Build something:** load a CSV you care about (your bank statements, Spotify history, a Kaggle dataset) into SQLite or PostgreSQL and ask it 20 questions.

---

## 8. Planned features

Ideas for future versions, in rough order of priority.

### More content
- **A second dataset** (for example a music-streaming app or a hospital) for practice on data you haven't memorised.
- **PostgreSQL mode:** show the PostgreSQL version of each solution next to the SQLite one.
- **Mock interviews:** 3 random Hard or Boss challenges, 45 minutes, no hints, scored at the end.
- **Performance challenges:** make a query use an index, checked with `EXPLAIN QUERY PLAN`.

### Polish
- Installable app (PWA) that opens from a phone's home screen and works offline.
- Optional sound when you solve a challenge, and a compact layout setting.
- Shareable progress cards, for example "Completed World 10: Window Functions".
