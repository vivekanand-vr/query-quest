SQLG.world({
  id: 2,
  title: "WHERE: Filtering Rows",
  icon: "filter",
  tagline: "Keep only the rows you need: comparisons, AND/OR/NOT, ranges, lists, patterns and NULL.",
  keywords: ["WHERE", "= <> != < > <= >=", "AND", "OR", "NOT", "BETWEEN", "IN", "NOT IN", "LIKE", "% _", "ESCAPE", "GLOB", "IS NULL", "IS NOT NULL"],
  lesson: `
<p>So far every query returned <i>all</i> rows. In real life nobody wants all 1,780 orders. They want
<i>"the cancelled orders from last November"</i>. <code>WHERE</code> keeps only the rows that match a condition.</p>

<h2>WHERE</h2>
<pre class="sql norun">SELECT column1, column2
FROM table_name
WHERE condition;</pre>
<p>The database checks the condition on <b>each row</b>. Rows where it is <b>true</b> are kept. Rows where it is false <i>or unknown (NULL)</i> are dropped.</p>
<pre class="sql">SELECT first_name, last_name, city
FROM customers
WHERE country = 'Sweden';</pre>
<div class="tip"><b>Logical order so far:</b> <code>FROM</code> → <code>WHERE</code> → <code>SELECT</code>. WHERE runs <i>before</i> SELECT, so in most databases you can't use a column alias from SELECT inside WHERE. (SQLite allows it, but PostgreSQL, SQL Server and MySQL don't, so avoid the habit.)</div>

<h2>Comparison operators</h2>
<table>
<tr><th>Operator</th><th>Meaning</th><th>Example</th></tr>
<tr><td><code>=</code></td><td>equal (one <code>=</code>, not <code>==</code>)</td><td><code>status = 'cancelled'</code></td></tr>
<tr><td><code>&lt;&gt;</code> or <code>!=</code></td><td>not equal (<code>&lt;&gt;</code> is the SQL standard; both work almost everywhere)</td><td><code>country &lt;&gt; 'India'</code></td></tr>
<tr><td><code>&lt;  &gt;</code></td><td>less than / greater than</td><td><code>price &gt; 500</code></td></tr>
<tr><td><code>&lt;=  &gt;=</code></td><td>less / greater than or equal</td><td><code>rating &gt;= 4</code></td></tr>
</table>
<pre class="sql">SELECT name, price
FROM products
WHERE price &gt;= 1000;</pre>
<ul>
<li><b>Text</b> values go in single quotes: <code>WHERE city = 'Mumbai'</code>. Without quotes, SQL thinks <code>Mumbai</code> is a column name.</li>
<li>In SQLite, <code>=</code> on text is <b>case-sensitive</b>: <code>'mumbai'</code> does not match <code>'Mumbai'</code>. (MySQL usually ignores case; PostgreSQL and SQLite don't.)</li>
<li>Text is compared alphabetically: <code>name &lt; 'C'</code> means "comes before C".</li>
<li><b>ISO dates</b> like <code>'2024-11-29'</code> are stored as text, but they sort correctly, so <code>&lt;</code> and <code>&gt;</code> work on them: <code>signup_date &gt;= '2025-01-01'</code>.</li>
</ul>

<h2>AND, OR, NOT</h2>
<pre class="sql norun">WHERE condition1 AND condition2   -- both must be true
WHERE condition1 OR  condition2   -- at least one must be true
WHERE NOT condition               -- flips true and false</pre>
<pre class="sql">SELECT first_name, last_name, country, loyalty_tier
FROM customers
WHERE country = 'Germany' AND loyalty_tier = 'Gold';</pre>

<h3>Precedence: AND runs before OR</h3>
<p>Just like <code>*</code> runs before <code>+</code> in maths, <b>AND binds tighter than OR</b>. This is one of the most common bugs in real SQL:</p>
<pre class="sql">-- Intended: Gold customers from Sweden or Germany
-- Actually means: (Gold AND Sweden) OR (anyone from Germany)
SELECT first_name, country, loyalty_tier
FROM customers
WHERE loyalty_tier = 'Gold' AND country = 'Sweden' OR country = 'Germany';</pre>
<pre class="sql">-- Fixed with parentheses
SELECT first_name, country, loyalty_tier
FROM customers
WHERE loyalty_tier = 'Gold' AND (country = 'Sweden' OR country = 'Germany');</pre>
<div class="warn">Whenever you mix AND and OR, <b>always use parentheses</b>, even if you think they're not needed. Your future self will thank you.</div>

<h2>BETWEEN … AND …: ranges</h2>
<pre class="sql norun">WHERE column BETWEEN low AND high     -- same as: column &gt;= low AND column &lt;= high
WHERE column NOT BETWEEN low AND high</pre>
<pre class="sql">SELECT name, price
FROM products
WHERE price BETWEEN 100 AND 200;   -- 100 and 200 are INCLUDED</pre>
<ul>
<li>BETWEEN is <b>inclusive</b> on both ends.</li>
<li>Write the low value first: <code>BETWEEN 200 AND 100</code> returns nothing.</li>
</ul>
<div class="warn"><b>The datetime trap.</b> <code>order_date</code> holds date <i>and time</i>, e.g. <code>'2024-01-31 14:05:00'</code>.
<code>order_date BETWEEN '2024-01-01' AND '2024-01-31'</code> stops at <code>'2024-01-31'</code> exactly, which is midnight. So it <b>misses every order placed on Jan 31 after 00:00</b>!
The safe pattern for a period is a <b>half-open range</b>: <code>order_date &gt;= '2024-01-01' AND order_date &lt; '2024-02-01'</code>.</div>
<pre class="sql">-- Compare the two counts (COUNT(*) counts rows, see World 5)
SELECT
  (SELECT COUNT(*) FROM orders WHERE order_date BETWEEN '2024-01-01' AND '2024-01-31') AS with_between,
  (SELECT COUNT(*) FROM orders WHERE order_date &gt;= '2024-01-01' AND order_date &lt; '2024-02-01') AS half_open;</pre>

<h2>IN and NOT IN: lists of values</h2>
<pre class="sql norun">WHERE column IN (value1, value2, value3)       -- short for: = v1 OR = v2 OR = v3
WHERE column NOT IN (value1, value2, value3)</pre>
<pre class="sql">SELECT order_id, status
FROM orders
WHERE status IN ('cancelled', 'returned');</pre>
<p><code>IN</code> is shorter and easier to read than a chain of ORs. In World 7 you'll put a whole query inside the parentheses (a subquery).</p>

<h2>LIKE: pattern matching on text</h2>
<pre class="sql norun">WHERE column LIKE 'pattern'
WHERE column NOT LIKE 'pattern'</pre>
<table>
<tr><th>Wildcard</th><th>Matches</th><th>Example</th><th>Finds</th></tr>
<tr><td><code>%</code></td><td>any number of characters (even zero)</td><td><code>'%phone%'</code></td><td>anything containing "phone"</td></tr>
<tr><td><code>_</code></td><td>exactly one character</td><td><code>'_r%'</code></td><td>2nd letter is r: <i>Arjun</i>, <i>Freya</i></td></tr>
</table>
<pre class="sql">SELECT name FROM products WHERE name LIKE 'Aero%';     -- starts with Aero
SELECT name FROM products WHERE name LIKE '%Laptop';   -- ends with Laptop</pre>
<p>(When you run several statements, the game shows the result of the last one.)</p>
<ul>
<li><b>Case:</b> in SQLite, LIKE ignores case for plain A–Z letters, so <code>'%PHONE%'</code> finds "Smartphone". MySQL also ignores case. <b>PostgreSQL's LIKE is case-sensitive</b> and has <code>ILIKE</code> for case-insensitive matching.</li>
<li><b>Apostrophes:</b> to search for <i>Men's</i>, double the quote: <code>LIKE 'Men''s%'</code>.</li>
<li><b>ESCAPE:</b> to search for a literal <code>%</code> or <code>_</code>, pick an escape character:
<code>LIKE '%10\\%%' ESCAPE '\\'</code> means "contains 10%".</li>
<li><b>GLOB</b> (SQLite only) is a case-sensitive cousin that uses Unix wildcards: <code>*</code> = any characters, <code>?</code> = one character. <code>name GLOB 'Nova*'</code>.</li>
<li>A pattern starting with <code>%</code> can't use an index, so it's slow on huge tables (see World 11).</li>
</ul>
<pre class="sql">SELECT 'a_b' LIKE 'a\\_b' ESCAPE '\\' AS escaped_match,
       'axb' LIKE 'a\\_b' ESCAPE '\\' AS should_be_0,
       'Nova X1' GLOB 'nova*'        AS glob_is_case_sensitive;</pre>

<h2>NULL: IS NULL and IS NOT NULL</h2>
<p>NULL means <i>unknown</i>. Comparing anything with unknown gives <b>unknown</b>, never true. Not even <code>NULL = NULL</code> is true!</p>
<pre class="sql">-- WRONG: returns 0 rows, because "phone = NULL" is never true
SELECT first_name FROM customers WHERE phone = NULL;</pre>
<pre class="sql">-- RIGHT
SELECT first_name, last_name FROM customers WHERE phone IS NULL;</pre>
<h3>Three-valued logic</h3>
<p>Conditions in SQL are TRUE, FALSE or <b>UNKNOWN</b>. WHERE keeps only TRUE.</p>
<table>
<tr><th>Expression</th><th>Result</th></tr>
<tr><td><code>NULL = 5</code>, <code>NULL &lt;&gt; 5</code>, <code>NULL = NULL</code></td><td>UNKNOWN</td></tr>
<tr><td><code>TRUE AND UNKNOWN</code></td><td>UNKNOWN</td></tr>
<tr><td><code>FALSE AND UNKNOWN</code></td><td>FALSE</td></tr>
<tr><td><code>TRUE OR UNKNOWN</code></td><td>TRUE</td></tr>
<tr><td><code>NOT UNKNOWN</code></td><td>UNKNOWN</td></tr>
</table>
<div class="warn"><b>Trap 1:</b> <code>WHERE loyalty_tier &lt;&gt; 'Gold'</code> does <b>not</b> return customers whose tier is NULL. If you want them, add <code>OR loyalty_tier IS NULL</code>.<br>
<b>Trap 2:</b> <code>x NOT IN (1, 2, NULL)</code> is never true, so it returns <b>no rows at all</b>. This matters a lot with subqueries in World 7.</div>
<pre class="sql">SELECT 5 NOT IN (1, 2, NULL) AS is_it_true,   -- NULL (unknown), not 1
       5 NOT IN (1, 2)       AS without_null;</pre>
<p>SQLite also has <code>IS</code> and <code>IS NOT</code> for "NULL-safe" equality: <code>a IS b</code> is true when both are NULL. The standard spelling is <code>IS NOT DISTINCT FROM</code> (PostgreSQL), and MySQL uses <code>&lt;=&gt;</code>.</p>

<h2>Filtering on calculations</h2>
<p>The condition can be any expression, not just a column:</p>
<pre class="sql">SELECT name, price, cost
FROM products
WHERE price - cost &gt; 300;</pre>
<div class="tip"><b>Checklist when your WHERE returns the wrong rows:</b> ① Are text values in single quotes? ② Did you mix AND/OR without parentheses? ③ Does the column contain NULLs? ④ Does a date column also contain times? ⑤ Are uppercase letters or extra spaces hiding in the data?</div>
`,
  challenges: [
    {
      id: "w2-01",
      title: "Our Swedish customers",
      difficulty: 1,
      prompt: `<p>The Stockholm office wants to meet local customers. Show <b>first_name, last_name, city</b> of every customer whose country is <code>Sweden</code>.</p>`,
      hint: "<code>WHERE country = 'Sweden'</code>. Text goes in single quotes.",
      solutions: [{ sql: `SELECT first_name, last_name, city\nFROM customers\nWHERE country = 'Sweden';` }],
      traps: [{ sql: `SELECT first_name, last_name, city FROM customers WHERE country = 'sweden';` }],
    },
    {
      id: "w2-02",
      title: "Premium products",
      difficulty: 1,
      prompt: `<p>Show the <b>name</b> and <b>price</b> of every product that costs <b>more than 500</b>.</p>`,
      solutions: [
        { sql: `SELECT name, price\nFROM products\nWHERE price > 500;` },
        { label: "NOT", sql: `SELECT name, price\nFROM products\nWHERE NOT price <= 500;`, note: "Works, but a direct comparison is easier to read." },
      ],
    },
    {
      id: "w2-03",
      title: "Not delivered (yet)",
      difficulty: 1,
      prompt: `<p>List <b>order_id</b> and <b>status</b> of every order whose status is anything <b>except</b> <code>delivered</code>.</p>`,
      solutions: [
        { sql: `SELECT order_id, status\nFROM orders\nWHERE status <> 'delivered';`, note: "<code>&lt;&gt;</code> is the SQL standard." },
        { label: "!=", sql: `SELECT order_id, status\nFROM orders\nWHERE status != 'delivered';` },
        { label: "NOT", sql: `SELECT order_id, status\nFROM orders\nWHERE NOT status = 'delivered';` },
        { label: "IN", sql: `SELECT order_id, status\nFROM orders\nWHERE status IN ('processing', 'shipped', 'cancelled', 'returned');`, note: "Works today, but it silently breaks if a new status is added. Prefer the negative condition here." },
      ],
    },
    {
      id: "w2-04",
      title: "Digital goods",
      difficulty: 1,
      prompt: `<p>Digital products (e-books, gift cards) have no weight. Show <b>product_id, name</b> of products whose <code>weight_kg</code> is missing.</p>`,
      hint: "Missing = NULL, and you can't use <code>= NULL</code>.",
      solutions: [{ sql: `SELECT product_id, name\nFROM products\nWHERE weight_kg IS NULL;` }],
      traps: [{ sql: `SELECT product_id, name FROM products WHERE weight_kg = NULL;` }],
    },
    {
      id: "w2-05",
      title: "The mid-range shelf",
      difficulty: 1,
      prompt: `<p>Show <b>name, price</b> of products priced from <b>100 to 200, both included</b>.</p>`,
      solutions: [
        { sql: `SELECT name, price\nFROM products\nWHERE price BETWEEN 100 AND 200;` },
        { label: ">= AND <=", sql: `SELECT name, price\nFROM products\nWHERE price >= 100 AND price <= 200;`, note: "Exactly what BETWEEN means: both ends inclusive." },
      ],
      traps: [{ sql: `SELECT name, price FROM products WHERE price > 100 AND price < 200;` }],
    },
    {
      id: "w2-06",
      title: "Gold in the north",
      difficulty: 2,
      prompt: `<p>Show <b>first_name, last_name, country</b> of <b>Gold</b> tier customers who live in <b>Sweden or Germany</b>.</p>`,
      hint: "AND is evaluated before OR. Use parentheses, or IN.",
      solutions: [
        { sql: `SELECT first_name, last_name, country\nFROM customers\nWHERE loyalty_tier = 'Gold'\n  AND country IN ('Sweden', 'Germany');` },
        { label: "OR with parentheses", sql: `SELECT first_name, last_name, country\nFROM customers\nWHERE loyalty_tier = 'Gold'\n  AND (country = 'Sweden' OR country = 'Germany');` },
      ],
      traps: [{ sql: `SELECT first_name, last_name, country FROM customers WHERE loyalty_tier = 'Gold' AND country = 'Sweden' OR country = 'Germany';` }],
    },
    {
      id: "w2-07",
      title: "January 2024 orders",
      difficulty: 2,
      prompt: `<p>Show <b>order_id, order_date</b> for every order placed in <b>January 2024</b> (all 31 days, at any time of day).</p>`,
      hint: ["<code>order_date</code> contains a time too, e.g. <code>'2024-01-31 14:05:00'</code>.", "Use a half-open range: on or after Jan 1, before Feb 1."],
      solutions: [
        { label: "half-open range", sql: `SELECT order_id, order_date\nFROM orders\nWHERE order_date >= '2024-01-01'\n  AND order_date < '2024-02-01';`, note: "The professional pattern. It works for any date or datetime type in any database, and it can use an index." },
        { label: "LIKE", sql: `SELECT order_id, order_date\nFROM orders\nWHERE order_date LIKE '2024-01%';`, note: "Works because dates are stored as ISO text. In databases with real DATE types, use ranges instead." },
        { label: "preview: World 4", sql: `SELECT order_id, order_date\nFROM orders\nWHERE strftime('%Y-%m', order_date) = '2024-01';`, note: "Date functions are readable, but wrapping the column in a function stops an index from being used." },
      ],
      traps: [{ sql: `SELECT order_id, order_date FROM orders WHERE order_date BETWEEN '2024-01-01' AND '2024-01-31';` }],
    },
    {
      id: "w2-08",
      title: "No phone on file",
      difficulty: 1,
      prompt: `<p>Support can only email some customers. Show <b>customer_id, first_name, last_name, email</b> of customers <b>without</b> a phone number.</p>`,
      solutions: [{ sql: `SELECT customer_id, first_name, last_name, email\nFROM customers\nWHERE phone IS NULL;` }],
      traps: [{ sql: `SELECT customer_id, first_name, last_name, email FROM customers WHERE phone = NULL;` }],
    },
    {
      id: "w2-09",
      title: "Big wallet & PayPal payments",
      difficulty: 2,
      prompt: `<p>Fraud check: show <b>payment_id, method, amount, status</b> of payments made with <code>paypal</code> or <code>wallet</code> where the amount is <b>above 500</b>.</p>`,
      solutions: [
        { sql: `SELECT payment_id, method, amount, status\nFROM payments\nWHERE method IN ('paypal', 'wallet')\n  AND amount > 500;` },
        { label: "OR + parentheses", sql: `SELECT payment_id, method, amount, status\nFROM payments\nWHERE (method = 'paypal' OR method = 'wallet')\n  AND amount > 500;` },
      ],
      traps: [{ sql: `SELECT payment_id, method, amount, status FROM payments WHERE method = 'paypal' OR method = 'wallet' AND amount > 500;` }],
    },
    {
      id: "w2-10",
      title: "Gmail users (messy data!)",
      difficulty: 2,
      prompt: `<p>Show <b>customer_id, email</b> of every customer whose email contains <code>@gmail.com</code>. Careful: some emails were typed in CAPITALS and some have extra spaces at the start or end. Include those too.</p>`,
      hint: ["SQLite's LIKE ignores case for A–Z.", "Trailing spaces mean the email doesn't <i>end</i> with gmail.com. Use <code>%</code> on both sides."],
      solutions: [
        { sql: `SELECT customer_id, email\nFROM customers\nWHERE email LIKE '%@gmail.com%';` },
        { label: "preview: World 4", sql: `SELECT customer_id, email\nFROM customers\nWHERE lower(trim(email)) LIKE '%@gmail.com';`, note: "Clean first (trim spaces, lowercase), then match. In PostgreSQL you'd need this, or ILIKE, because its LIKE is case-sensitive." },
        { label: "preview: World 4", sql: `SELECT customer_id, email\nFROM customers\nWHERE instr(lower(email), '@gmail.com') > 0;`, note: "<code>instr</code> returns the position of a substring (0 = not found)." },
      ],
      traps: [{ sql: `SELECT customer_id, email FROM customers WHERE email LIKE '%@gmail.com';` }, { sql: `SELECT customer_id, email FROM customers WHERE email GLOB '*@gmail.com*';` }],
    },
    {
      id: "w2-11",
      title: "Second letter R",
      difficulty: 2,
      prompt: `<p>A marketing game needs customers whose first name has <b>r as the second letter</b> (like <i>Arjun</i> or <i>Freya</i>). Show <b>customer_id, first_name</b>.</p>`,
      hint: "<code>_</code> matches exactly one character.",
      solutions: [
        { sql: `SELECT customer_id, first_name\nFROM customers\nWHERE first_name LIKE '_r%';` },
        { label: "GLOB", sql: `SELECT customer_id, first_name\nFROM customers\nWHERE first_name GLOB '?r*';`, note: "SQLite-only. <code>?</code> = one character, <code>*</code> = any. Case-sensitive." },
        { label: "preview: World 4", sql: `SELECT customer_id, first_name\nFROM customers\nWHERE substr(first_name, 2, 1) = 'r';`, note: "Take 1 character starting at position 2." },
      ],
      traps: [{ sql: `SELECT customer_id, first_name FROM customers WHERE first_name LIKE '%r%';` }],
    },
    {
      id: "w2-12",
      title: "Men's collection",
      difficulty: 2,
      prompt: `<p>Show <b>name, price</b> of products whose name <b>starts with</b> <code>Men's</code>. (Watch out for the apostrophe, and for <i>Wo<b>men's</b></i> products!)</p>`,
      hint: "Inside a text literal, write an apostrophe as two: <code>''</code>.",
      solutions: [
        { sql: `SELECT name, price\nFROM products\nWHERE name LIKE 'Men''s%';` },
        { label: "preview: World 4", sql: `SELECT name, price\nFROM products\nWHERE substr(name, 1, 5) = 'Men''s';` },
      ],
      traps: [{ sql: `SELECT name, price FROM products WHERE name LIKE '%Men''s%';` }],
    },
    {
      id: "w2-13",
      title: "Big discounts on bulk lines",
      difficulty: 2,
      prompt: `<p>Show <b>order_item_id, order_id, quantity, discount</b> for order lines with a discount of <b>at least 20%</b> (0.2) <b>and</b> a quantity of <b>2 or more</b>.</p>`,
      solutions: [{ sql: `SELECT order_item_id, order_id, quantity, discount\nFROM order_items\nWHERE discount >= 0.2 AND quantity >= 2;` }],
    },
    {
      id: "w2-14",
      title: "Fat margins",
      difficulty: 2,
      prompt: `<p>Show <b>name, price, cost</b> of products where we earn <b>more than 200 per unit</b> (price − cost &gt; 200).</p>`,
      solutions: [
        { sql: `SELECT name, price, cost\nFROM products\nWHERE price - cost > 200;` },
        { label: "rearranged", sql: `SELECT name, price, cost\nFROM products\nWHERE price > cost + 200;` },
      ],
    },
    {
      id: "w2-15",
      title: "Not Gold, not Platinum",
      difficulty: 3,
      prompt: `<p>We're sending an upgrade offer to everyone who is <b>not</b> Gold or Platinum. That <b>includes customers with no tier at all</b> (NULL). Show <b>customer_id, first_name, loyalty_tier</b>.</p>`,
      hint: ["What does <code>NULL NOT IN ('Gold','Platinum')</code> evaluate to?", "Add <code>OR loyalty_tier IS NULL</code>, and mind the parentheses if you add more conditions."],
      solutions: [
        { sql: `SELECT customer_id, first_name, loyalty_tier\nFROM customers\nWHERE loyalty_tier NOT IN ('Gold', 'Platinum')\n   OR loyalty_tier IS NULL;` },
        { label: "positive list", sql: `SELECT customer_id, first_name, loyalty_tier\nFROM customers\nWHERE loyalty_tier IN ('Bronze', 'Silver')\n   OR loyalty_tier IS NULL;` },
        { label: "preview: World 4", sql: `SELECT customer_id, first_name, loyalty_tier\nFROM customers\nWHERE coalesce(loyalty_tier, 'none') NOT IN ('Gold', 'Platinum');`, note: "<code>coalesce</code> replaces NULL with a value, so the NULL rows are no longer unknown." },
      ],
      traps: [{ sql: `SELECT customer_id, first_name, loyalty_tier FROM customers WHERE loyalty_tier NOT IN ('Gold', 'Platinum');` }],
    },
    {
      id: "w2-16",
      title: "BOSS: The campaign list",
      difficulty: 4,
      prompt: `<p>Marketing's new campaign targets customers who match <b>all</b> of these:</p>
<ul><li>live in <b>India or the USA</b></li>
<li>signed up during <b>2024</b></li>
<li><b>have</b> a phone number</li>
<li>and are <b>either</b> Gold/Platinum tier <b>or</b> were referred by another customer (<code>referred_by</code> is filled in)</li></ul>
<p>Show <b>customer_id, first_name, country, signup_date, loyalty_tier, referred_by</b>.</p>`,
      hint: ["Four conditions joined by AND. The last one is itself an OR.", "Wrap the OR part in parentheses."],
      solutions: [
        { sql: `SELECT customer_id, first_name, country, signup_date, loyalty_tier, referred_by\nFROM customers\nWHERE country IN ('India', 'USA')\n  AND signup_date >= '2024-01-01' AND signup_date < '2025-01-01'\n  AND phone IS NOT NULL\n  AND (loyalty_tier IN ('Gold', 'Platinum') OR referred_by IS NOT NULL);` },
        { label: "BETWEEN + LIKE", sql: `SELECT customer_id, first_name, country, signup_date, loyalty_tier, referred_by\nFROM customers\nWHERE (country = 'India' OR country = 'USA')\n  AND signup_date LIKE '2024%'\n  AND NOT phone IS NULL\n  AND (loyalty_tier = 'Gold' OR loyalty_tier = 'Platinum' OR referred_by IS NOT NULL);`, note: "<code>signup_date</code> has no time part, so <code>BETWEEN '2024-01-01' AND '2024-12-31'</code> would also work here." },
      ],
      traps: [
        { sql: `SELECT customer_id, first_name, country, signup_date, loyalty_tier, referred_by FROM customers WHERE country IN ('India','USA') AND signup_date LIKE '2024%' AND phone IS NOT NULL AND loyalty_tier IN ('Gold','Platinum') OR referred_by IS NOT NULL;` },
      ],
    },
  ],
});
