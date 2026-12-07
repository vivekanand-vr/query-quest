SQLG.world({
  id: 0,
  title: "Welcome to the Database",
  icon: "🚪",
  tagline: "What a database is, what SQL is, and your very first query.",
  keywords: ["database", "table", "row", "column", "primary key", "foreign key", "SELECT", "FROM", ";"],
  lesson: `
<p>You've just joined <b>ShopVerse</b>, an online store that sells phones, laptops, clothes, books and more in 7 countries.
Every click, order and payment is stored in a <b>database</b>. Your job as the new data analyst is to answer questions from your colleagues using <b>SQL</b>.</p>

<h2>1. What is a database?</h2>
<p>A <b>relational database</b> stores data in <b>tables</b>, a bit like sheets in Excel. ShopVerse has 11 tables.</p>
<table>
<tr><th>Word</th><th>Meaning</th><th>ShopVerse example</th></tr>
<tr><td><b>Table</b></td><td>A collection of data about one kind of thing</td><td><code>customers</code>, <code>orders</code>, <code>products</code></td></tr>
<tr><td><b>Row</b> (record)</td><td>One single thing</td><td>One customer: Aarav Sharma from Mumbai</td></tr>
<tr><td><b>Column</b> (field)</td><td>One property that every row has</td><td><code>first_name</code>, <code>city</code>, <code>signup_date</code></td></tr>
<tr><td><b>Value</b> (cell)</td><td>The data at one row × column</td><td><code>'Mumbai'</code></td></tr>
<tr><td><b>Data type</b></td><td>What kind of values a column holds</td><td><code>INTEGER</code>, <code>REAL</code> (decimal), <code>TEXT</code></td></tr>
<tr><td><b>NULL</b></td><td>"Unknown / missing". It is <i>not</i> zero and not an empty string</td><td>A customer with no phone has <code>phone = NULL</code></td></tr>
<tr><td><b>Primary key (PK)</b></td><td>A column that uniquely identifies each row</td><td><code>customers.customer_id</code></td></tr>
<tr><td><b>Foreign key (FK)</b></td><td>A column that points to a primary key in another table</td><td><code>orders.customer_id → customers.customer_id</code></td></tr>
</table>

<h2>2. The ShopVerse tables (your playground)</h2>
<p>Click <b>📚 Schema</b> at the top at any time to see every column. Here is the big picture:</p>
<pre class="sql norun">
customers ──< orders ──< order_items >── products >── categories (tree: parent_category_id)
    │  └── referred_by (a customer invited by another customer)      └── suppliers
    │            orders ──< payments
    └──< reviews >── products
employees (manager_id → employees: the org chart)
coupons   (orders.coupon_code → coupons.coupon_code)
web_events (website clicks: page_view → add_to_cart → checkout → purchase)
</pre>
<p><code>A ──< B</code> means "one A has many B". One customer has many orders, and one order has many order items.</p>
<div class="tip"><b>Money rules used everywhere in this course</b><br>
• Line revenue = <code>quantity * unit_price * (1 - discount)</code> (from <code>order_items</code>)<br>
• <code>products.price</code> is <i>today's</i> price. <code>order_items.unit_price</code> is what the customer actually paid.<br>
• Profit per unit = <code>price - cost</code>.<br>
• Dates are stored as text: <code>'2024-11-29'</code> or <code>'2024-11-29 14:05:00'</code> (ISO format, which sorts correctly).</div>

<h2>3. What is SQL?</h2>
<p><b>SQL</b> (Structured Query Language, said "S-Q-L" or "sequel") is how you talk to a relational database. It is <b>declarative</b>:
you describe <i>what</i> you want and the database works out <i>how</i> to get it.</p>
<p>SQL has a few families of commands:</p>
<ul>
<li><b>DQL</b> (query): <code>SELECT</code> reads data. This is 80% of real-world SQL and most of this course.</li>
<li><b>DML</b> (manipulation): <code>INSERT</code>, <code>UPDATE</code>, <code>DELETE</code> change rows.</li>
<li><b>DDL</b> (definition): <code>CREATE</code>, <code>ALTER</code>, <code>DROP</code> change the structure.</li>
<li><b>TCL</b> (transactions): <code>BEGIN</code>, <code>COMMIT</code>, <code>ROLLBACK</code>.</li>
</ul>

<h2>4. Your first query</h2>
<p>Every query that reads data has at least two parts: <code>SELECT</code> (which columns) and <code>FROM</code> (which table). The <code>*</code> means "all columns".</p>
<pre class="sql">SELECT * FROM categories;</pre>
<p>Press <b>▶ Run</b> on any grey code box in a lesson to see its result right there. Try it!</p>
<ul>
<li>SQL keywords are <b>not case-sensitive</b>: <code>select</code>, <code>SELECT</code> and <code>SeLeCt</code> all work. By convention we write keywords in CAPITALS.</li>
<li>The <code>;</code> ends a statement. With one statement it's optional, but it's a good habit.</li>
<li>Spaces and new lines don't matter. Spread long queries over several lines so they're easy to read.</li>
<li><code>-- two dashes</code> start a comment. The rest of that line is ignored. <code>/* ... */</code> comments out a block.</li>
</ul>
<pre class="sql">-- You don't even need a table to SELECT something:
SELECT 'Hello, SQL!' AS greeting, 6 * 7 AS answer;</pre>

<h2>5. How the game works</h2>
<ul>
<li>Each world = a lesson (read it, run the examples) + challenges.</li>
<li>Write SQL in the editor and press <b>Ctrl+Enter</b>. Your result is compared with the correct result: same columns (in the same order), same rows.
Column <i>names</i> don't matter. Row order only matters when the challenge says so.</li>
<li>Easy = 10 XP, Medium = 20, Hard = 35, Boss = 60. A hint halves the XP. Showing the solution gives 0.</li>
<li>After solving, <b>always read the other solutions</b>. Seeing 2–3 ways to write the same query is the fastest way to get fluent.</li>
<li>🎲 <b>Practice</b> picks a random challenge. Use it daily to repeat what you've learned. That's how it sticks.</li>
<li>🧪 <b>Sandbox</b> is a free playground: try anything, even <code>DELETE</code>. Reset brings the data back.</li>
</ul>
`,
  challenges: [
    {
      id: "w0-01",
      title: "Hello, database",
      difficulty: 1,
      prompt: `<p>Show <b>everything</b> in the <code>categories</code> table: all columns, all rows.</p>`,
      hint: "Use <code>SELECT * FROM table_name</code>.",
      solutions: [
        { sql: `SELECT * FROM categories;`, note: "<code>*</code> = every column, in the order they were defined." },
        { label: "listing columns", sql: `SELECT category_id, name, parent_category_id FROM categories;`, note: "Same result. In real projects listing columns is preferred: it's clearer and doesn't break if someone adds a column." },
      ],
    },
    {
      id: "w0-02",
      title: "Meet the coupons",
      difficulty: 1,
      prompt: `<p>Marketing wants to see every discount code. Show all columns of the <code>coupons</code> table.</p>`,
      hint: "Same pattern as before, different table.",
      solutions: [{ sql: `SELECT * FROM coupons;` }],
    },
    {
      id: "w0-03",
      title: "SQL as a calculator",
      difficulty: 1,
      prompt: `<p>A query doesn't always need a table. Return <b>one row</b> with two columns: the text <code>ShopVerse</code> and the result of <code>19 * 7</code>.</p>`,
      hint: "Text goes inside single quotes: <code>'ShopVerse'</code>. Separate columns with a comma.",
      solutions: [
        { sql: `SELECT 'ShopVerse', 19 * 7;` },
        { label: "with aliases", sql: `SELECT 'ShopVerse' AS store, 19 * 7 AS result;`, note: "<code>AS</code> gives a column a name. More on that in World 1." },
      ],
    },
  ],
});
