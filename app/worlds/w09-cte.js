SQLG.world({
  id: 9,
  title: "CTEs & Recursive Queries",
  icon: "network",
  tagline: "Name your subqueries with WITH, then use recursion to walk trees and generate series.",
  keywords: ["WITH", "AS ( … )", "multiple CTEs", "WITH RECURSIVE", "anchor", "UNION ALL", "MATERIALIZED", "series", "hierarchy"],
  lesson: `
<p>In World 7 the VIP query repeated the same subquery twice and nested three levels deep. It worked, but nobody wants to read it.
A <b>CTE</b> (Common Table Expression) gives a subquery a <b>name</b> at the top of the query, so the rest of the query can use it like a table.</p>

<h2>1. WITH: the basics</h2>
<pre class="sql norun">WITH cte_name AS (
    SELECT ...            -- any query
)
SELECT ...
FROM cte_name;            -- use it like a table</pre>
<pre class="sql">WITH order_totals AS (
    SELECT order_id,
           SUM(quantity * unit_price * (1 - discount)) AS total
    FROM order_items
    GROUP BY order_id
)
SELECT ROUND(AVG(total), 2) AS avg_order_value,
       ROUND(MAX(total), 2) AS biggest_order
FROM order_totals;</pre>
<ul>
<li>The CTE exists <b>only for this one statement</b>. It is not saved anywhere.</li>
<li>You can refer to it <b>several times</b> in the main query (in FROM, JOINs, subqueries).</li>
<li>You can name its columns: <code>WITH t(id, total) AS (SELECT …)</code>.</li>
</ul>

<h2>2. Multiple and chained CTEs</h2>
<p>Separate CTEs with commas (write <code>WITH</code> only once). A later CTE can use an earlier one, so you build the answer step by step like a pipeline:</p>
<pre class="sql">WITH line AS (                       -- step 1: revenue per line, with the month
    SELECT strftime('%Y-%m', o.order_date) AS month,
           oi.quantity * oi.unit_price * (1 - oi.discount) AS revenue
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.order_id
    WHERE o.status = 'delivered'
),
monthly AS (                         -- step 2: uses step 1
    SELECT month, SUM(revenue) AS revenue
    FROM line
    GROUP BY month
)
SELECT month, ROUND(revenue, 2) AS revenue      -- step 3: the final answer
FROM monthly
ORDER BY revenue DESC
LIMIT 3;</pre>
<div class="tip"><b>Why CTEs?</b> They are readable from top to bottom, you can test each step on its own (temporarily end with <code>SELECT * FROM line</code>), and you avoid copy-pasting the same subquery.
A plain CTE is usually <b>not faster</b> than the equivalent subquery: the optimizer often produces the same plan.</div>

<h3>CTE vs subquery vs view vs temp table</h3>
<table>
<tr><th></th><th>Lives for</th><th>Reusable?</th></tr>
<tr><td>Subquery</td><td>one spot in one statement</td><td>no, copy-paste</td></tr>
<tr><td>CTE (<code>WITH</code>)</td><td>one statement</td><td>yes, within that statement</td></tr>
<tr><td>View (<code>CREATE VIEW</code>, World 11)</td><td>forever (stored query)</td><td>by every query</td></tr>
<tr><td>Temp table</td><td>your session</td><td>yes, and the data is stored (materialized)</td></tr>
</table>
<p><b>MATERIALIZED hint:</b> SQLite and PostgreSQL let you write <code>WITH t AS MATERIALIZED (…)</code> to force the CTE to be computed once and stored,
or <code>AS NOT MATERIALIZED (…)</code> to let it be inlined like a subquery. You rarely need this; it's a performance tool for when a CTE is used many times.</p>
<pre class="sql">WITH avg_price AS MATERIALIZED (SELECT AVG(price) AS a FROM products)
SELECT name, price
FROM products, avg_price
WHERE price &gt; a;</pre>

<h2>3. WITH RECURSIVE: queries that call themselves</h2>
<p>Some questions have no fixed depth: <i>"everyone who reports to Rahul, directly or indirectly"</i>, <i>"the full path of a category"</i>, <i>"every month between two dates"</i>.
A <b>recursive CTE</b> keeps adding rows until there are none left to add.</p>
<pre class="sql norun">WITH RECURSIVE cte(columns) AS (
    SELECT ...                -- ① ANCHOR member: the starting row(s)
    UNION ALL
    SELECT ...                -- ② RECURSIVE member: refers to cte itself
    FROM cte ...
    WHERE ...                 -- ③ TERMINATION: eventually returns no rows
)
SELECT * FROM cte;</pre>
<p>How it runs:</p>
<ol>
<li>Run the anchor and put its rows in the result <i>and</i> in a "work queue".</li>
<li>Take the rows from the queue, run the recursive member using them as <code>cte</code>, and add the new rows to the result and the queue.</li>
<li>Repeat until the recursive member produces <b>no new rows</b>.</li>
</ol>
<pre class="sql">-- counting from 1 to 5
WITH RECURSIVE n(x) AS (
    SELECT 1               -- anchor
    UNION ALL
    SELECT x + 1 FROM n    -- recursive member
    WHERE x &lt; 5            -- termination
)
SELECT x FROM n;</pre>
<div class="warn"><b>Infinite loops:</b> forget the <code>WHERE x &lt; 5</code> and the query never ends. Protect yourself with a depth counter
(<code>WHERE level &lt; 20</code>) or a <code>LIMIT</code> on the outer query. SQL Server stops at 100 levels by default (<code>OPTION (MAXRECURSION n)</code>).
Use <code>UNION</code> instead of <code>UNION ALL</code> if the same row could be reached twice (cycles): duplicates are then dropped and the loop ends.</div>
<div class="info"><b>Dialects:</b> PostgreSQL, MySQL 8+ and SQLite need the word <code>RECURSIVE</code>. SQL Server and Oracle write just <code>WITH</code>.
PostgreSQL also has <code>generate_series()</code> for number and date series.</div>

<h3>Date series: a calendar on the fly</h3>
<pre class="sql">WITH RECURSIVE days(d) AS (
    SELECT '2025-12-24'
    UNION ALL
    SELECT date(d, '+1 day') FROM days WHERE d &lt; '2025-12-31'
)
SELECT d FROM days;</pre>
<p>Why is this useful? <code>GROUP BY</code> only returns months that <i>have</i> data. To show <b>zeros</b> for empty months, generate every month first, then <code>LEFT JOIN</code> your data to it.</p>

<h3>Walking a hierarchy (the org chart)</h3>
<p><code>employees.manager_id</code> points to another employee. Start from the CEO (no manager), then repeatedly add "people whose manager is already in the result":</p>
<pre class="sql">WITH RECURSIVE org AS (
    SELECT employee_id, first_name, manager_id, 1 AS level
    FROM employees
    WHERE manager_id IS NULL                         -- anchor: the CEO
    UNION ALL
    SELECT e.employee_id, e.first_name, e.manager_id, org.level + 1
    FROM employees e
    JOIN org ON e.manager_id = org.employee_id       -- children of rows found so far
)
SELECT * FROM org
ORDER BY level, employee_id;</pre>
<p>You can carry a <b>path string</b> along: <code>org.path || ' &gt; ' || e.first_name</code>. You can also walk <b>upwards</b> (from an employee to the CEO) by flipping the join:
<code>JOIN org ON e.employee_id = org.manager_id</code>.</p>
<div class="tip">The same pattern works for any "parent pointer" column: <code>categories.parent_category_id</code> (category tree) and <code>customers.referred_by</code> (referral chains).</div>
`,
  challenges: [
    {
      id: "w9-01",
      title: "Your first CTE",
      difficulty: 1,
      prompt: `<p>Using a CTE called <code>order_totals</code> (order_id, total), count how many orders have an item total above <b>1000</b>
      (total = SUM of quantity × unit_price × (1 − discount)). Return one column <b>big_orders</b>.</p>`,
      hint: "<code>WITH order_totals AS (SELECT order_id, SUM(…) AS total FROM order_items GROUP BY order_id) SELECT COUNT(*) …</code>",
      solutions: [
        { sql: `WITH order_totals AS (\n    SELECT order_id, SUM(quantity * unit_price * (1 - discount)) AS total\n    FROM order_items\n    GROUP BY order_id\n)\nSELECT COUNT(*) AS big_orders\nFROM order_totals\nWHERE total > 1000;` },
        { label: "derived table", sql: `SELECT COUNT(*) AS big_orders\nFROM (SELECT order_id, SUM(quantity * unit_price * (1 - discount)) AS total\n      FROM order_items\n      GROUP BY order_id) t\nWHERE total > 1000;`, note: "Exactly the same logic. The CTE just moves the subquery to the top and names it." },
        { label: "HAVING + count", sql: `SELECT COUNT(*) AS big_orders\nFROM (SELECT order_id\n      FROM order_items\n      GROUP BY order_id\n      HAVING SUM(quantity * unit_price * (1 - discount)) > 1000);` },
      ],
    },
    {
      id: "w9-02",
      title: "Two CTEs, one report",
      difficulty: 2,
      prompt: `<p>Build a country report with two CTEs: one counting customers per <code>customers.country</code>, one counting orders per <code>orders.shipping_country</code>.
      Join them. Columns: <b>country, customers, orders</b>.</p>`,
      hint: "<code>WITH c AS (…), o AS (…) SELECT … FROM c JOIN o ON o.shipping_country = c.country</code>",
      solutions: [
        { sql: `WITH c AS (\n    SELECT country, COUNT(*) AS customers\n    FROM customers\n    GROUP BY country\n),\no AS (\n    SELECT shipping_country, COUNT(*) AS orders\n    FROM orders\n    GROUP BY shipping_country\n)\nSELECT c.country, c.customers, o.orders\nFROM c\nJOIN o ON o.shipping_country = c.country;` },
        { label: "scalar subqueries", sql: `SELECT country,\n       COUNT(*) AS customers,\n       (SELECT COUNT(*) FROM orders o WHERE o.shipping_country = c.country) AS orders\nFROM customers c\nGROUP BY country;` },
      ],
      traps: [{ sql: `SELECT c.country, COUNT(*), COUNT(o.order_id) FROM customers c JOIN orders o ON o.shipping_country = c.country GROUP BY c.country;` }],
      explain: "Joining the raw tables first and then counting would multiply rows (every customer × every order of that country). Aggregate each table separately <i>before</i> joining. CTEs make that natural.",
    },
    {
      id: "w9-03",
      title: "Good months of 2025",
      difficulty: 2,
      prompt: `<p>For <b>2025</b>, find the months whose delivered revenue is above the <b>2025 monthly average</b>.
      Revenue = SUM(quantity × unit_price × (1 − discount)) over items of <code>'delivered'</code> orders. Columns: <b>month</b> (<code>'YYYY-MM'</code>), <b>revenue</b> (rounded to 2 decimals).</p>`,
      hint: ["CTE 1: monthly revenue for 2025.", "Main query: WHERE revenue &gt; (SELECT AVG(revenue) FROM monthly)."],
      solutions: [
        { sql: `WITH monthly AS (\n    SELECT strftime('%Y-%m', o.order_date) AS month,\n           SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS revenue\n    FROM orders o\n    JOIN order_items oi ON oi.order_id = o.order_id\n    WHERE o.status = 'delivered' AND o.order_date LIKE '2025%'\n    GROUP BY month\n)\nSELECT month, ROUND(revenue, 2) AS revenue\nFROM monthly\nWHERE revenue > (SELECT AVG(revenue) FROM monthly);`, note: "The CTE is used twice: once as the main table and once inside the subquery." },
        { label: "chained CTEs", sql: `WITH monthly AS (\n    SELECT strftime('%Y-%m', o.order_date) AS month,\n           SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS revenue\n    FROM orders o\n    JOIN order_items oi ON oi.order_id = o.order_id\n    WHERE o.status = 'delivered' AND o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01'\n    GROUP BY month\n),\nbenchmark AS (\n    SELECT AVG(revenue) AS avg_rev FROM monthly\n)\nSELECT m.month, ROUND(m.revenue, 2)\nFROM monthly m\nCROSS JOIN benchmark b\nWHERE m.revenue > b.avg_rev;` },
      ],
    },
    {
      id: "w9-04",
      title: "Count to ten",
      difficulty: 1,
      prompt: `<p>Without using any table, return the numbers <b>1 to 10</b>, one per row, in a column <b>n</b>. Use a recursive CTE.</p>`,
      hint: "Anchor <code>SELECT 1</code>, recursive member <code>SELECT n + 1 FROM nums WHERE n &lt; 10</code>.",
      solutions: [
        { sql: `WITH RECURSIVE nums(n) AS (\n    SELECT 1\n    UNION ALL\n    SELECT n + 1 FROM nums WHERE n < 10\n)\nSELECT n FROM nums;` },
        { label: "LIMIT as the brake", sql: `WITH RECURSIVE nums(n) AS (\n    SELECT 1\n    UNION ALL\n    SELECT n + 1 FROM nums\n)\nSELECT n FROM nums LIMIT 10;`, note: "SQLite stops generating rows once the LIMIT is reached. Handy, but a WHERE inside the CTE is the portable, safe habit." },
        { label: "preview: World 8", sql: `SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5\nUNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8 UNION ALL SELECT 9 UNION ALL SELECT 10;`, note: "Works, but imagine doing this for 1000 numbers." },
      ],
    },
    {
      id: "w9-05",
      title: "December calendar",
      difficulty: 2,
      prompt: `<p>Generate every date of <b>December 2025</b> (<code>'2025-12-01'</code> … <code>'2025-12-31'</code>) in a column <b>day</b>.</p>`,
      hint: "<code>date(day, '+1 day')</code> moves to the next date. Stop when you reach '2025-12-31'.",
      solutions: [
        { sql: `WITH RECURSIVE cal(day) AS (\n    SELECT '2025-12-01'\n    UNION ALL\n    SELECT date(day, '+1 day') FROM cal WHERE day < '2025-12-31'\n)\nSELECT day FROM cal;` },
        { label: "number series + offset", sql: `WITH RECURSIVE n(i) AS (\n    SELECT 0 UNION ALL SELECT i + 1 FROM n WHERE i < 30\n)\nSELECT date('2025-12-01', '+' || i || ' days') AS day FROM n;`, note: "Generate 0…30, then add that many days to the first day." },
      ],
      traps: [{ sql: `WITH RECURSIVE cal(day) AS (SELECT '2025-12-01' UNION ALL SELECT date(day, '+1 day') FROM cal WHERE day <= '2025-12-31') SELECT day FROM cal;` }],
    },
    {
      id: "w9-06",
      title: "Mind the gaps",
      difficulty: 3,
      prompt: `<p>The Australia team wants orders per month for <b>every month from 2023-01 to 2025-12</b>, including months with <b>zero</b> orders
      (a plain GROUP BY would skip them). Count orders with <code>shipping_country = 'Australia'</code>.
      Columns: <b>month</b> (<code>'YYYY-MM'</code>), <b>orders</b>. Sort by month.</p>`,
      hint: ["Generate the 36 months with a recursive CTE: start at '2023-01-01' and use date(m, '+1 month').", "LEFT JOIN orders on strftime('%Y-%m', order_date) = the month, and COUNT(o.order_id), not COUNT(*)."],
      ordered: true,
      solutions: [
        { sql: `WITH RECURSIVE months(m) AS (\n    SELECT '2023-01-01'\n    UNION ALL\n    SELECT date(m, '+1 month') FROM months WHERE m < '2025-12-01'\n)\nSELECT strftime('%Y-%m', m) AS month,\n       COUNT(o.order_id) AS orders\nFROM months\nLEFT JOIN orders o\n  ON strftime('%Y-%m', o.order_date) = strftime('%Y-%m', m)\n AND o.shipping_country = 'Australia'\nGROUP BY m\nORDER BY month;`, note: "The country filter goes in the <b>ON</b> clause. In WHERE it would remove the empty months again." },
        { label: "aggregate first, then join", sql: `WITH RECURSIVE months(m) AS (\n    SELECT '2023-01'\n    UNION ALL\n    SELECT strftime('%Y-%m', date(m || '-01', '+1 month')) FROM months WHERE m < '2025-12'\n),\naus AS (\n    SELECT strftime('%Y-%m', order_date) AS m, COUNT(*) AS n\n    FROM orders\n    WHERE shipping_country = 'Australia'\n    GROUP BY 1\n)\nSELECT months.m AS month, COALESCE(aus.n, 0) AS orders\nFROM months\nLEFT JOIN aus ON aus.m = months.m\nORDER BY month;`, note: "Pre-aggregating keeps the join small, and COALESCE turns the missing months into 0." },
      ],
      traps: [
        { sql: `SELECT strftime('%Y-%m', order_date), COUNT(*) FROM orders WHERE shipping_country = 'Australia' GROUP BY 1 ORDER BY 1;` },
        { sql: `WITH RECURSIVE months(m) AS (SELECT '2023-01-01' UNION ALL SELECT date(m, '+1 month') FROM months WHERE m < '2025-12-01') SELECT strftime('%Y-%m', m), COUNT(*) FROM months LEFT JOIN orders o ON strftime('%Y-%m', o.order_date) = strftime('%Y-%m', m) AND o.shipping_country = 'Australia' GROUP BY m ORDER BY 1;` },
      ],
    },
    {
      id: "w9-07",
      title: "Org chart levels",
      difficulty: 2,
      prompt: `<p>HR wants each employee's level in the hierarchy: the CEO is level <b>1</b>, their direct reports level 2, and so on.
      Columns: <b>employee_id, first_name, job_title, level</b>.</p>`,
      hint: "Anchor: WHERE manager_id IS NULL with level 1. Recursive member: join employees whose manager_id = a row already found, level + 1.",
      solutions: [
        { sql: `WITH RECURSIVE org AS (\n    SELECT employee_id, first_name, job_title, 1 AS level\n    FROM employees\n    WHERE manager_id IS NULL\n    UNION ALL\n    SELECT e.employee_id, e.first_name, e.job_title, org.level + 1\n    FROM employees e\n    JOIN org ON e.manager_id = org.employee_id\n)\nSELECT employee_id, first_name, job_title, level FROM org;` },
        { label: "walk upwards and count", sql: `WITH RECURSIVE up(start_id, cur_id) AS (\n    SELECT employee_id, employee_id FROM employees\n    UNION ALL\n    SELECT up.start_id, e.manager_id\n    FROM up JOIN employees e ON e.employee_id = up.cur_id\n    WHERE e.manager_id IS NOT NULL\n)\nSELECT e.employee_id, e.first_name, e.job_title, COUNT(*) AS level\nFROM up JOIN employees e ON e.employee_id = up.start_id\nGROUP BY e.employee_id;`, note: "From every employee, climb to the CEO. The number of steps (including yourself) is the level." },
      ],
    },
    {
      id: "w9-08",
      title: "Rahul's whole team",
      difficulty: 2,
      prompt: `<p>List everyone who reports to <b>Rahul Mehta (employee_id 2)</b>, directly <i>or indirectly</i> (not Rahul himself).
      Columns: <b>employee_id, first_name, last_name</b>.</p>`,
      hint: "Anchor: employees WHERE manager_id = 2. Then keep adding their reports.",
      solutions: [
        { sql: `WITH RECURSIVE team AS (\n    SELECT employee_id, first_name, last_name\n    FROM employees\n    WHERE manager_id = 2\n    UNION ALL\n    SELECT e.employee_id, e.first_name, e.last_name\n    FROM employees e\n    JOIN team t ON e.manager_id = t.employee_id\n)\nSELECT * FROM team;` },
        { label: "start at Rahul, remove him later", sql: `WITH RECURSIVE team AS (\n    SELECT employee_id, first_name, last_name FROM employees WHERE employee_id = 2\n    UNION ALL\n    SELECT e.employee_id, e.first_name, e.last_name\n    FROM employees e JOIN team t ON e.manager_id = t.employee_id\n)\nSELECT * FROM team WHERE employee_id <> 2;` },
      ],
      traps: [{ sql: `SELECT employee_id, first_name, last_name FROM employees WHERE manager_id = 2;` }],
    },
    {
      id: "w9-09",
      title: "Chain of command",
      difficulty: 3,
      prompt: `<p>For every employee, show the path of first names from the CEO down to them, joined with <code>' &gt; '</code>
      (e.g. <code>Sofia &gt; Rahul &gt; Kiran &gt; Neha</code>; the CEO's path is just <code>Sofia</code>).
      Columns: <b>employee_id, path</b>.</p>`,
      hint: "Carry a text column through the recursion: anchor path = first_name, recursive path = org.path || ' &gt; ' || e.first_name.",
      solutions: [
        { sql: `WITH RECURSIVE org AS (\n    SELECT employee_id, first_name AS path\n    FROM employees\n    WHERE manager_id IS NULL\n    UNION ALL\n    SELECT e.employee_id, org.path || ' > ' || e.first_name\n    FROM employees e\n    JOIN org ON e.manager_id = org.employee_id\n)\nSELECT employee_id, path FROM org;` },
        { label: "build it bottom-up", sql: `WITH RECURSIVE up AS (\n    SELECT employee_id AS start_id, manager_id, first_name AS path\n    FROM employees\n    UNION ALL\n    SELECT up.start_id, m.manager_id, m.first_name || ' > ' || up.path\n    FROM up JOIN employees m ON m.employee_id = up.manager_id\n)\nSELECT start_id AS employee_id, path\nFROM up\nWHERE manager_id IS NULL;`, note: "Climb from each employee to the top, prepending names. Keep only the row that reached the CEO (no further manager)." },
      ],
    },
    {
      id: "w9-10",
      title: "Category breadcrumbs",
      difficulty: 3,
      prompt: `<p>The website needs breadcrumbs. For every category show <b>category_id</b> and <b>full_path</b> from the top-level category down,
      joined with <code>' &gt; '</code>, e.g. <code>Electronics &gt; Accessories &gt; Chargers &amp; Cables</code>. Top-level categories are just their own name.</p>`,
      hint: "Same as the org chart: anchor parent_category_id IS NULL, then children of rows already found.",
      solutions: [
        { sql: `WITH RECURSIVE tree AS (\n    SELECT category_id, name AS full_path\n    FROM categories\n    WHERE parent_category_id IS NULL\n    UNION ALL\n    SELECT c.category_id, t.full_path || ' > ' || c.name\n    FROM categories c\n    JOIN tree t ON c.parent_category_id = t.category_id\n)\nSELECT category_id, full_path FROM tree;` },
        { label: "self-joins (fixed depth)", sql: `SELECT c.category_id,\n       COALESCE(gp.name || ' > ', '') || COALESCE(p.name || ' > ', '') || c.name AS full_path\nFROM categories c\nLEFT JOIN categories p  ON p.category_id  = c.parent_category_id\nLEFT JOIN categories gp ON gp.category_id = p.parent_category_id;`, note: "Works only because the tree is at most 3 levels deep. A 4th level would need another join. Recursion handles any depth." },
      ],
    },
    {
      id: "w9-11",
      title: "BOSS: Referral roots",
      difficulty: 4,
      prompt: `<p>Growth team question: referrals form chains (A invited B, B invited C…). For every customer who <b>was referred</b>, find the
      <b>root referrer</b> (the person at the top of their chain, who was not referred by anyone) and the <b>depth</b>: 1 if the root invited them directly, 2 if via one person, and so on.
      Columns: <b>customer_id, root_referrer_id, depth</b>.</p>`,
      hint: ["Anchor: customers with referred_by IS NULL. They are roots: root = customer_id, depth = 0.", "Recursive: customers whose referred_by is a row already found. Keep the root, depth + 1. Finally keep depth ≥ 1."],
      solutions: [
        { label: "top-down", sql: `WITH RECURSIVE chain AS (\n    SELECT customer_id, customer_id AS root_referrer_id, 0 AS depth\n    FROM customers\n    WHERE referred_by IS NULL\n    UNION ALL\n    SELECT c.customer_id, ch.root_referrer_id, ch.depth + 1\n    FROM customers c\n    JOIN chain ch ON c.referred_by = ch.customer_id\n)\nSELECT customer_id, root_referrer_id, depth\nFROM chain\nWHERE depth >= 1;` },
        { label: "bottom-up", sql: `WITH RECURSIVE up AS (\n    SELECT customer_id AS start_id, referred_by AS cur, 1 AS depth\n    FROM customers\n    WHERE referred_by IS NOT NULL\n    UNION ALL\n    SELECT up.start_id, c.referred_by, up.depth + 1\n    FROM up JOIN customers c ON c.customer_id = up.cur\n    WHERE c.referred_by IS NOT NULL\n)\nSELECT start_id AS customer_id, cur AS root_referrer_id, depth\nFROM up u\nWHERE NOT EXISTS (SELECT 1 FROM up u2 WHERE u2.start_id = u.start_id AND u2.depth > u.depth);`, note: "Climb from each referred customer. The last step reached (largest depth) is the root." },
      ],
      traps: [{ sql: `SELECT customer_id, referred_by, 1 FROM customers WHERE referred_by IS NOT NULL;` }],
    },
    {
      id: "w9-12",
      title: "BOSS: Team payroll",
      difficulty: 4,
      prompt: `<p>Finance wants, for every <b>manager</b> (anyone with at least one report), the size and cost of their <b>whole</b> team below them
      (direct and indirect reports, not the manager themself).
      Columns: <b>employee_id, first_name, team_size, team_salary</b>.</p>`,
      hint: ["Build every (boss, subordinate) pair: anchor = (manager_id, employee_id); recursive = go one level up from the boss.", "Then GROUP BY boss: COUNT(*) and SUM of the subordinates' salary."],
      solutions: [
        { label: "ancestor pairs", sql: `WITH RECURSIVE pairs(boss_id, emp_id) AS (\n    SELECT manager_id, employee_id\n    FROM employees\n    WHERE manager_id IS NOT NULL\n    UNION ALL\n    SELECT m.manager_id, p.emp_id\n    FROM pairs p\n    JOIN employees m ON m.employee_id = p.boss_id\n    WHERE m.manager_id IS NOT NULL\n)\nSELECT b.employee_id, b.first_name,\n       COUNT(*) AS team_size,\n       SUM(e.salary) AS team_salary\nFROM pairs p\nJOIN employees b ON b.employee_id = p.boss_id\nJOIN employees e ON e.employee_id = p.emp_id\nGROUP BY b.employee_id, b.first_name;`, note: "Every (boss, subordinate) pair at any distance. This structure is called a <i>transitive closure</i>." },
        { label: "walk down from every employee", sql: `WITH RECURSIVE down(root_id, emp_id, salary) AS (\n    SELECT m.employee_id, e.employee_id, e.salary\n    FROM employees m JOIN employees e ON e.manager_id = m.employee_id\n    UNION ALL\n    SELECT d.root_id, e.employee_id, e.salary\n    FROM down d JOIN employees e ON e.manager_id = d.emp_id\n)\nSELECT r.employee_id, r.first_name, COUNT(*) AS team_size, SUM(d.salary) AS team_salary\nFROM down d JOIN employees r ON r.employee_id = d.root_id\nGROUP BY r.employee_id, r.first_name;` },
      ],
    },
  ],
});
