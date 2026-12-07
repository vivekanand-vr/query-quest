SQLG.world({
  id: 1,
  title: "SELECT: Asking for Data",
  icon: "search",
  tagline: "Pick columns, rename them, calculate new ones, and remove duplicates.",
  keywords: ["SELECT", "FROM", "*", "AS", "+ - * / %", "||", "DISTINCT", "-- comments", "'text'", '"identifiers"'],
  lesson: `
<p>Your manager's first request: <i>"Can you pull me a list of…"</i>. Every such request starts with <code>SELECT</code>.</p>

<h2>SELECT … FROM …</h2>
<pre class="sql norun">SELECT column1, column2, ...
FROM table_name;</pre>
<ul>
<li><code>SELECT</code> lists the columns you want, separated by commas. They come back <b>in the order you list them</b>.</li>
<li><code>FROM</code> names the table to read from.</li>
<li><code>*</code> means all columns. It's handy for exploring, but in real reports name the columns you need.</li>
</ul>
<pre class="sql">SELECT first_name, last_name, country
FROM customers;</pre>
<div class="warn">A common beginner error is a trailing comma before FROM: <code>SELECT name, price, FROM products</code> gives a syntax error.</div>

<h2>AS: aliases (renaming output columns)</h2>
<pre class="sql">SELECT name AS product_name, price AS current_price
FROM products;</pre>
<ul>
<li><code>AS</code> renames a column <b>in the result only</b>. The table itself is not changed.</li>
<li><code>AS</code> is optional: <code>SELECT name product_name</code> works too, but writing <code>AS</code> is clearer.</li>
<li>If the alias contains spaces or is a reserved word, wrap it in <b>double quotes</b>: <code>AS "Product Name"</code>.</li>
</ul>
<div class="info"><b>Quotes matter in SQL!</b><br>
<code>'single quotes'</code> = a <b>text value</b> (a string literal), e.g. <code>'Mumbai'</code>.<br>
<code>"double quotes"</code> = an <b>identifier</b> (a column or table name), e.g. <code>"Product Name"</code>.<br>
To put an apostrophe inside text, double it: <code>'O''Brien'</code>.<br>
(MySQL also accepts <code>\`backticks\`</code> for identifiers, and SQL Server uses <code>[brackets]</code>.)</div>

<h2>Calculated columns (expressions)</h2>
<p>You can compute new values for every row. The table is not changed.</p>
<table>
<tr><th>Operator</th><th>Meaning</th><th>Example</th></tr>
<tr><td><code>+ - * /</code></td><td>add, subtract, multiply, divide</td><td><code>price - cost</code></td></tr>
<tr><td><code>%</code></td><td>remainder (modulo)</td><td><code>17 % 5</code> → 2</td></tr>
<tr><td><code>||</code></td><td>joins text together (concatenation)</td><td><code>first_name || ' ' || last_name</code></td></tr>
<tr><td><code>( )</code></td><td>control the order of operations</td><td><code>(price - cost) / price</code></td></tr>
</table>
<pre class="sql">SELECT name,
       price,
       cost,
       price - cost              AS profit_per_unit,
       (price - cost) / price * 100 AS margin_pct
FROM products;</pre>

<div class="warn"><b>Integer division trap:</b> when <i>both</i> numbers are integers, SQLite (also PostgreSQL and SQL Server) throws away the decimals:
<code>7 / 2</code> = <b>3</b>. Make one of them a decimal to get <code>3.5</code>: write <code>7 / 2.0</code> or <code>7 * 1.0 / 2</code>. MySQL is different: there <code>7 / 2</code> = 3.5.</div>
<pre class="sql">SELECT 7 / 2 AS int_division, 7 / 2.0 AS real_division, 7 % 2 AS remainder;</pre>

<div class="warn"><b>NULL spreads:</b> any arithmetic or <code>||</code> with NULL gives NULL. <code>5 + NULL</code> is NULL, and <code>'abc' || NULL</code> is NULL. World 4 shows how to handle this.</div>

<h2>Literals: constant values</h2>
<pre class="sql">SELECT name, 'in stock' AS note, 1 AS one
FROM products;</pre>
<p>A literal is repeated on every row. This is useful for labels, and later for <code>UNION</code>.</p>

<h2>DISTINCT: remove duplicate rows</h2>
<pre class="sql">SELECT DISTINCT country
FROM customers;</pre>
<ul>
<li><code>DISTINCT</code> goes right after <code>SELECT</code> and applies to the <b>whole row</b>, not to one column.</li>
<li><code>SELECT DISTINCT city, country</code> returns each unique <i>combination</i> of city and country.</li>
<li>NULLs are treated as equal by DISTINCT, so you get at most one NULL row.</li>
</ul>
<pre class="sql">SELECT DISTINCT city, country
FROM customers;</pre>

<h2>Comments</h2>
<pre class="sql">-- A single-line comment
SELECT name,   -- comments can also go at the end of a line
       price
/* a multi-line
   comment */
FROM products;</pre>

<div class="tip"><b>How SQL reads your query:</b> you <i>write</i> <code>SELECT … FROM …</code>, but the database <i>runs</i> <code>FROM</code> first (find the table), then <code>SELECT</code> (pick and compute columns), then <code>DISTINCT</code>.
Remembering this "logical order" explains many errors later on.</div>
`,
  challenges: [
    {
      id: "w1-01",
      title: "The customer list",
      difficulty: 1,
      prompt: `<p>Customer support needs a list of every customer's <b>first_name, last_name and city</b> (in that column order).</p>`,
      hint: "List the three columns after SELECT, separated by commas.",
      solutions: [{ sql: `SELECT first_name, last_name, city\nFROM customers;` }],
      traps: [{ sql: `SELECT * FROM customers;` }],
    },
    {
      id: "w1-02",
      title: "Price tags",
      difficulty: 1,
      prompt: `<p>Show each product's <b>name</b> and <b>price</b>.</p>`,
      solutions: [
        { sql: `SELECT name, price\nFROM products;` },
        { label: "with aliases", sql: `SELECT name AS product, price AS price_usd\nFROM products;`, note: "Aliases change only the header, so this is accepted too." },
      ],
    },
    {
      id: "w1-03",
      title: "Every status we use",
      difficulty: 1,
      prompt: `<p>What different values does the <code>status</code> column of <code>orders</code> contain? Return each status <b>once</b>.</p>`,
      hint: "SELECT DISTINCT …",
      solutions: [
        { sql: `SELECT DISTINCT status\nFROM orders;` },
        { label: "preview: World 5", sql: `SELECT status\nFROM orders\nGROUP BY status;`, note: "GROUP BY also gives one row per value. You'll learn it in World 5." },
      ],
      traps: [{ sql: `SELECT status FROM orders;` }],
    },
    {
      id: "w1-04",
      title: "Where do our customers live?",
      difficulty: 1,
      prompt: `<p>List every unique <b>country</b> that has customers.</p>`,
      solutions: [{ sql: `SELECT DISTINCT country\nFROM customers;` }],
    },
    {
      id: "w1-05",
      title: "City + country combos",
      difficulty: 2,
      prompt: `<p>Logistics wants every unique <b>(city, country)</b> pair from customers. Columns: <code>city, country</code>.</p>`,
      hint: "DISTINCT works on the whole row, so put both columns after it.",
      solutions: [{ sql: `SELECT DISTINCT city, country\nFROM customers;` }],
      traps: [{ sql: `SELECT DISTINCT city FROM customers;` }],
    },
    {
      id: "w1-06",
      title: "Full names",
      difficulty: 1,
      prompt: `<p>Build an address book: one column <b>full_name</b> (first name, a space, last name, e.g. <code>Aarav Sharma</code>) and then <b>email</b>.</p>`,
      hint: "Glue text with <code>||</code>, and don't forget the <code>' '</code> in the middle.",
      solutions: [
        { sql: `SELECT first_name || ' ' || last_name AS full_name, email\nFROM customers;` },
        { label: "concat function", sql: `SELECT concat(first_name, ' ', last_name) AS full_name, email\nFROM customers;`, note: "<code>concat()</code> exists in SQLite 3.44+, MySQL, PostgreSQL and SQL Server. Unlike <code>||</code>, it treats NULL as empty text." },
        { label: "alias with spaces", sql: `SELECT first_name || ' ' || last_name AS "Full Name", email AS "E-mail"\nFROM customers;`, note: "Double quotes allow spaces in an alias." },
      ],
      traps: [{ sql: `SELECT first_name || last_name, email FROM customers;` }],
    },
    {
      id: "w1-07",
      title: "Profit per unit",
      difficulty: 1,
      prompt: `<p>Finance wants <b>name, price, cost</b> and a 4th column <b>profit</b> = price minus cost, for every product.</p>`,
      solutions: [{ sql: `SELECT name, price, cost, price - cost AS profit\nFROM products;` }],
    },
    {
      id: "w1-08",
      title: "Stock value",
      difficulty: 1,
      prompt: `<p>How much money is sitting in the warehouse? For each product show <b>name, stock_qty</b> and <b>stock_value</b> = stock_qty × cost.</p>`,
      solutions: [{ sql: `SELECT name, stock_qty, stock_qty * cost AS stock_value\nFROM products;` }],
    },
    {
      id: "w1-09",
      title: "Swedish prices",
      difficulty: 2,
      prompt: `<p>Sweden adds 25% VAT. Show <b>name</b>, <b>price</b> and <b>price_with_vat</b> (price + 25%).</p>`,
      hint: "Adding 25% is the same as multiplying by 1.25.",
      solutions: [
        { sql: `SELECT name, price, price * 1.25 AS price_with_vat\nFROM products;` },
        { label: "add the tax", sql: `SELECT name, price, price + price * 0.25 AS price_with_vat\nFROM products;` },
      ],
    },
    {
      id: "w1-10",
      title: "Margin percentage",
      difficulty: 2,
      prompt: `<p>For each product show <b>name</b> and <b>margin_pct</b>: profit as a percentage of price, i.e. (price − cost) ÷ price × 100. (A product with price 100 and cost 60 has margin 40.)</p>`,
      hint: "Use parentheses: without them, <code>price - cost / price * 100</code> does the division first.",
      solutions: [
        { sql: `SELECT name, (price - cost) / price * 100 AS margin_pct\nFROM products;` },
        { label: "rearranged", sql: `SELECT name, 100 - cost * 100 / price AS margin_pct\nFROM products;`, note: "Algebra still works in SQL: (p − c)/p × 100 = 100 − 100c/p." },
      ],
      traps: [{ sql: `SELECT name, price - cost / price * 100 FROM products;` }],
    },
    {
      id: "w1-11",
      title: "The integer division trap",
      difficulty: 2,
      prompt: `<p>HR stores yearly <code>salary</code> as an INTEGER. Show <b>first_name, last_name, salary</b> and <b>monthly</b> = salary ÷ 12 <b>with decimals</b> (250000 → 20833.33…, not 20833).</p>`,
      hint: "INTEGER / INTEGER drops the decimals. Make one side a decimal number.",
      solutions: [
        { sql: `SELECT first_name, last_name, salary, salary / 12.0 AS monthly\nFROM employees;` },
        { label: "multiply by 1.0", sql: `SELECT first_name, last_name, salary, salary * 1.0 / 12 AS monthly\nFROM employees;` },
        { label: "preview: World 4", sql: `SELECT first_name, last_name, salary, CAST(salary AS REAL) / 12 AS monthly\nFROM employees;`, note: "<code>CAST</code> converts a value to another type explicitly." },
      ],
      traps: [{ sql: `SELECT first_name, last_name, salary, salary / 12 FROM employees;` }],
    },
    {
      id: "w1-12",
      title: "Order line maths",
      difficulty: 2,
      prompt: `<p>For each row of <code>order_items</code> show: <b>order_item_id</b>, <b>gross</b> = quantity × unit_price, and <b>net</b> = gross after the line <code>discount</code> (0.10 means 10% off).</p>`,
      hint: "Paying 10% less means paying × (1 − 0.10).",
      solutions: [
        { sql: `SELECT order_item_id,\n       quantity * unit_price AS gross,\n       quantity * unit_price * (1 - discount) AS net\nFROM order_items;` },
        { label: "subtract the discount", sql: `SELECT order_item_id,\n       quantity * unit_price AS gross,\n       quantity * unit_price - quantity * unit_price * discount AS net\nFROM order_items;` },
      ],
    },
  ],
});
