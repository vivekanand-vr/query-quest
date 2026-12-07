SQLG.world({
  id: 10,
  title: "Window Functions",
  icon: "chart-line",
  tagline: "Rankings, running totals, moving averages and comparing a row with its neighbours, while keeping every row.",
  keywords: ["OVER", "PARTITION BY", "ROW_NUMBER", "RANK", "DENSE_RANK", "NTILE", "LAG", "LEAD", "FIRST_VALUE", "LAST_VALUE", "NTH_VALUE", "ROWS BETWEEN", "RANGE", "WINDOW", "PERCENT_RANK", "CUME_DIST"],
  lesson: `
<p>The CEO asks: <i>"Show me every employee, their salary, <b>and</b> how they rank in their department."</i>
<code>GROUP BY</code> can't do this, because it squashes each department into one row. <b>Window functions</b> calculate across a group of rows <b>and keep every row</b>.
They are the most powerful tool in analytics SQL, and the most popular interview topic.</p>

<h2>GROUP BY vs a window</h2>
<p>Input (a few rows of <code>employees</code>):</p>
<table><tr><th>first_name</th><th>department</th><th>salary</th></tr>
<tr><td>Grace</td><td>Sales</td><td>120000</td></tr><tr><td>Felix</td><td>Sales</td><td>115000</td></tr>
<tr><td>Kiran</td><td>Engineering</td><td>140000</td></tr><tr><td>Neha</td><td>Engineering</td><td>118000</td></tr></table>
<table><tr><th>GROUP BY department → 2 rows</th><th>AVG(salary) OVER (PARTITION BY department) → 4 rows</th></tr>
<tr><td><pre class="sql norun">department  | avg
Sales       | 117500
Engineering | 129000</pre></td>
<td><pre class="sql norun">first_name | department  | salary | dept_avg
Grace      | Sales       | 120000 | 117500
Felix      | Sales       | 115000 | 117500
Kiran      | Engineering | 140000 | 129000
Neha       | Engineering | 118000 | 129000</pre></td></tr></table>

<h2>The OVER clause</h2>
<pre class="sql norun">function(...) OVER (
    PARTITION BY col      -- optional: split rows into groups ("windows"); calculations restart in each one
    ORDER BY col          -- optional: order of rows inside each window
    ROWS BETWEEN ...      -- optional: the "frame", i.e. which rows around the current row are used
)</pre>
<ul>
<li><code>OVER ()</code> with empty brackets means the window is the whole result.</li>
<li><code>PARTITION BY</code> is like GROUP BY, but nothing is collapsed.</li>
<li>The window's <code>ORDER BY</code> is independent of the query's final <code>ORDER BY</code>.</li>
</ul>
<pre class="sql">SELECT first_name, department, salary,
       AVG(salary) OVER (PARTITION BY department) AS dept_avg,
       SUM(salary) OVER ()                        AS company_payroll
FROM employees;</pre>

<h2>Ranking functions</h2>
<table>
<tr><th>Function</th><th>What it does</th><th>Salaries 175k, 140k, 140k, 121k</th></tr>
<tr><td><code>ROW_NUMBER()</code></td><td>1, 2, 3… always unique, so ties are split arbitrarily (add a tie-breaker!)</td><td>1, 2, 3, 4</td></tr>
<tr><td><code>RANK()</code></td><td>ties share a rank, then it <b>skips</b> (like Olympic medals)</td><td>1, 2, 2, 4</td></tr>
<tr><td><code>DENSE_RANK()</code></td><td>ties share a rank, <b>no gaps</b></td><td>1, 2, 2, 3</td></tr>
<tr><td><code>NTILE(n)</code></td><td>splits the rows into n buckets of (almost) equal size</td><td>NTILE(2): 1, 1, 2, 2</td></tr>
<tr><td><code>PERCENT_RANK()</code></td><td>(rank − 1) / (rows − 1), from 0 to 1</td><td>0, 0.33, 0.33, 1</td></tr>
<tr><td><code>CUME_DIST()</code></td><td>share of rows ≤ this row (ties included)</td><td>0.25, 0.75, 0.75, 1</td></tr>
</table>
<p>Engineering has two managers on 140000. Watch how the three rankings treat them:</p>
<pre class="sql">SELECT first_name, salary,
       ROW_NUMBER() OVER (ORDER BY salary DESC, employee_id) AS row_num,
       RANK()       OVER (ORDER BY salary DESC)              AS rnk,
       DENSE_RANK() OVER (ORDER BY salary DESC)              AS dense_rnk
FROM employees
WHERE department = 'Engineering';</pre>
<p>With <code>PARTITION BY</code>, the numbering restarts in each group:</p>
<pre class="sql">SELECT department, first_name, salary,
       RANK() OVER (PARTITION BY department ORDER BY salary DESC) AS rank_in_dept
FROM employees;</pre>

<h2>Aggregate windows and running totals</h2>
<p>Any aggregate (<code>SUM AVG COUNT MIN MAX</code>) can be a window. Add <code>ORDER BY</code> inside OVER and it becomes <b>cumulative</b>:</p>
<pre class="sql">SELECT order_id, order_date,
       SUM(shipping_fee) OVER (ORDER BY order_date, order_id) AS running_shipping_fees
FROM orders
WHERE customer_id = 35;</pre>
<div class="warn"><b>The default frame and ties.</b> When OVER has an ORDER BY but no frame, the default is
<code>RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW</code>. <b>RANGE</b> means "every row whose ORDER BY value is ≤ mine", <b>including my ties</b>.
So rows with the same date all get the same running total. If you want one row at a time, say <code>ROWS</code>, or make the ORDER BY unique.</div>
<table><tr><th>signup_date</th><th>COUNT(*) OVER (ORDER BY signup_date)</th><th>… ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW</th></tr>
<tr><td>2022-12-01</td><td>33</td><td>33</td></tr>
<tr><td>2022-12-09</td><td><b>36</b></td><td>34</td></tr>
<tr><td>2022-12-09</td><td><b>36</b></td><td>35</td></tr>
<tr><td>2022-12-09</td><td><b>36</b></td><td>36</td></tr></table>

<h2>Explicit frames: ROWS BETWEEN</h2>
<pre class="sql norun">ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW     -- running total (row by row)
ROWS BETWEEN 2 PRECEDING AND CURRENT ROW             -- this row + the 2 before it (3-row moving window)
ROWS BETWEEN 1 PRECEDING AND 1 FOLLOWING             -- centred window
ROWS BETWEEN CURRENT ROW AND UNBOUNDED FOLLOWING     -- from here to the end
ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING  -- the whole partition
ROWS 2 PRECEDING                                     -- short form of "BETWEEN 2 PRECEDING AND CURRENT ROW"</pre>
<ul><li><b>ROWS</b> counts physical rows. <b>RANGE</b> works on values (peers with the same ORDER BY value move together). SQLite and PostgreSQL also have <b>GROUPS</b>.</li></ul>
<pre class="sql">WITH daily AS (
  SELECT date(order_date) AS day, COUNT(*) AS orders
  FROM orders
  WHERE order_date &gt;= '2025-12-01'
  GROUP BY day
)
SELECT day, orders,
       ROUND(AVG(orders) OVER (ORDER BY day ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 2) AS moving_avg_3
FROM daily;</pre>

<h2>LAG and LEAD: look at the previous / next row</h2>
<pre class="sql norun">LAG(column, offset = 1, default = NULL)  OVER (ORDER BY ...)   -- value from 'offset' rows before
LEAD(column, offset = 1, default = NULL) OVER (ORDER BY ...)   -- value from 'offset' rows after</pre>
<pre class="sql">SELECT order_id, order_date,
       LAG(order_date)  OVER (ORDER BY order_date, order_id) AS previous_order,
       LEAD(order_date) OVER (ORDER BY order_date, order_id) AS next_order,
       LAG(order_id, 2, 0) OVER (ORDER BY order_date, order_id) AS two_orders_back
FROM orders
WHERE customer_id = 35;</pre>
<p>This is the classic way to compute <b>month-over-month growth</b> or <b>days between purchases</b>, with no self-join needed.</p>

<h2>FIRST_VALUE, LAST_VALUE, NTH_VALUE</h2>
<pre class="sql">SELECT name, category_id, price,
       FIRST_VALUE(name) OVER (PARTITION BY category_id ORDER BY price, product_id) AS cheapest,
       LAST_VALUE(name)  OVER (PARTITION BY category_id ORDER BY price, product_id
                               ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING) AS priciest,
       NTH_VALUE(name, 2) OVER (PARTITION BY category_id ORDER BY price, product_id
                               ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING) AS second_cheapest
FROM products;</pre>
<div class="warn"><b>The LAST_VALUE trap:</b> with the default frame, the window ends at the <i>current row</i>, so <code>LAST_VALUE</code> just returns the current row's value.
Always give LAST_VALUE (and NTH_VALUE) a frame that reaches <code>UNBOUNDED FOLLOWING</code>, or use <code>FIRST_VALUE</code> with the order reversed (<code>DESC</code>).</div>

<h2>Named windows: the WINDOW clause</h2>
<pre class="sql">SELECT name, category_id, price,
       MIN(price) OVER w AS min_in_cat,
       MAX(price) OVER w AS max_in_cat,
       ROUND(AVG(price) OVER w, 2) AS avg_in_cat
FROM products
WINDOW w AS (PARTITION BY category_id);</pre>
<p><code>WINDOW</code> goes after HAVING and before ORDER BY. It saves you from repeating the same OVER(...) again and again.</p>

<h2>Where windows fit in query order</h2>
<p>Logical order: <code>FROM → WHERE → GROUP BY → HAVING → <b>window functions</b> → SELECT → DISTINCT → ORDER BY → LIMIT</code>.</p>
<ul>
<li>So you <b>cannot</b> use a window function in <code>WHERE</code>, <code>GROUP BY</code> or <code>HAVING</code>. Compute it in a CTE or subquery, then filter outside.</li>
<li>Windows run <i>after</i> GROUP BY, so you can window over aggregates: <code>SUM(SUM(x)) OVER ()</code> means the grand total of the group totals.</li>
</ul>
<pre class="sql">-- Top 2 earners per department: the classic "top-N per group" pattern
WITH ranked AS (
  SELECT department, first_name, salary,
         ROW_NUMBER() OVER (PARTITION BY department ORDER BY salary DESC, employee_id) AS rn
  FROM employees
)
SELECT department, first_name, salary
FROM ranked
WHERE rn &lt;= 2;</pre>
<div class="info"><b>Dialect notes.</b> Window functions work in PostgreSQL, SQL Server, Oracle, SQLite 3.25+ and MySQL 8+ (not MySQL 5.7).
Snowflake, BigQuery, DuckDB and Teradata add <code>QUALIFY</code> to filter on a window directly:
<code>SELECT … FROM employees QUALIFY ROW_NUMBER() OVER (PARTITION BY department ORDER BY salary DESC) = 1</code>.
That doesn't work here, so use the CTE pattern.</div>

<h2>Cheat sheet of patterns</h2>
<table>
<tr><th>Question</th><th>Pattern</th></tr>
<tr><td>Top N per group</td><td><code>ROW_NUMBER() OVER (PARTITION BY g ORDER BY x DESC)</code> in a CTE, then <code>WHERE rn &lt;= N</code></td></tr>
<tr><td>Latest row per group</td><td>Same, with <code>ORDER BY date DESC</code> and <code>rn = 1</code></td></tr>
<tr><td>Remove duplicates</td><td><code>ROW_NUMBER() OVER (PARTITION BY the duplicate key ORDER BY id)</code>, keep <code>rn = 1</code></td></tr>
<tr><td>% of total</td><td><code>100.0 * x / SUM(x) OVER ()</code></td></tr>
<tr><td>Running total</td><td><code>SUM(x) OVER (ORDER BY d ROWS UNBOUNDED PRECEDING)</code></td></tr>
<tr><td>Growth vs previous</td><td><code>x - LAG(x) OVER (ORDER BY d)</code></td></tr>
<tr><td>Moving average</td><td><code>AVG(x) OVER (ORDER BY d ROWS BETWEEN 6 PRECEDING AND CURRENT ROW)</code></td></tr>
</table>
`,
  challenges: [
    {
      id: "w10-01",
      title: "Price leaderboard",
      difficulty: 2,
      prompt: `<p>Number every product from most to least expensive. Columns: <b>name, price, position</b>, where position 1 is the most expensive. If two products have the same price, the lower <code>product_id</code> comes first.</p>`,
      hint: "<code>ROW_NUMBER() OVER (ORDER BY price DESC, product_id)</code>",
      solutions: [
        { sql: `SELECT name, price,\n       ROW_NUMBER() OVER (ORDER BY price DESC, product_id) AS position\nFROM products;` },
        { label: "without windows (correlated subquery)", sql: `SELECT p.name, p.price,\n       (SELECT COUNT(*)\n        FROM products p2\n        WHERE p2.price > p.price\n           OR (p2.price = p.price AND p2.product_id <= p.product_id)) AS position\nFROM products p;`, note: "Before windows existed, you counted how many rows come before this one. It works, but it's harder to read and re-scans the table for every row." },
      ],
    },
    {
      id: "w10-02",
      title: "Salary podium (with ties)",
      difficulty: 2,
      prompt: `<p>Rank all employees by salary, highest first. People with the same salary share a rank, and the next rank is <b>skipped</b> (1, 2, 2, 4…). Columns: <b>first_name, last_name, salary, salary_rank</b>.</p>`,
      hint: "Which ranking function leaves gaps after ties?",
      solutions: [
        { sql: `SELECT first_name, last_name, salary,\n       RANK() OVER (ORDER BY salary DESC) AS salary_rank\nFROM employees;` },
        { label: "without windows", sql: `SELECT e.first_name, e.last_name, e.salary,\n       1 + (SELECT COUNT(*) FROM employees e2 WHERE e2.salary > e.salary) AS salary_rank\nFROM employees e;`, note: "RANK = 1 + the number of rows strictly better than me." },
      ],
      traps: [
        { sql: `SELECT first_name, last_name, salary, DENSE_RANK() OVER (ORDER BY salary DESC) FROM employees;` },
        { sql: `SELECT first_name, last_name, salary, ROW_NUMBER() OVER (ORDER BY salary DESC, employee_id) FROM employees;` },
      ],
    },
    {
      id: "w10-03",
      title: "Rank inside each department",
      difficulty: 2,
      prompt: `<p>Within each department, rank employees by salary (highest first) using a rank with <b>no gaps</b> after ties (1, 2, 2, 3…). Columns: <b>department, first_name, last_name, salary, dept_rank</b>.</p>`,
      hint: "PARTITION BY restarts the numbering in each department. Which function doesn't skip numbers?",
      solutions: [
        { sql: `SELECT department, first_name, last_name, salary,\n       DENSE_RANK() OVER (PARTITION BY department ORDER BY salary DESC) AS dept_rank\nFROM employees;` },
        { label: "without windows", sql: `SELECT e.department, e.first_name, e.last_name, e.salary,\n       1 + (SELECT COUNT(DISTINCT e2.salary)\n            FROM employees e2\n            WHERE e2.department = e.department AND e2.salary > e.salary) AS dept_rank\nFROM employees e;`, note: "DENSE_RANK = 1 + the number of <i>distinct</i> higher salaries in the same department." },
      ],
      traps: [
        { sql: `SELECT department, first_name, last_name, salary, RANK() OVER (PARTITION BY department ORDER BY salary DESC) FROM employees;` },
        { sql: `SELECT department, first_name, last_name, salary, DENSE_RANK() OVER (ORDER BY salary DESC) FROM employees;` },
      ],
    },
    {
      id: "w10-04",
      title: "Above or below the department average?",
      difficulty: 2,
      prompt: `<p>For every employee show <b>first_name, last_name, department, salary, dept_avg</b> (average salary of their department, rounded to 2 decimals) and <b>diff_from_avg</b> = salary − department average (rounded to 2 decimals).</p>`,
      hint: "<code>AVG(salary) OVER (PARTITION BY department)</code> gives the average without collapsing rows.",
      solutions: [
        { sql: `SELECT first_name, last_name, department, salary,\n       ROUND(AVG(salary) OVER (PARTITION BY department), 2)          AS dept_avg,\n       ROUND(salary - AVG(salary) OVER (PARTITION BY department), 2) AS diff_from_avg\nFROM employees;` },
        { label: "named window", sql: `SELECT first_name, last_name, department, salary,\n       ROUND(AVG(salary) OVER d, 2)          AS dept_avg,\n       ROUND(salary - AVG(salary) OVER d, 2) AS diff_from_avg\nFROM employees\nWINDOW d AS (PARTITION BY department);` },
        { label: "join to a grouped subquery", sql: `SELECT e.first_name, e.last_name, e.department, e.salary,\n       ROUND(a.avg_sal, 2)            AS dept_avg,\n       ROUND(e.salary - a.avg_sal, 2) AS diff_from_avg\nFROM employees e\nJOIN (SELECT department, AVG(salary) AS avg_sal\n      FROM employees\n      GROUP BY department) a ON a.department = e.department;`, note: "The pre-window way: aggregate in a subquery, then join it back." },
      ],
    },
    {
      id: "w10-05",
      title: "Share of revenue by category",
      difficulty: 3,
      prompt: `<p>For each category that has sales, show <b>category</b> (category name), <b>revenue</b> and <b>pct_of_total</b>, the percentage of all revenue. Revenue = sum of <code>quantity * unit_price * (1 - discount)</code> over items of orders that are <b>not cancelled</b>. Round both numbers to 2 decimals (compute the percentage from the unrounded values).</p>`,
      hint: ["First compute revenue per category (JOIN + GROUP BY), e.g. in a CTE.", "Then <code>100.0 * revenue / SUM(revenue) OVER ()</code>."],
      solutions: [
        { sql: `WITH cat_rev AS (\n  SELECT c.name AS category,\n         SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS revenue\n  FROM order_items oi\n  JOIN orders o     ON o.order_id = oi.order_id\n  JOIN products p   ON p.product_id = oi.product_id\n  JOIN categories c ON c.category_id = p.category_id\n  WHERE o.status <> 'cancelled'\n  GROUP BY c.category_id, c.name\n)\nSELECT category,\n       ROUND(revenue, 2) AS revenue,\n       ROUND(100.0 * revenue / SUM(revenue) OVER (), 2) AS pct_of_total\nFROM cat_rev;` },
        { label: "window over an aggregate", sql: `SELECT c.name AS category,\n       ROUND(SUM(oi.quantity * oi.unit_price * (1 - oi.discount)), 2) AS revenue,\n       ROUND(100.0 * SUM(oi.quantity * oi.unit_price * (1 - oi.discount))\n             / SUM(SUM(oi.quantity * oi.unit_price * (1 - oi.discount))) OVER (), 2) AS pct_of_total\nFROM order_items oi\nJOIN orders o     ON o.order_id = oi.order_id\nJOIN products p   ON p.product_id = oi.product_id\nJOIN categories c ON c.category_id = p.category_id\nWHERE o.status <> 'cancelled'\nGROUP BY c.category_id, c.name;`, note: "Windows run after GROUP BY, so <code>SUM(SUM(x)) OVER ()</code> adds up all the group sums." },
        { label: "without windows (cross join the total)", sql: `WITH cat_rev AS (\n  SELECT c.name AS category,\n         SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS revenue\n  FROM order_items oi\n  JOIN orders o     ON o.order_id = oi.order_id\n  JOIN products p   ON p.product_id = oi.product_id\n  JOIN categories c ON c.category_id = p.category_id\n  WHERE o.status <> 'cancelled'\n  GROUP BY c.category_id, c.name\n)\nSELECT category, ROUND(revenue, 2),\n       ROUND(100.0 * revenue / t.total, 2)\nFROM cat_rev\nCROSS JOIN (SELECT SUM(revenue) AS total FROM cat_rev) t;` },
      ],
    },
    {
      id: "w10-06",
      title: "Running revenue in 2025",
      difficulty: 3,
      prompt: `<p>For each month of 2025 show <b>month</b> (<code>'YYYY-MM'</code>), <b>revenue</b> for that month and <b>running_total</b> since January. Use revenue of non-cancelled orders (as in the previous challenge, by <code>order_date</code>). Round both to 2 decimals. <b>Sort by month.</b></p>`,
      hint: ["Build monthly revenue with <code>strftime('%Y-%m', order_date)</code> in a CTE.", "<code>SUM(revenue) OVER (ORDER BY month)</code>"],
      ordered: true,
      solutions: [
        { sql: `WITH monthly AS (\n  SELECT strftime('%Y-%m', o.order_date) AS month,\n         SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS revenue\n  FROM orders o\n  JOIN order_items oi ON oi.order_id = o.order_id\n  WHERE o.status <> 'cancelled'\n    AND o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01'\n  GROUP BY month\n)\nSELECT month,\n       ROUND(revenue, 2) AS revenue,\n       ROUND(SUM(revenue) OVER (ORDER BY month ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW), 2) AS running_total\nFROM monthly\nORDER BY month;`, note: "Months are unique here, so the default RANGE frame would give the same result. Writing ROWS explicitly is still a good habit." },
        { label: "without windows (correlated subquery)", sql: `WITH monthly AS (\n  SELECT strftime('%Y-%m', o.order_date) AS month,\n         SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS revenue\n  FROM orders o\n  JOIN order_items oi ON oi.order_id = o.order_id\n  WHERE o.status <> 'cancelled'\n    AND o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01'\n  GROUP BY month\n)\nSELECT m.month, ROUND(m.revenue, 2),\n       ROUND((SELECT SUM(m2.revenue) FROM monthly m2 WHERE m2.month <= m.month), 2)\nFROM monthly m\nORDER BY m.month;` },
      ],
    },
    {
      id: "w10-07",
      title: "Cumulative signups (ties!)",
      difficulty: 3,
      prompt: `<p>Growth team: for every customer show <b>customer_id, signup_date, signups_so_far</b> = how many customers had signed up <b>on or before</b> that customer's signup date. Customers who signed up on the same day must get the same number.</p>`,
      hint: "Which frame (the default one!) treats rows with the same ORDER BY value as a group?",
      solutions: [
        { sql: `SELECT customer_id, signup_date,\n       COUNT(*) OVER (ORDER BY signup_date) AS signups_so_far\nFROM customers;`, note: "The default frame is <code>RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW</code>, which includes every row that has the same signup_date." },
        { label: "explicit RANGE", sql: `SELECT customer_id, signup_date,\n       COUNT(*) OVER (ORDER BY signup_date RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS signups_so_far\nFROM customers;` },
        { label: "without windows", sql: `SELECT c.customer_id, c.signup_date,\n       (SELECT COUNT(*) FROM customers c2 WHERE c2.signup_date <= c.signup_date) AS signups_so_far\nFROM customers c;` },
      ],
      traps: [
        { sql: `SELECT customer_id, signup_date, COUNT(*) OVER (ORDER BY signup_date, customer_id ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) FROM customers;` },
        { sql: `SELECT customer_id, signup_date, ROW_NUMBER() OVER (ORDER BY signup_date, customer_id) FROM customers;` },
      ],
    },
    {
      id: "w10-08",
      title: "3-month moving average",
      difficulty: 3,
      prompt: `<p>Smooth out the seasonality. For every month of <b>2024 and 2025</b> show <b>month</b> ('YYYY-MM'), <b>revenue</b> and <b>moving_avg_3m</b> = the average revenue of this month and the 2 months before it (for the first months of 2024, only the months that exist in the result). Non-cancelled orders only, both rounded to 2 decimals. <b>Sort by month.</b></p>`,
      hint: "<code>AVG(revenue) OVER (ORDER BY month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)</code>",
      ordered: true,
      solutions: [
        { sql: `WITH monthly AS (\n  SELECT strftime('%Y-%m', o.order_date) AS month,\n         SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS revenue\n  FROM orders o\n  JOIN order_items oi ON oi.order_id = o.order_id\n  WHERE o.status <> 'cancelled'\n    AND o.order_date >= '2024-01-01' AND o.order_date < '2026-01-01'\n  GROUP BY month\n)\nSELECT month,\n       ROUND(revenue, 2) AS revenue,\n       ROUND(AVG(revenue) OVER (ORDER BY month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 2) AS moving_avg_3m\nFROM monthly\nORDER BY month;` },
        { label: "without windows", sql: `WITH monthly AS (\n  SELECT strftime('%Y-%m', o.order_date) AS month,\n         SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS revenue\n  FROM orders o\n  JOIN order_items oi ON oi.order_id = o.order_id\n  WHERE o.status <> 'cancelled'\n    AND o.order_date >= '2024-01-01' AND o.order_date < '2026-01-01'\n  GROUP BY month\n)\nSELECT m.month, ROUND(m.revenue, 2),\n       ROUND((SELECT AVG(m2.revenue)\n              FROM monthly m2\n              WHERE m2.month BETWEEN strftime('%Y-%m', date(m.month || '-01', '-2 months')) AND m.month), 2)\nFROM monthly m\nORDER BY m.month;`, note: "Works because every month has sales. A ROWS frame counts rows; this version counts calendar months. They only agree when no month is missing." },
      ],
      traps: [
        { sql: `WITH monthly AS (SELECT strftime('%Y-%m', o.order_date) AS month, SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS revenue FROM orders o JOIN order_items oi ON oi.order_id = o.order_id WHERE o.status <> 'cancelled' AND o.order_date >= '2024-01-01' AND o.order_date < '2026-01-01' GROUP BY month) SELECT month, ROUND(revenue, 2), ROUND(AVG(revenue) OVER (ORDER BY month), 2) FROM monthly ORDER BY month;` },
      ],
    },
    {
      id: "w10-09",
      title: "Month-over-month growth",
      difficulty: 3,
      prompt: `<p>For every month in the data (2023–2025) show <b>month, revenue, prev_revenue</b> (the month before; NULL for the first month) and <b>growth_pct</b> = (revenue − prev_revenue) ÷ prev_revenue × 100. Non-cancelled orders only. Round the three numbers to 2 decimals (calculate from unrounded values). <b>Sort by month.</b></p>`,
      hint: "<code>LAG(revenue) OVER (ORDER BY month)</code> brings the previous row's value onto the current row.",
      ordered: true,
      solutions: [
        { sql: `WITH monthly AS (\n  SELECT strftime('%Y-%m', o.order_date) AS month,\n         SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS revenue\n  FROM orders o\n  JOIN order_items oi ON oi.order_id = o.order_id\n  WHERE o.status <> 'cancelled'\n  GROUP BY month\n),\nwith_prev AS (\n  SELECT month, revenue,\n         LAG(revenue) OVER (ORDER BY month) AS prev_revenue\n  FROM monthly\n)\nSELECT month,\n       ROUND(revenue, 2)      AS revenue,\n       ROUND(prev_revenue, 2) AS prev_revenue,\n       ROUND(100.0 * (revenue - prev_revenue) / prev_revenue, 2) AS growth_pct\nFROM with_prev\nORDER BY month;` },
        { label: "without windows (self-join on the previous month)", sql: `WITH monthly AS (\n  SELECT strftime('%Y-%m', o.order_date) AS month,\n         SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS revenue\n  FROM orders o\n  JOIN order_items oi ON oi.order_id = o.order_id\n  WHERE o.status <> 'cancelled'\n  GROUP BY month\n)\nSELECT m.month, ROUND(m.revenue, 2), ROUND(p.revenue, 2),\n       ROUND(100.0 * (m.revenue - p.revenue) / p.revenue, 2)\nFROM monthly m\nLEFT JOIN monthly p\n       ON p.month = strftime('%Y-%m', date(m.month || '-01', '-1 month'))\nORDER BY m.month;`, note: "A LEFT JOIN so the first month (which has no previous month) is kept." },
      ],
    },
    {
      id: "w10-10",
      title: "How often does our best customer buy?",
      difficulty: 3,
      prompt: `<p>Customer <b>35</b> orders the most. List all their orders with <b>order_id, order_date, days_since_previous</b> = whole calendar days between the <i>date part</i> of this order and of their previous order (NULL for their first order). Treat orders in order of <code>order_date</code>, then <code>order_id</code>.</p>`,
      hint: ["<code>LAG(order_date) OVER (ORDER BY order_date, order_id)</code>", "<code>julianday(date(a)) - julianday(date(b))</code> gives whole days."],
      solutions: [
        { sql: `SELECT order_id, order_date,\n       julianday(date(order_date))\n         - julianday(date(LAG(order_date) OVER (ORDER BY order_date, order_id))) AS days_since_previous\nFROM orders\nWHERE customer_id = 35;` },
        { label: "CTE first, then maths", sql: `WITH o AS (\n  SELECT order_id, order_date,\n         LAG(order_date) OVER (ORDER BY order_date, order_id) AS prev_date\n  FROM orders\n  WHERE customer_id = 35\n)\nSELECT order_id, order_date,\n       CAST(julianday(date(order_date)) - julianday(date(prev_date)) AS INTEGER)\nFROM o;` },
        { label: "without windows", sql: `SELECT o.order_id, o.order_date,\n       julianday(date(o.order_date)) - julianday(date(\n         (SELECT MAX(o2.order_date) FROM orders o2\n          WHERE o2.customer_id = 35 AND o2.order_date < o.order_date))) AS days_since_previous\nFROM orders o\nWHERE o.customer_id = 35;`, note: "The previous order = the latest order before this one. It works here because this customer never placed two orders at the same second." },
      ],
    },
    {
      id: "w10-11",
      title: "Who joined next?",
      difficulty: 2,
      prompt: `<p>HR builds a "new-joiner buddy" list. Within each department, order employees by <code>hire_date</code> (then <code>employee_id</code>). Show <b>department, first_name, hire_date, next_hire</b> = the first_name of the next person hired in the same department, or <code>'(nobody yet)'</code> if there is none.</p>`,
      hint: "<code>LEAD(column, offset, default)</code>: the third argument replaces the NULL at the end.",
      solutions: [
        { sql: `SELECT department, first_name, hire_date,\n       LEAD(first_name, 1, '(nobody yet)')\n         OVER (PARTITION BY department ORDER BY hire_date, employee_id) AS next_hire\nFROM employees;` },
        { label: "COALESCE instead of a default", sql: `SELECT department, first_name, hire_date,\n       COALESCE(LEAD(first_name) OVER (PARTITION BY department ORDER BY hire_date, employee_id),\n                '(nobody yet)') AS next_hire\nFROM employees;` },
        { label: "without windows", sql: `SELECT e.department, e.first_name, e.hire_date,\n       COALESCE((SELECT e2.first_name FROM employees e2\n                 WHERE e2.department = e.department\n                   AND (e2.hire_date > e.hire_date\n                        OR (e2.hire_date = e.hire_date AND e2.employee_id > e.employee_id))\n                 ORDER BY e2.hire_date, e2.employee_id\n                 LIMIT 1), '(nobody yet)') AS next_hire\nFROM employees e;` },
      ],
    },
    {
      id: "w10-12",
      title: "Top 2 sellers per category",
      difficulty: 3,
      prompt: `<p>For every category, find its <b>2 best-selling products</b> by units sold (sum of <code>quantity</code>, non-cancelled orders only). If two products sold the same number of units, the lower <code>product_id</code> wins. Columns: <b>category</b> (category name), <b>product</b> (product name), <b>units</b>. A category with only one product sold shows just one row.</p>`,
      hint: ["Units per product in a CTE.", "<code>ROW_NUMBER() OVER (PARTITION BY category ORDER BY units DESC, product_id)</code>, then keep rn ≤ 2 in an outer query."],
      solutions: [
        { sql: `WITH units AS (\n  SELECT p.product_id, p.name AS product, c.category_id, c.name AS category,\n         SUM(oi.quantity) AS units\n  FROM order_items oi\n  JOIN orders o     ON o.order_id = oi.order_id\n  JOIN products p   ON p.product_id = oi.product_id\n  JOIN categories c ON c.category_id = p.category_id\n  WHERE o.status <> 'cancelled'\n  GROUP BY p.product_id, p.name, c.category_id, c.name\n),\nranked AS (\n  SELECT *, ROW_NUMBER() OVER (PARTITION BY category_id ORDER BY units DESC, product_id) AS rn\n  FROM units\n)\nSELECT category, product, units\nFROM ranked\nWHERE rn <= 2;` },
        { label: "without windows", sql: `WITH units AS (\n  SELECT p.product_id, p.name AS product, c.category_id, c.name AS category,\n         SUM(oi.quantity) AS units\n  FROM order_items oi\n  JOIN orders o     ON o.order_id = oi.order_id\n  JOIN products p   ON p.product_id = oi.product_id\n  JOIN categories c ON c.category_id = p.category_id\n  WHERE o.status <> 'cancelled'\n  GROUP BY p.product_id, p.name, c.category_id, c.name\n)\nSELECT u.category, u.product, u.units\nFROM units u\nWHERE (SELECT COUNT(*) FROM units u2\n       WHERE u2.category_id = u.category_id\n         AND (u2.units > u.units OR (u2.units = u.units AND u2.product_id < u.product_id))) < 2;`, note: "Keep a product if fewer than 2 products in its category beat it." },
      ],
      traps: [
        { sql: `WITH units AS (SELECT p.product_id, p.name AS product, c.category_id, c.name AS category, SUM(oi.quantity) AS units FROM order_items oi JOIN orders o ON o.order_id = oi.order_id JOIN products p ON p.product_id = oi.product_id JOIN categories c ON c.category_id = p.category_id WHERE o.status <> 'cancelled' GROUP BY 1,2,3,4) SELECT category, product, units FROM units ORDER BY units DESC LIMIT 2;` },
      ],
    },
    {
      id: "w10-13",
      title: "Each customer's latest order",
      difficulty: 3,
      prompt: `<p>Support wants the <b>most recent order</b> of every customer who has ordered. Columns: <b>customer_id, order_id, order_date, status</b>.</p>`,
      hint: "ROW_NUMBER partitioned by customer, ordered by order_date DESC (then order_id DESC), keep rn = 1.",
      solutions: [
        { sql: `WITH ranked AS (\n  SELECT customer_id, order_id, order_date, status,\n         ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY order_date DESC, order_id DESC) AS rn\n  FROM orders\n)\nSELECT customer_id, order_id, order_date, status\nFROM ranked\nWHERE rn = 1;` },
        { label: "join to MAX per group", sql: `SELECT o.customer_id, o.order_id, o.order_date, o.status\nFROM orders o\nJOIN (SELECT customer_id, MAX(order_date) AS last_date\n      FROM orders\n      GROUP BY customer_id) m\n  ON m.customer_id = o.customer_id AND m.last_date = o.order_date;`, note: "A classic pre-window approach. If a customer had two orders at the exact same time, it would return both. The window version always returns exactly one." },
        { label: "NOT EXISTS a later order", sql: `SELECT o.customer_id, o.order_id, o.order_date, o.status\nFROM orders o\nWHERE NOT EXISTS (\n  SELECT 1 FROM orders o2\n  WHERE o2.customer_id = o.customer_id\n    AND (o2.order_date > o.order_date\n         OR (o2.order_date = o.order_date AND o2.order_id > o.order_id)));` },
      ],
    },
    {
      id: "w10-14",
      title: "Find the duplicate accounts",
      difficulty: 3,
      prompt: `<p>Some people signed up twice with the same email (only capitals or spaces differ). Normalise emails with <code>LOWER(TRIM(email))</code>. For every account that is <b>not</b> the first one (lowest <code>customer_id</code>) with its email, show <b>customer_id</b>, <b>clean_email</b> and <b>original_customer_id</b> (the lowest customer_id that uses that email).</p>`,
      hint: ["<code>ROW_NUMBER() OVER (PARTITION BY LOWER(TRIM(email)) ORDER BY customer_id)</code>: duplicates have rn &gt; 1.", "<code>FIRST_VALUE(customer_id)</code> or <code>MIN(customer_id)</code> over the same partition gives the original."],
      solutions: [
        { sql: `WITH c AS (\n  SELECT customer_id,\n         LOWER(TRIM(email)) AS clean_email,\n         ROW_NUMBER()  OVER (PARTITION BY LOWER(TRIM(email)) ORDER BY customer_id) AS rn,\n         FIRST_VALUE(customer_id) OVER (PARTITION BY LOWER(TRIM(email)) ORDER BY customer_id) AS original_customer_id\n  FROM customers\n)\nSELECT customer_id, clean_email, original_customer_id\nFROM c\nWHERE rn > 1;` },
        { label: "MIN as a window", sql: `SELECT customer_id, clean_email, original_customer_id\nFROM (SELECT customer_id,\n             LOWER(TRIM(email)) AS clean_email,\n             MIN(customer_id) OVER (PARTITION BY LOWER(TRIM(email))) AS original_customer_id\n      FROM customers)\nWHERE customer_id <> original_customer_id;` },
        { label: "without windows (join to GROUP BY)", sql: `SELECT c.customer_id, LOWER(TRIM(c.email)), g.first_id\nFROM customers c\nJOIN (SELECT LOWER(TRIM(email)) AS em, MIN(customer_id) AS first_id\n      FROM customers\n      GROUP BY LOWER(TRIM(email))) g ON g.em = LOWER(TRIM(c.email))\nWHERE c.customer_id > g.first_id;` },
      ],
      traps: [{ sql: `WITH c AS (SELECT customer_id, LOWER(TRIM(email)) AS e, ROW_NUMBER() OVER (PARTITION BY email ORDER BY customer_id) AS rn, MIN(customer_id) OVER (PARTITION BY email) AS f FROM customers) SELECT customer_id, e, f FROM c WHERE rn > 1;` }],
    },
    {
      id: "w10-15",
      title: "Customer spend quartiles",
      difficulty: 3,
      prompt: `<p>Split every customer who has spent money into <b>4 equal-sized groups</b> by total spend (1 = top spenders). Total spend = line revenue of their non-cancelled orders. Break ties by <code>customer_id</code>. Columns: <b>customer_id, total_spent</b> (rounded to 2 decimals), <b>quartile</b>.</p>`,
      hint: "<code>NTILE(4) OVER (ORDER BY total DESC, customer_id)</code>",
      solutions: [
        { sql: `WITH spend AS (\n  SELECT o.customer_id,\n         SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS total\n  FROM orders o\n  JOIN order_items oi ON oi.order_id = o.order_id\n  WHERE o.status <> 'cancelled'\n  GROUP BY o.customer_id\n)\nSELECT customer_id,\n       ROUND(total, 2) AS total_spent,\n       NTILE(4) OVER (ORDER BY total DESC, customer_id) AS quartile\nFROM spend;`, note: "When the rows don't divide evenly, NTILE makes the <i>first</i> buckets one row bigger." },
        { label: "NTILE by hand with ROW_NUMBER", sql: `WITH spend AS (\n  SELECT o.customer_id,\n         SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS total\n  FROM orders o\n  JOIN order_items oi ON oi.order_id = o.order_id\n  WHERE o.status <> 'cancelled'\n  GROUP BY o.customer_id\n),\nnumbered AS (\n  SELECT customer_id, total,\n         ROW_NUMBER() OVER (ORDER BY total DESC, customer_id) - 1 AS i,\n         COUNT(*) OVER () AS n\n  FROM spend\n)\nSELECT customer_id, ROUND(total, 2),\n       CASE WHEN i < (n % 4) * (n / 4 + 1)\n            THEN i / (n / 4 + 1) + 1\n            ELSE (i - (n % 4) * (n / 4 + 1)) / (n / 4) + (n % 4) + 1 END AS quartile\nFROM numbered;`, note: "This is what NTILE does internally: the first n % 4 buckets get one extra row. You'd never write this, but it shows why NTILE is handy." },
      ],
    },
    {
      id: "w10-16",
      title: "Cheapest and priciest in the aisle",
      difficulty: 3,
      prompt: `<p>For every product show <b>product_id, name, category_id, price, cheapest_in_category, priciest_in_category</b>: the <i>names</i> of the cheapest and most expensive product in the same category. If prices tie, the lower <code>product_id</code> counts as cheaper.</p>`,
      hint: ["FIRST_VALUE(name) over (PARTITION BY category_id ORDER BY price, product_id).", "LAST_VALUE needs <code>ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING</code>. Or use FIRST_VALUE with DESC ordering."],
      solutions: [
        { sql: `SELECT product_id, name, category_id, price,\n       FIRST_VALUE(name) OVER w AS cheapest_in_category,\n       LAST_VALUE(name)  OVER w AS priciest_in_category\nFROM products\nWINDOW w AS (PARTITION BY category_id ORDER BY price, product_id\n             ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING);` },
        { label: "FIRST_VALUE twice (reverse the order)", sql: `SELECT product_id, name, category_id, price,\n       FIRST_VALUE(name) OVER (PARTITION BY category_id ORDER BY price, product_id)                AS cheapest_in_category,\n       FIRST_VALUE(name) OVER (PARTITION BY category_id ORDER BY price DESC, product_id DESC) AS priciest_in_category\nFROM products;`, note: "This avoids the LAST_VALUE frame trap completely." },
        { label: "without windows", sql: `SELECT p.product_id, p.name, p.category_id, p.price,\n       (SELECT p2.name FROM products p2 WHERE p2.category_id = p.category_id\n        ORDER BY p2.price, p2.product_id LIMIT 1),\n       (SELECT p2.name FROM products p2 WHERE p2.category_id = p.category_id\n        ORDER BY p2.price DESC, p2.product_id DESC LIMIT 1)\nFROM products p;` },
      ],
      traps: [
        { sql: `SELECT product_id, name, category_id, price, FIRST_VALUE(name) OVER (PARTITION BY category_id ORDER BY price, product_id), LAST_VALUE(name) OVER (PARTITION BY category_id ORDER BY price, product_id) FROM products;` },
      ],
    },
    {
      id: "w10-17",
      title: "Price percentiles",
      difficulty: 2,
      prompt: `<p>Pricing wants to know where each product sits in the price range. Show <b>name, price, pct_rank</b> = <code>PERCENT_RANK()</code> by price (cheapest = 0) and <b>cume_dist</b> = <code>CUME_DIST()</code> by price, both rounded to 2 decimals.</p>`,
      hint: "Both functions take no arguments: <code>PERCENT_RANK() OVER (ORDER BY price)</code>.",
      solutions: [
        { sql: `SELECT name, price,\n       ROUND(PERCENT_RANK() OVER (ORDER BY price), 2) AS pct_rank,\n       ROUND(CUME_DIST()    OVER (ORDER BY price), 2) AS cume_dist\nFROM products;` },
        { label: "without windows (the formulas)", sql: `SELECT p.name, p.price,\n       ROUND((SELECT COUNT(*) FROM products p2 WHERE p2.price < p.price) * 1.0\n             / ((SELECT COUNT(*) FROM products) - 1), 2) AS pct_rank,\n       ROUND((SELECT COUNT(*) FROM products p2 WHERE p2.price <= p.price) * 1.0\n             / (SELECT COUNT(*) FROM products), 2) AS cume_dist\nFROM products p;`, note: "PERCENT_RANK = (rows strictly cheaper) / (n − 1). CUME_DIST = (rows cheaper or equal) / n." },
      ],
    },
    {
      id: "w10-18",
      title: "Third-highest salary per department",
      difficulty: 3,
      prompt: `<p>A famous interview question ("find the Nth highest salary"). For each department show <b>department</b> and <b>third_highest_salary</b>, the third-highest <i>distinct</i> salary. If two people share an amount, it counts once: for salaries 185000, 140000, 140000, 121000 the answer is 121000. Leave out departments with fewer than 3 distinct salaries.</p>`,
      hint: "DENSE_RANK treats equal salaries as one step, so keep the rows where it is 3 (and use DISTINCT).",
      solutions: [
        { sql: `WITH r AS (
  SELECT department, salary,
         DENSE_RANK() OVER (PARTITION BY department ORDER BY salary DESC) AS dr
  FROM employees
)
SELECT DISTINCT department, salary AS third_highest_salary
FROM r
WHERE dr = 3;` },
        { label: "without windows (count distinct higher salaries)", sql: `SELECT DISTINCT e.department, e.salary AS third_highest_salary
FROM employees e
WHERE (SELECT COUNT(DISTINCT e2.salary)
       FROM employees e2
       WHERE e2.department = e.department AND e2.salary > e.salary) = 2;`, note: "Exactly 2 distinct salaries above me means I'm the 3rd distinct salary." },
        { label: "NTH_VALUE over distinct salaries", sql: `WITH d AS (SELECT DISTINCT department, salary FROM employees),
n AS (
  SELECT department,
         NTH_VALUE(salary, 3) OVER (PARTITION BY department ORDER BY salary DESC
                                    ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING) AS third
  FROM d
)
SELECT DISTINCT department, third
FROM n
WHERE third IS NOT NULL;`, note: "NTH_VALUE returns NULL when the partition has fewer than N rows." },
      ],
      traps: [
        { sql: `WITH r AS (SELECT department, salary, ROW_NUMBER() OVER (PARTITION BY department ORDER BY salary DESC, employee_id) AS rn FROM employees) SELECT department, salary FROM r WHERE rn = 3;` },
        { sql: `WITH r AS (SELECT department, salary, RANK() OVER (PARTITION BY department ORDER BY salary DESC) AS rk FROM employees) SELECT DISTINCT department, salary FROM r WHERE rk = 3;` },
      ],
    },
    {
      id: "w10-19",
      title: "BOSS: The 80/20 rule",
      difficulty: 4,
      prompt: `<p>The CEO has heard that "20% of products make 80% of revenue". Check it for <b>2025</b> (non-cancelled orders, line revenue).
Rank products by 2025 revenue (highest first, ties broken by <code>product_id</code>) and return the products needed to <b>reach 80%</b> of total 2025 revenue:
every product whose cumulative share <i>before</i> it was still below 80% (so the product that crosses 80% is included).</p>
<p>Columns: <b>product</b> (name), <b>revenue</b>, <b>cumulative_pct</b> (cumulative revenue including this product ÷ total × 100). Round both to 2 decimals. <b>Sort from the highest revenue down.</b></p>`,
      hint: ["CTE 1: revenue per product in 2025.", "CTE 2: <code>SUM(revenue) OVER (ORDER BY revenue DESC, product_id ROWS UNBOUNDED PRECEDING)</code> as the running total, and <code>SUM(revenue) OVER ()</code> as the total.", "Keep rows where <code>running - revenue &lt; 0.8 * total</code>."],
      ordered: true,
      solutions: [
        { sql: `WITH rev AS (\n  SELECT p.product_id, p.name,\n         SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS revenue\n  FROM order_items oi\n  JOIN orders o   ON o.order_id = oi.order_id\n  JOIN products p ON p.product_id = oi.product_id\n  WHERE o.status <> 'cancelled'\n    AND o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01'\n  GROUP BY p.product_id, p.name\n),\ncum AS (\n  SELECT product_id, name, revenue,\n         SUM(revenue) OVER (ORDER BY revenue DESC, product_id ROWS UNBOUNDED PRECEDING) AS running,\n         SUM(revenue) OVER () AS total\n  FROM rev\n)\nSELECT name AS product,\n       ROUND(revenue, 2) AS revenue,\n       ROUND(100.0 * running / total, 2) AS cumulative_pct\nFROM cum\nWHERE running - revenue < 0.8 * total\nORDER BY revenue DESC, product_id;` },
        { label: "without windows", sql: `WITH rev AS (\n  SELECT p.product_id, p.name,\n         SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS revenue\n  FROM order_items oi\n  JOIN orders o   ON o.order_id = oi.order_id\n  JOIN products p ON p.product_id = oi.product_id\n  WHERE o.status <> 'cancelled'\n    AND o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01'\n  GROUP BY p.product_id, p.name\n),\ncum AS (\n  SELECT r.product_id, r.name, r.revenue,\n         (SELECT SUM(r2.revenue) FROM rev r2\n          WHERE r2.revenue > r.revenue\n             OR (r2.revenue = r.revenue AND r2.product_id <= r.product_id)) AS running,\n         (SELECT SUM(revenue) FROM rev) AS total\n  FROM rev r\n)\nSELECT name, ROUND(revenue, 2), ROUND(100.0 * running / total, 2)\nFROM cum\nWHERE running - revenue < 0.8 * total\nORDER BY revenue DESC, product_id;` },
      ],
      explain: "Compare how many products are on the list with the 52 products that sold. Is it really 20%?",
    },
    {
      id: "w10-20",
      title: "BOSS: Purchase rhythm of loyal customers",
      difficulty: 4,
      prompt: `<p>For every customer with <b>at least 10 non-cancelled orders</b>, show:
<b>customer_id</b>, <b>orders</b> (number of non-cancelled orders), <b>avg_gap_days</b> (average whole days between consecutive orders, rounded to 2 decimals) and <b>max_gap_days</b> (the longest gap).
Use the date part of <code>order_date</code>, consider non-cancelled orders only, and order them by <code>order_date, order_id</code>.</p>`,
      hint: ["CTE: for each non-cancelled order, <code>julianday(date(order_date)) - julianday(date(LAG(order_date) OVER (PARTITION BY customer_id ORDER BY order_date, order_id)))</code> = gap.", "Then GROUP BY customer_id: COUNT(*), AVG(gap), MAX(gap) (AVG and MAX ignore the NULL first gap), HAVING COUNT(*) &gt;= 10."],
      solutions: [
        { sql: `WITH gaps AS (\n  SELECT customer_id,\n         julianday(date(order_date))\n           - julianday(date(LAG(order_date) OVER (PARTITION BY customer_id ORDER BY order_date, order_id))) AS gap\n  FROM orders\n  WHERE status <> 'cancelled'\n)\nSELECT customer_id,\n       COUNT(*) AS orders,\n       ROUND(AVG(gap), 2) AS avg_gap_days,\n       MAX(gap) AS max_gap_days\nFROM gaps\nGROUP BY customer_id\nHAVING COUNT(*) >= 10;` },
        { label: "maths shortcut for the average + correlated MAX", sql: `WITH o AS (\n  SELECT customer_id, order_id, order_date FROM orders WHERE status <> 'cancelled'\n)\nSELECT a.customer_id,\n       COUNT(*) AS orders,\n       ROUND((julianday(date(MAX(a.order_date))) - julianday(date(MIN(a.order_date)))) / (COUNT(*) - 1), 2) AS avg_gap_days,\n       (SELECT MAX(julianday(date(x.order_date)) - julianday(date(\n                 (SELECT MAX(y.order_date) FROM o y\n                  WHERE y.customer_id = x.customer_id AND y.order_date < x.order_date))))\n        FROM o x WHERE x.customer_id = a.customer_id) AS max_gap_days\nFROM o a\nGROUP BY a.customer_id\nHAVING COUNT(*) >= 10;`, note: "The sum of all gaps simplifies to (last − first), so the average gap = (last − first) / (n − 1). The longest gap still needs the previous order of each order, and that is much easier with LAG." },
      ],
    },
  ],
});
