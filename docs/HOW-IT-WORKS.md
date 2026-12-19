# How QueryQuest works

QueryQuest is a single web page. There's no server, no build step and nothing to install: open `play.html` and everything runs inside your browser, including a real SQLite database.

This document explains the moving parts, in the order they come into play.

- [1. The big picture](#1-the-big-picture)
- [2. A real database engine inside the page](#2-a-real-database-engine-inside-the-page)
- [3. The data](#3-the-data)
- [4. The content: worlds, lessons and challenges](#4-the-content-worlds-lessons-and-challenges)
- [5. Checking your answer](#5-checking-your-answer)
- [6. The game layer](#6-the-game-layer)
- [7. Look and feel](#7-look-and-feel)
- [8. Quality checks](#8-quality-checks)
- [9. Common tasks](#9-common-tasks)
- [10. Regenerating the diagrams](#10-regenerating-the-diagrams)

---

## 1. The big picture

![Architecture of QueryQuest](images/architecture.png)

Two things happen at different times:

- **Once, on your computer:** `data/build_dataset.py` generates the ShopVerse store and writes it in three formats.
- **Every time you open the page:** the browser loads the SQLite engine, builds the database from `app/data.js`, loads the 13 worlds, and starts the game.

---

## 2. A real database engine inside the page

| File | What it is |
|---|---|
| `app/vendor/sql-wasm.js` | **sql.js**: the actual SQLite engine (version 3.54), compiled to WebAssembly so it runs in a browser |
| `app/vendor/sql-wasm-binary.js` | The engine's binary, stored as text |

Browsers normally refuse to load a WebAssembly file when a page is opened by double-clicking it (a `file://` address). Storing the binary as text inside a normal script file gets around that. This is why QueryQuest works offline without a web server.

Because it is real SQLite, everything you write is real SQL: CTEs, recursive queries, window functions, `RIGHT` / `FULL JOIN`, UPSERT and JSON all work exactly as they would in any SQLite tool.

---

## 3. The data

`data/build_dataset.py` creates **ShopVerse**, an online store with 11 tables and about 13,000 rows covering January 2023 to December 2025. It uses a fixed random seed, so every run produces exactly the same data. It writes:

| Output | Used for |
|---|---|
| `data/shopverse.db` | Opening the data in DB Browser for SQLite, VS Code extensions or any SQLite tool |
| `data/shopverse.sql` | The same data as plain SQL (schema + INSERT statements) |
| `app/data.js` | The same SQL, embedded for the browser |

### The database

![ShopVerse database diagram](images/er-diagram.png)

How to read it: each box is a table with its columns. **PK** marks a primary key and **FK** a foreign key. On the lines, a single bar means "exactly one", a circle means "zero or…", and the three-pronged "crow's foot" means "many". For example, one customer places zero or many orders. The dotted line between `coupons` and `orders` is a link the database does not enforce: some orders use coupon codes that don't exist in `coupons`, on purpose.

### Orders and payments

![Order statuses and payment outcomes](images/order-lifecycle.png)

An order moves through `processing → shipped → delivered`, and can end up `cancelled` or `returned`. Payments are stored separately, so one order can have no payment, one, or several (a failed attempt then a success, a split payment, or a refund).

### The category tree

![Category hierarchy](images/category-tree.png)

`categories.parent_category_id` points to the parent category, making a 3-level tree. "Gaming" has no products, which is useful for LEFT JOIN exercises. World 9 walks this tree with a recursive CTE.

### The org chart

![Employee hierarchy](images/org-chart.png)

`employees.manager_id` points to each person's manager. It's used for self joins (World 6) and recursive queries (World 9).

### The website funnel

![Website funnel](images/web-funnel.png)

`web_events` holds website clicks from July to December 2025. Each session moves through some of `page_view → add_to_cart → checkout → purchase`. World 12 builds this funnel in SQL.

### Mess, on purpose

Real data is messy, so ShopVerse is too. These cases each appear in at least one challenge:

| Mess | Where |
|---|---|
| Missing values (NULLs) | `customers.phone`, `birth_date`, `loyalty_tier`; `reviews.review_text`; `products.weight_kg` for digital goods |
| Duplicate accounts | 3 customers signed up twice with the same email in different capitals |
| Dirty text | Emails with CAPITALS and extra spaces; an apostrophe in `O'Brien` |
| Missing relationships | 58 customers never ordered; 6 products never sold; a category ("Gaming") with no products |
| Broken references | Orders using the coupon code `OLDCODE50`, which isn't in `coupons` |
| Payment edge cases | Failed attempts, split payments, refunds, pending cash on delivery, cancelled orders with no payment |
| Changing prices | `order_items.unit_price` (what was paid) differs from `products.price` (today's price) for 2023 orders |
| Seasonality | More orders in November and December, and a Black Friday spike in 2025 |
| Suspicious reviews | A few reviews from customers who never bought the product |

---

## 4. The content: worlds, lessons and challenges

Each world is one file in `app/worlds/`, from `w00-intro.js` to `w12-boss.js`. Each one calls `SQLG.world({...})`, which adds it to a small registry in `app/worlds.js`.

A world file contains:

| Field | What it is |
|---|---|
| `id`, `title`, `icon`, `tagline`, `keywords` | What the map shows. `icon` is a Lucide icon name |
| `lesson` | HTML. Code inside `<pre class="sql">` gets a **Run** button; `<pre class="sql norun">` is for syntax templates that aren't runnable |
| `challenges` | The list of challenges |

Each challenge has:

| Field | What it is |
|---|---|
| `id`, `title`, `difficulty` | `difficulty` is 1 Easy, 2 Medium, 3 Hard or 4 Boss |
| `prompt` | The question, in HTML. It names the exact output columns |
| `hint` | One hint, or a list of hints shown one at a time |
| `ordered` | `true` if the row order must match |
| `solutions` | One or more `{ label, sql, note }`. The first one defines the expected result |
| `traps` | Optional common wrong answers. The test script makes sure each one is rejected |
| `setup`, `check` | For challenges that change data: `setup` runs first, and `check` is a query that reads the resulting table |
| `explain` | Optional extra explanation shown with the solutions |

To add or change content, you only edit these files.

---

## 5. Checking your answer

![How an answer is checked](images/answer-check.png)

`app/checker.js` does the grading. When you press **Run & check**:

1. Your SQL runs on a **fresh copy** of the database. If the challenge changes data, the `check` query then reads the table, and that becomes your result.
2. The first official solution runs the same way on another fresh copy, giving the expected result.
3. The two results are compared:
   - the number of columns and their order must match (column **names** are ignored)
   - the number of rows must match
   - numbers are rounded to 2 decimal places, so tiny floating-point differences don't fail you
   - rows are sorted before comparing, unless the challenge says order matters
4. You see **Correct**, or a specific reason such as "Expected 12 rows, you returned 15" or "Right rows, wrong order. Check your ORDER BY."
5. On a wrong answer, `Checker.diff` matches the two results row by row (as a multiset, so duplicates count) and the page shows the rows **missing** from yours next to the rows that are **extra**. When both lists are the same length, the rows are lined up and the cells that differ are underlined, which makes rounding or a wrong column easy to spot. If the rows are right but the order isn't, it shows both orders from the first row that differs; if the column count is wrong, it shows the first rows of each.

### PostgreSQL versions

`tools/build_pg.js` writes `app/pg.js`. For each official solution it rewrites the SQLite SQL into PostgreSQL with a tokenizer-aware translator (`tools/pg-translate.js`; strings and comments are never touched), loads the same dataset into a real PostgreSQL engine (PGlite, PostgreSQL compiled to WebAssembly), runs the result and compares it with the SQLite result using the same `Checker.compare` the game uses. Only versions that run and match are written out, each with the list of changes made and a hash of the original solution. The rest are `null`. Running it needs PGlite, which is not part of the app: `npm install --no-save @electric-sql/pglite`, or set `PGLITE_DIR` to a folder that has it in `node_modules`. `node tools/build_pg.js --check` works without PGlite and lists versions that no longer match their solution; `tools/verify.js` runs the same check.

### The editor

`app/editor.js` has two pure functions, tested by `tools/verify.js`, and a small piece of page code that connects them to the textarea.

- **Autocomplete** (`complete`): it looks at the word before the caret and offers tables, columns, keywords and functions that start with it. The tables and columns come from the real database (`PRAGMA table_info`), so they always match. It reads `FROM` / `JOIN` / comma-join sources, so `c.` after `FROM customers c` lists the columns of `customers`, and columns of the tables in your query rank first. After `FROM` or `JOIN`, tables rank first. It stays quiet inside strings and comments, and in the middle of a word.
- **Error place** (`locateError`): SQLite names the offending token (`near "FORM": syntax error`, `no such column: nam`) but gives no position. The editor finds that token in your text. When it appears more than once, it compiles longer and longer prefixes of your query (compiling, not running) and picks the occurrence where SQLite stops with the same message. `incomplete input` points at the last character. The span is underlined and the message gets "line N, column M".

### Explain my query

`app/explain.js` splits one `SELECT` into the steps SQL logically runs it in, and builds a query for each one:

| Step | Query it runs |
|---|---|
| `WITH name` (each CTE) | `WITH … SELECT * FROM name` |
| `FROM` and each `JOIN` | `SELECT * FROM t1`, then `… JOIN t2 ON …`, and so on |
| `WHERE` | `SELECT * FROM … WHERE …` |
| `GROUP BY` / `HAVING` | the grouping columns plus `COUNT(*) AS "rows in group"` |
| `SELECT` | the full query without `ORDER BY` and `LIMIT` |
| `ORDER BY`, `LIMIT` | the query up to that clause |

It finds the clauses with a small tokenizer that ignores anything inside brackets, strings or comments. `GROUP BY 1` is replaced by the first select item, and when a step fails because it uses a select-list alias (SQLite allows that in `WHERE`, `GROUP BY` and `HAVING`), it retries with the alias replaced by its expression. Each step keeps at most 200 rows and counts up to 100,000, so a big intermediate result (a comma join, say) shows as "100000+ rows" instead of freezing the page. `UNION` / `INTERSECT` / `EXCEPT` and data-changing statements are not split; the page says so.

Any query that returns the right result passes, so you never have to match the official wording. And because every run starts from a fresh copy, a `DELETE` in one challenge can never affect another.

---

## 6. The game layer

![The game loop](images/game-loop.png)

`app/app.js` handles everything you see and click.

| Feature | How it works |
|---|---|
| **Navigation** | The address ends in a short code: `#/map`, `#/w/6/lesson`, `#/w/6/c/w6-03`, `#/w/6/c/w6-03/review`, `#/sandbox`. Refreshing and the Back button work |
| **XP** | Easy 10, Medium 20, Hard 35, Boss 60. A hint halves it. Revealing the solution gives 0, but you can still solve it to mark it done |
| **Ranks** | Rookie → Query Cadet → Data Explorer → Filter Fighter → Aggregation Ace → Join Ninja → Subquery Sage → Window Wizard → SQL Grandmaster, based on the share of total XP earned (Grandmaster at 90%) |
| **Quest map** | `app/map.js` draws the map as SVG: one island per skill level, a trail between worlds (orange once open, dotted while locked) and a details card on hover, or on the first tap on a touch screen. Island membership and world positions are the `REGIONS` and `POS` tables at the top of the file; a new world that is not listed there gets its own island at the bottom. Below 860px it becomes one zigzag trail |
| **Lesson sections** | Each `<h2>` in a lesson starts a new card and gets a link in the "On this page" index: a column on the right on wide windows, a collapsed box above the lesson below 1180px. The section being read is highlighted |
| **Unlocking** | Solving 60% of a world unlocks the next. "Unlock all worlds" on the map skips this |
| **Streak** | Days in a row with at least one solve |
| **Practice** | Spaced repetition with Leitner boxes. Every solved challenge sits in a box that says when it comes back: 1, 3, 7, 14, 30 or 60 days. A first solve starts in box 0 if you revealed the solution, 1 if you used a hint, 2 otherwise. In a review the editor starts empty and the solutions stay hidden; a clean solve moves the challenge up a box, a solve after wrong tries keeps its box, and a hint or the solution sends it back to box 0. Practice opens the most urgent review (lowest box, then most overdue); with nothing due it picks a random unsolved challenge, and with none of those, the review due soonest. The badge on Practice and the map show how many are due. Challenges solved before reviews existed are scheduled from their original solve date |
| **Sandbox** | One long-lived database copy that keeps your changes until **Reset database** |
| **Editor** | The query box is a plain `<textarea>` with a `<pre>` behind it that draws the same text with colours, so typing, selecting and copying stay native. The textarea grows with its text so the two always line up. `app/editor.js` adds the rest, described below |
| **Achievements** | 28 achievements defined in `app/game.js`, each with a goal and a function that reads a small summary of your progress (solved count, solves without help, SQL features used, best streak, daily and speed-run stats…). After every solve the app checks them and shows a toast for new ones. Progress saved before achievements existed unlocks quietly when the page loads. The SQL features come from `Game.features`, which tokenizes the accepted answer and spots join types, CTEs, `RECURSIVE`, window functions, subqueries and data changes (ignoring comments, strings and CTE bodies) |
| **Daily challenge** | The first time you look each day, one challenge is picked from your unlocked worlds (Easy to Hard) by hashing the date, then remembered, so unlocking a world later doesn't change today's pick. It opens at `#/daily` like a review: empty editor, solutions hidden if you've solved it before. Finishing it saves the day with +10 bonus XP (0 if you used a hint or the solution). The daily streak counts consecutive days, and stays alive until the end of the next day |
| **Speed run** | `#/speed` runs 5 random challenges (not Boss) from unlocked worlds with the sidebar hidden. The run is saved in the browser, so a reload doesn't lose it. The clock counts only the time you spend on each challenge, plus penalties (hint +0:30, skip +1:00). A run with no skips can set the best time. Challenges solved in a run count as normal solves for XP and unlocking |
| **Mistake journal** | Each error (`Game.classify` turns SQLite's message into a kind) and each wrong answer (`Checker.compare` now returns a `code`: columns, rows, order, values or no-result) adds to a counter, and the last 100 are kept with the challenge and the offending name. The Progress page lists the kinds, most frequent first, with a tip for each |
| **Datasets** | `app/data.js` (ShopVerse) and `app/data-music.js` (StreamBeat) each hold a SQL script. At start-up each one is loaded once into a pristine database; every challenge, lesson example and Sandbox reset starts from a fresh copy of the right one, picked from the world's `dataset` field (`"music"`, or ShopVerse when absent). The editor's autocomplete, the Schema panel and the Sandbox all follow the dataset |
| **World order** | A world opens when 60% of the world before it is solved, or of the world named in its `after` field. World 13 (performance) follows 11, and the StreamBeat worlds follow 5, then each other |
| **Query-plan challenges** | A challenge with `plan: { query, metrics }` is graded on `EXPLAIN QUERY PLAN`, not on rows. After your statements run, SQLite is asked for the plan of `query` (or each query in a list) and the lines are boiled down to counts (`full_scans`, `any_scans`, `index_uses`, `covering`, `temp_sorts`). The counts are compared with the official solution's, so any index that gives the same plan passes. The page shows the plan lines, coloured by whether a table is scanned, searched or sorted |
| **Mock interview** | `#/interview`: 3 Hard or Boss challenges (different worlds where possible), one countdown of 45 minutes, and free switching between problems. No hint, solution, expected-output or history buttons, and a wrong answer gets no explanation. Each problem is worth 30 (Hard) or 40 (Boss) points, minus 10% per wrong try before the right answer (at most half). The run is saved, so a reload keeps it, and it ends when you finish or time runs out |
| **Settings** | **Sound** plays short tones made with the browser's Web Audio (no sound files). **Compact layout** sets `data-density="compact"` on the page, and the CSS shrinks paddings and font size; it is applied before the first paint, like the theme. **PostgreSQL versions** shows the translated solutions |
| **Query history** | The last 15 different queries you ran for each challenge, with a correct / wrong / error mark. Clicking one puts it back in the editor. Not shown in a review, where it would give the answer away |
| **Schema panel** | Built by asking SQLite to describe its own tables, so it always matches the real data |
| **Saving** | Progress, hints used, review schedule, query history, achievements, daily and speed-run records, the mistake journal, unfinished queries and the theme are stored in the browser (`localStorage`, keys `queryquest.v1` and `queryquest.theme`). Export and Import save them to a file and load them back |

Browsers keep saved data separately for each page location. If you move or rename the folder, export your progress first and import it again afterwards.

---

## 7. Look and feel

- `app/style.css` defines every colour once for the dark theme and once for the light theme. Switching themes swaps those definitions; nothing else changes.
- **Dark:** near-black warm greys with an orange accent (`#ff7a1a`). **Light:** warm off-white with a deeper orange (`#ea580c`). In both, mint green means success, soft blue means information, amber is a warning and red an error.
- On the first visit the theme follows your system setting. The sun / moon button switches it and remembers the choice.
- Icons come from a small local bundle of [Lucide](https://lucide.dev) icons, `app/vendor/icons.js`.
- Below 860px wide the challenge list collapses. Below 720px the navigation shows icons only, the Run button spans the full width, and the editor uses 16px text so iPhones don't zoom in when you tap it.

---

## 8. Quality checks

`tools/verify.js` checks the content. Run it after editing any world file:

```bash
node tools/verify.js        # every world
node tools/verify.js 6 10   # only worlds 6 and 10
```

It:

1. runs every solution to every challenge
2. checks that every alternative solution gives exactly the same result as the first
3. runs each first solution again with SQLite told to read rows in reverse order (`PRAGMA reverse_unordered_selects`). If the result changes, the answer depends on luck, for example ties under `LIMIT`, and the prompt needs a tie-breaker
4. checks that every trap is rejected
5. runs every example in every lesson
6. warns about challenges that return 0 rows, or say order matters but have no `ORDER BY`
7. runs **Explain** on every `SELECT` solution and checks that every step runs and the last step gives the same result as the solution itself
8. checks that the editor underlines the right token for seven kinds of real SQLite errors, and that autocomplete suggests the right things (and stays quiet inside strings, comments and words)
9. checks the game rules: real SQLite errors land in the right journal kind, every checker code has a journal entry, `Game.features` finds joins / CTEs / windows / subqueries (and ignores comments and strings), streaks and daily picks behave across month ends and leap days, and every achievement uses an icon that exists, stays locked with no progress and can be unlocked
10. checks that every PostgreSQL version in `app/pg.js` still belongs to its solution

It ends with a line such as `182 challenges checked · 0 errors · 0 warnings`.

---

## 9. Common tasks

| I want to… | Do this |
|---|---|
| Add a challenge | Add an object to the `challenges` list of a world file, then run `node tools/verify.js <world id>` |
| Add a world | Create `app/worlds/wNN-name.js`, add a `<script>` line for it in `play.html`, then run the verifier |
| Change the data | Edit `data/build_dataset.py`, run `python data/build_dataset.py`, then `node tools/verify.js`. Some challenges may need new wording if the numbers change |
| Use the data elsewhere | Open `data/shopverse.db` in any SQLite tool, or load `data/shopverse.sql` |
| Reset my progress | Map → **Reset** |
| Move progress to another browser | Map → **Export progress**, then **Import** in the other browser |

---

## 10. Regenerating the diagrams

The images in `docs/images/` are drawn from [Mermaid](https://mermaid.js.org) sources in `docs/diagrams/`.

- `architecture`, `answer-check` and `game-loop` are written by hand.
- `er-diagram`, `category-tree`, `org-chart`, `web-funnel` and `order-lifecycle` are generated from the database, so they always show the real tables and numbers:

```bash
python tools/diagram_sources.py
```

To turn the `.mmd` sources into PNG images, use the Mermaid command-line tool (needs Node.js; the first run downloads it):

```bash
npx -p @mermaid-js/mermaid-cli mmdc -i docs/diagrams/er-diagram.mmd -o docs/images/er-diagram.png -b white -s 2
```

GitHub also shows `.mmd` content directly if you paste it into a Markdown code block marked `mermaid`.
