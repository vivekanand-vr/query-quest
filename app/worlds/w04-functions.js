SQLG.world({
  id: 4,
  title: "Functions: Text, Numbers, Dates, CASE & NULL",
  icon: "wrench",
  tagline: "Clean messy text, round money, do date maths, add if/else logic and handle missing values.",
  keywords: ["UPPER", "LOWER", "LENGTH", "TRIM", "SUBSTR", "REPLACE", "INSTR", "printf", "ROUND", "ABS", "CAST", "typeof",
    "date", "datetime", "strftime", "julianday", "unixepoch", "CASE", "IIF", "COALESCE", "IFNULL", "NULLIF"],
  lesson: `
<p>Real data is messy. Emails have stray spaces, dates need to be split into months, and prices need rounding. <b>Functions</b> take one or more values and return a new one, for every row.
The general shape is <code>function_name(argument1, argument2, ...)</code>. You can use them in <code>SELECT</code>, <code>WHERE</code>, <code>ORDER BY</code> and anywhere else a value is allowed, and you can nest them: <code>LOWER(TRIM(email))</code>.</p>

<h2>1. Text functions</h2>
<table>
<tr><th>Function</th><th>What it does</th><th>Example → result</th></tr>
<tr><td><code>UPPER(s)</code> / <code>LOWER(s)</code></td><td>Change case</td><td><code>UPPER('nova')</code> → <code>'NOVA'</code></td></tr>
<tr><td><code>LENGTH(s)</code></td><td>Number of characters</td><td><code>LENGTH('SQL')</code> → 3</td></tr>
<tr><td><code>TRIM(s)</code>, <code>LTRIM(s)</code>, <code>RTRIM(s)</code></td><td>Remove spaces from both ends / left / right</td><td><code>TRIM('  hi ')</code> → <code>'hi'</code></td></tr>
<tr><td><code>TRIM(s, chars)</code></td><td>Remove the given characters instead of spaces</td><td><code>TRIM('--x--', '-')</code> → <code>'x'</code></td></tr>
<tr><td><code>SUBSTR(s, start, len)</code></td><td>Cut out part of a string. Positions start at <b>1</b>. Leave out <code>len</code> to take the rest</td><td><code>SUBSTR('ShopVerse', 1, 4)</code> → <code>'Shop'</code></td></tr>
<tr><td><code>REPLACE(s, find, with)</code></td><td>Replace every occurrence</td><td><code>REPLACE('a-b-c', '-', '')</code> → <code>'abc'</code></td></tr>
<tr><td><code>INSTR(s, find)</code></td><td>Position of the first match (0 = not found)</td><td><code>INSTR('a@b.com', '@')</code> → 2</td></tr>
<tr><td><code>s1 || s2</code></td><td>Concatenate (glue) text</td><td><code>'Hi ' || 'there'</code></td></tr>
<tr><td><code>printf(fmt, ...)</code> (alias <code>format</code>)</td><td>Format values into text. <code>%s</code> text, <code>%d</code> integer, <code>%.2f</code> 2 decimals, <code>%5d</code> pad to width 5</td><td><code>printf('%.2f', 3.14159)</code> → <code>'3.14'</code></td></tr>
</table>
<pre class="sql">SELECT email,
       TRIM(email)                         AS trimmed,
       LOWER(TRIM(email))                  AS clean,
       LENGTH(email)                       AS len,
       INSTR(email, '@')                   AS at_position,
       SUBSTR(email, 1, INSTR(email, '@') - 1) AS username
FROM customers
WHERE customer_id IN (15, 72, 241);</pre>
<div class="tip"><b>Cleaning pattern:</b> <code>LOWER(TRIM(col))</code> is the standard way to compare text a human typed. ShopVerse has customers whose emails contain CAPITALS and stray spaces. Can you find them? (Hint: <code>WHERE email &lt;&gt; LOWER(TRIM(email))</code>.)</div>
<pre class="sql">SELECT name, printf('%-30s|%8.2f', name, price) AS formatted
FROM products
LIMIT 5;</pre>

<h2>2. Number functions</h2>
<table>
<tr><th>Function</th><th>What it does</th><th>Example → result</th></tr>
<tr><td><code>ROUND(x, n)</code></td><td>Round to <code>n</code> decimals (default 0)</td><td><code>ROUND(2.678, 2)</code> → 2.68</td></tr>
<tr><td><code>ABS(x)</code></td><td>Absolute value (drops the minus sign)</td><td><code>ABS(-5)</code> → 5</td></tr>
<tr><td><code>CAST(x AS type)</code></td><td>Convert to INTEGER, REAL, TEXT…</td><td><code>CAST('42' AS INTEGER)</code> → 42, <code>CAST(9.99 AS INTEGER)</code> → 9 (cuts off, doesn't round)</td></tr>
<tr><td><code>typeof(x)</code></td><td>SQLite only: tells you the storage type</td><td><code>typeof(1.5)</code> → <code>'real'</code></td></tr>
<tr><td><code>x % y</code></td><td>Remainder</td><td><code>10 % 3</code> → 1</td></tr>
</table>
<pre class="sql">SELECT ROUND(1234.5678, 2) AS r2,
       ROUND(1234.5678)    AS r0,
       ABS(-7.5)           AS absolute,
       CAST(9.99 AS INTEGER) AS truncated,
       CAST(price AS TEXT) || ' USD' AS price_text,
       typeof(price)       AS t1,
       typeof('2024-01-01') AS t2,
       7 / 2               AS int_div,
       CAST(7 AS REAL) / 2 AS real_div
FROM products
LIMIT 1;</pre>
<div class="warn">Always round money <b>at the end</b> of a calculation, not in the middle: <code>ROUND(price * 1.25, 2)</code>, not <code>ROUND(price, 2) * 1.25</code>.</div>
<div class="info"><b>Other databases:</b> PostgreSQL also has <code>price::numeric</code> for casting, plus <code>CEIL</code> and <code>FLOOR</code>. SQL Server uses <code>CONVERT</code>. ROUND, ABS and CAST work everywhere.</div>

<h2>3. Dates and times</h2>
<p>SQLite stores dates as <b>text</b> in ISO format (<code>'2025-11-28 14:03:00'</code>). Because the format is year-month-day, text comparison and sorting work correctly. Date functions read that text and calculate:</p>
<table>
<tr><th>Function</th><th>Returns</th><th>Example → result</th></tr>
<tr><td><code>date(t, modifiers...)</code></td><td><code>'YYYY-MM-DD'</code></td><td><code>date('2025-11-28 14:03:00')</code> → <code>'2025-11-28'</code></td></tr>
<tr><td><code>time(t)</code></td><td><code>'HH:MM:SS'</code></td><td><code>time('2025-11-28 14:03:00')</code> → <code>'14:03:00'</code></td></tr>
<tr><td><code>datetime(t, modifiers...)</code></td><td><code>'YYYY-MM-DD HH:MM:SS'</code></td><td><code>datetime('2025-11-28', '+36 hours')</code></td></tr>
<tr><td><code>strftime(format, t)</code></td><td>Any piece of the date, as <b>text</b></td><td><code>strftime('%Y-%m', '2025-11-28')</code> → <code>'2025-11'</code></td></tr>
<tr><td><code>julianday(t)</code></td><td>Days since 4714 BC as a decimal number. Subtract two of them to get the days between dates</td><td><code>julianday('2025-03-10') - julianday('2025-03-01')</code> → 9.0</td></tr>
<tr><td><code>unixepoch(t)</code></td><td>Seconds since 1970-01-01</td><td><code>unixepoch('1970-01-02')</code> → 86400</td></tr>
</table>
<p><b>strftime format codes:</b> <code>%Y</code> year (2025), <code>%m</code> month 01–12, <code>%d</code> day 01–31, <code>%H</code> hour 00–23, <code>%M</code> minute,
<code>%S</code> second, <code>%w</code> weekday 0–6 (<b>0 = Sunday</b>), <code>%j</code> day of the year, <code>%W</code> week of the year.</p>
<p><b>Modifiers</b> shift a date: <code>'+7 days'</code>, <code>'-1 month'</code>, <code>'+2 years'</code>, <code>'start of month'</code>, <code>'start of year'</code>,
<code>'weekday N'</code> (move <i>forward</i> to the next weekday N, or stay if already on it). They are applied left to right.</p>
<pre class="sql">SELECT order_date,
       date(order_date)                        AS just_date,
       strftime('%Y', order_date)              AS year,
       strftime('%m', order_date)              AS month,
       strftime('%w', order_date)              AS weekday_0_sun,
       date(order_date, '+7 days')             AS plus_week,
       date(order_date, 'start of month')      AS month_start,
       date(order_date, 'start of month', '+1 month', '-1 day') AS month_end,
       ROUND(julianday(delivered_date) - julianday(order_date), 2) AS days_to_deliver
FROM orders
WHERE order_id &lt;= 5;</pre>
<div class="info"><b>'now':</b> <code>date('now')</code>, <code>datetime('now')</code> return the current UTC date/time (<code>CURRENT_DATE</code> and <code>CURRENT_TIMESTAMP</code> work too).
Great for real reports ("orders in the last 30 days": <code>WHERE order_date &gt;= date('now', '-30 days')</code>), but challenges never use it because the answer would change every day.</div>
<div class="warn"><code>strftime</code> returns <b>text</b>. <code>strftime('%m', d) = 3</code> is false. Compare with <code>'03'</code>, or <code>CAST(strftime('%m', d) AS INTEGER) = 3</code>.</div>
<div class="info"><b>Dialect cheat sheet for dates:</b><br>
• PostgreSQL: <code>EXTRACT(YEAR FROM d)</code>, <code>DATE_TRUNC('month', d)</code>, <code>d + INTERVAL '7 days'</code>, <code>d2 - d1</code> gives the days between.<br>
• MySQL: <code>YEAR(d)</code>, <code>MONTH(d)</code>, <code>DATE_FORMAT(d, '%Y-%m')</code>, <code>DATE_ADD(d, INTERVAL 7 DAY)</code>, <code>DATEDIFF(d2, d1)</code>.<br>
• SQL Server: <code>YEAR(d)</code>, <code>DATEPART(month, d)</code>, <code>DATEADD(day, 7, d)</code>, <code>DATEDIFF(day, d1, d2)</code>, <code>FORMAT(d, 'yyyy-MM')</code>.<br>
The ideas are the same everywhere; only the names change.</div>

<h2>4. CASE: if / else inside SQL</h2>
<p><b>Searched CASE</b>: each WHEN has its own condition. They're checked top to bottom, and the <b>first true one wins</b>.</p>
<pre class="sql norun">CASE
  WHEN condition1 THEN result1
  WHEN condition2 THEN result2
  ELSE default_result        -- optional; without ELSE you get NULL
END</pre>
<pre class="sql">SELECT name, price,
       CASE
         WHEN price &lt; 50  THEN 'Budget'
         WHEN price &lt; 300 THEN 'Mid-range'
         ELSE 'Premium'
       END AS price_band
FROM products;</pre>
<p><b>Simple CASE</b>: compare one expression against several values:</p>
<pre class="sql">SELECT order_id, status,
       CASE status
         WHEN 'delivered' THEN 'Done'
         WHEN 'cancelled' THEN 'Cancelled'
         ELSE 'In progress'
       END AS label
FROM orders
LIMIT 10;</pre>
<p><code>IIF(condition, if_true, if_false)</code> is a short CASE with one branch (SQLite, SQL Server; MySQL calls it <code>IF()</code>):</p>
<pre class="sql">SELECT name, stock_qty, IIF(stock_qty = 0, 'SOLD OUT', 'available') AS availability
FROM products;</pre>
<div class="warn">A simple CASE uses <code>=</code>, so <code>CASE phone WHEN NULL THEN …</code> <b>never matches</b>. For NULL checks use the searched form: <code>CASE WHEN phone IS NULL THEN …</code>.</div>

<h2>5. NULL helpers</h2>
<table>
<tr><th>Function</th><th>What it does</th><th>Example → result</th></tr>
<tr><td><code>COALESCE(a, b, c, ...)</code></td><td>First value that is not NULL (standard SQL, works everywhere)</td><td><code>COALESCE(NULL, NULL, 'x')</code> → <code>'x'</code></td></tr>
<tr><td><code>IFNULL(a, b)</code></td><td>Two-argument COALESCE (SQLite/MySQL; SQL Server: <code>ISNULL</code>)</td><td><code>IFNULL(phone, '-')</code></td></tr>
<tr><td><code>NULLIF(a, b)</code></td><td>Returns NULL if a = b, otherwise a</td><td><code>NULLIF(0, 0)</code> → NULL</td></tr>
</table>
<pre class="sql">SELECT first_name,
       phone,
       COALESCE(phone, 'no phone') AS phone_display,
       IFNULL(loyalty_tier, 'None') AS tier,
       first_name || ' ' || COALESCE(loyalty_tier, '') AS label
FROM customers
LIMIT 12;</pre>
<p><b>Divide-by-zero guard:</b> in SQLite, <code>x / 0</code> gives NULL, but in PostgreSQL and SQL Server it is an <b>error</b> that stops the query. The portable fix is <code>x / NULLIF(y, 0)</code>:</p>
<pre class="sql">SELECT name, price, stock_qty, ROUND(price / NULLIF(stock_qty, 0), 2) AS price_per_unit_in_stock
FROM products
WHERE stock_qty &lt; 10;</pre>
<div class="info"><b>Dialect notes:</b> <code>CONCAT(a, b)</code> works in MySQL, PostgreSQL, SQL Server and SQLite 3.44+ (it skips NULLs). SQL Server uses <code>LEN()</code> instead of LENGTH, and <code>+</code> instead of <code>||</code> for text.
PostgreSQL has <code>POSITION('@' IN email)</code> and MySQL has <code>LOCATE('@', email)</code>, both like INSTR.</div>
`,
  challenges: [
    {
      id: "w4-01",
      title: "Clean every email",
      difficulty: 1,
      prompt: `<p>Some emails were typed with CAPITALS and extra spaces. Show <b>customer_id</b> and <b>clean_email</b>: the email with spaces trimmed and in lower case, for <b>all</b> customers.</p>`,
      hint: "Nest two functions: one removes spaces, the other changes case.",
      solutions: [
        { sql: `SELECT customer_id, LOWER(TRIM(email)) AS clean_email\nFROM customers;` },
        { label: "other order", sql: `SELECT customer_id, TRIM(LOWER(email)) AS clean_email\nFROM customers;`, note: "The order doesn't matter here: trimming and lower-casing are independent." },
      ],
      traps: [{ sql: `SELECT customer_id, LOWER(email) FROM customers;` }],
    },
    {
      id: "w4-02",
      title: "Long product names",
      difficulty: 1,
      prompt: `<p>The mobile app can't show product names longer than 25 characters. Show <b>name</b> and <b>name_length</b> for products whose name is <b>longer than 25</b> characters.</p>`,
      solutions: [{ sql: `SELECT name, LENGTH(name) AS name_length\nFROM products\nWHERE LENGTH(name) > 25;` }],
    },
    {
      id: "w4-03",
      title: "Employee initials",
      difficulty: 1,
      prompt: `<p>Badges need initials. Show <b>first_name, last_name</b> and <b>initials</b> in the form <code>S.L.</code> (first letter of each name followed by a dot) for every employee.</p>`,
      hint: "<code>SUBSTR(text, 1, 1)</code> gives the first character.",
      solutions: [
        { sql: `SELECT first_name, last_name,\n       SUBSTR(first_name, 1, 1) || '.' || SUBSTR(last_name, 1, 1) || '.' AS initials\nFROM employees;` },
        { label: "printf", sql: `SELECT first_name, last_name,\n       printf('%s.%s.', SUBSTR(first_name, 1, 1), SUBSTR(last_name, 1, 1)) AS initials\nFROM employees;`, note: "printf keeps the template readable when there's a lot of gluing." },
      ],
    },
    {
      id: "w4-04",
      title: "Which email providers?",
      difficulty: 2,
      prompt: `<p>Show <b>customer_id</b> and <b>domain</b>: the part of the cleaned email (trimmed, lower case) <b>after</b> the <code>@</code>, e.g. <code>gmail.com</code>.</p>`,
      hint: ["Find the position of '@' with INSTR.", "SUBSTR(text, start) without a length takes everything up to the end. Start one character after the @."],
      solutions: [
        { sql: `SELECT customer_id,\n       SUBSTR(LOWER(TRIM(email)), INSTR(LOWER(TRIM(email)), '@') + 1) AS domain\nFROM customers;` },
        { label: "trim afterwards", sql: `SELECT customer_id,\n       LOWER(TRIM(SUBSTR(email, INSTR(email, '@') + 1))) AS domain\nFROM customers;`, note: "Leading spaces don't change the text after the @, so only the trailing spaces need trimming. That can be done last." },
      ],
      traps: [{ sql: `SELECT customer_id, SUBSTR(email, INSTR(email, '@') + 1) FROM customers;` }],
    },
    {
      id: "w4-05",
      title: "Phone numbers without spaces",
      difficulty: 2,
      prompt: `<p>The SMS system needs phone numbers with <b>no spaces</b> (e.g. <code>+91123456789</code>). Show <b>customer_id</b> and <b>sms_number</b> for customers that <b>have</b> a phone.</p>`,
      solutions: [
        { sql: `SELECT customer_id, REPLACE(phone, ' ', '') AS sms_number\nFROM customers\nWHERE phone IS NOT NULL;` },
        { label: "LENGTH trick", sql: `SELECT customer_id, REPLACE(phone, ' ', '') AS sms_number\nFROM customers\nWHERE LENGTH(phone) > 0;`, note: "LENGTH(NULL) is NULL, and a NULL condition is not true, so NULL phones drop out too. It works, but <code>IS NOT NULL</code> says what you mean." },
      ],
      traps: [{ sql: `SELECT customer_id, REPLACE(phone, ' ', '') FROM customers;` }],
    },
    {
      id: "w4-06",
      title: "Distance from 100k",
      difficulty: 1,
      prompt: `<p>HR is curious how far each salary is from 100,000. Show <b>first_name, salary</b> and <b>distance</b>: the absolute difference between salary and 100000 (always positive).</p>`,
      solutions: [
        { sql: `SELECT first_name, salary, ABS(salary - 100000) AS distance\nFROM employees;` },
        { label: "CASE", sql: `SELECT first_name, salary,\n       CASE WHEN salary >= 100000 THEN salary - 100000 ELSE 100000 - salary END AS distance\nFROM employees;` },
      ],
    },
    {
      id: "w4-07",
      title: "Black Friday prices",
      difficulty: 1,
      prompt: `<p>Everything is 30% off! Show <b>name, price</b> and <b>sale_price</b> = price minus 30%, <b>rounded to 2 decimals</b>, for <b>active</b> products only (<code>is_active = 1</code>).</p>`,
      solutions: [
        { sql: `SELECT name, price, ROUND(price * 0.7, 2) AS sale_price\nFROM products\nWHERE is_active = 1;` },
        { sql: `SELECT name, price, ROUND(price - price * 0.30, 2) AS sale_price\nFROM products\nWHERE is_active = 1;` },
      ],
    },
    {
      id: "w4-08",
      title: "Year and month of each order",
      difficulty: 1,
      prompt: `<p>Show <b>order_id</b>, <b>order_year</b> (like <code>2024</code>) and <b>order_month</b> as 2-digit text (like <code>03</code>) for every order.</p>`,
      hint: "strftime('%Y', …) and strftime('%m', …).",
      solutions: [
        { sql: `SELECT order_id,\n       strftime('%Y', order_date) AS order_year,\n       strftime('%m', order_date) AS order_month\nFROM orders;` },
        { label: "SUBSTR on ISO text", sql: `SELECT order_id,\n       SUBSTR(order_date, 1, 4) AS order_year,\n       SUBSTR(order_date, 6, 2) AS order_month\nFROM orders;`, note: "This works because ISO dates always have the same layout. It's quick, but strftime says what you mean." },
      ],
    },
    {
      id: "w4-09",
      title: "Weekend shoppers in December 2025",
      difficulty: 2,
      prompt: `<p>Show <b>order_id</b> and <b>order_date</b> of orders placed on a <b>Saturday or Sunday</b> in <b>December 2025</b>.</p>`,
      hint: ["<code>strftime('%w', d)</code> gives '0' for Sunday … '6' for Saturday, as text.", "Restrict the date with BETWEEN or LIKE '2025-12%'."],
      solutions: [
        { sql: `SELECT order_id, order_date\nFROM orders\nWHERE strftime('%w', order_date) IN ('0', '6')\n  AND order_date LIKE '2025-12%';` },
        { label: "numbers + ranges", sql: `SELECT order_id, order_date\nFROM orders\nWHERE CAST(strftime('%w', order_date) AS INTEGER) IN (0, 6)\n  AND order_date >= '2025-12-01' AND order_date < '2026-01-01';`, note: "A half-open range (&gt;= start AND &lt; next start) is the safest date filter: it can use an index and never misses times on the last day." },
      ],
      traps: [{ sql: `SELECT order_id, order_date FROM orders WHERE strftime('%w', order_date) IN (0, 6) AND order_date LIKE '2025-12%';` }],
    },
    {
      id: "w4-10",
      title: "How fast do we deliver?",
      difficulty: 2,
      prompt: `<p>For <b>delivered</b> orders show <b>order_id</b> and <b>days_to_deliver</b>: the time between order_date and delivered_date in days, <b>rounded to 1 decimal</b>.</p>`,
      hint: "Subtract two julianday() values.",
      solutions: [
        { sql: `SELECT order_id,\n       ROUND(julianday(delivered_date) - julianday(order_date), 1) AS days_to_deliver\nFROM orders\nWHERE status = 'delivered';` },
        { label: "unixepoch", sql: `SELECT order_id,\n       ROUND((unixepoch(delivered_date) - unixepoch(order_date)) / 86400.0, 1) AS days_to_deliver\nFROM orders\nWHERE status = 'delivered';`, note: "Seconds ÷ 86400 = days. Note the <code>.0</code>, which avoids integer division." },
      ],
    },
    {
      id: "w4-11",
      title: "Return deadline",
      difficulty: 2,
      prompt: `<p>Customers can return items within 30 days of ordering. For <b>delivered</b> orders placed in <b>November 2025</b>, show <b>order_id</b>, <b>order_day</b> (date only, <code>YYYY-MM-DD</code>) and <b>return_by</b> (the date 30 days after order_day).</p>`,
      solutions: [
        { sql: `SELECT order_id,\n       date(order_date) AS order_day,\n       date(order_date, '+30 days') AS return_by\nFROM orders\nWHERE status = 'delivered'\n  AND order_date BETWEEN '2025-11-01' AND '2025-11-30 23:59:59';` },
        { label: "julianday arithmetic", sql: `SELECT order_id,\n       date(order_date) AS order_day,\n       date(julianday(date(order_date)) + 30) AS return_by\nFROM orders\nWHERE status = 'delivered'\n  AND strftime('%Y-%m', order_date) = '2025-11';`, note: "julianday is just a number, so +30 adds 30 days, and date() turns it back into text." },
      ],
    },
    {
      id: "w4-12",
      title: "Price bands",
      difficulty: 1,
      prompt: `<p>Show <b>name, price</b> and <b>band</b>: <code>'Budget'</code> if price is under 50, <code>'Mid-range'</code> if under 300, otherwise <code>'Premium'</code>.</p>`,
      solutions: [
        { sql: `SELECT name, price,\n       CASE\n         WHEN price < 50 THEN 'Budget'\n         WHEN price < 300 THEN 'Mid-range'\n         ELSE 'Premium'\n       END AS band\nFROM products;`, note: "The order of the WHENs matters: the first true one wins, so the second WHEN doesn't need <code>price &gt;= 50</code>." },
        { label: "nested IIF", sql: `SELECT name, price,\n       IIF(price < 50, 'Budget', IIF(price < 300, 'Mid-range', 'Premium')) AS band\nFROM products;`, note: "Works, but nested IIFs get unreadable fast. Prefer CASE." },
        { label: "explicit ranges", sql: `SELECT name, price,\n       CASE\n         WHEN price >= 300 THEN 'Premium'\n         WHEN price >= 50 AND price < 300 THEN 'Mid-range'\n         ELSE 'Budget'\n       END AS band\nFROM products;` },
      ],
    },
    {
      id: "w4-13",
      title: "Friendly order status",
      difficulty: 2,
      prompt: `<p>Customers see simpler labels. Show <b>order_id, status</b> and <b>label</b>: <code>'Done'</code> for delivered, <code>'On the way'</code> for shipped or processing, <code>'Problem'</code> for cancelled or returned.</p>`,
      solutions: [
        { label: "simple CASE", sql: `SELECT order_id, status,\n       CASE status\n         WHEN 'delivered' THEN 'Done'\n         WHEN 'shipped' THEN 'On the way'\n         WHEN 'processing' THEN 'On the way'\n         ELSE 'Problem'\n       END AS label\nFROM orders;` },
        { label: "searched CASE + IN", sql: `SELECT order_id, status,\n       CASE\n         WHEN status = 'delivered' THEN 'Done'\n         WHEN status IN ('shipped', 'processing') THEN 'On the way'\n         WHEN status IN ('cancelled', 'returned') THEN 'Problem'\n       END AS label\nFROM orders;`, note: "With no ELSE, an unexpected status would show NULL. That's often useful for spotting bad data." },
      ],
    },
    {
      id: "w4-14",
      title: "No phone? Say so",
      difficulty: 1,
      prompt: `<p>Show <b>customer_id, first_name</b> and <b>contact</b>: the phone number, or the text <code>'no phone'</code> if it's missing.</p>`,
      solutions: [
        { sql: `SELECT customer_id, first_name, COALESCE(phone, 'no phone') AS contact\nFROM customers;` },
        { sql: `SELECT customer_id, first_name, IFNULL(phone, 'no phone') AS contact\nFROM customers;` },
        { sql: `SELECT customer_id, first_name,\n       CASE WHEN phone IS NULL THEN 'no phone' ELSE phone END AS contact\nFROM customers;` },
      ],
      traps: [{ sql: `SELECT customer_id, first_name, CASE phone WHEN NULL THEN 'no phone' ELSE phone END FROM customers;` }],
    },
    {
      id: "w4-15",
      title: "Best contact method",
      difficulty: 2,
      prompt: `<p>Show <b>customer_id</b> and <b>contact</b>: the phone if they have one, otherwise the email (trimmed and lower case). Keep the phone exactly as stored.</p>`,
      solutions: [
        { sql: `SELECT customer_id, COALESCE(phone, LOWER(TRIM(email))) AS contact\nFROM customers;`, note: "COALESCE can take any number of fallbacks, e.g. COALESCE(mobile, phone, email, 'unknown')." },
        { sql: `SELECT customer_id,\n       IIF(phone IS NULL, LOWER(TRIM(email)), phone) AS contact\nFROM customers;` },
      ],
    },
    {
      id: "w4-16",
      title: "Treat 0 as 'no minimum'",
      difficulty: 2,
      prompt: `<p>In <code>coupons</code>, <code>min_order_value = 0</code> really means "no minimum". Show <b>coupon_code</b> and <b>min_order</b>, which is NULL when the minimum is 0 and the value otherwise.</p>`,
      solutions: [
        { sql: `SELECT coupon_code, NULLIF(min_order_value, 0) AS min_order\nFROM coupons;`, note: "NULLIF(a, b) is a shortcut for CASE WHEN a = b THEN NULL ELSE a END." },
        { sql: `SELECT coupon_code,\n       CASE WHEN min_order_value = 0 THEN NULL ELSE min_order_value END AS min_order\nFROM coupons;` },
      ],
    },
    {
      id: "w4-17",
      title: "Monday of the week",
      difficulty: 3,
      prompt: `<p>Weekly reports start on Monday. For orders placed in <b>December 2025</b> show <b>order_id</b>, <b>order_day</b> (<code>YYYY-MM-DD</code>) and <b>week_start</b>: the date of the Monday on or before order_day.</p>`,
      hint: ["The modifier <code>'weekday 1'</code> moves <i>forward</i> to the next Monday (or stays if it's already Monday).", "So go back 6 days first, then move forward to Monday."],
      solutions: [
        { sql: `SELECT order_id,\n       date(order_date) AS order_day,\n       date(order_date, '-6 days', 'weekday 1') AS week_start\nFROM orders\nWHERE order_date >= '2025-12-01' AND order_date < '2026-01-01';` },
        { label: "maths with %w", sql: `SELECT order_id,\n       date(order_date) AS order_day,\n       date(order_date, '-' || ((CAST(strftime('%w', order_date) AS INTEGER) + 6) % 7) || ' days') AS week_start\nFROM orders\nWHERE strftime('%Y-%m', order_date) = '2025-12';`, note: "(%w + 6) % 7 is how many days we are past Monday (Mon→0 … Sun→6). Build the modifier text like '-3 days'." },
      ],
      traps: [{ sql: `SELECT order_id, date(order_date), date(order_date, 'weekday 1') FROM orders WHERE order_date LIKE '2025-12%';` }],
    },
    {
      id: "w4-18",
      title: "Age at signup",
      difficulty: 3,
      prompt: `<p>Marketing wants each customer's age (whole years) on the day they signed up. For customers with a known birth_date show <b>customer_id, birth_date, signup_date</b> and <b>age</b>.
      Age = signup year − birth year, minus 1 if the birthday hadn't happened yet that year.</p>`,
      hint: ["Compare month-day text: strftime('%m-%d', signup_date) &lt; strftime('%m-%d', birth_date).", "In SQLite a comparison is 1 (true) or 0 (false), so you can subtract it, or use a CASE."],
      solutions: [
        { sql: `SELECT customer_id, birth_date, signup_date,\n       CAST(strftime('%Y', signup_date) AS INTEGER) - CAST(strftime('%Y', birth_date) AS INTEGER)\n         - CASE WHEN strftime('%m-%d', signup_date) < strftime('%m-%d', birth_date) THEN 1 ELSE 0 END AS age\nFROM customers\nWHERE birth_date IS NOT NULL;` },
        { label: "SUBSTR + boolean maths", sql: `SELECT customer_id, birth_date, signup_date,\n       SUBSTR(signup_date, 1, 4) - SUBSTR(birth_date, 1, 4)\n         - (SUBSTR(signup_date, 6, 5) < SUBSTR(birth_date, 6, 5)) AS age\nFROM customers\nWHERE birth_date IS NOT NULL;`, note: "SQLite converts '2024' to a number automatically for <code>-</code>, and <code>(a &lt; b)</code> is 0 or 1. Short, but SQLite-specific." },
      ],
      traps: [{ sql: `SELECT customer_id, birth_date, signup_date, strftime('%Y', signup_date) - strftime('%Y', birth_date) FROM customers WHERE birth_date IS NOT NULL;` }],
    },
    {
      id: "w4-19",
      title: "BOSS: Email data-quality report",
      difficulty: 4,
      prompt: `<p>The CRM team wants to fix bad emails. List customers whose stored email is <b>not already clean</b> (it differs from its trimmed, lower-case version). Columns:</p>
      <ol><li><b>customer_id</b></li><li><b>clean_email</b>: trimmed and lower case</li><li><b>domain</b>: the part of clean_email after the @</li>
      <li><b>issue</b>: <code>'extra spaces'</code> if the stored email has leading/trailing spaces, otherwise <code>'capital letters'</code></li></ol>
      <p>Sort by customer_id.</p>`,
      ordered: true,
      hint: ["Filter: WHERE email &lt;&gt; LOWER(TRIM(email)).", "Spaces test: email &lt;&gt; TRIM(email), or compare LENGTHs."],
      solutions: [
        { sql: `SELECT customer_id,\n       LOWER(TRIM(email)) AS clean_email,\n       SUBSTR(LOWER(TRIM(email)), INSTR(LOWER(TRIM(email)), '@') + 1) AS domain,\n       CASE WHEN email <> TRIM(email) THEN 'extra spaces' ELSE 'capital letters' END AS issue\nFROM customers\nWHERE email <> LOWER(TRIM(email))\nORDER BY customer_id;` },
        { label: "LENGTH comparison", sql: `SELECT customer_id,\n       LOWER(TRIM(email)) AS clean_email,\n       LOWER(RTRIM(SUBSTR(email, INSTR(email, '@') + 1))) AS domain,\n       IIF(LENGTH(email) > LENGTH(TRIM(email)), 'extra spaces', 'capital letters') AS issue\nFROM customers\nWHERE email <> LOWER(TRIM(email))\nORDER BY customer_id;` },
        { label: "preview: World 9 (CTE)", sql: `WITH e AS (\n  SELECT customer_id, email, LOWER(TRIM(email)) AS clean\n  FROM customers\n)\nSELECT customer_id, clean, SUBSTR(clean, INSTR(clean, '@') + 1),\n       CASE WHEN email <> TRIM(email) THEN 'extra spaces' ELSE 'capital letters' END\nFROM e\nWHERE email <> clean\nORDER BY customer_id;`, note: "A CTE calculates <code>clean</code> once, so you don't repeat LOWER(TRIM(email)) three times." },
      ],
    },
  ],
});
