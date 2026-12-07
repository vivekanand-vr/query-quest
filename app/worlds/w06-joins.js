SQLG.world({
  id: 6,
  title: "JOINs: Combining Tables",
  icon: "🔗",
  tagline: "Link customers, orders, products and more. This is where SQL gets powerful.",
  keywords: ["JOIN", "INNER JOIN", "ON", "USING", "LEFT JOIN", "RIGHT JOIN", "FULL OUTER JOIN", "CROSS JOIN", "self join", "anti-join", "aliases"],
  lesson: `
<p>Your manager asks: <i>"Which <b>category</b> earns the most?"</i> The answer is spread over 4 tables: <code>orders</code>, <code>order_items</code>, <code>products</code> and <code>categories</code>.
A <b>JOIN</b> puts rows from different tables side by side, so you can answer questions like this.</p>

<h2>1. Why is the data split into tables?</h2>
<p>Imagine putting everything in one giant sheet: every order line would repeat the customer's name, email and city, plus the product's name, brand and category.
If a customer changes their email, you'd have to fix hundreds of rows, and one missed row means the data is now inconsistent.</p>
<p>So databases are <b>normalised</b>: every fact is stored <b>once</b>, in the table where it belongs, and tables point at each other with <b>keys</b>.</p>
<ul>
<li><b>Primary key (PK)</b>: uniquely identifies a row. <code>customers.customer_id</code>.</li>
<li><b>Foreign key (FK)</b>: a column holding another table's PK. <code>orders.customer_id</code> says <i>which</i> customer placed the order.</li>
</ul>
<p>A JOIN follows those pointers back. Joining on the PK = FK pair is the most common pattern by far.</p>

<h2>2. INNER JOIN … ON</h2>
<pre class="sql norun">SELECT columns
FROM table_a
INNER JOIN table_b ON table_a.some_col = table_b.some_col;</pre>
<p>For every pair of rows where the <code>ON</code> condition is true, you get one combined row. Rows with <b>no match are dropped</b> from both sides. <code>JOIN</code> on its own means <code>INNER JOIN</code>.</p>
<table>
<tr><th colspan="2">products (simplified)</th><th></th><th colspan="2">categories</th><th></th><th colspan="2">INNER JOIN result</th></tr>
<tr><td>Nova X1</td><td>cat 2</td><td rowspan="4">⟶</td><td>2</td><td>Phones</td><td rowspan="4">⟶</td><td>Nova X1</td><td>Phones</td></tr>
<tr><td>AeroBook 14</td><td>cat 3</td><td>3</td><td>Laptops</td><td>AeroBook 14</td><td>Laptops</td></tr>
<tr><td>Pixelite 8</td><td>cat 2</td><td>18</td><td>Gaming</td><td>Pixelite 8</td><td>Phones</td></tr>
<tr><td></td><td></td><td></td><td></td><td colspan="2"><i>Gaming has no products, so it disappears</i></td></tr>
</table>
<pre class="sql">SELECT products.name, categories.name
FROM products
JOIN categories ON products.category_id = categories.category_id;</pre>

<h3>Table aliases and qualified columns</h3>
<p>Writing full table names gets long, so give each table a short <b>alias</b> right after its name (the <code>AS</code> is optional here):</p>
<pre class="sql">SELECT p.name AS product, c.name AS category, p.price
FROM products AS p
JOIN categories c ON p.category_id = c.category_id;</pre>
<p><code>p.name</code> is a <b>qualified</b> column name: "the name column of p". Both tables have a column called <code>name</code>, so leaving out the prefix causes an error:</p>
<div class="warn"><code>ambiguous column name: name</code> means two joined tables both have that column. Prefix it with the alias, e.g. <code>p.name</code>.
Good habit: in a join query, prefix <b>every</b> column, even the unambiguous ones. It makes the query easier to read.</div>

<h3>USING: a shortcut when the column names are identical</h3>
<pre class="sql">SELECT o.order_id, o.order_date, c.first_name, c.last_name
FROM orders o
JOIN customers c USING (customer_id)
LIMIT 5;</pre>
<p><code>USING (customer_id)</code> = <code>ON o.customer_id = c.customer_id</code>, and the result has only one <code>customer_id</code> column. It works only when both columns have exactly the same name.
(Not supported in SQL Server.)</p>
<div class="warn"><b>NATURAL JOIN</b> automatically joins on <i>every</i> column with the same name. Here <code>products</code> and <code>categories</code> both have <code>name</code>, so a NATURAL JOIN would also require the product name to equal the category name, and you'd silently get nothing.
Avoid it: be explicit with <code>ON</code> or <code>USING</code>.</div>

<h2>3. LEFT JOIN: keep everything on the left</h2>
<p><code>LEFT JOIN</code> (or <code>LEFT OUTER JOIN</code>) keeps <b>every row of the left table</b>. When there is no match on the right, the right-side columns are filled with <b>NULL</b>.</p>
<table>
<tr><th colspan="2">customers</th><th colspan="2">orders</th><th colspan="3">customers LEFT JOIN orders</th></tr>
<tr><td>1</td><td>Aarav</td><td>101</td><td>cust 1</td><td>1</td><td>Aarav</td><td>101</td></tr>
<tr><td>2</td><td>Emma</td><td>102</td><td>cust 1</td><td>1</td><td>Aarav</td><td>102</td></tr>
<tr><td>3</td><td>Saga</td><td>103</td><td>cust 2</td><td>2</td><td>Emma</td><td>103</td></tr>
<tr><td></td><td></td><td></td><td></td><td>3</td><td>Saga</td><td class="null">NULL</td></tr>
</table>
<pre class="sql">SELECT c.customer_id, c.first_name, o.order_id
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.customer_id
ORDER BY c.customer_id
LIMIT 15;</pre>

<h3>The anti-join: "who has NO …?"</h3>
<p>Rows where the right side came back NULL are exactly the rows with <b>no match</b>. Filter for them with <code>IS NULL</code> on a right-side column that is never NULL on a real match (the key is best):</p>
<pre class="sql">-- customers who never placed an order
SELECT c.customer_id, c.first_name, c.last_name
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.customer_id
WHERE o.order_id IS NULL;</pre>
<p>This pattern, <b>LEFT JOIN + IS NULL</b>, is called an <b>anti-join</b>. You'll see two other ways to write it later: <code>NOT EXISTS</code> (World 7) and <code>EXCEPT</code> (World 8).</p>

<h3>⚠️ The #1 LEFT JOIN trap: filtering the right table in WHERE</h3>
<p>Task: every Swedish customer and their <b>cancelled</b> orders, keeping customers who have none.</p>
<pre class="sql">-- WRONG: the WHERE throws away every customer whose o.status is NULL,
-- which quietly turns the LEFT JOIN back into an INNER JOIN
SELECT c.first_name, o.order_id
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.customer_id
WHERE c.country = 'Sweden' AND o.status = 'cancelled';</pre>
<pre class="sql">-- RIGHT: conditions on the RIGHT table go in ON,
-- conditions on the LEFT table go in WHERE
SELECT c.first_name, o.order_id
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.customer_id AND o.status = 'cancelled'
WHERE c.country = 'Sweden';</pre>
<div class="tip">How to remember it: <code>ON</code> decides <i>which rows match</i>. <code>WHERE</code> runs <i>after</i> the join and removes rows from the result. With an INNER JOIN the two give the same answer. With an OUTER JOIN they don't.</div>

<h3>COUNT with LEFT JOIN</h3>
<p>To count matches including zeros, count a <b>right-side column</b>. <code>COUNT(*)</code> counts the NULL-filled row as 1:</p>
<pre class="sql">SELECT cat.name, COUNT(p.product_id) AS products, COUNT(*) AS wrong_count
FROM categories cat
LEFT JOIN products p ON p.category_id = cat.category_id
GROUP BY cat.category_id, cat.name;</pre>

<h2>4. RIGHT JOIN, FULL OUTER JOIN, CROSS JOIN</h2>
<table>
<tr><th>Join</th><th>Keeps</th></tr>
<tr><td><code>A INNER JOIN B</code></td><td>only matching pairs</td></tr>
<tr><td><code>A LEFT JOIN B</code></td><td>all of A, plus matches from B (NULL if none)</td></tr>
<tr><td><code>A RIGHT JOIN B</code></td><td>all of B, plus matches from A. Same as <code>B LEFT JOIN A</code></td></tr>
<tr><td><code>A FULL OUTER JOIN B</code></td><td>all of A <b>and</b> all of B, matched where possible, NULLs elsewhere</td></tr>
<tr><td><code>A CROSS JOIN B</code></td><td>every row of A paired with every row of B (rows A × rows B). No ON</td></tr>
</table>
<p>RIGHT JOIN is rarely used, because people usually swap the tables and write a LEFT JOIN. FULL OUTER JOIN is great for <b>reconciliation</b>: "what's in list A but not B, and vice versa?"
(Older SQLite versions and MySQL don't support FULL JOIN. In MySQL you emulate it with a LEFT JOIN UNION a RIGHT JOIN.)</p>
<pre class="sql">-- every coupon code in the coupons table AND every code used on orders
SELECT DISTINCT c.coupon_code AS in_coupon_table, o.coupon_code AS used_on_orders
FROM coupons c
FULL OUTER JOIN orders o ON o.coupon_code = c.coupon_code
WHERE c.coupon_code IS NOT NULL OR o.coupon_code IS NOT NULL;</pre>
<pre class="sql">-- CROSS JOIN: 3 devices x 8 coupons = 24 rows
SELECT d.device, c.coupon_code
FROM (SELECT 'mobile' AS device UNION ALL SELECT 'desktop' UNION ALL SELECT 'tablet') d
CROSS JOIN coupons c;</pre>
<div class="warn">If you forget the ON condition, or join on the wrong column, you get an accidental cross join: 1780 orders × 3414 items = 6 million rows. If a count looks huge, check your join conditions.</div>

<h2>5. SELF JOIN: a table joined to itself</h2>
<p><code>employees.manager_id</code> points to another row in the <i>same</i> table. To get the manager's name, join the table to itself using two different aliases:</p>
<pre class="sql">SELECT e.first_name AS employee, e.job_title,
       m.first_name AS manager, m.job_title AS manager_title
FROM employees e
LEFT JOIN employees m ON m.employee_id = e.manager_id;</pre>
<p>It's a LEFT JOIN, so the CEO (no manager) still appears, with a NULL manager. <code>customers.referred_by</code> works the same way.</p>

<h2>6. Joining many tables</h2>
<p>Just keep adding JOINs. Each new table joins to one already in the query. Follow the arrows in the schema:</p>
<pre class="sql">SELECT c.first_name, o.order_id, o.order_date, p.name AS product, cat.name AS category, oi.quantity
FROM customers c
JOIN orders o        ON o.customer_id = c.customer_id
JOIN order_items oi  ON oi.order_id   = o.order_id
JOIN products p      ON p.product_id  = oi.product_id
JOIN categories cat  ON cat.category_id = p.category_id
WHERE o.order_id = 500;</pre>

<h3>JOIN + GROUP BY</h3>
<pre class="sql">SELECT cat.name AS category,
       ROUND(SUM(oi.quantity * oi.unit_price * (1 - oi.discount)), 2) AS revenue
FROM order_items oi
JOIN products p     ON p.product_id = oi.product_id
JOIN categories cat ON cat.category_id = p.category_id
GROUP BY cat.category_id, cat.name
ORDER BY revenue DESC;</pre>

<h3>⚠️ The fan-out (double counting) trap</h3>
<p>An order has many items <b>and</b> many payments. Join orders to <i>both</i> and each item gets paired with each payment.
An order with 3 items and 2 payments becomes 6 rows, and your SUM of payments comes out 3× too big.</p>
<pre class="sql">-- order 12: compare the true numbers with the fanned-out join
SELECT o.order_id, COUNT(*) AS joined_rows,
       COUNT(DISTINCT oi.order_item_id) AS items,
       COUNT(DISTINCT p.payment_id) AS payments,
       SUM(p.amount) AS inflated_payment_sum
FROM orders o
JOIN order_items oi ON oi.order_id = o.order_id
JOIN payments p     ON p.order_id = o.order_id
WHERE o.order_id IN (12, 13, 14)
GROUP BY o.order_id;</pre>
<div class="tip">The fix: aggregate each "many" table <b>separately first</b> (in subqueries or CTEs, Worlds 7 and 9), then join the totals. Rule of thumb: never SUM across two different one-to-many joins at once.</div>

<h2>7. Non-equi joins</h2>
<p>The ON condition doesn't have to be <code>=</code>. Any true/false expression works, for example "the order date falls inside the coupon's valid period":</p>
<pre class="sql">SELECT o.order_id, o.order_date, c.coupon_code
FROM orders o
JOIN coupons c ON date(o.order_date) BETWEEN c.valid_from AND c.valid_to
WHERE o.order_id = 900;</pre>

<h2>8. Old-style comma joins</h2>
<p>You will see this in older code:</p>
<pre class="sql">SELECT p.name, c.name
FROM products p, categories c
WHERE p.category_id = c.category_id;</pre>
<p>A comma is a CROSS JOIN, and the WHERE turns it into an inner join. It works, but if you forget the WHERE line you get a cross join of everything. Prefer explicit <code>JOIN … ON</code>.</p>

<div class="info"><b>Logical order so far:</b> FROM + JOINs → WHERE → GROUP BY → HAVING → SELECT → DISTINCT → ORDER BY → LIMIT.</div>
`,
  challenges: [
    {
      id: "w6-01",
      title: "Products with their category",
      difficulty: 1,
      prompt: `<p>The catalogue team wants every product's <b>name</b> next to its <b>category name</b>. Columns: <code>product, category</code>.</p>`,
      hint: "Join <code>products</code> to <code>categories</code> on <code>category_id</code>. Both tables have a <code>name</code> column, so prefix them.",
      solutions: [
        { sql: `SELECT p.name AS product, c.name AS category\nFROM products p\nJOIN categories c ON c.category_id = p.category_id;` },
        { label: "USING", sql: `SELECT p.name AS product, c.name AS category\nFROM products p\nJOIN categories c USING (category_id);`, note: "The column has the same name in both tables, so USING works." },
        { label: "old comma style", sql: `SELECT p.name, c.name\nFROM products p, categories c\nWHERE p.category_id = c.category_id;`, note: "Same result, but explicit JOIN is preferred." },
      ],
    },
    {
      id: "w6-02",
      title: "Who returned what?",
      difficulty: 1,
      prompt: `<p>Support is reviewing <b>returned</b> orders. Show <b>order_id, order_date, first_name, last_name</b> of the customer for every order with status <code>'returned'</code>.</p>`,
      solutions: [
        { sql: `SELECT o.order_id, o.order_date, c.first_name, c.last_name\nFROM orders o\nJOIN customers c ON c.customer_id = o.customer_id\nWHERE o.status = 'returned';` },
        { label: "USING", sql: `SELECT order_id, order_date, first_name, last_name\nFROM orders\nJOIN customers USING (customer_id)\nWHERE status = 'returned';`, note: "Unprefixed columns work here because no column name is ambiguous, but prefixes are still easier to read." },
      ],
    },
    {
      id: "w6-03",
      title: "Inside order #1000",
      difficulty: 1,
      prompt: `<p>A customer is calling about order <b>1000</b>. Show each line: <b>product name, quantity, unit_price</b>.</p>`,
      solutions: [
        { sql: `SELECT p.name, oi.quantity, oi.unit_price\nFROM order_items oi\nJOIN products p ON p.product_id = oi.product_id\nWHERE oi.order_id = 1000;` },
        { label: "USING", sql: `SELECT p.name, oi.quantity, oi.unit_price\nFROM order_items oi\nJOIN products p USING (product_id)\nWHERE oi.order_id = 1000;` },
      ],
    },
    {
      id: "w6-04",
      title: "Every product and its supplier",
      difficulty: 2,
      prompt: `<p>Purchasing wants <b>every product</b> (all of them!) with its supplier: columns <code>product_name, supplier_name, supplier_country</code>. A product without a supplier should still appear, with NULLs.</p>`,
      hint: ["Count products first (58). Does an INNER JOIN return all of them?", "One product has <code>supplier_id</code> NULL. Use LEFT JOIN to keep it."],
      solutions: [
        { sql: `SELECT p.name AS product_name, s.name AS supplier_name, s.country AS supplier_country\nFROM products p\nLEFT JOIN suppliers s ON s.supplier_id = p.supplier_id;` },
        { label: "RIGHT JOIN", sql: `SELECT p.name, s.name, s.country\nFROM suppliers s\nRIGHT JOIN products p ON s.supplier_id = p.supplier_id;`, note: "A RIGHT JOIN keeps every row of the table on the right. It's the same as a LEFT JOIN with the tables swapped. Most people only use LEFT." },
      ],
      traps: [{ sql: `SELECT p.name, s.name, s.country FROM products p JOIN suppliers s ON s.supplier_id = p.supplier_id;` }],
    },
    {
      id: "w6-05",
      title: "Customers who never ordered",
      difficulty: 2,
      prompt: `<p>Marketing wants to send a "we miss you" email to customers who <b>never placed a single order</b>. Show <b>customer_id, first_name, last_name, email</b>.</p>`,
      hint: ["LEFT JOIN customers to orders.", "Keep only the rows where the order side is NULL: <code>WHERE o.order_id IS NULL</code>."],
      solutions: [
        { label: "anti-join", sql: `SELECT c.customer_id, c.first_name, c.last_name, c.email\nFROM customers c\nLEFT JOIN orders o ON o.customer_id = c.customer_id\nWHERE o.order_id IS NULL;`, note: "The classic LEFT JOIN + IS NULL anti-join." },
        { label: "preview: World 7 (NOT EXISTS)", sql: `SELECT c.customer_id, c.first_name, c.last_name, c.email\nFROM customers c\nWHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id);`, note: "Reads like English and is often the fastest. A favourite of experienced SQL writers." },
        { label: "preview: World 7 (NOT IN)", sql: `SELECT customer_id, first_name, last_name, email\nFROM customers\nWHERE customer_id NOT IN (SELECT customer_id FROM orders);`, note: "Fine here because orders.customer_id is NOT NULL. If the subquery can return a NULL, NOT IN returns nothing at all (World 7 explains why)." },
      ],
      traps: [{ sql: `SELECT c.customer_id, c.first_name, c.last_name, c.email FROM customers c JOIN orders o ON o.customer_id = c.customer_id WHERE o.order_id IS NULL;` }],
    },
    {
      id: "w6-06",
      title: "Products nobody bought",
      difficulty: 2,
      prompt: `<p>Which products have <b>never appeared in any order</b>? Show <b>product_id, name, launch_date</b>.</p>`,
      solutions: [
        { sql: `SELECT p.product_id, p.name, p.launch_date\nFROM products p\nLEFT JOIN order_items oi ON oi.product_id = p.product_id\nWHERE oi.order_item_id IS NULL;` },
        { label: "RIGHT JOIN", sql: `SELECT p.product_id, p.name, p.launch_date\nFROM order_items oi\nRIGHT JOIN products p ON oi.product_id = p.product_id\nWHERE oi.order_item_id IS NULL;` },
        { label: "preview: World 8 (EXCEPT)", sql: `SELECT product_id, name, launch_date FROM products\nWHERE product_id IN (\n  SELECT product_id FROM products\n  EXCEPT\n  SELECT product_id FROM order_items\n);` },
      ],
    },
    {
      id: "w6-07",
      title: "Products per category (zeros too)",
      difficulty: 2,
      prompt: `<p>For <b>every</b> category, show <b>name</b> and <b>product_count</b>: how many products are directly in it. Categories with no products must show <b>0</b>.</p>`,
      hint: ["LEFT JOIN categories to products, then GROUP BY the category.", "<code>COUNT(*)</code> counts the NULL-filled row as 1. Count a column from products instead."],
      solutions: [
        { sql: `SELECT c.name, COUNT(p.product_id) AS product_count\nFROM categories c\nLEFT JOIN products p ON p.category_id = c.category_id\nGROUP BY c.category_id, c.name;`, note: "Grouping by category_id as well as name is a safe habit, in case two categories share a name." },
        { label: "preview: World 7 (scalar subquery)", sql: `SELECT c.name,\n       (SELECT COUNT(*) FROM products p WHERE p.category_id = c.category_id) AS product_count\nFROM categories c;` },
      ],
      traps: [
        { sql: `SELECT c.name, COUNT(*) FROM categories c LEFT JOIN products p ON p.category_id = c.category_id GROUP BY c.category_id, c.name;` },
        { sql: `SELECT c.name, COUNT(p.product_id) FROM categories c JOIN products p ON p.category_id = c.category_id GROUP BY c.category_id, c.name;` },
      ],
    },
    {
      id: "w6-08",
      title: "The ON vs WHERE trap",
      difficulty: 3,
      prompt: `<p>For <b>every customer in Sweden</b>, show <b>customer_id, first_name</b> and <b>cancelled_orders</b>: how many of their orders have status <code>'cancelled'</code>.
Customers with no cancelled orders (or no orders at all) must still appear, with <b>0</b>.</p>`,
      hint: ["Start from customers and LEFT JOIN orders.", "Put <code>o.status = 'cancelled'</code> in the ON clause, not in WHERE. In WHERE it would remove every customer without a cancellation."],
      solutions: [
        { sql: `SELECT c.customer_id, c.first_name, COUNT(o.order_id) AS cancelled_orders\nFROM customers c\nLEFT JOIN orders o\n       ON o.customer_id = c.customer_id\n      AND o.status = 'cancelled'\nWHERE c.country = 'Sweden'\nGROUP BY c.customer_id, c.first_name;` },
        { label: "conditional aggregation", sql: `SELECT c.customer_id, c.first_name,\n       SUM(CASE WHEN o.status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled_orders\nFROM customers c\nLEFT JOIN orders o ON o.customer_id = c.customer_id\nWHERE c.country = 'Sweden'\nGROUP BY c.customer_id, c.first_name;`, note: "Join all orders, then count only the cancelled ones with CASE. For customers with no orders, o.status is NULL, so the CASE gives 0." },
      ],
      traps: [
        { sql: `SELECT c.customer_id, c.first_name, COUNT(o.order_id) FROM customers c LEFT JOIN orders o ON o.customer_id = c.customer_id WHERE c.country = 'Sweden' AND o.status = 'cancelled' GROUP BY c.customer_id, c.first_name;` },
        { sql: `SELECT c.customer_id, c.first_name, COUNT(*) FROM customers c LEFT JOIN orders o ON o.customer_id = c.customer_id AND o.status = 'cancelled' WHERE c.country = 'Sweden' GROUP BY c.customer_id, c.first_name;` },
      ],
    },
    {
      id: "w6-09",
      title: "Who's your boss?",
      difficulty: 2,
      prompt: `<p>HR wants the org chart as a list: <b>employee</b> (first_name and last_name with a space between them), <b>job_title</b>, and <b>manager</b> (the manager's full name, the same way).
All 30 employees must appear. The CEO has no manager, so show NULL.</p>`,
      hint: ["Join <code>employees</code> to itself: <code>employees e</code> and <code>employees m</code>.", "Match <code>m.employee_id = e.manager_id</code> and use LEFT JOIN so the CEO stays."],
      solutions: [
        { sql: `SELECT e.first_name || ' ' || e.last_name AS employee,\n       e.job_title,\n       m.first_name || ' ' || m.last_name AS manager\nFROM employees e\nLEFT JOIN employees m ON m.employee_id = e.manager_id;` },
        { label: "preview: World 7 (scalar subquery)", sql: `SELECT e.first_name || ' ' || e.last_name, e.job_title,\n       (SELECT m.first_name || ' ' || m.last_name FROM employees m WHERE m.employee_id = e.manager_id)\nFROM employees e;` },
      ],
      traps: [{ sql: `SELECT e.first_name || ' ' || e.last_name, e.job_title, m.first_name || ' ' || m.last_name FROM employees e JOIN employees m ON m.employee_id = e.manager_id;` }],
    },
    {
      id: "w6-10",
      title: "International referrals",
      difficulty: 2,
      prompt: `<p>Customers can invite friends (<code>referred_by</code> holds the inviter's customer_id). Find referrals that crossed a border: show <b>customer_id, country</b> of the invited customer,
then <b>referrer_id, referrer_country</b>, but only where the two countries are <b>different</b>.</p>`,
      hint: "Self-join customers: <code>customers c JOIN customers r ON r.customer_id = c.referred_by</code>.",
      solutions: [
        { sql: `SELECT c.customer_id, c.country, r.customer_id AS referrer_id, r.country AS referrer_country\nFROM customers c\nJOIN customers r ON r.customer_id = c.referred_by\nWHERE c.country <> r.country;` },
        { label: "condition in ON", sql: `SELECT c.customer_id, c.country, r.customer_id, r.country\nFROM customers c\nJOIN customers r ON r.customer_id = c.referred_by AND r.country <> c.country;`, note: "With an INNER JOIN, a condition gives the same result in ON or in WHERE." },
      ],
    },
    {
      id: "w6-11",
      title: "Top 10 most loyal customers",
      difficulty: 2,
      prompt: `<p>Show the 10 customers with the <b>most orders</b> (any status): <b>customer_id, first_name, last_name, order_count</b>,
sorted by order_count from highest to lowest, ties broken by customer_id (lowest first).</p>`,
      ordered: true,
      solutions: [
        { sql: `SELECT c.customer_id, c.first_name, c.last_name, COUNT(*) AS order_count\nFROM customers c\nJOIN orders o ON o.customer_id = c.customer_id\nGROUP BY c.customer_id, c.first_name, c.last_name\nORDER BY order_count DESC, c.customer_id\nLIMIT 10;` },
        { label: "group by the key only", sql: `SELECT c.customer_id, c.first_name, c.last_name, COUNT(o.order_id) AS order_count\nFROM orders o\nJOIN customers c USING (customer_id)\nGROUP BY c.customer_id\nORDER BY order_count DESC, c.customer_id\nLIMIT 10;`, note: "Grouping only by the primary key is allowed in SQLite, PostgreSQL and MySQL, because the other columns depend on it. SQL Server requires listing them." },
      ],
    },
    {
      id: "w6-12",
      title: "Revenue by category",
      difficulty: 3,
      prompt: `<p>The CEO asks: <i>which category earns the most?</i> Using only <b>delivered</b> orders, show <b>category</b> (the category name) and <b>revenue</b> = SUM(quantity × unit_price × (1 − discount)) rounded to 2 decimals.
Sort by revenue, highest first.</p>`,
      ordered: true,
      hint: ["You need 4 tables: orders → order_items → products → categories.", "Filter <code>o.status = 'delivered'</code>, group by category, then ORDER BY revenue DESC."],
      solutions: [
        { sql: `SELECT cat.name AS category,\n       ROUND(SUM(oi.quantity * oi.unit_price * (1 - oi.discount)), 2) AS revenue\nFROM orders o\nJOIN order_items oi ON oi.order_id = o.order_id\nJOIN products p     ON p.product_id = oi.product_id\nJOIN categories cat ON cat.category_id = p.category_id\nWHERE o.status = 'delivered'\nGROUP BY cat.category_id, cat.name\nORDER BY revenue DESC;` },
        { label: "different join order", sql: `SELECT cat.name, ROUND(SUM(oi.quantity * oi.unit_price * (1 - oi.discount)), 2) AS revenue\nFROM categories cat\nJOIN products p     USING (category_id)\nJOIN order_items oi USING (product_id)\nJOIN orders o       USING (order_id)\nWHERE o.status = 'delivered'\nGROUP BY cat.category_id\nORDER BY revenue DESC;`, note: "For INNER JOINs the order you write the tables in doesn't change the result. The database's optimizer picks the actual order." },
      ],
      traps: [{ sql: `SELECT cat.name, ROUND(SUM(oi.quantity * oi.unit_price), 2) AS revenue FROM orders o JOIN order_items oi ON oi.order_id = o.order_id JOIN products p ON p.product_id = oi.product_id JOIN categories cat ON cat.category_id = p.category_id WHERE o.status = 'delivered' GROUP BY cat.category_id ORDER BY revenue DESC;` }],
    },
    {
      id: "w6-13",
      title: "Which coupons were valid that day?",
      difficulty: 3,
      prompt: `<p>For orders placed from <b>2024-11-01 to 2024-11-07</b> (inclusive), list every coupon that was valid on the order's date, whether or not the customer used it.
Columns: <b>order_id, order_date, coupon_code</b>. A coupon is valid if the order's <i>date</i> is between <code>valid_from</code> and <code>valid_to</code> (both inclusive).</p>`,
      hint: ["This is a non-equi join: <code>JOIN coupons c ON date(o.order_date) BETWEEN c.valid_from AND c.valid_to</code>.", "order_date has a time part, so compare <code>date(o.order_date)</code> for the week filter too."],
      solutions: [
        { sql: `SELECT o.order_id, o.order_date, c.coupon_code\nFROM orders o\nJOIN coupons c ON date(o.order_date) BETWEEN c.valid_from AND c.valid_to\nWHERE date(o.order_date) BETWEEN '2024-11-01' AND '2024-11-07';` },
        { label: ">= and <=", sql: `SELECT o.order_id, o.order_date, c.coupon_code\nFROM orders o\nJOIN coupons c\n  ON date(o.order_date) >= c.valid_from\n AND date(o.order_date) <= c.valid_to\nWHERE o.order_date >= '2024-11-01' AND o.order_date < '2024-11-08';`, note: "A half-open range (&gt;= start AND &lt; day after end) is the safest way to filter timestamps. It also lets the database use an index on order_date." },
      ],
      traps: [{ sql: `SELECT o.order_id, o.order_date, c.coupon_code FROM orders o JOIN coupons c ON o.order_date BETWEEN c.valid_from AND c.valid_to WHERE o.order_date BETWEEN '2024-11-01' AND '2024-11-07';` }],
    },
    {
      id: "w6-14",
      title: "Price under every coupon",
      difficulty: 2,
      prompt: `<p>For the product named <code>Nova X1 Smartphone</code>, show what it would cost with <b>each</b> coupon: <b>coupon_code, discount_pct, new_price</b>
where new_price = price reduced by discount_pct percent, rounded to 2 decimals.</p>`,
      hint: ["Pair one product with every coupon: CROSS JOIN.", "discount_pct is an INTEGER, so <code>discount_pct / 100</code> is 0! Use <code>100.0</code>."],
      solutions: [
        { sql: `SELECT c.coupon_code, c.discount_pct, ROUND(p.price * (1 - c.discount_pct / 100.0), 2) AS new_price\nFROM products p\nCROSS JOIN coupons c\nWHERE p.name = 'Nova X1 Smartphone';` },
        { label: "comma join", sql: `SELECT c.coupon_code, c.discount_pct, ROUND(p.price - p.price * c.discount_pct / 100.0, 2)\nFROM products p, coupons c\nWHERE p.name = 'Nova X1 Smartphone';`, note: "A comma with no join condition is a cross join." },
        { label: "join with ON 1 = 1", sql: `SELECT c.coupon_code, c.discount_pct, ROUND(p.price * (100 - c.discount_pct) / 100.0, 2)\nFROM coupons c\nJOIN products p ON p.name = 'Nova X1 Smartphone';`, note: "Any condition works in ON, even one that doesn't mention the other table." },
      ],
      traps: [{ sql: `SELECT c.coupon_code, c.discount_pct, ROUND(p.price * (1 - c.discount_pct / 100), 2) FROM products p CROSS JOIN coupons c WHERE p.name = 'Nova X1 Smartphone';` }],
    },
    {
      id: "w6-15",
      title: "Swedish furniture buyers",
      difficulty: 3,
      prompt: `<p>The Nordic Home supplier wants to know: which customers from <b>Sweden</b> bought at least one product in the <b>Furniture</b> category in <b>2025</b> (orders that weren't cancelled)?
Show <b>customer_id, first_name, last_name</b>, each customer once.</p>`,
      hint: ["customers → orders → order_items → products → categories.", "A customer who bought 2 tables would appear twice. Remove duplicates with DISTINCT (or GROUP BY)."],
      solutions: [
        { sql: `SELECT DISTINCT c.customer_id, c.first_name, c.last_name\nFROM customers c\nJOIN orders o       ON o.customer_id = c.customer_id\nJOIN order_items oi ON oi.order_id = o.order_id\nJOIN products p     ON p.product_id = oi.product_id\nJOIN categories cat ON cat.category_id = p.category_id\nWHERE c.country = 'Sweden'\n  AND cat.name = 'Furniture'\n  AND o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01'\n  AND o.status <> 'cancelled';` },
        { label: "GROUP BY", sql: `SELECT c.customer_id, c.first_name, c.last_name\nFROM customers c\nJOIN orders o       ON o.customer_id = c.customer_id\nJOIN order_items oi ON oi.order_id = o.order_id\nJOIN products p     ON p.product_id = oi.product_id\nJOIN categories cat ON cat.category_id = p.category_id\nWHERE c.country = 'Sweden' AND cat.name = 'Furniture'\n  AND strftime('%Y', o.order_date) = '2025' AND o.status != 'cancelled'\nGROUP BY c.customer_id, c.first_name, c.last_name;` },
        { label: "preview: World 7 (EXISTS)", sql: `SELECT c.customer_id, c.first_name, c.last_name\nFROM customers c\nWHERE c.country = 'Sweden'\n  AND EXISTS (\n    SELECT 1\n    FROM orders o\n    JOIN order_items oi ON oi.order_id = o.order_id\n    JOIN products p ON p.product_id = oi.product_id\n    JOIN categories cat ON cat.category_id = p.category_id\n    WHERE o.customer_id = c.customer_id AND cat.name = 'Furniture'\n      AND o.order_date LIKE '2025%' AND o.status <> 'cancelled');`, note: "EXISTS avoids creating duplicates in the first place, so no DISTINCT is needed." },
      ],
      traps: [{ sql: `SELECT c.customer_id, c.first_name, c.last_name FROM customers c JOIN orders o ON o.customer_id = c.customer_id JOIN order_items oi ON oi.order_id = o.order_id JOIN products p ON p.product_id = oi.product_id JOIN categories cat ON cat.category_id = p.category_id WHERE c.country = 'Sweden' AND cat.name = 'Furniture' AND o.order_date LIKE '2025%' AND o.status <> 'cancelled';` }],
    },
    {
      id: "w6-16",
      title: "Coupon audit (FULL OUTER JOIN)",
      difficulty: 3,
      prompt: `<p>Finance wants to reconcile coupon codes. Include every code in the <code>coupons</code> table (even unused ones) <b>and</b> every code that appears on orders (even codes missing from the coupons table).
Columns: <b>coupon_code</b>, <b>discount_pct</b> (NULL if the code isn't in the coupons table), <b>times_used</b> (number of orders using it, 0 if never).</p>`,
      hint: ["<code>coupons FULL OUTER JOIN orders ON o.coupon_code = c.coupon_code</code> keeps unmatched rows from both sides.", "The code can come from either side: <code>COALESCE(c.coupon_code, o.coupon_code)</code>. Drop rows where both are NULL (orders without a coupon), then GROUP BY."],
      solutions: [
        { sql: `SELECT COALESCE(c.coupon_code, o.coupon_code) AS coupon_code,\n       c.discount_pct,\n       COUNT(o.order_id) AS times_used\nFROM coupons c\nFULL OUTER JOIN orders o ON o.coupon_code = c.coupon_code\nWHERE COALESCE(c.coupon_code, o.coupon_code) IS NOT NULL\nGROUP BY COALESCE(c.coupon_code, o.coupon_code), c.discount_pct;`, note: "The result shows SPRING10 was never used, and OLDCODE50 is used on orders but missing from the coupons table. Reconciliation questions like this are what FULL JOIN is for." },
        { label: "preview: World 8 (LEFT JOIN + UNION ALL)", sql: `SELECT c.coupon_code, c.discount_pct, COUNT(o.order_id)\nFROM coupons c\nLEFT JOIN orders o ON o.coupon_code = c.coupon_code\nGROUP BY c.coupon_code, c.discount_pct\nUNION ALL\nSELECT o.coupon_code, NULL, COUNT(*)\nFROM orders o\nLEFT JOIN coupons c ON c.coupon_code = o.coupon_code\nWHERE o.coupon_code IS NOT NULL AND c.coupon_code IS NULL\nGROUP BY o.coupon_code;`, note: "This is how you emulate FULL JOIN in MySQL: all coupons (LEFT JOIN), plus the used codes that have no match." },
      ],
      traps: [{ sql: `SELECT c.coupon_code, c.discount_pct, COUNT(o.order_id) FROM coupons c LEFT JOIN orders o ON o.coupon_code = c.coupon_code GROUP BY c.coupon_code, c.discount_pct;` }],
    },
    {
      id: "w6-17",
      title: "BOSS: The fan-out trap",
      difficulty: 4,
      prompt: `<p>Finance's report is wrong: payment totals look far too high. For every <b>delivered</b> order placed in <b>December 2025</b>, show:
<b>order_id</b>, <b>item_lines</b> (number of rows in order_items), and <b>paid</b> = total of its <code>'success'</code> payments, rounded to 2 decimals.</p>
<p>Joining orders to order_items <i>and</i> payments at the same time repeats each payment once per item line. Make sure your numbers are not inflated.</p>`,
      hint: [
        "Try the naive join first and compare <code>paid</code> with <code>SELECT SUM(amount) FROM payments WHERE order_id = …</code>. See the difference?",
        "Use <code>COUNT(DISTINCT oi.order_item_id)</code> for the lines. For the money, each payment is repeated once per item line, so you can divide the inflated SUM by the number of lines.",
        "Cleaner fix (World 7/9): total the items and the payments separately in subqueries, then join the totals.",
      ],
      solutions: [
        { label: "undo the fan-out", sql: `SELECT o.order_id,\n       COUNT(DISTINCT oi.order_item_id) AS item_lines,\n       ROUND(SUM(p.amount) / COUNT(DISTINCT oi.order_item_id), 2) AS paid\nFROM orders o\nJOIN order_items oi ON oi.order_id = o.order_id\nJOIN payments p     ON p.order_id = o.order_id AND p.status = 'success'\nWHERE o.status = 'delivered'\n  AND o.order_date >= '2025-12-01' AND o.order_date < '2026-01-01'\nGROUP BY o.order_id;`, note: "Every payment row is repeated once per item line, so dividing the SUM by the number of lines gives back the true total. It works, but it's fragile. The next solution is the professional fix." },
        { label: "preview: World 7 (pre-aggregate, recommended)", sql: `SELECT o.order_id, i.item_lines, ROUND(pay.paid, 2) AS paid\nFROM orders o\nJOIN (SELECT order_id, COUNT(*) AS item_lines FROM order_items GROUP BY order_id) i\n  ON i.order_id = o.order_id\nJOIN (SELECT order_id, SUM(amount) AS paid FROM payments WHERE status = 'success' GROUP BY order_id) pay\n  ON pay.order_id = o.order_id\nWHERE o.status = 'delivered'\n  AND o.order_date >= '2025-12-01' AND o.order_date < '2026-01-01';`, note: "Total each 'many' table separately first, so there's one row per order on each side, then join. Nothing can be double-counted." },
        { label: "preview: World 7 (scalar subqueries)", sql: `SELECT o.order_id,\n       (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = o.order_id) AS item_lines,\n       (SELECT ROUND(SUM(amount), 2) FROM payments p WHERE p.order_id = o.order_id AND p.status = 'success') AS paid\nFROM orders o\nWHERE o.status = 'delivered' AND o.order_date LIKE '2025-12%';` },
      ],
      traps: [{ sql: `SELECT o.order_id, COUNT(*) AS item_lines, ROUND(SUM(p.amount), 2) FROM orders o JOIN order_items oi ON oi.order_id = o.order_id JOIN payments p ON p.order_id = o.order_id AND p.status = 'success' WHERE o.status = 'delivered' AND o.order_date LIKE '2025-12%' GROUP BY o.order_id;` }],
    },
    {
      id: "w6-18",
      title: "BOSS: Suspicious reviews",
      difficulty: 4,
      prompt: `<p>Trust &amp; Safety suspects fake reviews. Find reviews where the reviewer <b>never had a delivered order containing that product</b>.
Show <b>review_id, customer_id, product_name, rating</b>.</p>`,
      hint: [
        "Start from reviews. LEFT JOIN to the purchases, matching both the product <i>and</i> the customer.",
        "A purchase needs two tables: <code>order_items</code> (product) and <code>orders</code> (customer, status). Put every condition in the ON clauses.",
        "Group by review and keep those with <code>COUNT(o.order_id) = 0</code>. Or use NOT EXISTS (World 7).",
      ],
      solutions: [
        { label: "LEFT JOINs + GROUP BY", sql: `SELECT r.review_id, r.customer_id, p.name AS product_name, r.rating\nFROM reviews r\nJOIN products p ON p.product_id = r.product_id\nLEFT JOIN order_items oi ON oi.product_id = r.product_id\nLEFT JOIN orders o\n       ON o.order_id = oi.order_id\n      AND o.customer_id = r.customer_id\n      AND o.status = 'delivered'\nGROUP BY r.review_id, r.customer_id, p.name, r.rating\nHAVING COUNT(o.order_id) = 0;`, note: "Every order line for the product is joined, and orders only match when they belong to the reviewer and were delivered. A review with zero matching orders is suspicious. It works, but it touches a lot of rows." },
        { label: "nested join", sql: `SELECT r.review_id, r.customer_id, p.name, r.rating\nFROM reviews r\nJOIN products p ON p.product_id = r.product_id\nLEFT JOIN (order_items oi\n           JOIN orders o ON o.order_id = oi.order_id AND o.status = 'delivered')\n       ON oi.product_id = r.product_id AND o.customer_id = r.customer_id\nWHERE oi.order_item_id IS NULL;`, note: "Parentheses let you join order_items + orders first, then LEFT JOIN that combination as one unit. Then it's a normal anti-join." },
        { label: "preview: World 7 (NOT EXISTS, cleanest)", sql: `SELECT r.review_id, r.customer_id, p.name, r.rating\nFROM reviews r\nJOIN products p ON p.product_id = r.product_id\nWHERE NOT EXISTS (\n  SELECT 1\n  FROM orders o\n  JOIN order_items oi ON oi.order_id = o.order_id\n  WHERE o.customer_id = r.customer_id\n    AND oi.product_id = r.product_id\n    AND o.status = 'delivered');` },
      ],
      traps: [{ sql: `SELECT r.review_id, r.customer_id, p.name, r.rating FROM reviews r JOIN products p ON p.product_id = r.product_id LEFT JOIN order_items oi ON oi.product_id = r.product_id LEFT JOIN orders o ON o.order_id = oi.order_id WHERE o.customer_id = r.customer_id AND o.status = 'delivered' AND o.order_id IS NULL;` }],
    },
  ],
});
