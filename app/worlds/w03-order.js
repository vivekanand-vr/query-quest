SQLG.world({
  id: 3,
  title: "ORDER BY & LIMIT: Sorting and Top-N",
  icon: "arrow-down-wide-narrow",
  tagline: "Sort results, break ties, put NULLs where you want them, and grab the top N or one page.",
  keywords: ["ORDER BY", "ASC", "DESC", "NULLS FIRST", "NULLS LAST", "LIMIT", "OFFSET", "TOP", "FETCH FIRST"],
  lesson: `
<p>Managers love rankings: <i>"top 5 products"</i>, <i>"latest 10 orders"</i>, <i>"page 3 of the catalogue"</i>. That takes two tools: <code>ORDER BY</code> to sort and <code>LIMIT</code> to cut.</p>

<h2>ORDER BY</h2>
<pre class="sql norun">SELECT columns
FROM table
WHERE condition
ORDER BY column1 [ASC | DESC], column2 [ASC | DESC], ...;</pre>
<ul>
<li><code>ASC</code> = ascending (A→Z, 1→9, old→new). It's the <b>default</b>, so you can leave it out.</li>
<li><code>DESC</code> = descending (Z→A, 9→1, new→old).</li>
<li><code>ORDER BY</code> comes <b>after</b> WHERE. It is almost always the last clause (only LIMIT comes after it).</li>
</ul>
<pre class="sql">SELECT name, price
FROM products
ORDER BY price DESC;</pre>
<div class="warn"><b>Without ORDER BY, row order is NOT guaranteed.</b> Rows often come back in insertion order, but that is luck, not a promise.
It can change after an update, a new index or a database upgrade. If order matters, say so with ORDER BY.</div>

<h2>Several sort keys and tie-breakers</h2>
<p>The 2nd column is only used to sort rows that are <b>tied</b> on the 1st, the 3rd only for ties on the first two, and so on. Each column gets its own ASC/DESC.</p>
<pre class="sql">SELECT department, first_name, last_name, salary
FROM employees
ORDER BY department ASC, salary DESC, last_name ASC;</pre>
<div class="tip">If two rows can tie on your sort key (e.g. two products both cost 29), the order between them is random. Add a <b>tie-breaker</b> that is unique, such as the id or name, to make results repeatable.
This is essential with LIMIT: without it, "the top 5" can change from run to run.</div>

<h2>What can you sort by?</h2>
<pre class="sql">-- 1) An expression
SELECT name, price, cost FROM products ORDER BY price - cost DESC;</pre>
<pre class="sql">-- 2) A column alias from SELECT (works in all major databases)
SELECT name, price - cost AS profit FROM products ORDER BY profit DESC;</pre>
<pre class="sql">-- 3) A column position (2 = the 2nd column in SELECT)
SELECT name, price FROM products ORDER BY 2 DESC;</pre>
<pre class="sql">-- 4) A column that is NOT in the SELECT list
SELECT name FROM products ORDER BY launch_date;</pre>
<p>Ordering by position (<code>ORDER BY 2</code>) is quick for exploring, but it breaks silently if someone reorders the SELECT list. Avoid it in saved queries.</p>
<div class="info"><b>Why can ORDER BY use an alias but WHERE can't?</b> The logical order is <code>FROM → WHERE → SELECT → DISTINCT → ORDER BY → LIMIT</code>. ORDER BY runs <i>after</i> SELECT, so the aliases already exist.</div>

<h2>NULLs in sorting</h2>
<p>Where should "unknown" go? Databases disagree:</p>
<table>
<tr><th>Database</th><th>ASC</th><th>DESC</th></tr>
<tr><td>SQLite, MySQL, SQL Server</td><td>NULLs <b>first</b> (treated as smallest)</td><td>NULLs last</td></tr>
<tr><td>PostgreSQL, Oracle</td><td>NULLs <b>last</b> (treated as largest)</td><td>NULLs first</td></tr>
</table>
<p>Take control with <code>NULLS FIRST</code> / <code>NULLS LAST</code> (SQLite 3.30+, PostgreSQL, Oracle):</p>
<pre class="sql">SELECT name, rating
FROM suppliers
ORDER BY rating ASC NULLS LAST;</pre>
<p>In MySQL / SQL Server, which lack NULLS LAST, use a trick: sort by "is it NULL?" first. <code>rating IS NULL</code> is 0 for real values and 1 for NULL:</p>
<pre class="sql">SELECT name, rating
FROM suppliers
ORDER BY rating IS NULL, rating;</pre>

<h2>LIMIT and OFFSET</h2>
<pre class="sql norun">... ORDER BY something
LIMIT n            -- return at most n rows
OFFSET m;          -- but first skip m rows</pre>
<pre class="sql">-- The 5 most expensive products
SELECT name, price
FROM products
ORDER BY price DESC
LIMIT 5;</pre>
<h3>Pagination</h3>
<p>To show page <i>p</i> with <i>n</i> rows per page: <code>LIMIT n OFFSET (p - 1) * n</code>.</p>
<pre class="sql">-- Page 2 of the catalogue, 10 products per page, sorted by name
SELECT product_id, name
FROM products
ORDER BY name
LIMIT 10 OFFSET 10;</pre>
<div class="warn">LIMIT without ORDER BY gives "any 5 rows", not "the top 5". Always pair them.<br>
Large OFFSETs are slow (the database still reads and throws away all the skipped rows). Real apps paginate with <code>WHERE id &gt; last_seen_id</code> ("keyset pagination").</div>

<h3>Dialect differences</h3>
<table>
<tr><th>Database</th><th>Top 5</th><th>Rows 11–20</th></tr>
<tr><td>SQLite, PostgreSQL, MySQL</td><td><code>LIMIT 5</code></td><td><code>LIMIT 10 OFFSET 10</code></td></tr>
<tr><td>MySQL / SQLite shortcut</td><td></td><td><code>LIMIT 10, 10</code> (offset first!)</td></tr>
<tr><td>SQL Server</td><td><code>SELECT TOP 5 …</code></td><td><code>OFFSET 10 ROWS FETCH NEXT 10 ROWS ONLY</code></td></tr>
<tr><td>SQL standard / Oracle / PostgreSQL</td><td><code>FETCH FIRST 5 ROWS ONLY</code></td><td><code>OFFSET 10 ROWS FETCH NEXT 10 ROWS ONLY</code></td></tr>
</table>

<h2>The full skeleton so far</h2>
<pre class="sql norun">SELECT DISTINCT columns / expressions AS aliases   -- 4 (5: DISTINCT)
FROM table                                        -- 1
WHERE row filter                                  -- 2
ORDER BY sort keys                                -- 6
LIMIT n OFFSET m;                                 -- 7</pre>
<p>(Step 3 comes in World 5: GROUP BY.)</p>
`,
  challenges: [
    {
      id: "w3-01",
      title: "Cheapest first",
      difficulty: 1,
      ordered: true,
      prompt: `<p>Show <b>name, price</b> of all products from <b>cheapest to most expensive</b>. Several products share a price, so sort those alphabetically by name.</p>`,
      hint: "<code>ORDER BY price, name</code>. ASC is the default.",
      solutions: [
        { sql: `SELECT name, price\nFROM products\nORDER BY price ASC, name ASC;` },
        { label: "defaults", sql: `SELECT name, price\nFROM products\nORDER BY price, name;`, note: "ASC is the default, so you can omit it." },
      ],
      traps: [{ sql: `SELECT name, price FROM products ORDER BY price DESC, name;` }],
    },
    {
      id: "w3-02",
      title: "Latest 10 orders",
      difficulty: 1,
      ordered: true,
      prompt: `<p>The operations dashboard shows the <b>10 most recent orders</b>: <b>order_id, customer_id, order_date, status</b>, newest first.</p>`,
      solutions: [
        { sql: `SELECT order_id, customer_id, order_date, status\nFROM orders\nORDER BY order_date DESC\nLIMIT 10;` },
        { label: "position", sql: `SELECT order_id, customer_id, order_date, status\nFROM orders\nORDER BY 3 DESC\nLIMIT 10;`, note: "Sorts by the 3rd selected column. Fine for exploring, fragile in saved queries." },
      ],
      traps: [{ sql: `SELECT order_id, customer_id, order_date, status FROM orders ORDER BY order_id LIMIT 10;` }],
    },
    {
      id: "w3-03",
      title: "Top 5 most expensive",
      difficulty: 1,
      ordered: true,
      prompt: `<p>Show the <b>5 most expensive products</b>: <b>name, price</b>, highest price first.</p>`,
      solutions: [
        { sql: `SELECT name, price\nFROM products\nORDER BY price DESC\nLIMIT 5;` },
        { label: "FETCH FIRST (standard SQL)", sql: `SELECT name, price\nFROM products\nORDER BY price DESC\nLIMIT 5 OFFSET 0;`, note: "In PostgreSQL / Oracle you could write <code>FETCH FIRST 5 ROWS ONLY</code>; in SQL Server, <code>SELECT TOP 5 name, price …</code>." },
      ],
      traps: [{ sql: `SELECT name, price FROM products LIMIT 5;` }],
    },
    {
      id: "w3-04",
      title: "The org chart, sorted",
      difficulty: 2,
      ordered: true,
      prompt: `<p>HR wants <b>department, first_name, last_name, salary</b> of all employees sorted by <b>department A→Z</b>, then <b>highest salary first</b> within each department. Equal salaries are sorted by <b>last_name A→Z</b>.</p>`,
      hint: "Three sort keys, each with its own direction.",
      solutions: [{ sql: `SELECT department, first_name, last_name, salary\nFROM employees\nORDER BY department, salary DESC, last_name;` }],
      traps: [{ sql: `SELECT department, first_name, last_name, salary FROM employees ORDER BY department, salary, last_name;` }],
    },
    {
      id: "w3-05",
      title: "Most profitable products",
      difficulty: 2,
      ordered: true,
      prompt: `<p>Show the <b>10 products with the biggest profit per unit</b>: <b>name, profit</b> (price − cost), biggest first.</p>`,
      hint: "You can ORDER BY an alias defined in SELECT.",
      solutions: [
        { label: "alias", sql: `SELECT name, price - cost AS profit\nFROM products\nORDER BY profit DESC\nLIMIT 10;` },
        { label: "expression", sql: `SELECT name, price - cost AS profit\nFROM products\nORDER BY price - cost DESC\nLIMIT 10;` },
        { label: "position", sql: `SELECT name, price - cost\nFROM products\nORDER BY 2 DESC\nLIMIT 10;` },
      ],
      traps: [{ sql: `SELECT name, price - cost AS profit FROM products ORDER BY price DESC LIMIT 10;` }],
    },
    {
      id: "w3-06",
      title: "Worst suppliers first, unknowns last",
      difficulty: 2,
      ordered: true,
      prompt: `<p>Purchasing wants to review suppliers starting with the <b>lowest rating</b>. Suppliers with <b>no rating</b> (NULL) should come at the very <b>end</b>. Show <b>name, rating</b>.</p>`,
      hint: "In SQLite, NULLs sort first in ascending order. Override that.",
      solutions: [
        { sql: `SELECT name, rating\nFROM suppliers\nORDER BY rating ASC NULLS LAST;` },
        { label: "IS NULL trick", sql: `SELECT name, rating\nFROM suppliers\nORDER BY rating IS NULL, rating;`, note: "Works in MySQL too, which has no NULLS LAST. <code>rating IS NULL</code> is 0 or 1, so NULL rows (1) go last." },
        { label: "preview: World 4", sql: `SELECT name, rating\nFROM suppliers\nORDER BY CASE WHEN rating IS NULL THEN 1 ELSE 0 END, rating;`, note: "The portable version that works everywhere, including SQL Server." },
      ],
      traps: [{ sql: `SELECT name, rating FROM suppliers ORDER BY rating;` }],
    },
    {
      id: "w3-07",
      title: "Catalogue page 3",
      difficulty: 2,
      ordered: true,
      prompt: `<p>The website shows products alphabetically by name, <b>10 per page</b>. Return <b>page 3</b>: <b>product_id, name, price</b>.</p>`,
      hint: "Page 3 skips the first (3 − 1) × 10 rows.",
      solutions: [
        { sql: `SELECT product_id, name, price\nFROM products\nORDER BY name\nLIMIT 10 OFFSET 20;` },
        { label: "LIMIT offset, count", sql: `SELECT product_id, name, price\nFROM products\nORDER BY name\nLIMIT 20, 10;`, note: "The MySQL/SQLite shortcut. Careful: the <b>offset comes first</b> here, which confuses many people." },
      ],
      traps: [{ sql: `SELECT product_id, name, price FROM products ORDER BY name LIMIT 10 OFFSET 30;` }, { sql: `SELECT product_id, name, price FROM products ORDER BY name LIMIT 10, 20;` }],
    },
    {
      id: "w3-08",
      title: "Oldest customers we know about",
      difficulty: 2,
      ordered: true,
      prompt: `<p>Show the <b>5 oldest customers</b> by <code>birth_date</code>: <b>first_name, last_name, birth_date</b>, oldest first. Some customers have no birth date. They must <b>not</b> appear.</p>`,
      hint: "In SQLite, NULLs come first when sorting ascending. Filter them out or push them to the end.",
      solutions: [
        { sql: `SELECT first_name, last_name, birth_date\nFROM customers\nWHERE birth_date IS NOT NULL\nORDER BY birth_date\nLIMIT 5;` },
        { label: "NULLS LAST", sql: `SELECT first_name, last_name, birth_date\nFROM customers\nORDER BY birth_date NULLS LAST\nLIMIT 5;`, note: "Also correct, because there are far more than 5 known birth dates." },
      ],
      traps: [{ sql: `SELECT first_name, last_name, birth_date FROM customers ORDER BY birth_date LIMIT 5;` }],
    },
    {
      id: "w3-09",
      title: "Biggest successful payments",
      difficulty: 2,
      ordered: true,
      prompt: `<p>Finance wants the <b>3 largest successful payments</b> (<code>status = 'success'</code>): <b>payment_id, order_id, method, amount</b>, largest first.</p>`,
      solutions: [{ sql: `SELECT payment_id, order_id, method, amount\nFROM payments\nWHERE status = 'success'\nORDER BY amount DESC\nLIMIT 3;` }],
      explain: "Here the top 3 payments happen to all be successful, but without the WHERE you'd be trusting luck: a big failed or refunded payment would sneak into the list.",
    },
    {
      id: "w3-10",
      title: "BOSS: Runners-up on the budget shelf",
      difficulty: 4,
      ordered: true,
      prompt: `<p>The "Under 100" page already features the 5 priciest products below 100. Now marketing wants the <b>next 5</b> (6th to 10th most expensive) among products that cost <b>less than 100</b>, are <b>active</b> (<code>is_active = 1</code>) and are <b>in stock</b> (<code>stock_qty &gt; 0</code>).</p>
<p>Show <b>product_id, name, price, price_with_vat</b> (price + 25%), most expensive first. Break price ties by <b>name A→Z</b>.</p>`,
      hint: ["Filter first (WHERE), then sort, then skip 5 and take 5.", "LIMIT 5 OFFSET 5"],
      solutions: [
        { sql: `SELECT product_id, name, price, price * 1.25 AS price_with_vat\nFROM products\nWHERE price < 100 AND is_active = 1 AND stock_qty > 0\nORDER BY price DESC, name\nLIMIT 5 OFFSET 5;` },
        { label: "LIMIT offset, count", sql: `SELECT product_id, name, price, price + price * 0.25 AS price_with_vat\nFROM products\nWHERE price < 100\n  AND is_active = 1\n  AND stock_qty > 0\nORDER BY 3 DESC, 2\nLIMIT 5, 5;`, note: "Ordering by position is compact, but <code>ORDER BY price DESC, name</code> says what you mean." },
      ],
      traps: [
        { sql: `SELECT product_id, name, price, price * 1.25 FROM products WHERE price < 100 ORDER BY price DESC, name LIMIT 5 OFFSET 5;` },
        { sql: `SELECT product_id, name, price, price * 1.25 FROM products WHERE price < 100 AND is_active = 1 AND stock_qty > 0 ORDER BY price DESC, name LIMIT 5;` },
      ],
    },
  ],
});
