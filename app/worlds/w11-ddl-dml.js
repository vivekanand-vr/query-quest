SQLG.world({
  id: 11,
  title: "Building & Changing Data: DDL, DML, Transactions",
  icon: "hammer",
  tagline: "Create tables, insert, update and delete rows safely, and use views, indexes and transactions.",
  keywords: ["CREATE TABLE", "PRIMARY KEY", "NOT NULL", "UNIQUE", "CHECK", "DEFAULT", "FOREIGN KEY", "ALTER TABLE", "DROP", "INSERT", "UPDATE", "DELETE", "ON CONFLICT", "RETURNING", "BEGIN", "COMMIT", "ROLLBACK", "SAVEPOINT", "VIEW", "INDEX", "TRIGGER"],
  lesson: `
<p>So far you've only <i>read</i> data. Now the ShopVerse engineering team trusts you with write access. With that comes responsibility:
one <code>UPDATE</code> without a <code>WHERE</code> can change every row. Every <b>Run</b> in this lesson works on a fresh copy of the database, so experiment freely.</p>

<h2>1. Data types</h2>
<table>
<tr><th>SQLite type</th><th>Holds</th><th>PostgreSQL</th><th>MySQL</th><th>SQL Server</th></tr>
<tr><td><code>INTEGER</code></td><td>whole numbers</td><td><code>INTEGER</code>, <code>BIGINT</code></td><td><code>INT</code>, <code>BIGINT</code></td><td><code>INT</code>, <code>BIGINT</code></td></tr>
<tr><td><code>REAL</code></td><td>decimals (floating point)</td><td><code>NUMERIC(10,2)</code>, <code>DOUBLE PRECISION</code></td><td><code>DECIMAL(10,2)</code>, <code>DOUBLE</code></td><td><code>DECIMAL(10,2)</code>, <code>FLOAT</code></td></tr>
<tr><td><code>TEXT</code></td><td>strings</td><td><code>TEXT</code>, <code>VARCHAR(n)</code></td><td><code>VARCHAR(n)</code>, <code>TEXT</code></td><td><code>NVARCHAR(n)</code></td></tr>
<tr><td><code>INTEGER</code> 0/1</td><td>true/false</td><td><code>BOOLEAN</code></td><td><code>BOOLEAN</code> (= TINYINT(1))</td><td><code>BIT</code></td></tr>
<tr><td><code>TEXT</code> 'YYYY-MM-DD'</td><td>dates</td><td><code>DATE</code>, <code>TIMESTAMP</code></td><td><code>DATE</code>, <code>DATETIME</code></td><td><code>DATE</code>, <code>DATETIME2</code></td></tr>
<tr><td><code>INTEGER PRIMARY KEY</code></td><td>auto-numbered id</td><td><code>SERIAL</code> / <code>GENERATED ALWAYS AS IDENTITY</code></td><td><code>INT AUTO_INCREMENT</code></td><td><code>INT IDENTITY(1,1)</code></td></tr>
</table>
<div class="info"><b>SQLite is relaxed about types.</b> A declared type is only a <i>preference</i> (called "type affinity"): SQLite will happily store <code>'hello'</code> in an INTEGER column.
PostgreSQL, MySQL and SQL Server reject that. If you want strict checking in SQLite, add <code>STRICT</code> after the closing bracket: <code>CREATE TABLE t (...) STRICT;</code></div>

<h2>2. CREATE TABLE and constraints</h2>
<pre class="sql norun">CREATE TABLE table_name (
    column_name  TYPE  [constraints],
    ...,
    [table-level constraints]
);</pre>
<table>
<tr><th>Constraint</th><th>What it guarantees</th></tr>
<tr><td><code>PRIMARY KEY</code></td><td>Unique and not null. Identifies each row. In SQLite, <code>INTEGER PRIMARY KEY</code> auto-fills with the next number if you leave it out.</td></tr>
<tr><td><code>AUTOINCREMENT</code></td><td>(SQLite) Never reuse ids of deleted rows. Usually not needed.</td></tr>
<tr><td><code>NOT NULL</code></td><td>The column must always have a value.</td></tr>
<tr><td><code>UNIQUE</code></td><td>No two rows share the value (or the combination: <code>UNIQUE (a, b)</code>). Multiple NULLs are allowed.</td></tr>
<tr><td><code>CHECK (condition)</code></td><td>Every row must satisfy the condition, e.g. <code>CHECK (rating BETWEEN 1 AND 5)</code>.</td></tr>
<tr><td><code>DEFAULT value</code></td><td>The value used when an INSERT doesn't mention the column.</td></tr>
<tr><td><code>REFERENCES t(col)</code> / <code>FOREIGN KEY (col) REFERENCES t(col)</code></td><td>The value must exist in the other table (only enforced when switched on, see below).</td></tr>
</table>
<pre class="sql">CREATE TABLE gift_messages (
    message_id  INTEGER PRIMARY KEY,                     -- auto-numbered
    order_id    INTEGER NOT NULL REFERENCES orders(order_id),
    message     TEXT    NOT NULL CHECK (length(message) &lt;= 200),
    font        TEXT    NOT NULL DEFAULT 'Classic',
    is_printed  INTEGER NOT NULL DEFAULT 0 CHECK (is_printed IN (0, 1)),
    UNIQUE (order_id)                                    -- one message per order
);
INSERT INTO gift_messages (order_id, message) VALUES (12, 'Happy birthday!');
INSERT INTO gift_messages (order_id, message, font) VALUES (40, 'Congrats', 'Handwriting');
SELECT * FROM gift_messages;</pre>
<p>Notice <code>message_id</code> filled itself (1, 2) and <code>font</code> / <code>is_printed</code> used their defaults.</p>

<div class="warn"><b>Foreign keys are OFF by default in SQLite!</b> They are declared but not enforced until you run <code>PRAGMA foreign_keys = ON;</code> (once per connection).
Other databases always enforce them.</div>
<pre class="sql norun">PRAGMA foreign_keys = ON;
INSERT INTO gift_messages (order_id, message) VALUES (999999, 'Hi');
-- Error: FOREIGN KEY constraint failed   (order 999999 does not exist)</pre>

<h3>Copy a query into a new table: CREATE TABLE … AS SELECT</h3>
<pre class="sql">CREATE TABLE swedish_customers AS
SELECT customer_id, first_name, last_name, city
FROM customers
WHERE country = 'Sweden';
SELECT * FROM swedish_customers;</pre>
<p>Quick and handy, but the new table gets <b>no constraints</b> (no primary key, no NOT NULL). PostgreSQL and MySQL support the same syntax. SQL Server uses <code>SELECT … INTO new_table FROM …</code>.</p>

<h3>DROP TABLE</h3>
<pre class="sql">DROP TABLE IF EXISTS swedish_customers;   -- no error if it doesn't exist
SELECT name FROM sqlite_master WHERE type = 'table';</pre>
<div class="warn"><code>DROP</code> deletes the table <b>and all of its data</b>. There's no undo outside a transaction.</div>

<h2>3. ALTER TABLE: change the structure</h2>
<pre class="sql norun">ALTER TABLE t ADD COLUMN col TYPE [constraints];
ALTER TABLE t RENAME COLUMN old_name TO new_name;
ALTER TABLE t RENAME TO new_table_name;
ALTER TABLE t DROP COLUMN col;</pre>
<pre class="sql">ALTER TABLE suppliers ADD COLUMN contact_email TEXT;
ALTER TABLE suppliers RENAME COLUMN rating TO quality_score;
SELECT * FROM suppliers;</pre>
<p>Existing rows get NULL in a new column, or the <code>DEFAULT</code> if you gave one. SQLite can't change a column's type. Other databases can, with <code>ALTER COLUMN</code> (PostgreSQL, SQL Server) or <code>MODIFY</code> (MySQL).</p>

<h2>4. INSERT: add rows</h2>
<pre class="sql norun">INSERT INTO table_name (col1, col2, ...) VALUES (v1, v2, ...);           -- one row
INSERT INTO table_name (col1, col2) VALUES (a1, a2), (b1, b2), (c1, c2); -- many rows
INSERT INTO table_name (col1, col2) SELECT x, y FROM other WHERE ...;    -- from a query</pre>
<pre class="sql">INSERT INTO categories (category_id, name, parent_category_id)
VALUES (19, 'Smart Home', 1),
       (20, 'Board Games', NULL);
SELECT * FROM categories WHERE category_id &gt;= 17;</pre>
<ul>
<li><b>Always list the columns.</b> <code>INSERT INTO t VALUES (...)</code> without a column list depends on the exact column order and breaks when someone adds a column.</li>
<li>Columns you leave out get their <code>DEFAULT</code>, or NULL.</li>
<li><code>INSERT … SELECT</code> copies the result of any query, with no <code>VALUES</code> keyword.</li>
</ul>

<h2>5. UPDATE: change existing rows</h2>
<pre class="sql norun">UPDATE table_name
SET col1 = new_value, col2 = new_value
WHERE condition;          -- without WHERE, EVERY row changes</pre>
<pre class="sql">-- Safe workflow: 1) SELECT the rows you plan to change, 2) turn it into UPDATE with the same WHERE
SELECT product_id, name, price FROM products WHERE brand = 'ChargeIt';

UPDATE products
SET price = price - 1, stock_qty = stock_qty + 50
WHERE brand = 'ChargeIt';

SELECT product_id, name, price, stock_qty FROM products WHERE brand = 'ChargeIt';</pre>
<p>The right side of <code>SET</code> can be any expression, including <code>CASE</code> and a subquery:</p>
<pre class="sql">UPDATE suppliers
SET rating = (SELECT ROUND(AVG(r.rating), 1)
              FROM reviews r JOIN products p ON p.product_id = r.product_id
              WHERE p.supplier_id = suppliers.supplier_id)
WHERE supplier_id IN (SELECT supplier_id FROM products);
SELECT * FROM suppliers;</pre>
<p>SQLite 3.33+, PostgreSQL and SQL Server also support <code>UPDATE … SET … FROM other_table WHERE …</code> to update from a join. MySQL writes it as <code>UPDATE a JOIN b ON … SET …</code>.</p>

<h2>6. DELETE: remove rows</h2>
<pre class="sql norun">DELETE FROM table_name WHERE condition;   -- without WHERE, the table is emptied</pre>
<pre class="sql">DELETE FROM web_events
WHERE session_id IN (SELECT session_id FROM web_events WHERE device = 'tablet');
SELECT device, COUNT(*) FROM web_events GROUP BY device;</pre>
<div class="tip"><code>DELETE FROM t</code> (no WHERE) keeps the table but removes all rows. <code>DROP TABLE t</code> removes the table itself.
Other databases also have <code>TRUNCATE TABLE t</code>, a fast "delete everything".</div>

<h2>7. UPSERT: insert, or update if it already exists</h2>
<pre class="sql norun">INSERT INTO t (key, val) VALUES (...)
ON CONFLICT (key) DO NOTHING;                         -- skip duplicates

INSERT INTO t (key, val) VALUES (...)
ON CONFLICT (key) DO UPDATE SET val = excluded.val;   -- excluded = the row you tried to insert</pre>
<pre class="sql">CREATE TABLE stock_counts (product_id INTEGER PRIMARY KEY, qty INTEGER NOT NULL);
INSERT INTO stock_counts VALUES (1, 10), (2, 5);

INSERT INTO stock_counts (product_id, qty) VALUES (1, 3), (3, 7)
ON CONFLICT (product_id) DO UPDATE SET qty = stock_counts.qty + excluded.qty;

SELECT * FROM stock_counts;   -- product 1: 10+3 = 13, product 3 is new</pre>
<ul>
<li><code>INSERT OR IGNORE</code> (SQLite) = <code>ON CONFLICT DO NOTHING</code>. MySQL calls it <code>INSERT IGNORE</code>.</li>
<li><code>INSERT OR REPLACE</code> (SQLite) / <code>REPLACE INTO</code> (MySQL) <b>deletes</b> the old row and inserts the new one. Columns you didn't supply are lost!</li>
<li>MySQL: <code>ON DUPLICATE KEY UPDATE</code>. SQL Server: <code>MERGE</code>.</li>
</ul>

<h3>RETURNING: see what you changed</h3>
<pre class="sql">UPDATE products SET stock_qty = stock_qty + 100
WHERE stock_qty = 0
RETURNING product_id, name, stock_qty;</pre>
<p>Works in SQLite 3.35+ and PostgreSQL. SQL Server uses <code>OUTPUT</code>.</p>

<h2>8. Transactions: all or nothing</h2>
<p>A <b>transaction</b> groups several statements so they succeed or fail <i>together</i>. Moving money, archiving orders, or anything with several steps should be a transaction.</p>
<pre class="sql norun">BEGIN;                 -- (BEGIN TRANSACTION / START TRANSACTION in MySQL)
  ... statements ...
COMMIT;                -- make it permanent
-- or
ROLLBACK;              -- undo everything since BEGIN</pre>
<pre class="sql">BEGIN;
DELETE FROM payments;                         -- oops!
SELECT COUNT(*) AS during_mistake FROM payments;
ROLLBACK;                                     -- phew
SELECT COUNT(*) AS after_rollback FROM payments;</pre>
<p><b>SAVEPOINT</b> sets a checkpoint inside a transaction that you can roll back to without losing the rest:</p>
<pre class="sql">BEGIN;
UPDATE products SET price = price * 1.05 WHERE category_id = 2;  -- keep this
SAVEPOINT before_laptops;
UPDATE products SET price = 0 WHERE category_id = 3;             -- mistake
ROLLBACK TO before_laptops;                                      -- undo only the mistake
COMMIT;
SELECT category_id, name, price FROM products WHERE category_id IN (2, 3);</pre>
<div class="info"><b>ACID</b> is what a transaction guarantees:<br>
<b>A</b>tomicity: all steps happen, or none do.<br>
<b>C</b>onsistency: constraints still hold afterwards.<br>
<b>I</b>solation: other users don't see your half-finished work.<br>
<b>D</b>urability: once committed, it survives a crash.</div>

<h2>9. Views: saved queries</h2>
<pre class="sql">CREATE VIEW delivered_orders AS
SELECT order_id, customer_id, order_date
FROM orders
WHERE status = 'delivered';

SELECT COUNT(*) FROM delivered_orders;   -- use it like a table</pre>
<ul>
<li>A view stores the <b>query</b>, not the data. It always shows current data.</li>
<li>Use views to hide complexity (a long join becomes <code>FROM sales_report</code>) and to control what people can see.</li>
<li><code>DROP VIEW IF EXISTS name;</code> removes it. PostgreSQL also has <i>materialized</i> views, which do store the result.</li>
</ul>

<h2>10. Indexes: make lookups fast</h2>
<p>An index is like the index at the back of a book: the database finds rows without reading the whole table.</p>
<pre class="sql norun">CREATE INDEX idx_name ON table_name (col);
CREATE UNIQUE INDEX idx_name ON table_name (col);       -- also enforces uniqueness
CREATE INDEX idx_name ON table_name (col_a, col_b);     -- composite: helps WHERE col_a = ? [AND col_b ...]
DROP INDEX idx_name;</pre>
<pre class="sql">EXPLAIN QUERY PLAN SELECT * FROM orders WHERE customer_id = 42;   -- SCAN orders  (reads every row)
CREATE INDEX idx_orders_customer ON orders (customer_id);
EXPLAIN QUERY PLAN SELECT * FROM orders WHERE customer_id = 42;   -- SEARCH orders USING INDEX</pre>
<ul>
<li>Primary keys and UNIQUE columns are indexed automatically.</li>
<li>Good candidates: columns used in <code>WHERE</code>, <code>JOIN … ON</code> and <code>ORDER BY</code> on big tables, especially foreign keys.</li>
<li>Column order in a composite index matters: <code>(customer_id, order_date)</code> helps "orders of customer 42 in 2025", but not "all orders in 2025".</li>
<li><b>Indexes have a cost:</b> every INSERT, UPDATE and DELETE must update them too, and they use disk space. Don't index everything.
<code>EXPLAIN</code> (PostgreSQL / MySQL) shows the plan in other databases.</li>
</ul>

<h2>11. Triggers (a quick look)</h2>
<p>A trigger runs SQL automatically when something happens to a table:</p>
<pre class="sql">CREATE TABLE price_log (product_id INTEGER, old_price REAL, new_price REAL);

CREATE TRIGGER trg_price_change
AFTER UPDATE OF price ON products
FOR EACH ROW
WHEN OLD.price &lt;&gt; NEW.price
BEGIN
    INSERT INTO price_log VALUES (OLD.product_id, OLD.price, NEW.price);
END;

UPDATE products SET price = 649 WHERE product_id = 1;
SELECT * FROM price_log;</pre>
<p>Use triggers sparingly. Hidden logic surprises people.</p>

<h2>12. Normalisation: designing good tables</h2>
<p>Why are customers, orders and order_items separate tables instead of one giant spreadsheet? To store each fact <b>once</b>.</p>
<ul>
<li><b>1NF</b>: one value per cell, with no lists. Bad: <code>orders.products = 'Phone, Case, Cable'</code> Good: one <code>order_items</code> row per product.</li>
<li><b>2NF</b>: every column depends on the <i>whole</i> key. Bad: storing <code>product_name</code> in <code>order_items</code> (key: order + product), because the name depends only on the product. Good: keep it in <code>products</code>.</li>
<li><b>3NF</b>: no column depends on another non-key column. Bad: storing <code>customer_city</code> and <code>customer_country</code> in <code>orders</code>. Good: they live in <code>customers</code>.</li>
</ul>
<div class="tip">Duplication causes <b>update anomalies</b>: change a product name in one place and it's still old in another.
Sometimes we copy data on purpose (<code>order_items.unit_price</code> keeps the price <i>at purchase time</i>, and <code>orders.shipping_city</code> keeps where that parcel went). That's a design choice, not an accident.</div>
`,
  challenges: [
    {
      id: "w11-01",
      title: "A new supplier",
      difficulty: 1,
      prompt: `<p>ShopVerse signed a new supplier. Add it to <code>suppliers</code>: id <b>12</b>, name <b>GreenLeaf Organics</b>, country <b>Sweden</b>, rating <b>4.6</b>.</p>`,
      hint: "<code>INSERT INTO suppliers (supplier_id, name, country, rating) VALUES (…);</code>",
      check: `SELECT * FROM suppliers;`,
      solutions: [
        { sql: `INSERT INTO suppliers (supplier_id, name, country, rating)\nVALUES (12, 'GreenLeaf Organics', 'Sweden', 4.6);` },
        { label: "without a column list", sql: `INSERT INTO suppliers\nVALUES (12, 'GreenLeaf Organics', 'Sweden', 4.6);`, note: "Works because the values are in table order, but it's fragile. Prefer naming the columns." },
        { label: "let the id auto-fill", sql: `INSERT INTO suppliers (name, country, rating)\nVALUES ('GreenLeaf Organics', 'Sweden', 4.6);`, note: "<code>supplier_id</code> is an INTEGER PRIMARY KEY, so SQLite picks max + 1 = 12." },
      ],
      traps: [{ sql: `INSERT INTO suppliers (supplier_id, name, country) VALUES (12, 'GreenLeaf Organics', 'Sweden');` }],
    },
    {
      id: "w11-02",
      title: "Two coupons at once",
      difficulty: 1,
      prompt: `<p>Marketing is planning 2026. Add two coupons in one go:</p>
<ul><li><b>WINTER20</b>: 20%, valid 2026-01-01 to 2026-02-28, min order 50</li>
<li><b>VIP40</b>: 40%, valid 2026-01-01 to 2026-12-31, min order 500</li></ul>
<p>Columns: <code>coupon_code, discount_pct, valid_from, valid_to, min_order_value</code>.</p>`,
      hint: "One INSERT can take several rows: <code>VALUES (…), (…);</code>",
      check: `SELECT * FROM coupons;`,
      solutions: [
        { sql: `INSERT INTO coupons (coupon_code, discount_pct, valid_from, valid_to, min_order_value)\nVALUES ('WINTER20', 20, '2026-01-01', '2026-02-28', 50),\n       ('VIP40',    40, '2026-01-01', '2026-12-31', 500);` },
        { label: "two statements", sql: `INSERT INTO coupons (coupon_code, discount_pct, valid_from, valid_to, min_order_value)\nVALUES ('WINTER20', 20, '2026-01-01', '2026-02-28', 50);\nINSERT INTO coupons (coupon_code, discount_pct, valid_from, valid_to, min_order_value)\nVALUES ('VIP40', 40, '2026-01-01', '2026-12-31', 500);`, note: "Same result. A multi-row INSERT is shorter and faster." },
      ],
    },
    {
      id: "w11-03",
      title: "Audio price increase",
      difficulty: 1,
      prompt: `<p>The audio supplier raised its prices. Increase the <code>price</code> of every product in <b>category_id 4</b> (Audio) by <b>10%</b>. No other product may change!</p>`,
      hint: "<code>UPDATE … SET price = … WHERE …</code>. Test your WHERE with a SELECT first.",
      check: `SELECT product_id, price FROM products;`,
      solutions: [
        { sql: `UPDATE products\nSET price = price * 1.10\nWHERE category_id = 4;` },
        { label: "add 10%", sql: `UPDATE products\nSET price = price + price * 0.10\nWHERE category_id = 4;` },
        { label: "by category name", sql: `UPDATE products\nSET price = price * 1.10\nWHERE category_id = (SELECT category_id FROM categories WHERE name = 'Audio');`, note: "A subquery avoids hard-coding the id." },
      ],
      traps: [{ sql: `UPDATE products SET price = price * 1.10;` }, { sql: `UPDATE products SET price = 1.10 WHERE category_id = 4;` }],
    },
    {
      id: "w11-04",
      title: "Everybody gets a tier",
      difficulty: 2,
      prompt: `<p>Customers with no <code>loyalty_tier</code> (NULL) should become <b>Bronze</b>. Customers who already have a tier keep it.</p>`,
      hint: "How do you test for NULL? (Not with <code>= NULL</code>!)",
      check: `SELECT customer_id, loyalty_tier FROM customers;`,
      solutions: [
        { sql: `UPDATE customers\nSET loyalty_tier = 'Bronze'\nWHERE loyalty_tier IS NULL;` },
        { label: "COALESCE, no WHERE", sql: `UPDATE customers\nSET loyalty_tier = COALESCE(loyalty_tier, 'Bronze');`, note: "Touches every row but only NULLs actually change. The WHERE version is cheaper on big tables." },
      ],
      traps: [{ sql: `UPDATE customers SET loyalty_tier = 'Bronze' WHERE loyalty_tier = NULL;` }, { sql: `UPDATE customers SET loyalty_tier = 'Bronze';` }],
    },
    {
      id: "w11-05",
      title: "Clean up low reviews",
      difficulty: 1,
      prompt: `<p>The product team wants to remove star-only reviews (<code>review_text</code> is NULL) that have a rating of <b>2 or less</b>. Delete them.</p>`,
      check: `SELECT review_id, rating, review_text FROM reviews;`,
      solutions: [
        { sql: `DELETE FROM reviews\nWHERE review_text IS NULL\n  AND rating <= 2;` },
        { label: "IN list", sql: `DELETE FROM reviews\nWHERE review_text IS NULL\n  AND rating IN (1, 2);` },
      ],
      traps: [{ sql: `DELETE FROM reviews WHERE rating <= 2;` }, { sql: `DELETE FROM reviews WHERE review_text IS NULL OR rating <= 2;` }],
    },
    {
      id: "w11-06",
      title: "Suspicious reviews",
      difficulty: 2,
      prompt: `<p>Some reviews were written by customers who have <b>never placed an order</b>. That looks fake. Delete every such review.</p>`,
      hint: ["Use a subquery in the WHERE of the DELETE.", "<code>WHERE customer_id NOT IN (SELECT customer_id FROM orders)</code>"],
      check: `SELECT review_id, customer_id FROM reviews;`,
      solutions: [
        { sql: `DELETE FROM reviews\nWHERE customer_id NOT IN (SELECT customer_id FROM orders);` },
        { label: "NOT EXISTS", sql: `DELETE FROM reviews\nWHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = reviews.customer_id);`, note: "Correlated subquery: refer to the outer table by its name." },
      ],
      traps: [{ sql: `DELETE FROM reviews WHERE customer_id IN (SELECT customer_id FROM orders);` }],
    },
    {
      id: "w11-07",
      title: "Retire products that never sold",
      difficulty: 2,
      prompt: `<p>Set <code>is_active = 0</code> for every product that has <b>never appeared in any order</b>. Leave all other products unchanged (some products are already inactive for other reasons, so keep those as 0).</p>`,
      check: `SELECT product_id, is_active FROM products;`,
      solutions: [
        { sql: `UPDATE products\nSET is_active = 0\nWHERE product_id NOT IN (SELECT product_id FROM order_items);` },
        { label: "NOT EXISTS", sql: `UPDATE products\nSET is_active = 0\nWHERE NOT EXISTS (SELECT 1 FROM order_items oi WHERE oi.product_id = products.product_id);` },
      ],
      traps: [{ sql: `UPDATE products SET is_active = CASE WHEN product_id IN (SELECT product_id FROM order_items) THEN 1 ELSE 0 END;` }],
    },
    {
      id: "w11-08",
      title: "Cache the average rating",
      difficulty: 3,
      prompt: `<p>To speed up product pages, a column <code>avg_rating</code> (REAL) has been added to <code>products</code> for you (it's empty, all NULL).
Fill it with each product's <b>average review rating, rounded to 1 decimal</b>. Products without reviews stay NULL.</p>`,
      setup: `ALTER TABLE products ADD COLUMN avg_rating REAL;`,
      hint: ["The value in SET can be a correlated subquery.", "<code>SET avg_rating = (SELECT ROUND(AVG(rating), 1) FROM reviews r WHERE r.product_id = products.product_id)</code>"],
      check: `SELECT product_id, avg_rating FROM products;`,
      solutions: [
        { sql: `UPDATE products\nSET avg_rating = (SELECT ROUND(AVG(r.rating), 1)\n                  FROM reviews r\n                  WHERE r.product_id = products.product_id);`, note: "For products without reviews, AVG over zero rows is NULL, which is exactly what we want." },
        { label: "UPDATE … FROM", sql: `UPDATE products\nSET avg_rating = s.avg_r\nFROM (SELECT product_id, ROUND(AVG(rating), 1) AS avg_r\n      FROM reviews\n      GROUP BY product_id) AS s\nWHERE s.product_id = products.product_id;`, note: "UPDATE … FROM (SQLite 3.33+, PostgreSQL, SQL Server) computes all averages once and joins. That's often faster on big tables." },
        { label: "WITH (CTE) first", sql: `WITH s AS (SELECT product_id, ROUND(AVG(rating), 1) AS avg_r FROM reviews GROUP BY product_id)\nUPDATE products\nSET avg_rating = (SELECT avg_r FROM s WHERE s.product_id = products.product_id);` },
      ],
      traps: [{ sql: `UPDATE products SET avg_rating = (SELECT ROUND(AVG(rating), 1) FROM reviews);` }],
    },
    {
      id: "w11-09",
      title: "Design the wishlist table",
      difficulty: 3,
      prompt: `<p>Product wants a wishlist feature. Create a table <b>wishlists</b> with these columns, in this order:</p>
<ul>
<li><code>wishlist_id</code>: INTEGER primary key (auto-numbered)</li>
<li><code>customer_id</code>: INTEGER, required</li>
<li><code>product_id</code>: INTEGER, required</li>
<li><code>priority</code>: INTEGER, required, default <b>3</b>, must be between <b>1 and 5</b></li>
<li><code>added_on</code>: TEXT, required, default <b>'2026-01-01'</b></li>
</ul>
<p>A customer may wish for the same product only <b>once</b>. The check query tries to insert some good and some bad rows (using <code>INSERT OR IGNORE</code>, which silently skips rows that break a constraint).</p>`,
      hint: ["Column constraints: <code>NOT NULL DEFAULT 3 CHECK (priority BETWEEN 1 AND 5)</code>", "For the 'only once' rule, add a table constraint: <code>UNIQUE (customer_id, product_id)</code>"],
      check: `INSERT OR IGNORE INTO wishlists (customer_id, product_id, priority) VALUES (1, 10, 1);
INSERT OR IGNORE INTO wishlists (customer_id, product_id) VALUES (1, 11);
INSERT OR IGNORE INTO wishlists (customer_id, product_id, priority) VALUES (1, 10, 2);
INSERT OR IGNORE INTO wishlists (customer_id, product_id, priority) VALUES (2, 10, 9);
INSERT OR IGNORE INTO wishlists (customer_id, product_id) VALUES (NULL, 12);
INSERT OR IGNORE INTO wishlists (customer_id, product_id, priority) VALUES (2, 10, 5);
SELECT wishlist_id, customer_id, product_id, priority, added_on FROM wishlists;`,
      solutions: [
        { sql: `CREATE TABLE wishlists (\n    wishlist_id INTEGER PRIMARY KEY,\n    customer_id INTEGER NOT NULL REFERENCES customers(customer_id),\n    product_id  INTEGER NOT NULL REFERENCES products(product_id),\n    priority    INTEGER NOT NULL DEFAULT 3 CHECK (priority BETWEEN 1 AND 5),\n    added_on    TEXT    NOT NULL DEFAULT '2026-01-01',\n    UNIQUE (customer_id, product_id)\n);` },
        { label: "unique index instead", sql: `CREATE TABLE wishlists (\n    wishlist_id INTEGER PRIMARY KEY,\n    customer_id INTEGER NOT NULL,\n    product_id  INTEGER NOT NULL,\n    priority    INTEGER NOT NULL DEFAULT 3 CHECK (priority >= 1 AND priority <= 5),\n    added_on    TEXT    NOT NULL DEFAULT '2026-01-01'\n);\nCREATE UNIQUE INDEX ux_wishlist_customer_product ON wishlists (customer_id, product_id);`, note: "A UNIQUE INDEX enforces the same rule, and you can add it later to an existing table." },
      ],
      traps: [{ sql: `CREATE TABLE wishlists (wishlist_id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL, product_id INTEGER NOT NULL, priority INTEGER NOT NULL DEFAULT 3 CHECK (priority BETWEEN 1 AND 5), added_on TEXT NOT NULL DEFAULT '2026-01-01');` }],
    },
    {
      id: "w11-10",
      title: "Customer summary table",
      difficulty: 2,
      prompt: `<p>Create a table <b>customer_summary</b> with one row per customer who has at least one order, and the columns
<code>customer_id</code>, <code>orders_count</code> (all their orders, any status) and <code>first_order</code> (their earliest <code>order_date</code>).</p>`,
      check: `SELECT customer_id, orders_count, first_order FROM customer_summary;`,
      solutions: [
        { sql: `CREATE TABLE customer_summary AS\nSELECT customer_id,\n       COUNT(*)        AS orders_count,\n       MIN(order_date) AS first_order\nFROM orders\nGROUP BY customer_id;` },
        { label: "CREATE + INSERT … SELECT", sql: `CREATE TABLE customer_summary (\n    customer_id  INTEGER PRIMARY KEY,\n    orders_count INTEGER NOT NULL,\n    first_order  TEXT    NOT NULL\n);\nINSERT INTO customer_summary (customer_id, orders_count, first_order)\nSELECT customer_id, COUNT(*), MIN(order_date)\nFROM orders\nGROUP BY customer_id;`, note: "More typing, but the table now has a primary key and NOT NULL constraints. CREATE TABLE AS doesn't copy constraints." },
      ],
    },
    {
      id: "w11-11",
      title: "A VIP flag",
      difficulty: 2,
      prompt: `<p>Add a column <b>vip</b> to <code>customers</code>: INTEGER, NOT NULL, default <b>0</b>. Then set it to <b>1</b> for <b>Platinum</b> customers.</p>`,
      hint: "Two statements: ALTER TABLE … ADD COLUMN …; then an UPDATE. A NOT NULL column you add needs a DEFAULT.",
      check: `SELECT customer_id, loyalty_tier, vip FROM customers;`,
      solutions: [
        { sql: `ALTER TABLE customers ADD COLUMN vip INTEGER NOT NULL DEFAULT 0;\nUPDATE customers SET vip = 1 WHERE loyalty_tier = 'Platinum';` },
        { label: "CASE", sql: `ALTER TABLE customers ADD COLUMN vip INTEGER NOT NULL DEFAULT 0;\nUPDATE customers SET vip = CASE WHEN loyalty_tier = 'Platinum' THEN 1 ELSE 0 END;` },
      ],
      traps: [{ sql: `ALTER TABLE customers ADD COLUMN vip INTEGER NOT NULL DEFAULT 0;` }],
    },
    {
      id: "w11-12",
      title: "Daily sales counter (UPSERT)",
      difficulty: 3,
      prompt: `<p>A table <code>daily_sales(product_id PRIMARY KEY, units)</code> already holds today's numbers: product 1 → 5 units, product 10 → 3 units.
A new batch arrives: <b>product 1 sold 2</b> more and <b>product 17 sold 4</b>. Add the units to existing products and insert new ones.
Expected: 1 → 7, 10 → 3, 17 → 4.</p>`,
      setup: `CREATE TABLE daily_sales (product_id INTEGER PRIMARY KEY, units INTEGER NOT NULL);
INSERT INTO daily_sales VALUES (1, 5), (10, 3);`,
      hint: ["<code>INSERT … ON CONFLICT (product_id) DO UPDATE SET …</code>", "Inside DO UPDATE, <code>excluded.units</code> is the value you tried to insert."],
      check: `SELECT product_id, units FROM daily_sales;`,
      solutions: [
        { sql: `INSERT INTO daily_sales (product_id, units)\nVALUES (1, 2), (17, 4)\nON CONFLICT (product_id) DO UPDATE SET units = daily_sales.units + excluded.units;` },
        { label: "UPDATE then INSERT the missing", sql: `UPDATE daily_sales SET units = units + 2 WHERE product_id = 1;\nINSERT INTO daily_sales (product_id, units)\nSELECT 17, 4\nWHERE NOT EXISTS (SELECT 1 FROM daily_sales WHERE product_id = 17);`, note: "The classic pattern before UPSERT existed. Wrap it in a transaction in real life." },
      ],
      traps: [{ sql: `INSERT OR REPLACE INTO daily_sales (product_id, units) VALUES (1, 2), (17, 4);` }],
      explain: "Why not <code>INSERT OR REPLACE</code>? It deletes the old row and inserts the new one, so product 1 would end up with 2 units, not 7.",
    },
    {
      id: "w11-13",
      title: "Newsletter import",
      difficulty: 2,
      prompt: `<p>A table <code>newsletter(email PRIMARY KEY, source)</code> already has a few subscribers. Subscribe every <b>Gold</b> and <b>Platinum</b> customer,
storing their email <b>lower-cased and trimmed</b> with <code>source = 'loyalty'</code>.
Some of them are already subscribed: skip those and <b>keep their old source</b>.</p>`,
      setup: `CREATE TABLE newsletter (email TEXT PRIMARY KEY, source TEXT NOT NULL);
INSERT INTO newsletter VALUES ('fan@example.com', 'website');
INSERT INTO newsletter SELECT lower(trim(email)), 'manual' FROM (SELECT email FROM customers WHERE loyalty_tier = 'Gold' ORDER BY customer_id LIMIT 3);`,
      hint: "<code>INSERT OR IGNORE INTO … SELECT …</code>, or <code>… ON CONFLICT DO NOTHING</code>",
      check: `SELECT email, source FROM newsletter;`,
      solutions: [
        { sql: `INSERT OR IGNORE INTO newsletter (email, source)\nSELECT lower(trim(email)), 'loyalty'\nFROM customers\nWHERE loyalty_tier IN ('Gold', 'Platinum');` },
        { label: "ON CONFLICT DO NOTHING", sql: `INSERT INTO newsletter (email, source)\nSELECT lower(trim(email)), 'loyalty'\nFROM customers\nWHERE loyalty_tier IN ('Gold', 'Platinum')\nON CONFLICT (email) DO NOTHING;`, note: "Standard (PostgreSQL) syntax. In SQLite, an INSERT … SELECT with ON CONFLICT needs a WHERE in the SELECT (even <code>WHERE true</code>) to avoid a parsing ambiguity." },
        { label: "filter first", sql: `INSERT INTO newsletter (email, source)\nSELECT lower(trim(email)), 'loyalty'\nFROM customers\nWHERE loyalty_tier IN ('Gold', 'Platinum')\n  AND lower(trim(email)) NOT IN (SELECT email FROM newsletter);` },
      ],
      traps: [{ sql: `INSERT OR REPLACE INTO newsletter (email, source) SELECT lower(trim(email)), 'loyalty' FROM customers WHERE loyalty_tier IN ('Gold', 'Platinum');` }],
    },
    {
      id: "w11-14",
      title: "A reusable view",
      difficulty: 2,
      prompt: `<p>Analysts keep re-typing the same query. Create a view <b>order_totals</b> with one row per order that has items, with columns
<code>order_id</code>, <code>customer_id</code>, <code>items_total</code> = sum of quantity × unit_price × (1 − discount) of its items, <b>rounded to 2 decimals</b>.</p>`,
      check: `SELECT * FROM order_totals;`,
      solutions: [
        { sql: `CREATE VIEW order_totals AS\nSELECT o.order_id,\n       o.customer_id,\n       ROUND(SUM(oi.quantity * oi.unit_price * (1 - oi.discount)), 2) AS items_total\nFROM orders o\nJOIN order_items oi ON oi.order_id = o.order_id\nGROUP BY o.order_id, o.customer_id;` },
        { label: "correlated subquery", sql: `CREATE VIEW order_totals AS\nSELECT o.order_id,\n       o.customer_id,\n       (SELECT ROUND(SUM(quantity * unit_price * (1 - discount)), 2)\n        FROM order_items oi WHERE oi.order_id = o.order_id) AS items_total\nFROM orders o;`, note: "Every order has at least one item, so this gives the same rows." },
      ],
    },
    {
      id: "w11-15",
      title: "Speed up customer lookups",
      difficulty: 2,
      prompt: `<p>The "My orders" page runs <code>WHERE customer_id = ? ORDER BY order_date</code> all the time. Create a <b>composite index</b> named
<b>idx_orders_cust_date</b> on <code>orders</code> covering <code>customer_id</code> then <code>order_date</code>.</p>`,
      hint: "<code>CREATE INDEX name ON table (col1, col2);</code>. Column order matters.",
      check: `SELECT seqno, name FROM pragma_index_info('idx_orders_cust_date');`,
      solutions: [
        { sql: `CREATE INDEX idx_orders_cust_date ON orders (customer_id, order_date);` },
        { label: "IF NOT EXISTS", sql: `CREATE INDEX IF NOT EXISTS idx_orders_cust_date\nON orders (customer_id, order_date);`, note: "Safe to run twice: handy in migration scripts." },
      ],
      traps: [{ sql: `CREATE INDEX idx_orders_cust_date ON orders (order_date, customer_id);` }],
      explain: "Check it worked: <code>EXPLAIN QUERY PLAN SELECT * FROM orders WHERE customer_id = 42 ORDER BY order_date;</code> now says <i>SEARCH orders USING INDEX idx_orders_cust_date</i>, with no separate sort step.",
    },
    {
      id: "w11-16",
      title: "BOSS: Archive old cancelled orders",
      difficulty: 4,
      prompt: `<p>The orders table is getting big. In <b>one transaction</b>:</p>
<ol>
<li>Create a table <b>orders_archive</b> with exactly the same columns as <code>orders</code>, holding every order with status <b>'cancelled'</b> placed <b>before 2025-01-01</b>.</li>
<li>Delete those orders' rows from <code>order_items</code> and <code>payments</code>.</li>
<li>Delete those orders from <code>orders</code>.</li>
</ol>
<p>Delete child rows (items, payments) <i>before</i> the parent orders. With foreign keys switched on, the other order would fail.</p>`,
      hint: ["Step 1: <code>CREATE TABLE orders_archive AS SELECT * FROM orders WHERE …;</code>", "Steps 2–3: <code>DELETE … WHERE order_id IN (SELECT order_id FROM orders_archive);</code>", "Wrap it all in <code>BEGIN; … COMMIT;</code>"],
      check: `SELECT (SELECT COUNT(*) FROM pragma_table_info('orders_archive')) AS archive_columns,
       (SELECT COUNT(*) FROM orders_archive) AS archived,
       (SELECT SUM(order_id) FROM orders_archive) AS archived_id_sum,
       (SELECT COUNT(*) FROM orders) AS orders_left,
       (SELECT COUNT(*) FROM order_items) AS items_left,
       (SELECT COUNT(*) FROM payments) AS payments_left,
       (SELECT COUNT(*) FROM order_items WHERE order_id NOT IN (SELECT order_id FROM orders)) AS orphan_items;`,
      solutions: [
        { sql: `BEGIN;\n\nCREATE TABLE orders_archive AS\nSELECT *\nFROM orders\nWHERE status = 'cancelled'\n  AND order_date < '2025-01-01';\n\nDELETE FROM order_items WHERE order_id IN (SELECT order_id FROM orders_archive);\nDELETE FROM payments    WHERE order_id IN (SELECT order_id FROM orders_archive);\nDELETE FROM orders      WHERE order_id IN (SELECT order_id FROM orders_archive);\n\nCOMMIT;` },
        { label: "repeat the condition", sql: `BEGIN;\nCREATE TABLE orders_archive AS\nSELECT * FROM orders WHERE status = 'cancelled' AND order_date < '2025-01-01';\n\nDELETE FROM order_items\nWHERE order_id IN (SELECT order_id FROM orders WHERE status = 'cancelled' AND order_date < '2025-01-01');\nDELETE FROM payments\nWHERE order_id IN (SELECT order_id FROM orders WHERE status = 'cancelled' AND order_date < '2025-01-01');\nDELETE FROM orders\nWHERE status = 'cancelled' AND order_date < '2025-01-01';\nCOMMIT;`, note: "Works, but repeating the condition 4 times invites typos. Referring to the archive table keeps one source of truth." },
        { label: "keep constraints, with a savepoint", sql: `BEGIN;\nCREATE TABLE orders_archive (\n    order_id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL, order_date TEXT NOT NULL,\n    status TEXT NOT NULL, coupon_code TEXT, shipping_fee REAL NOT NULL,\n    shipping_city TEXT NOT NULL, shipping_country TEXT NOT NULL, delivered_date TEXT\n);\nINSERT INTO orders_archive\nSELECT * FROM orders WHERE status = 'cancelled' AND order_date < '2025-01-01';\nSAVEPOINT copied;\nDELETE FROM order_items WHERE order_id IN (SELECT order_id FROM orders_archive);\nDELETE FROM payments    WHERE order_id IN (SELECT order_id FROM orders_archive);\nDELETE FROM orders      WHERE order_id IN (SELECT order_id FROM orders_archive);\nRELEASE copied;\nCOMMIT;`, note: "Defining the archive table explicitly keeps the primary key and NOT NULLs. A SAVEPOINT lets you roll back just the deletes if a check fails." },
      ],
      traps: [{ sql: `CREATE TABLE orders_archive AS SELECT * FROM orders WHERE status = 'cancelled' AND order_date < '2025-01-01'; DELETE FROM orders WHERE order_id IN (SELECT order_id FROM orders_archive);` }],
    },
  ],
});
