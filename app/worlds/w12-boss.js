SQLG.world({
  id: 12,
  title: "Boss Levels: Real-World Analytics & Interview Classics",
  icon: "swords",
  tagline: "Growth, cohorts, RFM, funnels, streaks, medians, pivots and other questions real analysts get asked.",
  keywords: ["CTE chains", "LAG", "NTILE", "gaps & islands", "median", "pivot", "self-join", "cohorts", "funnels", "EXPLAIN QUERY PLAN"],
  lesson: `
<p>You now know all the building blocks. Bosses don't test new keywords. They test whether you can <b>combine</b> them calmly on a messy, realistic question.
These are the questions ShopVerse's CEO, marketing team and interviewers actually ask.</p>

<h2>1. A method for any hard question</h2>
<ol>
<li><b>Restate the grain.</b> "One row per <i>what</i>?" Per month? Per customer? Per (customer, month)? Decide this before you write anything.</li>
<li><b>Write down the definitions.</b> What counts as revenue? Which statuses? Which date: order date or delivery date? Every prompt below says this explicitly, and in real life you should ask.</li>
<li><b>Build it in steps with CTEs.</b> One CTE per idea: <i>clean rows → aggregate → compare → format</i>. Run each step on its own before you add the next.</li>
<li><b>Sanity-check the counts.</b> After every JOIN ask: did my row count blow up? Use <code>SELECT COUNT(*)</code> and compare with what you expect.</li>
<li><b>Hunt for edge cases:</b> NULLs, ties, customers with zero orders, cancelled and returned orders, division by zero, the first month having no "previous month".</li>
</ol>
<pre class="sql norun">WITH base AS (      -- 1. the rows we care about, cleaned and filtered
  ...
), per_x AS (        -- 2. aggregate to the grain we need
  ...
), compared AS (     -- 3. window functions / joins to compare rows
  ...
)
SELECT ...           -- 4. final formatting: ROUND, aliases, ORDER BY
FROM compared;</pre>

<h3>The fan-out trap (the most common real-world bug)</h3>
<p>Joining <code>orders</code> to <code>order_items</code> <b>and</b> to <code>payments</code> at the same time repeats each item once per payment, so sums are silently inflated.
<b>Aggregate each child table to the order level first</b>, then join the results.</p>
<pre class="sql">-- Wrong: items are counted twice for orders with split / failed+retried payments
SELECT COUNT(*) AS rows_after_double_join
FROM orders o
JOIN order_items oi ON oi.order_id = o.order_id
JOIN payments p     ON p.order_id  = o.order_id;</pre>
<pre class="sql">-- Right: aggregate first, join second
WITH items AS (
  SELECT order_id, SUM(quantity * unit_price * (1 - discount)) AS items_total
  FROM order_items GROUP BY order_id
), paid AS (
  SELECT order_id, SUM(amount) AS paid
  FROM payments WHERE status = 'success' GROUP BY order_id
)
SELECT o.order_id, ROUND(i.items_total, 2) AS items_total, p.paid
FROM orders o
JOIN items i ON i.order_id = o.order_id
LEFT JOIN paid p ON p.order_id = o.order_id
LIMIT 5;</pre>

<h2>2. Performance: reading query plans</h2>
<p><code>EXPLAIN QUERY PLAN</code> shows how SQLite will run a query. <code>SCAN</code> means it reads the whole table. <code>SEARCH … USING INDEX</code> means it jumps straight to the rows it needs.</p>
<pre class="sql">EXPLAIN QUERY PLAN
SELECT * FROM orders WHERE customer_id = 42;</pre>
<pre class="sql">CREATE INDEX idx_orders_customer ON orders(customer_id);
EXPLAIN QUERY PLAN
SELECT * FROM orders WHERE customer_id = 42;</pre>
<table>
<tr><th>Tip</th><th>Why</th></tr>
<tr><td>Keep filters <b>sargable</b>: <code>order_date &gt;= '2025-01-01'</code> rather than <code>strftime('%Y', order_date) = '2025'</code></td><td>A function wrapped around a column stops the index on that column from being used.</td></tr>
<tr><td>Index columns used in <code>JOIN … ON</code>, <code>WHERE</code> and <code>ORDER BY</code></td><td>Turns a SCAN into a SEARCH. Indexes cost write speed and space, so add them where reads need them.</td></tr>
<tr><td>Avoid <code>SELECT *</code> in production</td><td>It reads and ships unneeded columns, and it breaks when the table's columns change.</td></tr>
<tr><td><code>EXISTS</code> vs <code>IN</code></td><td>EXISTS stops at the first match. <code>NOT IN</code> returns <b>nothing</b> if the subquery contains a NULL, so prefer <code>NOT EXISTS</code>.</td></tr>
<tr><td>Aggregate before joining</td><td>Joining fewer rows is faster, and it avoids fan-out.</td></tr>
<tr><td>Filter early (in the first CTE)</td><td>Every later step then works on less data.</td></tr>
</table>

<h2>3. Pattern library</h2>

<h3>Growth: month over month (MoM) and year over year (YoY)</h3>
<pre class="sql norun">WITH monthly AS (SELECT month, SUM(x) AS revenue FROM ... GROUP BY month)
SELECT month, revenue,
       LAG(revenue) OVER (ORDER BY month) AS prev,
       (revenue - LAG(revenue) OVER (ORDER BY month)) * 100.0
         / LAG(revenue) OVER (ORDER BY month)            AS growth_pct
FROM monthly;</pre>
<div class="warn">Apply <code>WHERE</code> filters <b>after</b> computing LAG (in an outer query). Otherwise the first kept month loses its "previous" row.</div>

<h3>Cohorts and retention</h3>
<p>A cohort is a group of customers who started in the same period. Turn dates into a "month index" so you can subtract months:</p>
<pre class="sql">SELECT order_date,
       CAST(strftime('%Y', order_date) AS INTEGER) * 12
     + CAST(strftime('%m', order_date) AS INTEGER) AS month_index
FROM orders LIMIT 3;</pre>
<p>Then <i>months since first order</i> = month_index − first month_index. Count distinct customers per (cohort, months_since).</p>

<h3>RFM segmentation</h3>
<p><b>R</b>ecency (days since last order), <b>F</b>requency (number of orders), <b>M</b>onetary (money spent). <code>NTILE(4) OVER (ORDER BY …)</code> turns each into a score from 1 to 4.
Always add a tie-breaker (such as the id) so the buckets are deterministic.</p>

<h3>Funnels</h3>
<pre class="sql">SELECT COUNT(DISTINCT session_id) AS sessions,
       COUNT(DISTINCT CASE WHEN event_type = 'add_to_cart' THEN session_id END) AS carts,
       COUNT(DISTINCT CASE WHEN event_type = 'purchase'    THEN session_id END) AS purchases
FROM web_events;</pre>

<h3>Gaps and islands (streaks)</h3>
<p>For consecutive days, <code>date − ROW_NUMBER()</code> stays <b>constant inside a streak</b> and jumps when a day is missing. Group by that constant.</p>
<pre class="sql">WITH d AS (SELECT DISTINCT date(order_date) AS day FROM orders WHERE order_date &lt; '2023-01-15')
SELECT day,
       ROW_NUMBER() OVER (ORDER BY day)                       AS rn,
       julianday(day) - ROW_NUMBER() OVER (ORDER BY day)      AS island_key
FROM d;</pre>

<h3>Median (SQLite has no MEDIAN function)</h3>
<p>Number the rows in order, then average the middle one (odd count) or the middle two (even count):
the rows where <code>rn IN ((n + 1) / 2, (n + 2) / 2)</code> using integer division.</p>

<h3>Pivot (rows → columns)</h3>
<pre class="sql">SELECT status,
       SUM(CASE WHEN order_date LIKE '2024%' THEN 1 ELSE 0 END) AS y2024,
       SUM(CASE WHEN order_date LIKE '2025%' THEN 1 ELSE 0 END) AS y2025
FROM orders GROUP BY status;</pre>

<h3>Pairs (market basket)</h3>
<p>Self-join a table to itself on the same order, keeping <code>a.product_id &lt; b.product_id</code> so each pair is counted once (not as A-B <i>and</i> B-A, and never A-A).</p>

<h3>Nth highest per group / Top-N per group</h3>
<p><code>DENSE_RANK() OVER (PARTITION BY group ORDER BY value DESC) = N</code>. DENSE_RANK keeps ties and leaves no gaps, which is usually what "Nth highest salary" means.</p>

<h3>Pareto (80/20)</h3>
<p>Sort customers by revenue, take a running SUM, and divide by the total. Count how many customers you need before the running share reaches 80%.</p>

<div class="tip">In interviews, <b>say your definitions and edge cases out loud</b> before writing SQL. It's worth as much as the query.</div>
`,
  challenges: [
    {
      id: "w12-01",
      title: "Month-over-month growth",
      difficulty: 3,
      prompt: `<p>The CEO wants the monthly revenue trend with growth.
<b>Revenue</b> = <code>SUM(quantity * unit_price * (1 - discount))</code> from <code>order_items</code> of orders whose status is <code>'delivered'</code> or <code>'shipped'</code>, grouped by the month of <code>order_date</code>.</p>
<p>Return one row per month (all 36 months) with: <b>month</b> (<code>'YYYY-MM'</code>), <b>revenue</b>, <b>prev_revenue</b> (previous month's revenue, NULL for the first month) and <b>growth_pct</b> = (revenue − prev) × 100 / prev.
Round all three numbers with <code>ROUND(x, 2)</code>, computing growth from the <i>unrounded</i> values. Sort by month.</p>`,
      hint: [
        "First build a CTE with one row per month: <code>strftime('%Y-%m', order_date)</code> and the revenue SUM.",
        "<code>LAG(revenue) OVER (ORDER BY month)</code> gives the previous month's revenue.",
        "Growth: <code>(revenue - prev) * 100.0 / prev</code>. It's NULL automatically for the first month.",
      ],
      ordered: true,
      solutions: [
        {
          label: "CTE + LAG",
          sql: `WITH monthly AS (
  SELECT strftime('%Y-%m', o.order_date) AS month,
         SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS revenue
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.order_id
  WHERE o.status IN ('delivered', 'shipped')
  GROUP BY month
), with_prev AS (
  SELECT month, revenue, LAG(revenue) OVER (ORDER BY month) AS prev
  FROM monthly
)
SELECT month,
       ROUND(revenue, 2) AS revenue,
       ROUND(prev, 2)    AS prev_revenue,
       ROUND((revenue - prev) * 100.0 / prev, 2) AS growth_pct
FROM with_prev
ORDER BY month;`,
          note: "Two CTEs keep LAG in one place instead of repeating it three times.",
        },
        {
          label: "self-join on the previous month",
          sql: `WITH monthly AS (
  SELECT strftime('%Y-%m', o.order_date) AS month,
         SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS revenue
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.order_id
  WHERE o.status IN ('delivered', 'shipped')
  GROUP BY month
)
SELECT m.month,
       ROUND(m.revenue, 2) AS revenue,
       ROUND(p.revenue, 2) AS prev_revenue,
       ROUND((m.revenue - p.revenue) * 100.0 / p.revenue, 2) AS growth_pct
FROM monthly m
LEFT JOIN monthly p
       ON p.month = strftime('%Y-%m', date(m.month || '-01', '-1 month'))
ORDER BY m.month;`,
          note: "This is how it was done before window functions. It is also more robust if a month has <i>no</i> sales: LAG would compare with the last month that had data, while the self-join compares with the true calendar month.",
        },
      ],
      explain: "November and December spike every year (seasonality), so January almost always shows negative MoM growth. That's why analysts also look at YoY, which is the next boss.",
    },
    {
      id: "w12-02",
      title: "Year over year, side by side",
      difficulty: 3,
      prompt: `<p>Compare 2024 with 2025 month by month, using the same revenue definition as before (delivered + shipped orders).</p>
<p>Columns: <b>month_num</b> (<code>'01'</code>…<code>'12'</code>), <b>rev_2024</b>, <b>rev_2025</b>, <b>yoy_pct</b> = (rev_2025 − rev_2024) × 100 / rev_2024. Round all money and percentages with <code>ROUND(x, 2)</code> (compute the percentage from unrounded values). Sort by month_num.</p>`,
      hint: [
        "This is a pivot: one row per month number, one column per year.",
        "<code>SUM(CASE WHEN strftime('%Y', order_date) = '2024' THEN line_revenue END)</code>",
        "Compute the two yearly sums in a CTE, then do the percentage in the outer query.",
      ],
      ordered: true,
      solutions: [
        {
          label: "conditional aggregation (CASE)",
          sql: `WITH lines AS (
  SELECT strftime('%Y', o.order_date) AS yr,
         strftime('%m', o.order_date) AS month_num,
         oi.quantity * oi.unit_price * (1 - oi.discount) AS rev
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.order_id
  WHERE o.status IN ('delivered', 'shipped')
), pivot AS (
  SELECT month_num,
         SUM(CASE WHEN yr = '2024' THEN rev END) AS r24,
         SUM(CASE WHEN yr = '2025' THEN rev END) AS r25
  FROM lines
  GROUP BY month_num
)
SELECT month_num,
       ROUND(r24, 2) AS rev_2024,
       ROUND(r25, 2) AS rev_2025,
       ROUND((r25 - r24) * 100.0 / r24, 2) AS yoy_pct
FROM pivot
ORDER BY month_num;`,
        },
        {
          label: "FILTER clause",
          sql: `WITH lines AS (
  SELECT strftime('%Y', o.order_date) AS yr,
         strftime('%m', o.order_date) AS month_num,
         oi.quantity * oi.unit_price * (1 - oi.discount) AS rev
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.order_id
  WHERE o.status IN ('delivered', 'shipped')
), pivot AS (
  SELECT month_num,
         SUM(rev) FILTER (WHERE yr = '2024') AS r24,
         SUM(rev) FILTER (WHERE yr = '2025') AS r25
  FROM lines
  GROUP BY month_num
)
SELECT month_num, ROUND(r24, 2), ROUND(r25, 2), ROUND((r25 - r24) * 100.0 / r24, 2)
FROM pivot
ORDER BY month_num;`,
          note: "<code>FILTER (WHERE …)</code> is standard SQL (SQLite, PostgreSQL). MySQL and SQL Server need the CASE version.",
        },
        {
          label: "monthly table joined to itself",
          sql: `WITH monthly AS (
  SELECT strftime('%Y', o.order_date) AS yr,
         strftime('%m', o.order_date) AS month_num,
         SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS rev
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.order_id
  WHERE o.status IN ('delivered', 'shipped')
  GROUP BY yr, month_num
)
SELECT a.month_num, ROUND(a.rev, 2), ROUND(b.rev, 2), ROUND((b.rev - a.rev) * 100.0 / a.rev, 2)
FROM monthly a
JOIN monthly b ON b.month_num = a.month_num AND b.yr = '2025'
WHERE a.yr = '2024'
ORDER BY a.month_num;`,
          note: "It works, but an inner join would silently drop a month missing in either year. Conditional aggregation can't lose months.",
        },
      ],
    },
    {
      id: "w12-03",
      title: "Cohort retention",
      difficulty: 4,
      prompt: `<p>Marketing asks: <i>"Do customers come back after their first purchase?"</i></p>
<p>Use only orders with status <b>not</b> <code>'cancelled'</code>. A customer's <b>cohort</b> is the month of their first such order.
For every cohort that started in <b>2024</b>, return:
<b>cohort_month</b> (<code>'YYYY-MM'</code>), <b>cohort_size</b> (customers in the cohort),
<b>m1</b>, <b>m2</b>, <b>m3</b> = how many of those customers placed an order exactly 1, 2 and 3 calendar months after their cohort month. Sort by cohort_month.</p>`,
      hint: [
        "Convert each order date to a month index: <code>year * 12 + month</code>. Months-since = index − first index.",
        "CTE 1: (customer_id, month_index) for non-cancelled orders. CTE 2: each customer's MIN(month_index).",
        "Join them, keep DISTINCT (customer, months_since), then <code>SUM(months_since = 1)</code> etc. per cohort.",
      ],
      ordered: true,
      solutions: [
        {
          label: "month index arithmetic",
          sql: `WITH o AS (
  SELECT customer_id,
         CAST(strftime('%Y', order_date) AS INTEGER) * 12
       + CAST(strftime('%m', order_date) AS INTEGER) AS mi
  FROM orders
  WHERE status <> 'cancelled'
), firsts AS (
  SELECT customer_id, MIN(mi) AS cohort_mi
  FROM o GROUP BY customer_id
), activity AS (
  SELECT DISTINCT o.customer_id, f.cohort_mi, o.mi - f.cohort_mi AS k
  FROM o JOIN firsts f ON f.customer_id = o.customer_id
)
SELECT printf('%d-%02d', (cohort_mi - 1) / 12, (cohort_mi - 1) % 12 + 1) AS cohort_month,
       SUM(k = 0) AS cohort_size,
       SUM(k = 1) AS m1,
       SUM(k = 2) AS m2,
       SUM(k = 3) AS m3
FROM activity
WHERE cohort_mi BETWEEN 2024 * 12 + 1 AND 2024 * 12 + 12
GROUP BY cohort_mi
ORDER BY cohort_month;`,
          note: "<code>SUM(k = 1)</code> works because a comparison is 1 or 0 in SQLite. Elsewhere write <code>SUM(CASE WHEN k = 1 THEN 1 ELSE 0 END)</code>.",
        },
        {
          label: "date modifiers + EXISTS",
          sql: `WITH firsts AS (
  SELECT customer_id, strftime('%Y-%m', MIN(order_date)) AS cohort_month
  FROM orders
  WHERE status <> 'cancelled'
  GROUP BY customer_id
), months AS (
  SELECT DISTINCT customer_id, strftime('%Y-%m', order_date) AS ym
  FROM orders
  WHERE status <> 'cancelled'
)
SELECT f.cohort_month,
       COUNT(*) AS cohort_size,
       SUM(EXISTS (SELECT 1 FROM months m WHERE m.customer_id = f.customer_id
                   AND m.ym = strftime('%Y-%m', date(f.cohort_month || '-01', '+1 month')))) AS m1,
       SUM(EXISTS (SELECT 1 FROM months m WHERE m.customer_id = f.customer_id
                   AND m.ym = strftime('%Y-%m', date(f.cohort_month || '-01', '+2 months')))) AS m2,
       SUM(EXISTS (SELECT 1 FROM months m WHERE m.customer_id = f.customer_id
                   AND m.ym = strftime('%Y-%m', date(f.cohort_month || '-01', '+3 months')))) AS m3
FROM firsts f
WHERE f.cohort_month LIKE '2024-%'
GROUP BY f.cohort_month
ORDER BY f.cohort_month;`,
          note: "Easier to read, but it runs one correlated subquery per customer per column. The first version scans the data once, which matters on big tables.",
        },
      ],
      explain: "Divide m1, m2 and m3 by cohort_size to get retention rates. Cohorts are small here because most customers made their first purchase in 2023, so later cohorts mostly contain late sign-ups.",
    },
    {
      id: "w12-04",
      title: "RFM champions",
      difficulty: 4,
      prompt: `<p>Score every customer who has at least one <b>delivered</b> order (use only delivered orders for everything):</p>
<ul>
<li><b>recency_days</b> = <code>julianday('2025-12-31') - julianday(MAX(date(order_date)))</code>, cast to INTEGER</li>
<li><b>frequency</b> = number of delivered orders</li>
<li><b>monetary</b> = their line revenue <code>SUM(quantity * unit_price * (1 - discount))</code></li>
</ul>
<p>Then score each with <code>NTILE(4)</code> where 4 is best:
<code>r_score</code> ordered by recency_days <b>descending</b> (recent customers get 4), <code>f_score</code> by frequency ascending, <code>m_score</code> by monetary ascending.
Break ties with <code>customer_id</code> ascending inside every NTILE.</p>
<p>Return only the <b>champions</b> (all three scores = 4): <b>customer_id, recency_days, frequency, monetary</b> (ROUND 2).</p>`,
      hint: [
        "CTE 1: one row per customer with recency_days, frequency and monetary. Watch the fan-out: count DISTINCT order_id when you join items.",
        "CTE 2: add three NTILE(4) OVER (ORDER BY …, customer_id) columns.",
        "Filter <code>WHERE r = 4 AND f = 4 AND m = 4</code> in the outer query. You can't filter on window results in the same SELECT.",
      ],
      solutions: [
        {
          label: "CTE chain",
          sql: `WITH base AS (
  SELECT o.customer_id,
         CAST(julianday('2025-12-31') - julianday(MAX(date(o.order_date))) AS INTEGER) AS recency_days,
         COUNT(DISTINCT o.order_id) AS frequency,
         SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS monetary
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.order_id
  WHERE o.status = 'delivered'
  GROUP BY o.customer_id
), scored AS (
  SELECT *,
         NTILE(4) OVER (ORDER BY recency_days DESC, customer_id) AS r,
         NTILE(4) OVER (ORDER BY frequency, customer_id)         AS f,
         NTILE(4) OVER (ORDER BY monetary, customer_id)          AS m
  FROM base
)
SELECT customer_id, recency_days, frequency, ROUND(monetary, 2) AS monetary
FROM scored
WHERE r = 4 AND f = 4 AND m = 4;`,
        },
        {
          label: "aggregate orders first, then items",
          sql: `WITH order_rev AS (
  SELECT o.order_id, o.customer_id, date(o.order_date) AS d,
         SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS rev
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.order_id
  WHERE o.status = 'delivered'
  GROUP BY o.order_id
), base AS (
  SELECT customer_id,
         CAST(julianday('2025-12-31') - julianday(MAX(d)) AS INTEGER) AS recency_days,
         COUNT(*) AS frequency,
         SUM(rev) AS monetary
  FROM order_rev
  GROUP BY customer_id
)
SELECT customer_id, recency_days, frequency, ROUND(monetary, 2)
FROM (
  SELECT *,
         NTILE(4) OVER (ORDER BY recency_days DESC, customer_id) AS r,
         NTILE(4) OVER (ORDER BY frequency, customer_id)         AS f,
         NTILE(4) OVER (ORDER BY monetary, customer_id)          AS m
  FROM base
) AS s
WHERE r = 4 AND f = 4 AND m = 4;`,
          note: "Going to the order grain first makes <code>COUNT(*)</code> safe, because there is no fan-out to guard against with DISTINCT.",
        },
      ],
      explain: "Champions bought recently, buy often and spend a lot. Typical actions: VIP perks and early access. Other classic segments: 'at risk' (low R, high F/M) and 'new' (high R, low F).",
    },
    {
      id: "w12-05",
      title: "Funnel by device",
      difficulty: 3,
      prompt: `<p>Using <code>web_events</code>, count for each <b>device</b>: <b>sessions</b> (distinct session_id), <b>cart_sessions</b> (sessions with an <code>add_to_cart</code>),
<b>checkout_sessions</b>, <b>purchase_sessions</b>, and <b>conversion_pct</b> = purchase_sessions × 100 / sessions (ROUND 2). Sort by device.</p>`,
      hint: [
        "<code>COUNT(DISTINCT CASE WHEN event_type = 'add_to_cart' THEN session_id END)</code> counts sessions that reached a step.",
        "Remember <code>* 100.0</code> to avoid integer division.",
      ],
      ordered: true,
      solutions: [
        {
          label: "COUNT DISTINCT + CASE",
          sql: `SELECT device,
       COUNT(DISTINCT session_id) AS sessions,
       COUNT(DISTINCT CASE WHEN event_type = 'add_to_cart' THEN session_id END) AS cart_sessions,
       COUNT(DISTINCT CASE WHEN event_type = 'checkout'    THEN session_id END) AS checkout_sessions,
       COUNT(DISTINCT CASE WHEN event_type = 'purchase'    THEN session_id END) AS purchase_sessions,
       ROUND(COUNT(DISTINCT CASE WHEN event_type = 'purchase' THEN session_id END) * 100.0
             / COUNT(DISTINCT session_id), 2) AS conversion_pct
FROM web_events
GROUP BY device
ORDER BY device;`,
        },
        {
          label: "one row per session first",
          sql: `WITH s AS (
  SELECT session_id, device,
         MAX(event_type = 'add_to_cart') AS carted,
         MAX(event_type = 'checkout')    AS checked_out,
         MAX(event_type = 'purchase')    AS purchased
  FROM web_events
  GROUP BY session_id, device
)
SELECT device, COUNT(*), SUM(carted), SUM(checked_out), SUM(purchased),
       ROUND(AVG(purchased) * 100, 2)
FROM s
GROUP BY device
ORDER BY device;`,
          note: "Session flags are reusable: from here it's easy to compute step-to-step rates, or ask 'which sessions checked out but didn't buy?'.",
        },
        {
          label: "FILTER",
          sql: `SELECT device,
       COUNT(DISTINCT session_id),
       COUNT(DISTINCT session_id) FILTER (WHERE event_type = 'add_to_cart'),
       COUNT(DISTINCT session_id) FILTER (WHERE event_type = 'checkout'),
       COUNT(DISTINCT session_id) FILTER (WHERE event_type = 'purchase'),
       ROUND(COUNT(DISTINCT session_id) FILTER (WHERE event_type = 'purchase') * 100.0 / COUNT(DISTINCT session_id), 2)
FROM web_events
GROUP BY device
ORDER BY device;`,
        },
      ],
      explain: "Desktop converts noticeably better than mobile. A classic insight: the mobile checkout probably has friction worth investigating.",
    },
    {
      id: "w12-06",
      title: "Longest order streaks",
      difficulty: 4,
      prompt: `<p>Operations wants to know how many days in a row ShopVerse received orders. Consider every calendar day (<code>date(order_date)</code>) with at least one order of <b>any</b> status.
A streak is a run of consecutive such days.</p>
<p>Return the <b>5 longest streaks</b>: <b>streak_start</b>, <b>streak_end</b>, <b>days</b>. Sort by days descending, then streak_start ascending.</p>`,
      hint: [
        "Start from <code>SELECT DISTINCT date(order_date) AS day</code>.",
        "<code>julianday(day) - ROW_NUMBER() OVER (ORDER BY day)</code> is constant within a streak. That's your group key.",
        "GROUP BY that key, take MIN(day), MAX(day) and COUNT(*), then ORDER BY and LIMIT 5.",
      ],
      ordered: true,
      solutions: [
        {
          label: "ROW_NUMBER island key",
          sql: `WITH days AS (
  SELECT DISTINCT date(order_date) AS day FROM orders
), keyed AS (
  SELECT day, julianday(day) - ROW_NUMBER() OVER (ORDER BY day) AS grp
  FROM days
)
SELECT MIN(day) AS streak_start, MAX(day) AS streak_end, COUNT(*) AS days
FROM keyed
GROUP BY grp
ORDER BY days DESC, streak_start
LIMIT 5;`,
        },
        {
          label: "LAG flags + running SUM",
          sql: `WITH days AS (
  SELECT DISTINCT date(order_date) AS day FROM orders
), flagged AS (
  SELECT day,
         CASE WHEN julianday(day) - julianday(LAG(day) OVER (ORDER BY day)) = 1 THEN 0 ELSE 1 END AS new_streak
  FROM days
), numbered AS (
  SELECT day, SUM(new_streak) OVER (ORDER BY day) AS streak_id
  FROM flagged
)
SELECT MIN(day), MAX(day), COUNT(*) AS days
FROM numbered
GROUP BY streak_id
ORDER BY days DESC, MIN(day)
LIMIT 5;`,
          note: "Flag each row that starts a new streak, then a running SUM of the flags numbers the streaks. This version generalises to rules like 'a gap of more than 30 minutes starts a new session' (sessionization).",
        },
      ],
    },
    {
      id: "w12-07",
      title: "Longest gap between orders",
      difficulty: 3,
      prompt: `<p>For customers with at least <b>8</b> non-cancelled orders, find the longest gap in days between two consecutive non-cancelled orders
(use <code>julianday(date(order_date))</code> differences, so whole days).</p>
<p>Return the top 10: <b>customer_id</b>, <b>orders</b>, <b>longest_gap_days</b> (as INTEGER). Sort by longest_gap_days descending, then customer_id ascending.</p>`,
      hint: [
        "<code>LAG(order_date) OVER (PARTITION BY customer_id ORDER BY order_date, order_id)</code> gives the previous order.",
        "Then GROUP BY customer: <code>COUNT(*)</code>, <code>MAX(gap)</code>, <code>HAVING COUNT(*) &gt;= 8</code>.",
      ],
      ordered: true,
      solutions: [
        {
          label: "LAG",
          sql: `WITH o AS (
  SELECT customer_id, order_id,
         julianday(date(order_date))
       - julianday(date(LAG(order_date) OVER (PARTITION BY customer_id ORDER BY order_date, order_id))) AS gap
  FROM orders
  WHERE status <> 'cancelled'
)
SELECT customer_id, COUNT(*) AS orders, CAST(MAX(gap) AS INTEGER) AS longest_gap_days
FROM o
GROUP BY customer_id
HAVING COUNT(*) >= 8
ORDER BY longest_gap_days DESC, customer_id
LIMIT 10;`,
          note: "MAX ignores the NULL gap on each customer's first order.",
        },
        {
          label: "correlated 'next order' subquery",
          sql: `WITH o AS (
  SELECT customer_id, order_id, order_date FROM orders WHERE status <> 'cancelled'
), gaps AS (
  SELECT a.customer_id,
         julianday(date((SELECT MIN(b.order_date) FROM o b
                         WHERE b.customer_id = a.customer_id AND b.order_date > a.order_date)))
       - julianday(date(a.order_date)) AS gap
  FROM o a
)
SELECT customer_id, COUNT(*) AS orders, CAST(MAX(gap) AS INTEGER) AS longest_gap_days
FROM gaps
GROUP BY customer_id
HAVING COUNT(*) >= 8
ORDER BY longest_gap_days DESC, customer_id
LIMIT 10;`,
          note: "Pre-window-function style. It's O(n²) per customer, so fine here but slow on millions of rows.",
        },
      ],
    },
    {
      id: "w12-08",
      title: "The median order",
      difficulty: 4,
      prompt: `<p>Average order value is skewed by a few laptop orders. Finance wants the <b>median</b>.
Order value = <code>SUM(quantity * unit_price * (1 - discount))</code> of the order's items, for orders with status <code>'delivered'</code> (ignore shipping and coupons).</p>
<p>Return a single row: <b>median_order_value</b> (ROUND 2). For an even number of orders the median is the average of the two middle values.</p>`,
      hint: [
        "CTE 1: one row per delivered order with its value.",
        "CTE 2: <code>ROW_NUMBER() OVER (ORDER BY value)</code> and <code>COUNT(*) OVER ()</code>.",
        "Average the rows where <code>rn IN ((n + 1) / 2, (n + 2) / 2)</code>. Integer division makes this pick 1 row for odd n and 2 for even n.",
      ],
      solutions: [
        {
          label: "ROW_NUMBER + COUNT OVER",
          sql: `WITH v AS (
  SELECT o.order_id, SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS value
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.order_id
  WHERE o.status = 'delivered'
  GROUP BY o.order_id
), r AS (
  SELECT value,
         ROW_NUMBER() OVER (ORDER BY value, order_id) AS rn,
         COUNT(*) OVER () AS n
  FROM v
)
SELECT ROUND(AVG(value), 2) AS median_order_value
FROM r
WHERE rn IN ((n + 1) / 2, (n + 2) / 2);`,
        },
        {
          label: "LIMIT / OFFSET",
          sql: `WITH v AS (
  SELECT o.order_id, SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS value
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.order_id
  WHERE o.status = 'delivered'
  GROUP BY o.order_id
)
SELECT ROUND(AVG(value), 2)
FROM (
  SELECT value FROM v
  ORDER BY value
  LIMIT 2 - (SELECT COUNT(*) FROM v) % 2
  OFFSET ((SELECT COUNT(*) FROM v) - 1) / 2
) AS middle;`,
          note: "SQLite allows expressions in LIMIT and OFFSET: take 1 row (odd count) or 2 rows (even count) from the middle.",
        },
        {
          label: "comparison counting (no window functions)",
          sql: `WITH v AS (
  SELECT o.order_id, SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS value
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.order_id
  WHERE o.status = 'delivered'
  GROUP BY o.order_id
)
SELECT ROUND(AVG(value), 2)
FROM (
  SELECT a.value
  FROM v a
  WHERE (SELECT COUNT(*) FROM v b WHERE b.value < a.value) * 2 < (SELECT COUNT(*) FROM v) + 1
    AND (SELECT COUNT(*) FROM v b WHERE b.value > a.value) * 2 < (SELECT COUNT(*) FROM v) + 1
  GROUP BY a.value
) AS mid;`,
          note: "A value is a median if at most half of the rows are below it and at most half are above it. Grouping by value collapses duplicate middle values. It's a fun puzzle, but quadratic, so use it only on small data.",
        },
      ],
      explain: "PostgreSQL has <code>PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY value)</code> and SQL Server and Oracle have similar functions. Interviewers still love asking for the window-function version.",
    },
    {
      id: "w12-09",
      title: "Category × year pivot",
      difficulty: 4,
      prompt: `<p>Categories form a tree (up to 3 levels deep, e.g. Chargers &amp; Cables → Accessories → Electronics). Roll every product up to its <b>top-level</b> category (the one with <code>parent_category_id IS NULL</code>).</p>
<p>For each top-level category that has sales, return <b>top_category, rev_2023, rev_2024, rev_2025</b>, where revenue = line revenue of <code>'delivered'</code> and <code>'shipped'</code> orders by order year (ROUND 2). Sort by top_category.</p>`,
      hint: [
        "A recursive CTE: start with the roots (parent IS NULL) carrying their own name as root_name, then join children: <code>c.parent_category_id = tree.category_id</code>.",
        "Join products → tree to get each product's root_name, then pivot with <code>SUM(CASE WHEN year = '2023' THEN rev END)</code>.",
      ],
      ordered: true,
      solutions: [
        {
          label: "recursive CTE",
          sql: `WITH RECURSIVE tree AS (
  SELECT category_id, name AS root_name
  FROM categories
  WHERE parent_category_id IS NULL
  UNION ALL
  SELECT c.category_id, t.root_name
  FROM categories c
  JOIN tree t ON c.parent_category_id = t.category_id
), lines AS (
  SELECT t.root_name,
         strftime('%Y', o.order_date) AS yr,
         oi.quantity * oi.unit_price * (1 - oi.discount) AS rev
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.order_id
  JOIN products p     ON p.product_id = oi.product_id
  JOIN tree t         ON t.category_id = p.category_id
  WHERE o.status IN ('delivered', 'shipped')
)
SELECT root_name AS top_category,
       ROUND(SUM(CASE WHEN yr = '2023' THEN rev END), 2) AS rev_2023,
       ROUND(SUM(CASE WHEN yr = '2024' THEN rev END), 2) AS rev_2024,
       ROUND(SUM(CASE WHEN yr = '2025' THEN rev END), 2) AS rev_2025
FROM lines
GROUP BY root_name
ORDER BY top_category;`,
          note: "Works for any depth.",
        },
        {
          label: "fixed-depth LEFT JOINs + COALESCE",
          sql: `WITH roots AS (
  SELECT c.category_id, COALESCE(g.name, p.name, c.name) AS root_name
  FROM categories c
  LEFT JOIN categories p ON p.category_id = c.parent_category_id
  LEFT JOIN categories g ON g.category_id = p.parent_category_id
)
SELECT r.root_name,
       ROUND(SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) FILTER (WHERE o.order_date LIKE '2023%'), 2),
       ROUND(SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) FILTER (WHERE o.order_date LIKE '2024%'), 2),
       ROUND(SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) FILTER (WHERE o.order_date LIKE '2025%'), 2)
FROM orders o
JOIN order_items oi ON oi.order_id = o.order_id
JOIN products pr    ON pr.product_id = oi.product_id
JOIN roots r        ON r.category_id = pr.category_id
WHERE o.status IN ('delivered', 'shipped')
GROUP BY r.root_name
ORDER BY r.root_name;`,
          note: "Simpler, but it silently breaks when someone adds a 4th level. COALESCE picks the highest ancestor that exists.",
        },
      ],
    },
    {
      id: "w12-10",
      title: "Frequently bought together",
      difficulty: 3,
      prompt: `<p>Find product pairs that appear in the <b>same order</b> (orders with any status except <code>'cancelled'</code>).</p>
<p>Return the top 10 pairs: <b>product_a, product_b</b> (product <i>names</i>, where product_a has the smaller product_id) and <b>orders_together</b> (number of orders containing both).
Sort by orders_together descending, then product_a's id, then product_b's id.</p>`,
      hint: [
        "Self-join order_items: <code>a.order_id = b.order_id AND a.product_id &lt; b.product_id</code>.",
        "Group by both product ids, count orders, then join products twice to get the names.",
      ],
      ordered: true,
      solutions: [
        {
          label: "self-join",
          sql: `SELECT pa.name AS product_a, pb.name AS product_b, COUNT(*) AS orders_together
FROM order_items a
JOIN order_items b ON b.order_id = a.order_id AND a.product_id < b.product_id
JOIN orders o      ON o.order_id = a.order_id
JOIN products pa   ON pa.product_id = a.product_id
JOIN products pb   ON pb.product_id = b.product_id
WHERE o.status <> 'cancelled'
GROUP BY a.product_id, b.product_id
ORDER BY orders_together DESC, a.product_id, b.product_id
LIMIT 10;`,
          note: "COUNT(*) is safe because a product appears at most once per order. If it could appear twice, use <code>COUNT(DISTINCT a.order_id)</code>.",
        },
        {
          label: "pairs first, names last",
          sql: `WITH basket AS (
  SELECT DISTINCT oi.order_id, oi.product_id
  FROM order_items oi
  JOIN orders o ON o.order_id = oi.order_id
  WHERE o.status <> 'cancelled'
), pairs AS (
  SELECT a.product_id AS pa, b.product_id AS pb, COUNT(*) AS n
  FROM basket a
  JOIN basket b ON a.order_id = b.order_id AND a.product_id < b.product_id
  GROUP BY a.product_id, b.product_id
)
SELECT x.name, y.name, n
FROM pairs
JOIN products x ON x.product_id = pa
JOIN products y ON y.product_id = pb
ORDER BY n DESC, pa, pb
LIMIT 10;`,
          note: "Cleaning the basket first (DISTINCT) makes the count correct even with duplicate lines, and joining names after aggregating means less work.",
        },
      ],
      explain: "To find out whether a pair is <i>surprisingly</i> common, analysts compute <b>lift</b> = P(A and B) / (P(A) × P(B)). Popular items like the Nova X1 and USB-C cable show up together often just because both sell a lot.",
    },
    {
      id: "w12-11",
      title: "Duplicate accounts",
      difficulty: 3,
      prompt: `<p>Some people signed up twice with the same email in different capitalisation or with stray spaces.
Normalise emails with <code>LOWER(TRIM(email))</code> and find every normalised email used by more than one customer.</p>
<p>Columns: <b>clean_email, accounts</b> (how many customers), <b>first_id</b> (lowest customer_id), <b>last_id</b> (highest).</p>`,
      hint: [
        "GROUP BY the expression <code>LOWER(TRIM(email))</code>.",
        "HAVING COUNT(*) &gt; 1.",
      ],
      solutions: [
        {
          label: "GROUP BY + HAVING",
          sql: `SELECT LOWER(TRIM(email)) AS clean_email,
       COUNT(*)          AS accounts,
       MIN(customer_id)  AS first_id,
       MAX(customer_id)  AS last_id
FROM customers
GROUP BY LOWER(TRIM(email))
HAVING COUNT(*) > 1;`,
        },
        {
          label: "window COUNT",
          sql: `SELECT DISTINCT clean_email, cnt, first_id, last_id
FROM (
  SELECT LOWER(TRIM(email)) AS clean_email,
         COUNT(*)         OVER w AS cnt,
         MIN(customer_id) OVER w AS first_id,
         MAX(customer_id) OVER w AS last_id
  FROM customers
  WINDOW w AS (PARTITION BY LOWER(TRIM(email)))
) AS t
WHERE cnt > 1;`,
          note: "The window version keeps every row, which is handy when you then want to show or delete the duplicates (for example keep <code>customer_id = first_id</code>).",
        },
        {
          label: "self-join",
          sql: `SELECT LOWER(TRIM(a.email)), COUNT(*) + 1, a.customer_id, MAX(b.customer_id)
FROM customers a
JOIN customers b
  ON LOWER(TRIM(a.email)) = LOWER(TRIM(b.email)) AND b.customer_id > a.customer_id
WHERE NOT EXISTS (SELECT 1 FROM customers c
                  WHERE LOWER(TRIM(c.email)) = LOWER(TRIM(a.email)) AND c.customer_id < a.customer_id)
GROUP BY a.customer_id;`,
          note: "It works, but it's clumsy: 'a' is restricted to the first account in each group, and every later account is joined to it. Prefer GROUP BY.",
        },
      ],
      traps: [{ sql: `SELECT email, COUNT(*), MIN(customer_id), MAX(customer_id) FROM customers GROUP BY email HAVING COUNT(*) > 1;` }],
    },
    {
      id: "w12-12",
      title: "Second-highest salary per department",
      difficulty: 3,
      prompt: `<p>The interview classic. For every department, list the employee(s) with the <b>second-highest distinct salary</b>.
If two people share that salary, show both. If a department has only one distinct salary, it doesn't appear.</p>
<p>Columns: <b>department, first_name, last_name, salary</b>.</p>`,
      hint: [
        "<code>DENSE_RANK() OVER (PARTITION BY department ORDER BY salary DESC)</code>: ties share a rank and there are no gaps.",
        "Keep rank = 2 in an outer query.",
      ],
      solutions: [
        {
          label: "DENSE_RANK",
          sql: `SELECT department, first_name, last_name, salary
FROM (
  SELECT department, first_name, last_name, salary,
         DENSE_RANK() OVER (PARTITION BY department ORDER BY salary DESC) AS rnk
  FROM employees
) AS ranked
WHERE rnk = 2;`,
        },
        {
          label: "correlated COUNT DISTINCT",
          sql: `SELECT e.department, e.first_name, e.last_name, e.salary
FROM employees e
WHERE (SELECT COUNT(DISTINCT e2.salary)
       FROM employees e2
       WHERE e2.department = e.department AND e2.salary > e.salary) = 1;`,
          note: "'Exactly one distinct salary above me' means 'I'm second'. Change 1 to N−1 for the Nth highest.",
        },
        {
          label: "max below the max",
          sql: `SELECT e.department, e.first_name, e.last_name, e.salary
FROM employees e
WHERE e.salary = (SELECT MAX(salary) FROM employees x
                  WHERE x.department = e.department
                    AND x.salary < (SELECT MAX(salary) FROM employees y WHERE y.department = e.department));`,
          note: "The classic 'second highest' trick. It only works for N = 2.",
        },
      ],
      traps: [{ sql: `SELECT department, first_name, last_name, salary FROM (SELECT *, ROW_NUMBER() OVER (PARTITION BY department ORDER BY salary DESC, employee_id) rn FROM employees) WHERE rn = 2;` }],
      explain: "ROW_NUMBER would be wrong here: in Engineering two managers both earn 140,000, which is the second-highest salary, so both must be shown.",
    },
    {
      id: "w12-13",
      title: "The 80/20 rule",
      difficulty: 4,
      prompt: `<p>Is the Pareto principle true at ShopVerse? Take every customer with delivered revenue (line revenue of <code>'delivered'</code> orders).
Sort them by revenue descending (ties: customer_id ascending) and find the <b>smallest number of top customers whose combined revenue reaches at least 80%</b> of the total.</p>
<p>Return one row: <b>total_customers</b>, <b>customers_for_80pct</b>, <b>pct_of_customers</b> = customers_for_80pct × 100 / total_customers (ROUND 2).</p>`,
      hint: [
        "CTE 1: revenue per customer. CTE 2: a running total <code>SUM(rev) OVER (ORDER BY rev DESC, customer_id)</code> and the grand total <code>SUM(rev) OVER ()</code>.",
        "A customer is needed if the running total <i>before</i> them is still under 80%: <code>running - rev &lt; 0.8 * total</code>.",
      ],
      solutions: [
        {
          label: "running SUM window",
          sql: `WITH rev AS (
  SELECT o.customer_id, SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS rev
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.order_id
  WHERE o.status = 'delivered'
  GROUP BY o.customer_id
), running AS (
  SELECT customer_id, rev,
         SUM(rev) OVER (ORDER BY rev DESC, customer_id) AS cum,
         SUM(rev) OVER () AS total
  FROM rev
)
SELECT COUNT(*) AS total_customers,
       SUM(cum - rev < 0.8 * total) AS customers_for_80pct,
       ROUND(SUM(cum - rev < 0.8 * total) * 100.0 / COUNT(*), 2) AS pct_of_customers
FROM running;`,
          note: "The default frame with ORDER BY is RANGE, which lumps rows with equal values together. Here the customer_id tie-breaker makes every ordering value unique, so it behaves like ROWS.",
        },
        {
          label: "self-join running total",
          sql: `WITH rev AS (
  SELECT o.customer_id, SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS rev
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.order_id
  WHERE o.status = 'delivered'
  GROUP BY o.customer_id
), cum AS (
  SELECT a.customer_id, a.rev, SUM(b.rev) AS cum
  FROM rev a
  JOIN rev b ON b.rev > a.rev OR (b.rev = a.rev AND b.customer_id <= a.customer_id)
  GROUP BY a.customer_id, a.rev
)
SELECT COUNT(*),
       SUM(cum - rev < 0.8 * (SELECT SUM(rev) FROM rev)),
       ROUND(SUM(cum - rev < 0.8 * (SELECT SUM(rev) FROM rev)) * 100.0 / COUNT(*), 2)
FROM cum;`,
          note: "Each customer is joined with everyone ranked at or above them. Quadratic, but it works in databases without window functions.",
        },
      ],
      explain: "If pct_of_customers is well above 20%, revenue is spread fairly evenly. If it's far below, the business depends on a few whales.",
    },
    {
      id: "w12-14",
      title: "Coupon fraud check",
      difficulty: 4,
      prompt: `<p>Audit every order that has a <code>coupon_code</code>. Flag it with a <b>problem</b>, checking the rules in this priority order:</p>
<ol>
<li><code>'unknown code'</code>: the code doesn't exist in <code>coupons</code></li>
<li><code>'outside validity'</code>: <code>date(order_date)</code> is not between valid_from and valid_to</li>
<li><code>'below minimum'</code>: the order's item subtotal (line revenue, before the coupon) is less than <code>min_order_value</code></li>
</ol>
<p>Return only flagged orders: <b>order_id, coupon_code, problem</b>.</p>`,
      hint: [
        "LEFT JOIN coupons, so unknown codes give NULL coupon columns.",
        "Compute the subtotal per order in a CTE (aggregate before joining!).",
        "A CASE takes the first true branch, which gives you the priority for free. Then keep rows where problem IS NOT NULL.",
      ],
      solutions: [
        {
          label: "LEFT JOIN + CASE",
          sql: `WITH subtotal AS (
  SELECT order_id, SUM(quantity * unit_price * (1 - discount)) AS items_total
  FROM order_items
  GROUP BY order_id
), audit AS (
  SELECT o.order_id, o.coupon_code,
         CASE
           WHEN c.coupon_code IS NULL THEN 'unknown code'
           WHEN date(o.order_date) NOT BETWEEN c.valid_from AND c.valid_to THEN 'outside validity'
           WHEN s.items_total < c.min_order_value THEN 'below minimum'
         END AS problem
  FROM orders o
  JOIN subtotal s     ON s.order_id = o.order_id
  LEFT JOIN coupons c ON c.coupon_code = o.coupon_code
  WHERE o.coupon_code IS NOT NULL
)
SELECT order_id, coupon_code, problem
FROM audit
WHERE problem IS NOT NULL;`,
        },
        {
          label: "UNION ALL of three checks",
          sql: `WITH subtotal AS (
  SELECT order_id, SUM(quantity * unit_price * (1 - discount)) AS items_total
  FROM order_items
  GROUP BY order_id
)
SELECT o.order_id, o.coupon_code, 'unknown code'
FROM orders o
WHERE o.coupon_code IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM coupons c WHERE c.coupon_code = o.coupon_code)
UNION ALL
SELECT o.order_id, o.coupon_code, 'outside validity'
FROM orders o
JOIN coupons c ON c.coupon_code = o.coupon_code
WHERE date(o.order_date) NOT BETWEEN c.valid_from AND c.valid_to
UNION ALL
SELECT o.order_id, o.coupon_code, 'below minimum'
FROM orders o
JOIN coupons c  ON c.coupon_code = o.coupon_code
JOIN subtotal s ON s.order_id = o.order_id
WHERE date(o.order_date) BETWEEN c.valid_from AND c.valid_to
  AND s.items_total < c.min_order_value;`,
          note: "Each check is easy to read on its own, but you must enforce the priority yourself (the 3rd branch repeats 'is within validity'), or an order could be reported twice.",
        },
      ],
      explain: "In this data, no order used a known code outside its window (the checkout validated dates). The real leaks are the expired <code>OLDCODE50</code>, which isn't in the coupon table at all, and a few orders below the minimum. Note the <code>date()</code> call: without it, <code>'2025-12-01 18:00:00'</code> compares as greater than <code>'2025-12-01'</code>.",
    },
    {
      id: "w12-15",
      title: "Delivery SLA by country",
      difficulty: 3,
      prompt: `<p>For orders with status <code>'delivered'</code>, delivery time in days = <code>julianday(delivered_date) - julianday(order_date)</code> (fractional days).</p>
<p>Per <b>shipping_country</b> return: <b>shipping_country, delivered_orders, avg_days</b> (ROUND 2), <b>within_5_days_pct</b> = % of orders delivered in ≤ 5 days (ROUND 2).
Sort by avg_days ascending, then shipping_country.</p>`,
      hint: [
        "<code>AVG(julianday(delivered_date) - julianday(order_date))</code>",
        "A percentage of rows meeting a condition: <code>AVG(CASE WHEN cond THEN 100.0 ELSE 0 END)</code>.",
      ],
      ordered: true,
      solutions: [
        {
          label: "AVG over a CASE",
          sql: `SELECT shipping_country,
       COUNT(*) AS delivered_orders,
       ROUND(AVG(julianday(delivered_date) - julianday(order_date)), 2) AS avg_days,
       ROUND(AVG(CASE WHEN julianday(delivered_date) - julianday(order_date) <= 5 THEN 100.0 ELSE 0 END), 2) AS within_5_days_pct
FROM orders
WHERE status = 'delivered'
GROUP BY shipping_country
ORDER BY avg_days, shipping_country;`,
        },
        {
          label: "CTE + FILTER",
          sql: `WITH d AS (
  SELECT shipping_country, julianday(delivered_date) - julianday(order_date) AS days
  FROM orders
  WHERE status = 'delivered'
)
SELECT shipping_country,
       COUNT(*),
       ROUND(AVG(days), 2) AS avg_days,
       ROUND(COUNT(*) FILTER (WHERE days <= 5) * 100.0 / COUNT(*), 2)
FROM d
GROUP BY shipping_country
ORDER BY avg_days, shipping_country;`,
          note: "Computing <code>days</code> once in a CTE avoids repeating the formula.",
        },
      ],
    },
    {
      id: "w12-16",
      title: "Products that come back",
      difficulty: 3,
      prompt: `<p>Quality team: which products get returned most? Consider orders with status <code>'delivered'</code> or <code>'returned'</code>.
For each product appearing in at least <b>30</b> such orders, compute <b>orders</b> (orders containing it), <b>returned_orders</b> (those with status 'returned') and
<b>return_rate_pct</b> = returned_orders × 100 / orders (ROUND 2).</p>
<p>Return the top 5: <b>product_id, name, orders, returned_orders, return_rate_pct</b>. Sort by return_rate_pct descending, then product_id.</p>`,
      hint: [
        "Join order_items → orders → products, filter the two statuses, GROUP BY product.",
        "<code>SUM(o.status = 'returned')</code> or <code>COUNT(*) FILTER (WHERE …)</code>; then <code>HAVING COUNT(*) &gt;= 30</code>.",
      ],
      ordered: true,
      solutions: [
        {
          label: "SUM(CASE)",
          sql: `SELECT p.product_id, p.name,
       COUNT(DISTINCT o.order_id) AS orders,
       COUNT(DISTINCT CASE WHEN o.status = 'returned' THEN o.order_id END) AS returned_orders,
       ROUND(COUNT(DISTINCT CASE WHEN o.status = 'returned' THEN o.order_id END) * 100.0
             / COUNT(DISTINCT o.order_id), 2) AS return_rate_pct
FROM order_items oi
JOIN orders o   ON o.order_id = oi.order_id
JOIN products p ON p.product_id = oi.product_id
WHERE o.status IN ('delivered', 'returned')
GROUP BY p.product_id, p.name
HAVING COUNT(DISTINCT o.order_id) >= 30
ORDER BY return_rate_pct DESC, p.product_id
LIMIT 5;`,
          note: "DISTINCT order_id is defensive: it stays correct even if a product appeared on two lines of the same order.",
        },
        {
          label: "FILTER in a CTE",
          sql: `WITH per_product AS (
  SELECT oi.product_id,
         COUNT(*) AS orders,
         COUNT(*) FILTER (WHERE o.status = 'returned') AS returned_orders
  FROM order_items oi
  JOIN orders o ON o.order_id = oi.order_id
  WHERE o.status IN ('delivered', 'returned')
  GROUP BY oi.product_id
)
SELECT pp.product_id, p.name, pp.orders, pp.returned_orders,
       ROUND(pp.returned_orders * 100.0 / pp.orders, 2) AS return_rate_pct
FROM per_product pp
JOIN products p ON p.product_id = pp.product_id
WHERE pp.orders >= 30
ORDER BY return_rate_pct DESC, pp.product_id
LIMIT 5;`,
        },
      ],
    },
    {
      id: "w12-17",
      title: "New vs returning buyers",
      difficulty: 4,
      prompt: `<p>For each month of <b>2025</b>, split buyers into new and returning. Use only orders whose status is not <code>'cancelled'</code>.
A buyer in a month is <b>new</b> if that month is the month of their first-ever such order, otherwise <b>returning</b>. Count each customer once per month.</p>
<p>Columns: <b>month</b> (<code>'YYYY-MM'</code>), <b>new_buyers</b>, <b>returning_buyers</b>. Sort by month.</p>`,
      hint: [
        "CTE: DISTINCT (customer_id, month) for non-cancelled orders.",
        "Each customer's first month: <code>MIN(month) OVER (PARTITION BY customer_id)</code>, or a GROUP BY CTE that you join back.",
        "Filter to 2025 <b>after</b> computing the first month. Otherwise everyone looks new in January!",
      ],
      ordered: true,
      solutions: [
        {
          label: "window MIN",
          sql: `WITH cm AS (
  SELECT DISTINCT customer_id, strftime('%Y-%m', order_date) AS month
  FROM orders
  WHERE status <> 'cancelled'
), flagged AS (
  SELECT month, customer_id,
         month = MIN(month) OVER (PARTITION BY customer_id) AS is_new
  FROM cm
)
SELECT month,
       SUM(is_new)     AS new_buyers,
       SUM(1 - is_new) AS returning_buyers
FROM flagged
WHERE month LIKE '2025-%'
GROUP BY month
ORDER BY month;`,
        },
        {
          label: "first-order CTE + join",
          sql: `WITH firsts AS (
  SELECT customer_id, strftime('%Y-%m', MIN(order_date)) AS first_month
  FROM orders
  WHERE status <> 'cancelled'
  GROUP BY customer_id
), cm AS (
  SELECT DISTINCT customer_id, strftime('%Y-%m', order_date) AS month
  FROM orders
  WHERE status <> 'cancelled' AND order_date >= '2025-01-01'
)
SELECT cm.month,
       COUNT(*) FILTER (WHERE cm.month = f.first_month)  AS new_buyers,
       COUNT(*) FILTER (WHERE cm.month <> f.first_month) AS returning_buyers
FROM cm
JOIN firsts f ON f.customer_id = cm.customer_id
GROUP BY cm.month
ORDER BY cm.month;`,
          note: "Here the 2025 filter is safe inside <code>cm</code> because each customer's first month is computed separately over <i>all</i> years. The filter is also sargable: <code>order_date &gt;= '2025-01-01'</code> can use an index.",
        },
      ],
      traps: [{ sql: `WITH cm AS (SELECT DISTINCT customer_id, strftime('%Y-%m', order_date) AS month FROM orders WHERE status <> 'cancelled' AND order_date >= '2025-01-01') SELECT month, SUM(month = MIN(month) OVER (PARTITION BY customer_id)), 0 FROM cm GROUP BY month;` }],
    },
  ],
});
