SQLG.world({
  id: 8,
  title: "Set Operations: UNION, INTERSECT, EXCEPT",
  icon: "combine",
  tagline: "Stack query results on top of each other, and find overlaps and differences.",
  keywords: ["UNION", "UNION ALL", "INTERSECT", "EXCEPT", "MINUS"],
  lesson: `
<p>JOINs put tables <b>side by side</b> (more columns). Set operations put query results <b>on top of each other</b> (more rows), or compare two lists of rows.</p>
<pre class="sql norun">SELECT ... FROM ...        -- query 1
UNION | UNION ALL | INTERSECT | EXCEPT
SELECT ... FROM ...        -- query 2
ORDER BY ...;              -- optional, only once, at the very end</pre>

<table>
<tr><th>Operator</th><th>Returns</th><th>Picture</th></tr>
<tr><td><code>UNION ALL</code></td><td>all rows of query 1 followed by all rows of query 2, duplicates kept</td><td>A + B</td></tr>
<tr><td><code>UNION</code></td><td>the same, but duplicate rows removed</td><td>A ∪ B</td></tr>
<tr><td><code>INTERSECT</code></td><td>rows that appear in <b>both</b> results</td><td>A ∩ B</td></tr>
<tr><td><code>EXCEPT</code></td><td>rows in the first result that are <b>not</b> in the second (Oracle calls it <code>MINUS</code>)</td><td>A − B</td></tr>
</table>

<h2>The rules</h2>
<ul>
<li>Both queries must return the <b>same number of columns</b>.</li>
<li>Columns are matched by <b>position</b>, not by name. Column 1 lines up with column 1, and so on. The types should be compatible.</li>
<li>The result's column names come from the <b>first</b> query.</li>
<li><code>ORDER BY</code> and <code>LIMIT</code> may appear only <b>once, at the very end</b>, and apply to the whole combined result. To sort or limit one part, wrap it in a subquery.</li>
<li>UNION, INTERSECT and EXCEPT compare <b>whole rows</b> and treat two NULLs as equal (unlike <code>=</code>).</li>
</ul>

<h2>UNION ALL vs UNION</h2>
<pre class="sql">-- every city where a customer OR an employee lives, duplicates removed
SELECT city FROM customers
UNION
SELECT city FROM employees
ORDER BY city;</pre>
<pre class="sql">-- UNION ALL keeps duplicates: much longer
SELECT city FROM customers
UNION ALL
SELECT city FROM employees;</pre>
<div class="tip"><b>Prefer UNION ALL</b> when you know there are no duplicates, or when you want them (for example when counting). <code>UNION</code> has to sort or hash the whole result to remove duplicates, which is slower on big data.
Use <code>UNION</code> only when you actually need duplicates removed.</div>

<h3>Tagging where each row came from</h3>
<p>Add a literal column so you can tell the sources apart after stacking:</p>
<pre class="sql">SELECT first_name, last_name, 'customer' AS person_type FROM customers
UNION ALL
SELECT first_name, last_name, 'employee' FROM employees
ORDER BY last_name, first_name
LIMIT 20;</pre>

<h3>Mismatched columns</h3>
<pre class="sql norun">SELECT first_name, last_name FROM customers
UNION
SELECT first_name FROM employees;
-- Error: SELECTs to the left and right of UNION do not have the same number of result columns</pre>
<p>If one side lacks a column, fill it with <code>NULL</code> or a literal: <code>SELECT first_name, NULL FROM employees</code>.</p>

<h2>INTERSECT: in both lists</h2>
<pre class="sql">-- countries where we have customers AND suppliers
SELECT country FROM customers
INTERSECT
SELECT country FROM suppliers;</pre>

<h2>EXCEPT: in the first list but not the second</h2>
<pre class="sql">-- supplier countries with no customers
SELECT country FROM suppliers
EXCEPT
SELECT country FROM customers;</pre>
<div class="warn">Order matters for EXCEPT: <code>A EXCEPT B</code> is not <code>B EXCEPT A</code>. Also note that INTERSECT and EXCEPT always remove duplicates. (PostgreSQL has <code>INTERSECT ALL</code> / <code>EXCEPT ALL</code>; SQLite doesn't.)</div>

<h2>Set operations vs JOIN / EXISTS</h2>
<p>Many set questions can also be written with joins or subqueries:</p>
<table>
<tr><th>Question</th><th>Set operation</th><th>Alternative</th></tr>
<tr><td>in A and in B</td><td><code>INTERSECT</code></td><td><code>WHERE EXISTS (…)</code>, <code>IN (…)</code>, an inner join + DISTINCT</td></tr>
<tr><td>in A but not in B</td><td><code>EXCEPT</code></td><td><code>NOT EXISTS (…)</code>, LEFT JOIN … IS NULL</td></tr>
</table>
<p>Set operations are short and NULL-safe, and they compare several columns at once easily. EXISTS-style queries let you return <i>other</i> columns (like a name) than the ones you compare.
A common trick is to use EXCEPT to find the ids, then <code>IN</code> to fetch the details:</p>
<pre class="sql">SELECT customer_id, first_name, last_name
FROM customers
WHERE customer_id IN (
  SELECT customer_id FROM customers
  EXCEPT
  SELECT customer_id FROM orders
);</pre>

<h2>Precedence</h2>
<p>In SQLite, compound operators run strictly <b>left to right</b>. In standard SQL (PostgreSQL, SQL Server), <code>INTERSECT</code> binds tighter than UNION and EXCEPT.
When you mix them, use subqueries to make the order explicit.</p>
`,
  challenges: [
    {
      id: "w8-01",
      title: "Shared countries",
      difficulty: 1,
      prompt: `<p>In which countries do we have <b>both</b> customers and suppliers? Return one column <b>country</b>.</p>`,
      solutions: [
        { sql: `SELECT country FROM customers\nINTERSECT\nSELECT country FROM suppliers;` },
        { label: "IN subquery", sql: `SELECT DISTINCT country\nFROM customers\nWHERE country IN (SELECT country FROM suppliers);` },
        { label: "JOIN + DISTINCT", sql: `SELECT DISTINCT c.country\nFROM customers c\nJOIN suppliers s ON s.country = c.country;`, note: "The join makes many duplicate rows (every customer × every supplier in the same country), and DISTINCT removes them again. INTERSECT avoids that work." },
      ],
      traps: [{ sql: `SELECT country FROM customers UNION SELECT country FROM suppliers;` }],
    },
    {
      id: "w8-02",
      title: "Supplier countries with no customers",
      difficulty: 1,
      prompt: `<p>Which supplier countries have <b>no customers at all</b>? Return one column <b>country</b>.</p>`,
      solutions: [
        { sql: `SELECT country FROM suppliers\nEXCEPT\nSELECT country FROM customers;` },
        { label: "NOT IN", sql: `SELECT DISTINCT country\nFROM suppliers\nWHERE country NOT IN (SELECT country FROM customers);` },
        { label: "NOT EXISTS", sql: `SELECT DISTINCT s.country\nFROM suppliers s\nWHERE NOT EXISTS (SELECT 1 FROM customers c WHERE c.country = s.country);` },
      ],
      traps: [{ sql: `SELECT country FROM customers EXCEPT SELECT country FROM suppliers;` }],
    },
    {
      id: "w8-03",
      title: "One big contact list",
      difficulty: 2,
      prompt: `<p>Build a list of everyone ShopVerse knows: all customers and all employees. Columns: <b>first_name, last_name, email, person_type</b>,
where person_type is <code>'customer'</code> or <code>'employee'</code>. Keep every row.</p>`,
      hint: "Two SELECTs with the same 4 columns, joined by UNION ALL. The 4th column is a literal.",
      solutions: [
        { sql: `SELECT first_name, last_name, email, 'customer' AS person_type FROM customers\nUNION ALL\nSELECT first_name, last_name, email, 'employee' FROM employees;`, note: "The alias in the first query names the column. The second query's columns just need to line up by position." },
        { label: "UNION", sql: `SELECT first_name, last_name, email, 'customer' FROM customers\nUNION\nSELECT first_name, last_name, email, 'employee' FROM employees;`, note: "Same result here, because the person_type column makes every row unique anyway. UNION ALL skips the pointless duplicate check." },
      ],
    },
    {
      id: "w8-04",
      title: "Every city we touch",
      difficulty: 2,
      prompt: `<p>Logistics wants every <b>unique</b> city that appears anywhere: customer cities, employee cities and order shipping cities. One column <b>city</b>, each city once.</p>`,
      hint: "Three SELECTs. You need duplicates removed, so which operator?",
      solutions: [
        { sql: `SELECT city FROM customers\nUNION\nSELECT city FROM employees\nUNION\nSELECT shipping_city FROM orders;`, note: "The column is named city because the first query names it." },
        { label: "UNION ALL + DISTINCT", sql: `SELECT DISTINCT city FROM (\n  SELECT city FROM customers\n  UNION ALL\n  SELECT city FROM employees\n  UNION ALL\n  SELECT shipping_city FROM orders\n);` },
      ],
      traps: [{ sql: `SELECT city FROM customers UNION ALL SELECT city FROM employees UNION ALL SELECT shipping_city FROM orders;` }],
    },
    {
      id: "w8-05",
      title: "Loyal since 2023",
      difficulty: 2,
      prompt: `<p>Which customers ordered in <b>2023</b> and <b>also</b> ordered in <b>2025</b>? Return one column <b>customer_id</b>.</p>`,
      solutions: [
        { sql: `SELECT customer_id FROM orders WHERE order_date LIKE '2023%'\nINTERSECT\nSELECT customer_id FROM orders WHERE order_date LIKE '2025%';` },
        { label: "GROUP BY + HAVING", sql: `SELECT customer_id\nFROM orders\nGROUP BY customer_id\nHAVING SUM(order_date LIKE '2023%') > 0\n   AND SUM(order_date LIKE '2025%') > 0;`, note: "In SQLite a true/false comparison is 1/0, so SUM counts the matching rows. This version reads the table only once." },
        { label: "EXISTS", sql: `SELECT DISTINCT o.customer_id\nFROM orders o\nWHERE o.order_date LIKE '2023%'\n  AND EXISTS (SELECT 1 FROM orders o2\n              WHERE o2.customer_id = o.customer_id AND o2.order_date LIKE '2025%');` },
      ],
      traps: [{ sql: `SELECT customer_id FROM orders WHERE order_date LIKE '2023%' UNION SELECT customer_id FROM orders WHERE order_date LIKE '2025%';` }],
    },
    {
      id: "w8-06",
      title: "Churned customers",
      difficulty: 2,
      prompt: `<p>Who ordered in <b>2024</b> but <b>not</b> in <b>2025</b>? Show <b>customer_id, first_name, last_name, email</b> so the retention team can contact them.</p>`,
      hint: ["EXCEPT gives you the ids: 2024 customers EXCEPT 2025 customers.", "Then fetch the details with <code>WHERE customer_id IN ( … EXCEPT … )</code>."],
      solutions: [
        { sql: `SELECT customer_id, first_name, last_name, email\nFROM customers\nWHERE customer_id IN (\n  SELECT customer_id FROM orders WHERE order_date LIKE '2024%'\n  EXCEPT\n  SELECT customer_id FROM orders WHERE order_date LIKE '2025%'\n);` },
        { label: "EXISTS + NOT EXISTS", sql: `SELECT c.customer_id, c.first_name, c.last_name, c.email\nFROM customers c\nWHERE EXISTS     (SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id AND o.order_date LIKE '2024%')\n  AND NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id AND o.order_date LIKE '2025%');` },
        { label: "GROUP BY + HAVING", sql: `SELECT c.customer_id, c.first_name, c.last_name, c.email\nFROM customers c\nJOIN orders o ON o.customer_id = c.customer_id\nGROUP BY c.customer_id, c.first_name, c.last_name, c.email\nHAVING SUM(o.order_date LIKE '2024%') > 0\n   AND SUM(o.order_date LIKE '2025%') = 0;` },
      ],
    },
    {
      id: "w8-07",
      title: "Reviewed but never bought",
      difficulty: 3,
      prompt: `<p>Find every <b>(customer_id, product_id)</b> pair that has a review, but where that customer <b>never ordered</b> that product (any order status). Columns: <b>customer_id, product_id</b>.</p>`,
      hint: "EXCEPT compares whole rows, so it can compare two-column pairs: review pairs EXCEPT ordered pairs (orders JOIN order_items).",
      solutions: [
        { sql: `SELECT customer_id, product_id FROM reviews\nEXCEPT\nSELECT o.customer_id, oi.product_id\nFROM orders o\nJOIN order_items oi ON oi.order_id = o.order_id;`, note: "Comparing multiple columns at once is where EXCEPT really shines." },
        { label: "NOT EXISTS", sql: `SELECT DISTINCT r.customer_id, r.product_id\nFROM reviews r\nWHERE NOT EXISTS (\n  SELECT 1 FROM orders o\n  JOIN order_items oi ON oi.order_id = o.order_id\n  WHERE o.customer_id = r.customer_id AND oi.product_id = r.product_id);`, note: "DISTINCT is needed to match EXCEPT, which always removes duplicates." },
      ],
    },
    {
      id: "w8-08",
      title: "Report with a TOTAL row",
      difficulty: 3,
      prompt: `<p>Build a payments summary for <b>successful</b> payments: <b>method, payments, amount</b> (count and ROUND(SUM(amount), 2)) for each method,
plus one extra final row with method <code>'TOTAL'</code> holding the grand totals. Sort the methods alphabetically, with the TOTAL row <b>last</b>.</p>`,
      ordered: true,
      hint: [
        "Query 1 groups by method. Query 2 has no GROUP BY and selects the literal 'TOTAL'. Combine them with UNION ALL.",
        "ORDER BY on a compound query can only use result columns. Uppercase 'T' sorts before lowercase 'c', so wrap the UNION in a subquery and <code>ORDER BY method = 'TOTAL', method</code>.",
      ],
      solutions: [
        { sql: `SELECT method, payments, amount\nFROM (\n  SELECT method, COUNT(*) AS payments, ROUND(SUM(amount), 2) AS amount\n  FROM payments WHERE status = 'success'\n  GROUP BY method\n  UNION ALL\n  SELECT 'TOTAL', COUNT(*), ROUND(SUM(amount), 2)\n  FROM payments WHERE status = 'success'\n)\nORDER BY method = 'TOTAL', method;`, note: "<code>method = 'TOTAL'</code> is 0 for normal rows and 1 for the total, so the total sorts last. PostgreSQL, SQL Server and MySQL offer <code>GROUP BY ROLLUP(method)</code> for this; SQLite doesn't." },
        { label: "hidden sort column", sql: `SELECT method, payments, amount FROM (\n  SELECT 1 AS sort_key, method, COUNT(*) AS payments, ROUND(SUM(amount), 2) AS amount\n  FROM payments WHERE status = 'success' GROUP BY method\n  UNION ALL\n  SELECT 2, 'TOTAL', COUNT(*), ROUND(SUM(amount), 2)\n  FROM payments WHERE status = 'success'\n)\nORDER BY sort_key, method;`, note: "A sort-key column is the most portable trick, and it works in any database." },
      ],
      traps: [{ sql: `SELECT method, COUNT(*), ROUND(SUM(amount), 2) FROM payments WHERE status = 'success' GROUP BY method UNION ALL SELECT 'TOTAL', COUNT(*), ROUND(SUM(amount), 2) FROM payments WHERE status = 'success' ORDER BY method;` }],
    },
  ],
});
