SQLG.world({
  id: 13,
  after: 11,
  title: "Performance: Indexes & Query Plans",
  icon: "gauge",
  tagline: "Make slow queries fast. Read SQLite's query plan and build the right index.",
  keywords: ["CREATE INDEX", "EXPLAIN QUERY PLAN", "SCAN", "SEARCH", "covering index", "composite index", "expression index", "partial index", "COLLATE NOCASE"],
  lesson: `
<p>Every query in this course so far returned the right <i>answer</i>. In a real company the next question is <i>how fast</i>. ShopVerse has a few thousand orders, so everything feels instant. With 50 million orders, the same query could take minutes, unless the database has an <b>index</b>.</p>
<p>In this world you won't be graded on the rows a query returns. You'll write <code>CREATE INDEX</code> statements, and the game will ask SQLite <i>how it would run</i> a query now. The answer is called the <b>query plan</b>.</p>

<h2>1. What an index is</h2>
<p>Think of the index at the back of a book. To find "recursion" you don't read every page: you look it up in a sorted list and jump to the page. A database index is the same idea: a <b>sorted copy of one or more columns</b>, with a pointer back to each row. Searching a sorted list is fast, and so is reading rows in sorted order.</p>
<p>Without an index, SQLite has no choice but to read <b>every row</b> of the table and check each one. That's called a <b>scan</b>.</p>

<h2>2. Reading a query plan</h2>
<p>Put <code>EXPLAIN QUERY PLAN</code> in front of any query. The <code>detail</code> column tells the story. Run it:</p>
<pre class="sql">EXPLAIN QUERY PLAN
SELECT * FROM customers WHERE email = 'elias.larsson12@gmail.com';</pre>
<p><code>SCAN customers</code> means: read every customer. Now add an index and ask again:</p>
<pre class="sql">CREATE INDEX idx_customers_email ON customers (email);
EXPLAIN QUERY PLAN
SELECT * FROM customers WHERE email = 'elias.larsson12@gmail.com';</pre>
<p>Now it says <code>SEARCH customers USING INDEX idx_customers_email (email=?)</code>: jump straight to the matching rows. The words to know:</p>
<table>
<tr><th>You see</th><th>It means</th></tr>
<tr><td><code>SCAN table</code></td><td>Every row is read. Fine for tiny tables, a problem for big ones</td></tr>
<tr><td><code>SEARCH table USING INDEX …</code></td><td>The index narrows things down first. This is what you want</td></tr>
<tr><td><code>USING COVERING INDEX</code></td><td>The index alone has every column the query needs, so the table itself isn't touched</td></tr>
<tr><td><code>USE TEMP B-TREE FOR ORDER BY</code></td><td>A separate sorting step. An index in the right order removes it</td></tr>
</table>

<h2>3. Which index helps?</h2>
<ul>
<li><b>Filtering.</b> <code>WHERE customer_id = 42</code> is helped by an index that <i>starts</i> with <code>customer_id</code>.</li>
<li><b>Several columns.</b> An index on <code>(a, b)</code> works for <code>WHERE a = …</code> and for <code>WHERE a = … AND b = …</code>, but <b>not</b> for <code>WHERE b = …</code> alone. The first column is the one that counts (the "leftmost prefix" rule).</li>
<li><b>Sorting.</b> <code>WHERE status = 'x' ORDER BY order_date</code> is best served by <code>(status, order_date)</code>: filter on the first column, and the rows come out already sorted by the second.</li>
<li><b>Covering.</b> If the index contains every column the query reads, SQLite never opens the table.</li>
</ul>
<pre class="sql">CREATE INDEX idx_orders_cust_status ON orders (customer_id, status);
EXPLAIN QUERY PLAN
SELECT customer_id, status FROM orders WHERE customer_id = 42;</pre>

<h2>4. When an index is ignored</h2>
<div class="warn"><b>A function around the column hides it.</b> An index on <code>email</code> stores emails as they are. <code>WHERE lower(email) = '…'</code> asks about something else, so SQLite scans. Fix it with an <b>expression index</b>: <code>CREATE INDEX i ON customers (lower(email))</code>.</div>
<pre class="sql">CREATE INDEX idx_customers_email ON customers (email);
EXPLAIN QUERY PLAN
SELECT * FROM customers WHERE lower(email) = 'elias.larsson12@gmail.com';</pre>
<p>Still a <code>SCAN</code>, even though the email column has an index.</p>

<h2>5. Indexes aren't free</h2>
<p>Every index takes disk space, and every <code>INSERT</code>, <code>UPDATE</code> and <code>DELETE</code> must keep it up to date. Add indexes for the queries that really run often, not for every column. On a table with a few dozen rows, a scan is just as fast.</p>
<div class="tip">Each challenge starts from a fresh copy of the database, so you can pick any index names you like.</div>
`,
  challenges: [
    {
      id: "w13-01",
      title: "Find a customer by email",
      difficulty: 1,
      plan: { query: "SELECT * FROM customers WHERE email = 'elias.larsson12@gmail.com'", metrics: ["full_scans"] },
      prompt: `<p>Support looks customers up by email all day. Right now SQLite reads every customer to find one.</p>
        <p>Create an index so that this query no longer scans the whole table:</p>
        <pre class="sql norun">SELECT * FROM customers WHERE email = 'elias.larsson12@gmail.com';</pre>`,
      hint: "<code>CREATE INDEX name ON table (column);</code> The column is the one in the <code>WHERE</code> clause.",
      solutions: [
        { sql: `CREATE INDEX idx_customers_email ON customers (email);` },
        { label: "IF NOT EXISTS", sql: `CREATE INDEX IF NOT EXISTS idx_customers_email ON customers (email);`, note: "Safe to run twice, handy in setup scripts." },
      ],
      traps: [{ sql: `CREATE INDEX idx_customers_last ON customers (last_name);` }],
      explain: "The plan changes from <code>SCAN customers</code> to <code>SEARCH customers USING INDEX idx_customers_email (email=?)</code>. An index on a different column (like <code>last_name</code>) is useless for this query.",
    },
    {
      id: "w13-02",
      title: "One customer's orders",
      difficulty: 1,
      plan: { query: "SELECT order_id, order_date, status FROM orders WHERE customer_id = 42", metrics: ["full_scans"] },
      prompt: `<p>The "my orders" page runs this query. It's slow because <code>orders</code> has no index on the customer.</p>
        <p>Make the query use an index:</p>
        <pre class="sql norun">SELECT order_id, order_date, status FROM orders WHERE customer_id = 42;</pre>`,
      hint: "Foreign key columns used in <code>WHERE</code> and <code>JOIN</code> are the classic places for an index.",
      solutions: [
        { sql: `CREATE INDEX idx_orders_customer ON orders (customer_id);` },
        { label: "A wider index also works", sql: `CREATE INDEX idx_orders_customer_date ON orders (customer_id, order_date);`, note: "It starts with <code>customer_id</code>, so it serves this query too, and queries that also sort or filter by date." },
      ],
      traps: [{ sql: `CREATE INDEX idx_orders_date_customer ON orders (order_date, customer_id);` }],
      explain: "In <code>(order_date, customer_id)</code> the first column is the date, and the query doesn't filter on it, so SQLite can't use that index to find a customer. Column order matters.",
    },
    {
      id: "w13-03",
      title: "Top 5 without sorting",
      difficulty: 2,
      plan: { query: "SELECT name, price FROM products ORDER BY price DESC LIMIT 5", metrics: ["temp_sorts"] },
      prompt: `<p>The homepage shows the 5 most expensive products. Without help, SQLite sorts the <i>whole</i> table just to hand back five rows (the plan says <code>USE TEMP B-TREE FOR ORDER BY</code>).</p>
        <p>Create an index so that the sorting step disappears:</p>
        <pre class="sql norun">SELECT name, price FROM products ORDER BY price DESC LIMIT 5;</pre>`,
      hint: "An index is already sorted. Index the column in the <code>ORDER BY</code>.",
      solutions: [
        { sql: `CREATE INDEX idx_products_price ON products (price);`, note: "SQLite can read an index backwards, so one ascending index serves both <code>ASC</code> and <code>DESC</code>." },
        { label: "Descending index", sql: `CREATE INDEX idx_products_price_desc ON products (price DESC);` },
      ],
      traps: [{ sql: `CREATE INDEX idx_products_name ON products (name);` }],
      explain: "The plan becomes <code>SCAN products USING INDEX idx_products_price</code>. It still says SCAN, but it walks the index in order and stops after 5 rows thanks to <code>LIMIT</code>, so no sort and no full read.",
    },
    {
      id: "w13-04",
      title: "Filter, then sort",
      difficulty: 2,
      plan: { query: "SELECT order_id, shipping_city FROM orders WHERE status = 'delivered' ORDER BY order_date DESC LIMIT 10", metrics: ["any_scans", "temp_sorts"] },
      prompt: `<p>The warehouse dashboard lists the 10 latest delivered orders. The plan shows both a scan and a sort.</p>
        <p>Create <b>one</b> index so that SQLite can both jump to the <code>delivered</code> rows and read them already in date order. The plan must show no scan and no sort step:</p>
        <pre class="sql norun">SELECT order_id, shipping_city
FROM orders
WHERE status = 'delivered'
ORDER BY order_date DESC
LIMIT 10;</pre>`,
      hint: "Two columns: the one you compare with <code>=</code> first, then the one you sort by.",
      solutions: [
        { sql: `CREATE INDEX idx_orders_status_date ON orders (status, order_date);` },
        { label: "Descending date", sql: `CREATE INDEX idx_orders_status_date_desc ON orders (status, order_date DESC);` },
      ],
      traps: [
        { sql: `CREATE INDEX idx_orders_status ON orders (status);` },
        { sql: `CREATE INDEX idx_orders_date ON orders (order_date);` },
        { sql: `CREATE INDEX idx_orders_date_status ON orders (order_date, status);` },
      ],
      explain: "An index on <code>status</code> alone finds the rows but leaves the sort. An index on <code>order_date</code> alone avoids the sort but still scans. The composite <code>(status, order_date)</code> does both: within each status, the dates are already in order.",
    },
    {
      id: "w13-05",
      title: "Answer from the index alone",
      difficulty: 2,
      plan: { query: "SELECT customer_id, status FROM orders WHERE customer_id = 42", metrics: ["any_scans", "covering"] },
      prompt: `<p>This query only reads two columns, <code>customer_id</code> and <code>status</code>. If one index contains both, SQLite never has to open the <code>orders</code> table at all. That's a <b>covering index</b>.</p>
        <p>Create an index so that the plan says <code>SEARCH … USING COVERING INDEX</code>:</p>
        <pre class="sql norun">SELECT customer_id, status FROM orders WHERE customer_id = 42;</pre>`,
      hint: "Put every column the query uses in the index. The filtered column goes first.",
      solutions: [
        { sql: `CREATE INDEX idx_orders_cust_status ON orders (customer_id, status);` },
      ],
      traps: [
        { sql: `CREATE INDEX idx_orders_cust ON orders (customer_id);` },
        { sql: `CREATE INDEX idx_orders_status_cust ON orders (status, customer_id);` },
      ],
      explain: "<code>(customer_id)</code> alone finds the rows but must still visit the table for <code>status</code>. <code>(status, customer_id)</code> has both columns but the wrong order, so SQLite can't search by customer and falls back to scanning the whole index.",
    },
    {
      id: "w13-06",
      title: "The function trap",
      difficulty: 3,
      plan: { query: "SELECT * FROM customers WHERE lower(email) = 'elias.larsson12@gmail.com'", metrics: ["full_scans"] },
      prompt: `<p>ShopVerse emails are typed in all sorts of capitals, so the lookup lowercases them first. A colleague added an index on <code>email</code>, but the query is <b>still</b> slow.</p>
        <p>Make this query use an index (try the plain index on <code>email</code> first and look at why it doesn't work):</p>
        <pre class="sql norun">SELECT * FROM customers WHERE lower(email) = 'elias.larsson12@gmail.com';</pre>`,
      hint: "An index can store the <i>result</i> of an expression. <code>CREATE INDEX name ON table (some_function(column));</code>",
      solutions: [
        { sql: `CREATE INDEX idx_customers_email_lower ON customers (lower(email));` },
      ],
      traps: [{ sql: `CREATE INDEX idx_customers_email ON customers (email);` }],
      explain: "The plain index holds emails as typed. The query asks about <code>lower(email)</code>, a different value for every row, so the index can't answer it. An <b>expression index</b> stores the lowercased value, and the plan becomes <code>SEARCH customers USING INDEX … (&lt;expr&gt;=?)</code>. The expression in the query must match the one in the index.",
    },
    {
      id: "w13-07",
      title: "Both sides of a join",
      difficulty: 3,
      plan: { query: "SELECT o.order_id, o.status FROM customers c JOIN orders o ON o.customer_id = c.customer_id WHERE c.city = 'Pune'", metrics: ["full_scans"] },
      prompt: `<p>A join does a lookup for every row on one side. This query lists the orders of customers living in Pune. Right now one of the two tables is scanned in full.</p>
        <p>Create the index (or indexes) so that <b>neither table is scanned</b>:</p>
        <pre class="sql norun">SELECT o.order_id, o.status
FROM customers c
JOIN orders o ON o.customer_id = c.customer_id
WHERE c.city = 'Pune';</pre>`,
      hint: "Two jobs: find the Pune customers quickly, and find each customer's orders quickly. Each job needs its own index.",
      solutions: [
        { sql: `CREATE INDEX idx_customers_city ON customers (city);\nCREATE INDEX idx_orders_customer ON orders (customer_id);` },
      ],
      traps: [
        { sql: `CREATE INDEX idx_orders_customer ON orders (customer_id);` },
        { sql: `CREATE INDEX idx_customers_city ON customers (city);` },
      ],
      explain: "With only the <code>orders</code> index, SQLite scans <code>customers</code> to find Pune and then looks up orders. With only the <code>city</code> index, it finds Pune fast but then scans all orders for each customer. You need both: <code>SEARCH c USING … (city=?)</code> then <code>SEARCH o USING … (customer_id=?)</code>.",
    },
    {
      id: "w13-08",
      title: "Index the year",
      difficulty: 3,
      plan: { query: "SELECT order_id, status FROM orders WHERE strftime('%Y', order_date) = '2025'", metrics: ["full_scans"] },
      prompt: `<p>A report filters orders by year using <code>strftime</code>. An index on <code>order_date</code> doesn't help here, for the same reason as the <code>lower(email)</code> trap.</p>
        <p>Create an index so that this query is no longer a scan:</p>
        <pre class="sql norun">SELECT order_id, status
FROM orders
WHERE strftime('%Y', order_date) = '2025';</pre>`,
      hint: "Index the exact expression that appears in the <code>WHERE</code> clause.",
      solutions: [
        { sql: `CREATE INDEX idx_orders_year ON orders (strftime('%Y', order_date));` },
      ],
      traps: [{ sql: `CREATE INDEX idx_orders_date ON orders (order_date);` }],
      explain: "A common alternative is to rewrite the query as a range, <code>WHERE order_date &gt;= '2025-01-01' AND order_date &lt; '2026-01-01'</code>, which a plain index on <code>order_date</code> can use. When you can't change the query, an expression index is the fix.",
    },
    {
      id: "w13-09",
      title: "Search by prefix",
      difficulty: 4,
      plan: { query: "SELECT name FROM products WHERE name LIKE 'Nova%'", metrics: ["any_scans"] },
      prompt: `<p>The product search box runs <code>LIKE 'Nova%'</code>. A prefix search should be fast with an index, but a plain index on <code>name</code> still gives <code>SCAN products USING COVERING INDEX</code>: it walks the whole index.</p>
        <p>The reason: in SQLite, <code>LIKE</code> ignores upper and lower case, while an ordinary index sorts case-sensitively. Create an index so that the plan says <code>SEARCH</code>:</p>
        <pre class="sql norun">SELECT name FROM products WHERE name LIKE 'Nova%';</pre>`,
      hint: "Indexes can have a collation: <code>(name COLLATE NOCASE)</code> sorts without regard to case.",
      solutions: [
        { sql: `CREATE INDEX idx_products_name_nocase ON products (name COLLATE NOCASE);` },
      ],
      traps: [{ sql: `CREATE INDEX idx_products_name ON products (name);` }],
      explain: "With a <code>NOCASE</code> index the plan becomes <code>SEARCH products USING COVERING INDEX … (name&gt;? AND name&lt;?)</code>: SQLite turns the prefix into a range. A pattern that starts with a wildcard, like <code>'%phone'</code>, can never use an index this way.",
    },
    {
      id: "w13-10",
      title: "A small index for a rare case",
      difficulty: 4,
      plan: { query: "SELECT order_id FROM orders WHERE status = 'returned' AND customer_id = 42", metrics: ["any_scans", "covering"] },
      prompt: `<p>Returns are rare: only a small share of orders have <code>status = 'returned'</code>. The returns team runs the query below all the time, and you want it answered from an index alone (a covering search) without paying to index every order.</p>
        <p>Create an index so that the plan says <code>SEARCH … USING COVERING INDEX</code>:</p>
        <pre class="sql norun">SELECT order_id
FROM orders
WHERE status = 'returned' AND customer_id = 42;</pre>`,
      hint: "A <b>partial index</b> only contains the rows matching a condition: <code>CREATE INDEX name ON table (col) WHERE condition;</code>",
      solutions: [
        { label: "Partial index", sql: `CREATE INDEX idx_orders_returned ON orders (customer_id) WHERE status = 'returned';`, note: "Only the returned orders are stored, so this index is tiny and cheap to keep up to date." },
        { label: "Composite index", sql: `CREATE INDEX idx_orders_status_customer ON orders (status, customer_id);`, note: "Also covers the query, but indexes every order." },
      ],
      traps: [{ sql: `CREATE INDEX idx_orders_customer ON orders (customer_id);` }],
      explain: "The partial index is used only when the query's <code>WHERE</code> clause implies the index condition, which it does here. Both solutions give a covering search; the partial one is far smaller when returns are rare. The plain <code>customer_id</code> index finds the rows but has to open the table to check <code>status</code>.",
    },
    {
      id: "w13-11",
      title: "BOSS: Fix the slow dashboard",
      difficulty: 4,
      plan: {
        query: [
          "SELECT * FROM customers WHERE email = 'elias.larsson12@gmail.com'",
          "SELECT order_id FROM orders WHERE customer_id = 42",
          "SELECT SUM(quantity * unit_price) FROM order_items WHERE order_id = 100",
        ],
        metrics: ["full_scans"],
      },
      prompt: `<p>The support dashboard runs these three queries on every page load, and all three read whole tables:</p>
        <pre class="sql norun">SELECT * FROM customers WHERE email = 'elias.larsson12@gmail.com';
SELECT order_id FROM orders WHERE customer_id = 42;
SELECT SUM(quantity * unit_price) FROM order_items WHERE order_id = 100;</pre>
        <p>Create the indexes so that <b>none of the three queries scans a whole table</b>. Use as few indexes as you can.</p>`,
      hint: ["Look at the column each query compares with <code>=</code> in its <code>WHERE</code> clause.", "Three queries, three different tables, three indexes."],
      solutions: [
        { sql: `CREATE INDEX idx_customers_email ON customers (email);\nCREATE INDEX idx_orders_customer ON orders (customer_id);\nCREATE INDEX idx_order_items_order ON order_items (order_id);` },
      ],
      traps: [
        { sql: `CREATE INDEX idx_customers_email ON customers (email);\nCREATE INDEX idx_orders_customer ON orders (customer_id);` },
        { sql: `CREATE INDEX idx_customers_email ON customers (email);\nCREATE INDEX idx_order_items_order ON order_items (order_id);` },
      ],
      explain: "Always check the plan after adding an index: the query might not use it if the column order or an expression is off. The reverse is also worth remembering: every index you add makes writes a little slower, so index what your real queries need.",
    },
  ],
});
