SQLG.world({
  id: 7,
  title: "Subqueries: Queries inside Queries",
  icon: "layers",
  tagline: "Use the answer of one query inside another: scalar, IN, EXISTS, correlated and derived tables.",
  keywords: ["(SELECT …)", "IN (subquery)", "NOT IN", "EXISTS", "NOT EXISTS", "correlated", "derived table", "ANY / ALL"],
  lesson: `
<p>The marketing lead asks: <i>"Which products cost more than the average product?"</i> You don't know the average yet,
but a query can work it out first. A <b>subquery</b> is a <code>SELECT</code> wrapped in parentheses and placed inside another query.
The inner query runs first (conceptually), and the outer query uses its answer.</p>

<h2>1. Scalar subqueries: one row, one column</h2>
<p>A subquery that returns exactly <b>one value</b> can be used anywhere a single value can: in <code>WHERE</code>, in <code>SELECT</code>, even in arithmetic.</p>
<pre class="sql">SELECT name, price
FROM products
WHERE price &gt; (SELECT AVG(price) FROM products);</pre>
<pre class="sql">SELECT name,
       price,
       (SELECT AVG(price) FROM products)          AS avg_price,
       price - (SELECT AVG(price) FROM products)  AS diff_from_avg
FROM products;</pre>
<div class="warn">If a "scalar" subquery returns several rows, PostgreSQL and SQL Server raise an error
(<i>"more than one row returned by a subquery used as an expression"</i>). SQLite and MySQL behave differently: SQLite silently uses the <b>first</b> row, and MySQL raises an error.
Make sure your scalar subquery really returns one value, usually by using an aggregate such as <code>MAX</code> or <code>AVG</code>.
If it returns <b>no rows</b>, the value is <code>NULL</code>.</div>

<h2>2. IN (subquery): a list of values</h2>
<p>A subquery that returns <b>one column, many rows</b> works as a list for <code>IN</code>.</p>
<pre class="sql">-- customers who placed at least one order in December 2025
SELECT customer_id, first_name, last_name
FROM customers
WHERE customer_id IN (SELECT customer_id
                      FROM orders
                      WHERE order_date &gt;= '2025-12-01');</pre>
<p><code>IN</code> ignores duplicates in the list, so each customer appears once even if they ordered five times.
A <code>JOIN</code> would repeat them, and you'd need <code>DISTINCT</code>.</p>

<h2>3. NOT IN and the NULL trap</h2>
<p><code>NOT IN</code> means "not equal to any value in the list". But <code>x &lt;&gt; NULL</code> is <b>unknown</b>, not true.
So if the list contains even <b>one NULL</b>, <code>NOT IN</code> is never true, and you get <b>zero rows</b>.</p>
<pre class="sql">-- 0 rows! customers.referred_by contains NULLs
SELECT COUNT(*) AS never_referred_anyone
FROM customers
WHERE customer_id NOT IN (SELECT referred_by FROM customers);</pre>
<pre class="sql">-- fixed: remove NULLs from the list
SELECT COUNT(*) AS never_referred_anyone
FROM customers
WHERE customer_id NOT IN (SELECT referred_by FROM customers WHERE referred_by IS NOT NULL);</pre>
<div class="tip">Rule of thumb: prefer <code>NOT EXISTS</code> over <code>NOT IN</code> with a subquery. It has no NULL trap and is usually just as fast.</div>

<h2>4. EXISTS / NOT EXISTS</h2>
<p><code>EXISTS (subquery)</code> is true if the subquery returns <b>at least one row</b>. It doesn't care what the columns are, which is why people write <code>SELECT 1</code>.
The database can stop at the first matching row, so EXISTS is often very efficient.</p>
<pre class="sql">-- suppliers that currently supply at least one active product
SELECT s.name
FROM suppliers s
WHERE EXISTS (SELECT 1
              FROM products p
              WHERE p.supplier_id = s.supplier_id
                AND p.is_active = 1);</pre>
<p>Notice <code>p.supplier_id = s.supplier_id</code>: the inner query refers to the outer row <code>s</code>. That makes it a…</p>

<h2>5. Correlated subqueries</h2>
<p>A <b>correlated</b> subquery uses a column from the outer query, so (logically) it is re-run <b>once per outer row</b>.
It's perfect for "compared to <i>its own</i> group" questions.</p>
<pre class="sql">-- products more expensive than the average of THEIR OWN category
SELECT p.name, p.category_id, p.price
FROM products p
WHERE p.price &gt; (SELECT AVG(p2.price)
                 FROM products p2
                 WHERE p2.category_id = p.category_id);</pre>
<div class="info">Aliases (<code>p</code>, <code>p2</code>) are essential when the same table appears inside and outside. Otherwise <code>category_id = category_id</code> would compare a column with itself and always be true.</div>

<h2>6. Derived tables: a subquery in FROM</h2>
<p>A subquery in <code>FROM</code> acts as a temporary table. Give it an alias (required in PostgreSQL and MySQL, and good style everywhere).
This is how you aggregate twice, e.g. "the average of per-order totals".</p>
<pre class="sql">SELECT ROUND(AVG(order_total), 2) AS avg_order_value
FROM (SELECT order_id,
             SUM(quantity * unit_price * (1 - discount)) AS order_total
      FROM order_items
      GROUP BY order_id) AS t;</pre>
<p>You can also <code>JOIN</code> to a derived table:</p>
<pre class="sql">SELECT p.name, p.price, c.avg_price
FROM products p
JOIN (SELECT category_id, AVG(price) AS avg_price
      FROM products
      GROUP BY category_id) AS c
  ON c.category_id = p.category_id;</pre>

<h2>7. Subqueries in HAVING</h2>
<pre class="sql">-- brands with more products than the average brand
SELECT brand, COUNT(*) AS n
FROM products
WHERE brand IS NOT NULL
GROUP BY brand
HAVING COUNT(*) &gt; (SELECT AVG(cnt)
                   FROM (SELECT COUNT(*) AS cnt
                         FROM products
                         WHERE brand IS NOT NULL
                         GROUP BY brand));</pre>

<h2>8. ANY / ALL (and how to live without them)</h2>
<p>Standard SQL has <code>&gt; ALL (subquery)</code> ("bigger than every value") and <code>&gt; ANY (subquery)</code> ("bigger than at least one").
PostgreSQL, MySQL and SQL Server support them, but <b>SQLite does not</b>. Rewrite them with MAX/MIN:</p>
<table>
<tr><th>Standard</th><th>Equivalent</th></tr>
<tr><td><code>x &gt; ALL (SELECT v …)</code></td><td><code>x &gt; (SELECT MAX(v) …)</code></td></tr>
<tr><td><code>x &lt; ALL (SELECT v …)</code></td><td><code>x &lt; (SELECT MIN(v) …)</code></td></tr>
<tr><td><code>x &gt; ANY (SELECT v …)</code></td><td><code>x &gt; (SELECT MIN(v) …)</code></td></tr>
<tr><td><code>x = ANY (SELECT v …)</code></td><td><code>x IN (SELECT v …)</code></td></tr>
</table>
<div class="warn">These rewrites differ in edge cases: <code>&gt; ALL</code> of an <i>empty</i> list is true, but <code>&gt; (SELECT MAX…)</code> of nothing is NULL, so it's false. NULLs inside the list behave differently too.</div>

<h2>9. Where can a subquery go?</h2>
<table>
<tr><th>Place</th><th>Must return</th><th>Example use</th></tr>
<tr><td><code>SELECT</code> list</td><td>one value per outer row</td><td>"show the average next to each row"</td></tr>
<tr><td><code>WHERE</code> / <code>HAVING</code> with <code>= &lt; &gt;</code></td><td>one value</td><td>"above average"</td></tr>
<tr><td><code>WHERE … IN</code></td><td>one column</td><td>"customers who…"</td></tr>
<tr><td><code>WHERE EXISTS</code></td><td>anything (rows are only counted)</td><td>"has at least one…"</td></tr>
<tr><td><code>FROM</code> / <code>JOIN</code></td><td>a whole table</td><td>aggregate of aggregates</td></tr>
</table>

<h2>10. Subquery or JOIN?</h2>
<ul>
<li>Use a <b>JOIN</b> when you need <b>columns from both tables</b> in the output.</li>
<li>Use <b>IN / EXISTS</b> when you only need to <b>filter</b> ("has / has not"). They never duplicate rows.</li>
<li>Use a <b>derived table</b> when you need to aggregate first and then join or aggregate again.</li>
<li>Modern optimizers often turn IN/EXISTS into joins internally ("semi-joins"), so pick the <b>most readable</b> version first and measure with <code>EXPLAIN</code> if it's slow.</li>
<li>Correlated subqueries in the <code>SELECT</code> list can be slow on big tables (one lookup per row). An index on the correlated column, or a JOIN to a pre-aggregated derived table, fixes it.</li>
</ul>
<div class="tip">World 9 (CTEs) gives subqueries a name with <code>WITH</code>, which makes nested queries much easier to read.</div>
`,
  challenges: [
    {
      id: "w7-01",
      title: "Above average",
      difficulty: 1,
      prompt: `<p>Which products cost more than the average price of all products? Show <b>name, price</b>.</p>`,
      hint: "Compare price with <code>(SELECT AVG(price) FROM products)</code>.",
      solutions: [
        { sql: `SELECT name, price\nFROM products\nWHERE price > (SELECT AVG(price) FROM products);` },
        { label: "join to a derived table", sql: `SELECT p.name, p.price\nFROM products p\nCROSS JOIN (SELECT AVG(price) AS avg_price FROM products) a\nWHERE p.price > a.avg_price;`, note: "The derived table has one row, so CROSS JOIN just attaches the average to every product." },
        { label: "preview: World 9", sql: `WITH a AS (SELECT AVG(price) AS avg_price FROM products)\nSELECT name, price\nFROM products, a\nWHERE price > a.avg_price;` },
      ],
      traps: [{ sql: `SELECT name, price FROM products WHERE price > 100;` }],
    },
    {
      id: "w7-02",
      title: "How far from average?",
      difficulty: 1,
      prompt: `<p>For every product show <b>name, price</b> and <b>diff_from_avg</b> = price minus the average product price, rounded to 2 decimals.</p>`,
      hint: "A scalar subquery can sit inside an expression in the SELECT list.",
      solutions: [
        { sql: `SELECT name, price,\n       ROUND(price - (SELECT AVG(price) FROM products), 2) AS diff_from_avg\nFROM products;` },
        { label: "cross join", sql: `SELECT p.name, p.price, ROUND(p.price - a.avg_price, 2) AS diff_from_avg\nFROM products p\nCROSS JOIN (SELECT AVG(price) AS avg_price FROM products) a;` },
        { label: "preview: World 10", sql: `SELECT name, price, ROUND(price - AVG(price) OVER (), 2) AS diff_from_avg\nFROM products;`, note: "A window function computes the average without collapsing rows." },
      ],
    },
    {
      id: "w7-03",
      title: "The priciest product",
      difficulty: 1,
      prompt: `<p>Show the <b>name, price</b> of the product(s) with the highest price. If several products shared the top price, all of them should appear.</p>`,
      hint: "<code>WHERE price = (SELECT MAX(price) FROM products)</code>",
      solutions: [
        { sql: `SELECT name, price\nFROM products\nWHERE price = (SELECT MAX(price) FROM products);`, note: "Returns <i>all</i> products tied for the maximum." },
        { label: "ORDER BY + LIMIT", sql: `SELECT name, price\nFROM products\nORDER BY price DESC\nLIMIT 1;`, note: "Works here because the top price is unique, but it would silently drop ties. The subquery version is safer." },
      ],
    },
    {
      id: "w7-04",
      title: "November 2025 shoppers",
      difficulty: 2,
      prompt: `<p>Black Friday campaign review: which customers placed at least one order in <b>November 2025</b>? Show <b>customer_id, first_name, last_name</b>, one row per customer.</p>`,
      hint: "<code>WHERE customer_id IN (SELECT customer_id FROM orders WHERE …)</code>",
      solutions: [
        { sql: `SELECT customer_id, first_name, last_name\nFROM customers\nWHERE customer_id IN (SELECT customer_id\n                      FROM orders\n                      WHERE order_date >= '2025-11-01'\n                        AND order_date < '2025-12-01');` },
        { label: "EXISTS", sql: `SELECT c.customer_id, c.first_name, c.last_name\nFROM customers c\nWHERE EXISTS (SELECT 1 FROM orders o\n              WHERE o.customer_id = c.customer_id\n                AND strftime('%Y-%m', o.order_date) = '2025-11');` },
        { label: "JOIN + DISTINCT", sql: `SELECT DISTINCT c.customer_id, c.first_name, c.last_name\nFROM customers c\nJOIN orders o ON o.customer_id = c.customer_id\nWHERE o.order_date LIKE '2025-11-%';`, note: "Without DISTINCT, customers with several November orders would appear several times. IN and EXISTS never duplicate." },
      ],
      traps: [{ sql: `SELECT c.customer_id, c.first_name, c.last_name FROM customers c JOIN orders o ON o.customer_id = c.customer_id WHERE o.order_date LIKE '2025-11-%';` }],
    },
    {
      id: "w7-05",
      title: "Signed up, never bought",
      difficulty: 2,
      prompt: `<p>Find customers who have <b>never placed an order</b>. Show <b>customer_id, first_name, last_name</b>.</p>`,
      hint: "NOT EXISTS, NOT IN or LEFT JOIN … IS NULL all work here.",
      solutions: [
        { label: "NOT EXISTS", sql: `SELECT c.customer_id, c.first_name, c.last_name\nFROM customers c\nWHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id);`, note: "The safest pattern for 'has no …'." },
        { label: "NOT IN", sql: `SELECT customer_id, first_name, last_name\nFROM customers\nWHERE customer_id NOT IN (SELECT customer_id FROM orders);`, note: "Safe here only because <code>orders.customer_id</code> is NOT NULL." },
        { label: "anti-join", sql: `SELECT c.customer_id, c.first_name, c.last_name\nFROM customers c\nLEFT JOIN orders o ON o.customer_id = c.customer_id\nWHERE o.order_id IS NULL;` },
      ],
    },
    {
      id: "w7-06",
      title: "The NOT IN trap",
      difficulty: 3,
      prompt: `<p>ShopVerse's referral program: <code>customers.referred_by</code> holds the id of the customer who invited them (NULL if nobody did).
      List customers who have <b>never referred anyone</b>: <b>customer_id, first_name, last_name</b>.</p>
      <p>Be careful. The obvious <code>NOT IN</code> query returns nothing. Work out why!</p>`,
      hint: ["What does <code>5 NOT IN (1, 2, NULL)</code> evaluate to?", "Filter the NULLs out of the subquery, or use NOT EXISTS."],
      solutions: [
        { label: "NOT EXISTS", sql: `SELECT c.customer_id, c.first_name, c.last_name\nFROM customers c\nWHERE NOT EXISTS (SELECT 1 FROM customers r WHERE r.referred_by = c.customer_id);`, note: "For rows with NULL referred_by, <code>r.referred_by = c.customer_id</code> is simply not true, so NULLs can't break anything." },
        { label: "NOT IN, NULLs removed", sql: `SELECT customer_id, first_name, last_name\nFROM customers\nWHERE customer_id NOT IN (SELECT referred_by\n                          FROM customers\n                          WHERE referred_by IS NOT NULL);` },
        { label: "anti self-join", sql: `SELECT c.customer_id, c.first_name, c.last_name\nFROM customers c\nLEFT JOIN customers r ON r.referred_by = c.customer_id\nWHERE r.customer_id IS NULL;` },
      ],
      traps: [{ sql: `SELECT customer_id, first_name, last_name FROM customers WHERE customer_id NOT IN (SELECT referred_by FROM customers);` }],
      explain: "<code>x NOT IN (a, b, NULL)</code> means <code>x &lt;&gt; a AND x &lt;&gt; b AND x &lt;&gt; NULL</code>. The last part is UNKNOWN, so the whole condition can never be TRUE.",
    },
    {
      id: "w7-07",
      title: "One-star alarm",
      difficulty: 2,
      prompt: `<p>Quality control wants every product that has received <b>at least one 1-star review</b>. Show <b>product_id, name</b>, one row per product.</p>`,
      solutions: [
        { label: "EXISTS", sql: `SELECT p.product_id, p.name\nFROM products p\nWHERE EXISTS (SELECT 1 FROM reviews r\n              WHERE r.product_id = p.product_id AND r.rating = 1);` },
        { label: "IN", sql: `SELECT product_id, name\nFROM products\nWHERE product_id IN (SELECT product_id FROM reviews WHERE rating = 1);` },
        { label: "JOIN + DISTINCT", sql: `SELECT DISTINCT p.product_id, p.name\nFROM products p\nJOIN reviews r ON r.product_id = p.product_id\nWHERE r.rating = 1;` },
      ],
    },
    {
      id: "w7-08",
      title: "Pricey for its category",
      difficulty: 3,
      prompt: `<p>Which products are more expensive than the <b>average price of their own category</b>? Show <b>name, category_id, price</b>.</p>`,
      hint: ["You need a correlated subquery: the inner AVG must only look at the outer product's category.", "Alias the table twice: <code>products p</code> outside, <code>products p2</code> inside, then <code>WHERE p2.category_id = p.category_id</code>."],
      solutions: [
        { label: "correlated subquery", sql: `SELECT p.name, p.category_id, p.price\nFROM products p\nWHERE p.price > (SELECT AVG(p2.price)\n                 FROM products p2\n                 WHERE p2.category_id = p.category_id);` },
        { label: "join a derived table", sql: `SELECT p.name, p.category_id, p.price\nFROM products p\nJOIN (SELECT category_id, AVG(price) AS avg_price\n      FROM products\n      GROUP BY category_id) c ON c.category_id = p.category_id\nWHERE p.price > c.avg_price;`, note: "Computes every category average once, then joins. Often faster on big tables." },
        { label: "preview: World 10", sql: `SELECT name, category_id, price\nFROM (SELECT name, category_id, price,\n             AVG(price) OVER (PARTITION BY category_id) AS cat_avg\n      FROM products) t\nWHERE price > cat_avg;` },
      ],
      traps: [{ sql: `SELECT name, category_id, price FROM products WHERE price > (SELECT AVG(price) FROM products);` }],
    },
    {
      id: "w7-09",
      title: "Each customer's latest order",
      difficulty: 3,
      prompt: `<p>For every customer who has ordered, show their <b>most recent</b> order: <b>customer_id, order_id, order_date</b>.</p>`,
      hint: "Keep an order only if its order_date equals the MAX(order_date) of that same customer (correlated).",
      solutions: [
        { label: "correlated subquery", sql: `SELECT o.customer_id, o.order_id, o.order_date\nFROM orders o\nWHERE o.order_date = (SELECT MAX(o2.order_date)\n                      FROM orders o2\n                      WHERE o2.customer_id = o.customer_id);` },
        { label: "join to latest dates", sql: `SELECT o.customer_id, o.order_id, o.order_date\nFROM orders o\nJOIN (SELECT customer_id, MAX(order_date) AS last_date\n      FROM orders\n      GROUP BY customer_id) l\n  ON l.customer_id = o.customer_id AND l.last_date = o.order_date;` },
        { label: "preview: World 10", sql: `SELECT customer_id, order_id, order_date\nFROM (SELECT customer_id, order_id, order_date,\n             ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY order_date DESC) AS rn\n      FROM orders) t\nWHERE rn = 1;`, note: "The classic 'latest row per group' pattern. ROW_NUMBER always picks exactly one row, even with ties." },
      ],
    },
    {
      id: "w7-10",
      title: "Lines per order",
      difficulty: 2,
      prompt: `<p>On average, how many <b>lines</b> (rows in <code>order_items</code>) does an order have? Return one column <b>avg_lines</b>, rounded to 2 decimals.</p>`,
      hint: "First count lines per order in a subquery inside FROM, then AVG that count.",
      solutions: [
        { label: "derived table", sql: `SELECT ROUND(AVG(line_count), 2) AS avg_lines\nFROM (SELECT order_id, COUNT(*) AS line_count\n      FROM order_items\n      GROUP BY order_id) AS t;`, note: "Aggregate of an aggregate needs two levels. A derived table is the classic way." },
        { label: "ratio", sql: `SELECT ROUND(COUNT(*) * 1.0 / COUNT(DISTINCT order_id), 2) AS avg_lines\nFROM order_items;`, note: "Total lines ÷ number of orders gives the same answer here without a subquery. Mind the integer division (* 1.0)." },
      ],
      traps: [{ sql: `SELECT ROUND(COUNT(*) / COUNT(DISTINCT order_id), 2) FROM order_items;` }],
    },
    {
      id: "w7-11",
      title: "Crowded categories",
      difficulty: 3,
      prompt: `<p>Which categories have <b>more products than the average category</b>? Only count categories that have at least one product.
      Show <b>category_id, product_count</b>.</p>`,
      hint: ["GROUP BY category_id with HAVING COUNT(*) &gt; (…)", "The (…) is the AVG of per-category counts, which is a derived table inside the subquery."],
      solutions: [
        { sql: `SELECT category_id, COUNT(*) AS product_count\nFROM products\nGROUP BY category_id\nHAVING COUNT(*) > (SELECT AVG(cnt)\n                   FROM (SELECT COUNT(*) AS cnt\n                         FROM products\n                         GROUP BY category_id));` },
        { label: "ratio instead of nested", sql: `SELECT category_id, COUNT(*) AS product_count\nFROM products\nGROUP BY category_id\nHAVING COUNT(*) > (SELECT COUNT(*) * 1.0 / COUNT(DISTINCT category_id) FROM products);`, note: "Average products per category = all products ÷ distinct categories." },
      ],
    },
    {
      id: "w7-12",
      title: "Beats every Audio product",
      difficulty: 2,
      prompt: `<p>Show <b>name, price</b> of products more expensive than <b>every</b> product in the Audio category (<code>category_id = 4</code>).</p>
      <p>Other databases write this as <code>price &gt; ALL (SELECT …)</code>. SQLite doesn't support ALL, so find the equivalent.</p>`,
      hint: "Bigger than all of them = bigger than the biggest one.",
      solutions: [
        { sql: `SELECT name, price\nFROM products\nWHERE price > (SELECT MAX(price) FROM products WHERE category_id = 4);`, note: "In PostgreSQL/MySQL/SQL Server you could write <code>WHERE price &gt; ALL (SELECT price FROM products WHERE category_id = 4)</code>." },
        { label: "NOT EXISTS", sql: `SELECT p.name, p.price\nFROM products p\nWHERE NOT EXISTS (SELECT 1 FROM products a\n                  WHERE a.category_id = 4 AND a.price >= p.price);`, note: "'There is no Audio product at least as expensive as me.' This is exactly the logic of ALL." },
      ],
      traps: [{ sql: `SELECT name, price FROM products WHERE price > (SELECT MIN(price) FROM products WHERE category_id = 4);` }],
    },
    {
      id: "w7-13",
      title: "Second highest salary",
      difficulty: 2,
      prompt: `<p>A classic interview question: return the <b>second highest distinct salary</b> in <code>employees</code> as one column <b>second_highest</b> (one row).</p>`,
      hint: "The highest salary that is lower than the highest salary…",
      solutions: [
        { label: "MAX below MAX", sql: `SELECT MAX(salary) AS second_highest\nFROM employees\nWHERE salary < (SELECT MAX(salary) FROM employees);` },
        { label: "DISTINCT + OFFSET", sql: `SELECT DISTINCT salary AS second_highest\nFROM employees\nORDER BY salary DESC\nLIMIT 1 OFFSET 1;`, note: "Generalises to the Nth highest: <code>OFFSET N-1</code>. Without DISTINCT, two people tied at the top would break it." },
        { label: "count the bigger ones", sql: `SELECT DISTINCT e.salary AS second_highest\nFROM employees e\nWHERE (SELECT COUNT(DISTINCT e2.salary)\n       FROM employees e2\n       WHERE e2.salary > e.salary) = 1;`, note: "Nth highest = exactly N−1 distinct salaries are bigger. A correlated subquery that works in every database." },
        { label: "preview: World 10", sql: `SELECT DISTINCT salary AS second_highest\nFROM (SELECT salary, DENSE_RANK() OVER (ORDER BY salary DESC) AS r FROM employees)\nWHERE r = 2;` },
      ],
    },
    {
      id: "w7-14",
      title: "BOSS: Above-average spenders",
      difficulty: 4,
      prompt: `<p>The CFO wants the VIP list: customers whose <b>total spend on delivered orders</b> is greater than the <b>average total spend per customer</b>
      (that average is also over customers with delivered orders).</p>
      <p>Spend = SUM(quantity × unit_price × (1 − discount)) over items of orders with status <code>'delivered'</code>.
      Show <b>customer_id, total_spent</b> (rounded to 2 decimals).</p>`,
      hint: ["Step 1: a derived table with one row per customer: customer_id, total_spent.", "Step 2: compare each total with the AVG of that same derived table. You'll need it twice (or a CTE)."],
      solutions: [
        { label: "derived table twice", sql: `SELECT customer_id, ROUND(total_spent, 2) AS total_spent\nFROM (SELECT o.customer_id, SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS total_spent\n      FROM orders o\n      JOIN order_items oi ON oi.order_id = o.order_id\n      WHERE o.status = 'delivered'\n      GROUP BY o.customer_id) t\nWHERE total_spent > (SELECT AVG(total_spent)\n                     FROM (SELECT SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS total_spent\n                           FROM orders o\n                           JOIN order_items oi ON oi.order_id = o.order_id\n                           WHERE o.status = 'delivered'\n                           GROUP BY o.customer_id));` },
        { label: "HAVING", sql: `SELECT o.customer_id, ROUND(SUM(oi.quantity * oi.unit_price * (1 - oi.discount)), 2) AS total_spent\nFROM orders o\nJOIN order_items oi ON oi.order_id = o.order_id\nWHERE o.status = 'delivered'\nGROUP BY o.customer_id\nHAVING SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) >\n       (SELECT SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) * 1.0 / COUNT(DISTINCT o.customer_id)\n        FROM orders o JOIN order_items oi ON oi.order_id = o.order_id\n        WHERE o.status = 'delivered');`, note: "Average per customer = total delivered revenue ÷ number of customers with delivered orders." },
        { label: "preview: World 9", sql: `WITH spend AS (\n  SELECT o.customer_id, SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS total_spent\n  FROM orders o\n  JOIN order_items oi ON oi.order_id = o.order_id\n  WHERE o.status = 'delivered'\n  GROUP BY o.customer_id\n)\nSELECT customer_id, ROUND(total_spent, 2)\nFROM spend\nWHERE total_spent > (SELECT AVG(total_spent) FROM spend);`, note: "A CTE lets you write the per-customer query once and use it twice. That's the motivation for World 9." },
      ],
      traps: [{ sql: `SELECT o.customer_id, ROUND(SUM(oi.quantity * oi.unit_price * (1 - oi.discount)), 2) FROM orders o JOIN order_items oi ON oi.order_id = o.order_id WHERE o.status = 'delivered' GROUP BY o.customer_id HAVING SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) > (SELECT AVG(quantity * unit_price * (1 - discount)) FROM order_items);` }],
    },
  ],
});
