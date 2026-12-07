SQLG.world({
  id: 5,
  title: "GROUP BY: Summarising Data",
  icon: "chart-column",
  tagline: "Count, sum and average. Turn thousands of rows into a report.",
  keywords: ["COUNT", "COUNT(DISTINCT)", "SUM", "AVG", "MIN", "MAX", "TOTAL", "GROUP_CONCAT", "GROUP BY", "HAVING", "FILTER"],
  lesson: `
<p>So far every query returned one output row per input row. Managers rarely want 1,780 order rows, though. They ask <i>"how many orders per month?"</i> or <i>"what's the revenue per product?"</i>.
<b>Aggregate functions</b> squash many rows into one value, and <b>GROUP BY</b> decides which rows get squashed together.</p>

<h2>1. Aggregate functions</h2>
<table>
<tr><th>Function</th><th>Returns</th><th>NULLs?</th></tr>
<tr><td><code>COUNT(*)</code></td><td>Number of rows</td><td>Counts every row, NULLs included</td></tr>
<tr><td><code>COUNT(col)</code></td><td>Number of rows where col is <b>not NULL</b></td><td>Skips NULLs</td></tr>
<tr><td><code>COUNT(DISTINCT col)</code></td><td>Number of different non-NULL values</td><td>Skips NULLs</td></tr>
<tr><td><code>SUM(col)</code></td><td>Total</td><td>Skips NULLs. All NULL (or no rows) → <b>NULL</b></td></tr>
<tr><td><code>TOTAL(col)</code></td><td>Like SUM but returns 0.0 instead of NULL (SQLite only)</td><td></td></tr>
<tr><td><code>AVG(col)</code></td><td>Average = SUM / COUNT(col)</td><td>Skips NULLs. They are <b>not</b> counted as 0</td></tr>
<tr><td><code>MIN(col)</code> / <code>MAX(col)</code></td><td>Smallest / largest (also works on text and dates)</td><td>Skips NULLs</td></tr>
<tr><td><code>GROUP_CONCAT(col, sep)</code></td><td>Glues the values into one text: <code>'a, b, c'</code></td><td>Skips NULLs</td></tr>
</table>
<pre class="sql">SELECT COUNT(*)            AS customers,
       COUNT(phone)        AS with_phone,
       COUNT(DISTINCT country) AS countries,
       MIN(signup_date)    AS first_signup,
       MAX(signup_date)    AS last_signup
FROM customers;</pre>
<p>Without GROUP BY, the whole table is <b>one group</b>, so you always get exactly one row back, even from an empty table.</p>
<div class="warn"><b>NULLs and AVG:</b> one supplier has no rating. <code>AVG(rating)</code> divides by 10 (the rated suppliers), not 11. If "unrated" should count as 0, write <code>AVG(COALESCE(rating, 0))</code>. Run this to see the difference:</div>
<pre class="sql">SELECT AVG(rating), SUM(rating) / COUNT(*), AVG(COALESCE(rating, 0)), COUNT(*), COUNT(rating)
FROM suppliers;</pre>
<div class="info"><b>AVG of integers:</b> SQLite's AVG always returns a decimal. In PostgreSQL, <code>AVG(int)</code> returns numeric and is fine, but in SQL Server <code>AVG(int)</code> returns an <b>integer</b> (4.6 becomes 4). Hand-made averages like <code>SUM(x)/COUNT(*)</code> hit integer division everywhere, so multiply by <code>1.0</code>.</div>

<h2>2. GROUP BY</h2>
<pre class="sql norun">SELECT group_column, AGG(other_column)
FROM table
GROUP BY group_column;</pre>
<p>GROUP BY sorts rows into buckets with the same value, and each bucket becomes one output row:</p>
<pre class="sql">SELECT country, COUNT(*) AS customers
FROM customers
GROUP BY country;</pre>
<p>Group by <b>several columns</b> to get one row per unique combination:</p>
<pre class="sql">SELECT country, loyalty_tier, COUNT(*) AS customers
FROM customers
GROUP BY country, loyalty_tier
ORDER BY country, loyalty_tier;</pre>
<p>NULL forms its own group (see the rows with an empty loyalty_tier above). You can also group by an <b>expression</b>:</p>
<pre class="sql">SELECT strftime('%Y-%m', order_date) AS month, COUNT(*) AS orders
FROM orders
GROUP BY strftime('%Y-%m', order_date)
ORDER BY month;</pre>
<div class="warn"><b>The golden rule:</b> every column in SELECT must either be in GROUP BY or be inside an aggregate function.
<code>SELECT country, city, COUNT(*) FROM customers GROUP BY country</code> asks for one row per country, so which city should it show?
PostgreSQL, SQL Server and Oracle reject this with an error. MySQL rejects it by default (ONLY_FULL_GROUP_BY). <b>SQLite silently picks a random city.</b> Don't rely on that.</div>

<h2>3. HAVING: filter groups</h2>
<p><code>WHERE</code> filters <b>rows before</b> grouping. <code>HAVING</code> filters <b>groups after</b> grouping, so it can use aggregates:</p>
<pre class="sql">SELECT customer_id, COUNT(*) AS orders
FROM orders
WHERE status = 'delivered'          -- 1. keep only delivered rows
GROUP BY customer_id                -- 2. one bucket per customer
HAVING COUNT(*) &gt;= 40              -- 3. keep only big buckets
ORDER BY orders DESC;</pre>
<div class="tip">Ask yourself: "can I decide this from a single row?" If yes, use WHERE (it's also faster, since fewer rows get grouped). If you need the count, sum or average of a group, use HAVING.</div>

<h2>4. Conditional aggregation</h2>
<p>Count or sum only some rows inside each group, giving several numbers in one pass. It's one of the most useful tricks in SQL:</p>
<pre class="sql">SELECT strftime('%Y', order_date) AS year,
       COUNT(*) AS all_orders,
       SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled,
       COUNT(CASE WHEN status = 'returned' THEN 1 END)        AS returned,   -- no ELSE → NULL → not counted
       COUNT(*) FILTER (WHERE coupon_code IS NOT NULL)        AS with_coupon -- standard SQL FILTER clause
FROM orders
GROUP BY year;</pre>
<p>The <code>FILTER (WHERE …)</code> clause works in SQLite and PostgreSQL. The <code>CASE</code> version works everywhere. In SQLite and MySQL, <code>SUM(status = 'cancelled')</code> also works because a true comparison equals 1.</p>

<h2>5. GROUP_CONCAT / STRING_AGG</h2>
<pre class="sql">SELECT department, COUNT(*) AS people,
       GROUP_CONCAT(first_name, ', ' ORDER BY first_name) AS names
FROM employees
GROUP BY department;</pre>
<p>PostgreSQL and SQL Server call it <code>STRING_AGG(col, ', ')</code> (SQLite accepts that name too), and MySQL uses <code>GROUP_CONCAT(col SEPARATOR ', ')</code>. Add <code>ORDER BY</code> inside to control the order.</p>

<h2>6. The logical order of a query</h2>
<p>This is the order you <b>write</b> a query in:</p>
<pre class="sql norun">SELECT … FROM … WHERE … GROUP BY … HAVING … ORDER BY … LIMIT …</pre>
<p>And this is the order the database <b>runs</b> it in:</p>
<table>
<tr><th>#</th><th>Step</th><th>What happens</th></tr>
<tr><td>1</td><td><code>FROM</code> (and JOINs)</td><td>Get the rows</td></tr>
<tr><td>2</td><td><code>WHERE</code></td><td>Throw away rows</td></tr>
<tr><td>3</td><td><code>GROUP BY</code></td><td>Make buckets</td></tr>
<tr><td>4</td><td><code>HAVING</code></td><td>Throw away buckets</td></tr>
<tr><td>5</td><td><code>SELECT</code></td><td>Compute output columns and aliases</td></tr>
<tr><td>6</td><td><code>DISTINCT</code></td><td>Remove duplicate output rows</td></tr>
<tr><td>7</td><td><code>ORDER BY</code></td><td>Sort (aliases are allowed here)</td></tr>
<tr><td>8</td><td><code>LIMIT / OFFSET</code></td><td>Cut</td></tr>
</table>
<p>That's why <code>WHERE COUNT(*) &gt; 5</code> is an error (no groups exist yet at step 2), and why <code>WHERE my_alias &gt; 5</code> fails in PostgreSQL and SQL Server (aliases are created at step 5).
SQLite is lenient and also accepts aliases in WHERE, GROUP BY and HAVING, but write portable SQL when you can.</p>
`,
  challenges: [
    {
      id: "w5-01",
      title: "How big is ShopVerse?",
      difficulty: 1,
      prompt: `<p>Return one row with three columns: <b>total_orders</b> (number of rows in orders) and <b>first_order</b> and <b>last_order</b> (earliest and latest order_date).</p>`,
      solutions: [{ sql: `SELECT COUNT(*) AS total_orders, MIN(order_date) AS first_order, MAX(order_date) AS last_order\nFROM orders;` }],
    },
    {
      id: "w5-02",
      title: "Who left a phone number?",
      difficulty: 1,
      prompt: `<p>Show <b>total_customers</b>, <b>with_phone</b> and <b>without_phone</b> as one row.</p>`,
      hint: "COUNT(*) counts all rows, but COUNT(phone) skips NULLs.",
      solutions: [
        { sql: `SELECT COUNT(*) AS total_customers,\n       COUNT(phone) AS with_phone,\n       COUNT(*) - COUNT(phone) AS without_phone\nFROM customers;` },
        { label: "conditional SUM", sql: `SELECT COUNT(*),\n       SUM(CASE WHEN phone IS NOT NULL THEN 1 ELSE 0 END),\n       SUM(CASE WHEN phone IS NULL THEN 1 ELSE 0 END)\nFROM customers;` },
        { label: "FILTER", sql: `SELECT COUNT(*),\n       COUNT(*) FILTER (WHERE phone IS NOT NULL),\n       COUNT(*) FILTER (WHERE phone IS NULL)\nFROM customers;` },
      ],
      traps: [{ sql: `SELECT COUNT(*), COUNT(*), COUNT(phone) FROM customers;` }],
    },
    {
      id: "w5-03",
      title: "Price statistics",
      difficulty: 1,
      prompt: `<p>For <b>active</b> products show <b>cheapest</b>, <b>most_expensive</b> and <b>avg_price</b> (rounded to 2 decimals).</p>`,
      solutions: [{ sql: `SELECT MIN(price) AS cheapest, MAX(price) AS most_expensive, ROUND(AVG(price), 2) AS avg_price\nFROM products\nWHERE is_active = 1;` }],
    },
    {
      id: "w5-04",
      title: "Customers per country",
      difficulty: 1,
      prompt: `<p>Show <b>country</b> and <b>customers</b> (how many customers live there), biggest country first.</p>`,
      ordered: true,
      solutions: [
        { sql: `SELECT country, COUNT(*) AS customers\nFROM customers\nGROUP BY country\nORDER BY customers DESC;` },
        { label: "ORDER BY the aggregate", sql: `SELECT country, COUNT(customer_id)\nFROM customers\nGROUP BY country\nORDER BY COUNT(customer_id) DESC;`, note: "COUNT(customer_id) = COUNT(*) here because a primary key is never NULL." },
      ],
    },
    {
      id: "w5-05",
      title: "How many customers actually bought?",
      difficulty: 2,
      prompt: `<p>Using only the <code>orders</code> table, return one number: <b>buyers</b>, the number of <b>different</b> customers who placed at least one order.</p>`,
      solutions: [
        { sql: `SELECT COUNT(DISTINCT customer_id) AS buyers\nFROM orders;` },
        { label: "preview: World 7", sql: `SELECT COUNT(*)\nFROM (SELECT DISTINCT customer_id FROM orders);`, note: "Make the distinct list first, then count it." },
      ],
      traps: [{ sql: `SELECT COUNT(customer_id) FROM orders;` }],
    },
    {
      id: "w5-06",
      title: "Orders by year and status",
      difficulty: 2,
      prompt: `<p>Show <b>year</b> (text like <code>2024</code>), <b>status</b> and <b>orders</b> (count), sorted by year then status.</p>`,
      ordered: true,
      solutions: [
        { sql: `SELECT strftime('%Y', order_date) AS year, status, COUNT(*) AS orders\nFROM orders\nGROUP BY strftime('%Y', order_date), status\nORDER BY year, status;` },
        { label: "GROUP BY positions", sql: `SELECT SUBSTR(order_date, 1, 4), status, COUNT(*)\nFROM orders\nGROUP BY 1, 2\nORDER BY 1, 2;`, note: "<code>GROUP BY 1, 2</code> means the 1st and 2nd SELECT columns. It's handy for exploring; in production code names are clearer." },
      ],
    },
    {
      id: "w5-07",
      title: "Top 5 products by revenue",
      difficulty: 2,
      prompt: `<p>Using <code>order_items</code>, show <b>product_id</b> and <b>revenue</b> (sum of quantity × unit_price × (1 − discount), rounded to 2 decimals) for the <b>5</b> products with the highest revenue, highest first.</p>`,
      ordered: true,
      solutions: [
        { sql: `SELECT product_id,\n       ROUND(SUM(quantity * unit_price * (1 - discount)), 2) AS revenue\nFROM order_items\nGROUP BY product_id\nORDER BY revenue DESC\nLIMIT 5;` },
      ],
      traps: [{ sql: `SELECT product_id, ROUND(SUM(quantity * unit_price), 2) AS r FROM order_items GROUP BY product_id ORDER BY r DESC LIMIT 5;` }],
    },
    {
      id: "w5-08",
      title: "Loyal customers",
      difficulty: 2,
      prompt: `<p>Show <b>customer_id</b> and <b>orders</b> for customers with <b>40 or more</b> orders (any status), most orders first, ties broken by customer_id.</p>`,
      ordered: true,
      hint: "Filtering on a COUNT needs HAVING, not WHERE.",
      solutions: [
        { sql: `SELECT customer_id, COUNT(*) AS orders\nFROM orders\nGROUP BY customer_id\nHAVING COUNT(*) >= 40\nORDER BY orders DESC, customer_id;` },
        { label: "preview: World 7", sql: `SELECT customer_id, orders\nFROM (SELECT customer_id, COUNT(*) AS orders FROM orders GROUP BY customer_id)\nWHERE orders >= 40\nORDER BY orders DESC, customer_id;`, note: "Wrap the grouped query, and the count becomes an ordinary column you can use in WHERE." },
      ],
    },
    {
      id: "w5-09",
      title: "WHERE or HAVING?",
      difficulty: 2,
      prompt: `<p>VIP-heavy cities: count customers with loyalty tier <b>Gold or Platinum</b> per <b>city</b>, and keep only cities with <b>at least 4</b> such customers. Columns: <b>city, vip_customers</b>.</p>`,
      hint: "The tier filter is about single rows, so it goes in WHERE. The 'at least 4' is about groups, so it goes in HAVING.",
      solutions: [
        { sql: `SELECT city, COUNT(*) AS vip_customers\nFROM customers\nWHERE loyalty_tier IN ('Gold', 'Platinum')\nGROUP BY city\nHAVING COUNT(*) >= 4;` },
        { label: "conditional count in HAVING", sql: `SELECT city, SUM(loyalty_tier IN ('Gold', 'Platinum')) AS vip_customers\nFROM customers\nGROUP BY city\nHAVING SUM(loyalty_tier IN ('Gold', 'Platinum')) >= 4;`, note: "This also works, but it groups every customer first. Filtering early with WHERE is simpler and faster." },
      ],
      traps: [{ sql: `SELECT city, COUNT(*) FROM customers GROUP BY city HAVING COUNT(*) >= 4;` }],
    },
    {
      id: "w5-10",
      title: "Monthly orders in 2025",
      difficulty: 2,
      prompt: `<p>Show <b>month</b> (text like <code>2025-01</code>) and <b>orders</b> for every month of <b>2025</b>, in calendar order.</p>`,
      ordered: true,
      solutions: [
        { sql: `SELECT strftime('%Y-%m', order_date) AS month, COUNT(*) AS orders\nFROM orders\nWHERE order_date >= '2025-01-01' AND order_date < '2026-01-01'\nGROUP BY month\nORDER BY month;` },
        { sql: `SELECT SUBSTR(order_date, 1, 7) AS month, COUNT(*)\nFROM orders\nWHERE order_date LIKE '2025%'\nGROUP BY SUBSTR(order_date, 1, 7)\nORDER BY 1;` },
      ],
    },
    {
      id: "w5-11",
      title: "Best-rated products",
      difficulty: 2,
      prompt: `<p>Using <code>reviews</code>, show <b>product_id</b>, <b>reviews</b> (count) and <b>avg_rating</b> (rounded to 2 decimals) for products with <b>at least 15 reviews</b>, best average first.</p>`,
      ordered: true,
      solutions: [
        { sql: `SELECT product_id, COUNT(*) AS reviews, ROUND(AVG(rating), 2) AS avg_rating\nFROM reviews\nGROUP BY product_id\nHAVING COUNT(*) >= 15\nORDER BY avg_rating DESC;` },
        { label: "manual average", sql: `SELECT product_id, COUNT(*), ROUND(SUM(rating) * 1.0 / COUNT(*), 2) AS a\nFROM reviews\nGROUP BY product_id\nHAVING COUNT(*) >= 15\nORDER BY a DESC;`, note: "rating is INTEGER, so without the <code>* 1.0</code> you'd get integer division (4.27 → 4)." },
      ],
      traps: [{ sql: `SELECT product_id, COUNT(*), SUM(rating) / COUNT(*) AS a FROM reviews GROUP BY product_id HAVING COUNT(*) >= 15 ORDER BY a DESC;` }],
    },
    {
      id: "w5-12",
      title: "Payment method success rate",
      difficulty: 3,
      prompt: `<p>For each payment <b>method</b> show <b>attempts</b> (all rows), <b>successful</b> (status = 'success'), <b>failed</b> (status = 'failed') and <b>success_rate</b> = successful ÷ attempts × 100, rounded to 2 decimals.</p>`,
      hint: ["Conditional aggregation: SUM(CASE WHEN status = 'success' THEN 1 ELSE 0 END).", "Beware integer division in the rate: use 100.0."],
      solutions: [
        { sql: `SELECT method,\n       COUNT(*) AS attempts,\n       SUM(CASE WHEN status = 'success' THEN 1 ELSE 0 END) AS successful,\n       SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed,\n       ROUND(100.0 * SUM(CASE WHEN status = 'success' THEN 1 ELSE 0 END) / COUNT(*), 2) AS success_rate\nFROM payments\nGROUP BY method;` },
        { label: "FILTER clause", sql: `SELECT method,\n       COUNT(*),\n       COUNT(*) FILTER (WHERE status = 'success'),\n       COUNT(*) FILTER (WHERE status = 'failed'),\n       ROUND(100.0 * COUNT(*) FILTER (WHERE status = 'success') / COUNT(*), 2)\nFROM payments\nGROUP BY method;` },
        { label: "boolean SUM + AVG", sql: `SELECT method,\n       COUNT(*),\n       SUM(status = 'success'),\n       SUM(status = 'failed'),\n       ROUND(AVG(status = 'success') * 100, 2)\nFROM payments\nGROUP BY method;`, note: "The average of a list of 0/1 values is the fraction of 1s. It's a neat trick (SQLite/MySQL)." },
      ],
      traps: [{ sql: `SELECT method, COUNT(*), SUM(status = 'success'), SUM(status = 'failed'), ROUND(100 * SUM(status = 'success') / COUNT(*), 2) FROM payments GROUP BY method;` }],
    },
    {
      id: "w5-13",
      title: "Who works where?",
      difficulty: 2,
      prompt: `<p>Show <b>department</b>, <b>headcount</b>, <b>avg_salary</b> (rounded to 0 decimals) and <b>names</b>: the first names of everyone in the department, alphabetically, separated by <code>', '</code> (comma + space). Sort by department.</p>`,
      ordered: true,
      solutions: [
        { sql: `SELECT department,\n       COUNT(*) AS headcount,\n       ROUND(AVG(salary)) AS avg_salary,\n       GROUP_CONCAT(first_name, ', ' ORDER BY first_name) AS names\nFROM employees\nGROUP BY department\nORDER BY department;` },
        { label: "STRING_AGG", sql: `SELECT department, COUNT(*), ROUND(AVG(salary), 0),\n       STRING_AGG(first_name, ', ' ORDER BY first_name)\nFROM employees\nGROUP BY department\nORDER BY department;`, note: "STRING_AGG is the PostgreSQL / SQL Server name. SQLite 3.44+ accepts both." },
      ],
    },
    {
      id: "w5-14",
      title: "Brands with a real range",
      difficulty: 2,
      prompt: `<p>Among <b>active</b> products that <b>have a brand</b>, show <b>brand</b>, <b>products</b> (count) and <b>avg_price</b> (2 decimals) for brands with <b>3 or more</b> products. Sort by products descending, then brand A→Z.</p>`,
      ordered: true,
      solutions: [
        { sql: `SELECT brand, COUNT(*) AS products, ROUND(AVG(price), 2) AS avg_price\nFROM products\nWHERE is_active = 1 AND brand IS NOT NULL\nGROUP BY brand\nHAVING COUNT(*) >= 3\nORDER BY products DESC, brand;` },
      ],
    },
    {
      id: "w5-15",
      title: "Fair average rating",
      difficulty: 3,
      prompt: `<p>One supplier has no rating yet. Return one row with: <b>avg_rated</b> (average over rated suppliers only) and <b>avg_all</b> (average where an unrated supplier counts as 0), both rounded to 2 decimals.</p>`,
      solutions: [
        { sql: `SELECT ROUND(AVG(rating), 2) AS avg_rated,\n       ROUND(AVG(COALESCE(rating, 0)), 2) AS avg_all\nFROM suppliers;` },
        { label: "SUM / COUNT", sql: `SELECT ROUND(SUM(rating) / COUNT(rating), 2),\n       ROUND(SUM(rating) / COUNT(*), 2)\nFROM suppliers;`, note: "AVG(x) = SUM(x)/COUNT(x). Divide by COUNT(*) instead and the NULL rows count as zeros. rating is REAL, so there's no integer-division problem here." },
        { label: "TOTAL", sql: `SELECT ROUND(AVG(rating), 2), ROUND(TOTAL(rating) / COUNT(*), 2)\nFROM suppliers;` },
      ],
      traps: [{ sql: `SELECT ROUND(AVG(rating), 2), ROUND(AVG(rating), 2) FROM suppliers;` }],
    },
    {
      id: "w5-16",
      title: "Whale orders",
      difficulty: 3,
      prompt: `<p>Using <code>order_items</code>, find orders worth more than <b>5000</b>. Show <b>order_id</b>, <b>lines</b> (number of item rows), <b>units</b> (total quantity) and <b>order_value</b> (net line revenue, 2 decimals). Biggest first.</p>`,
      ordered: true,
      solutions: [
        { sql: `SELECT order_id,\n       COUNT(*) AS lines,\n       SUM(quantity) AS units,\n       ROUND(SUM(quantity * unit_price * (1 - discount)), 2) AS order_value\nFROM order_items\nGROUP BY order_id\nHAVING SUM(quantity * unit_price * (1 - discount)) > 5000\nORDER BY order_value DESC;`, note: "Repeating the expression in HAVING is portable. SQLite also lets you write <code>HAVING order_value &gt; 5000</code>." },
      ],
      traps: [{ sql: `SELECT order_id, COUNT(*), SUM(quantity), ROUND(SUM(quantity * unit_price * (1 - discount)), 2) v FROM order_items WHERE quantity * unit_price * (1 - discount) > 5000 GROUP BY order_id ORDER BY v DESC;` }],
    },
    {
      id: "w5-17",
      title: "BOSS: The yearly scorecard",
      difficulty: 4,
      prompt: `<p>The CEO wants one row per <b>year</b> from the <code>orders</code> table, sorted by year, with:</p>
      <ol><li><b>year</b> (text, e.g. <code>2023</code>)</li><li><b>orders</b>: all orders</li><li><b>customers</b>: different customers who ordered</li>
      <li><b>delivered</b>, <b>cancelled</b>, <b>returned</b>: counts by status</li>
      <li><b>cancel_rate</b>: cancelled ÷ orders × 100, 2 decimals</li>
      <li><b>coupon_orders</b>: orders that used any coupon code</li>
      <li><b>avg_shipping</b>: average shipping_fee, 2 decimals</li></ol>`,
      ordered: true,
      hint: ["Group by the year expression.", "COUNT(coupon_code) only counts non-NULL codes."],
      solutions: [
        { sql: `SELECT strftime('%Y', order_date) AS year,\n       COUNT(*) AS orders,\n       COUNT(DISTINCT customer_id) AS customers,\n       SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) AS delivered,\n       SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled,\n       SUM(CASE WHEN status = 'returned' THEN 1 ELSE 0 END) AS returned,\n       ROUND(100.0 * SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) / COUNT(*), 2) AS cancel_rate,\n       COUNT(coupon_code) AS coupon_orders,\n       ROUND(AVG(shipping_fee), 2) AS avg_shipping\nFROM orders\nGROUP BY strftime('%Y', order_date)\nORDER BY year;` },
        { label: "FILTER + boolean tricks", sql: `SELECT SUBSTR(order_date, 1, 4) AS year,\n       COUNT(*),\n       COUNT(DISTINCT customer_id),\n       COUNT(*) FILTER (WHERE status = 'delivered'),\n       COUNT(*) FILTER (WHERE status = 'cancelled'),\n       COUNT(*) FILTER (WHERE status = 'returned'),\n       ROUND(AVG(status = 'cancelled') * 100, 2),\n       SUM(coupon_code IS NOT NULL),\n       ROUND(AVG(shipping_fee), 2)\nFROM orders\nGROUP BY year\nORDER BY year;` },
      ],
      traps: [{ sql: `SELECT strftime('%Y', order_date) AS year, COUNT(*), COUNT(customer_id), SUM(status = 'delivered'), SUM(status = 'cancelled'), SUM(status = 'returned'), ROUND(100.0 * SUM(status = 'cancelled') / COUNT(*), 2), COUNT(coupon_code), ROUND(AVG(shipping_fee), 2) FROM orders GROUP BY year ORDER BY year;` }],
    },
  ],
});
