# SQL Ground: Workbook

All 13 worlds and 182 challenges in one file, with hints and every solution folded away.
Generated from `app/worlds/*.js` by `node tools/build_workbook.js`. Play the interactive version in **play.html**.

Try each challenge yourself first (in play.html or any SQLite tool with `data/shopverse.db`), and only then open the solutions.

## Contents
- [World 0: Welcome to the Database](#world-0) (3 challenges)
- [World 1: SELECT: Asking for Data](#world-1) (12 challenges)
- [World 2: WHERE: Filtering Rows](#world-2) (16 challenges)
- [World 3: ORDER BY & LIMIT: Sorting and Top-N](#world-3) (10 challenges)
- [World 4: Functions: Text, Numbers, Dates, CASE & NULL](#world-4) (19 challenges)
- [World 5: GROUP BY: Summarising Data](#world-5) (17 challenges)
- [World 6: JOINs: Combining Tables](#world-6) (18 challenges)
- [World 7: Subqueries: Queries inside Queries](#world-7) (14 challenges)
- [World 8: Set Operations: UNION, INTERSECT, EXCEPT](#world-8) (8 challenges)
- [World 9: CTEs & Recursive Queries](#world-9) (12 challenges)
- [World 10: Window Functions](#world-10) (20 challenges)
- [World 11: Building & Changing Data: DDL, DML, Transactions](#world-11) (16 challenges)
- [World 12: Boss Levels: Real-World Analytics & Interview Classics](#world-12) (17 challenges)


---

<a id="world-0"></a>
## World 0: 🚪 Welcome to the Database

*What a database is, what SQL is, and your very first query.*

**Keywords:** `database` `table` `row` `column` `primary key` `foreign key` `SELECT` `FROM` `;`

### 📖 Lesson

You've just joined **ShopVerse**, an online store that sells phones, laptops, clothes, books and more in 7 countries.
Every click, order and payment is stored in a **database**. Your job as the new data analyst is to answer questions from your colleagues using **SQL**.

#### 1. What is a database?

A **relational database** stores data in **tables**, a bit like sheets in Excel. ShopVerse has 11 tables.

| Word | Meaning | ShopVerse example |
|---|---|---|
| **Table** | A collection of data about one kind of thing | `customers`, `orders`, `products` |
| **Row** (record) | One single thing | One customer: Aarav Sharma from Mumbai |
| **Column** (field) | One property that every row has | `first_name`, `city`, `signup_date` |
| **Value** (cell) | The data at one row × column | `'Mumbai'` |
| **Data type** | What kind of values a column holds | `INTEGER`, `REAL` (decimal), `TEXT` |
| **NULL** | "Unknown / missing". It is *not* zero and not an empty string | A customer with no phone has `phone = NULL` |
| **Primary key (PK)** | A column that uniquely identifies each row | `customers.customer_id` |
| **Foreign key (FK)** | A column that points to a primary key in another table | `orders.customer_id → customers.customer_id` |

#### 2. The ShopVerse tables (your playground)

Click **📚 Schema** at the top at any time to see every column. Here is the big picture:

```sql
customers ──── products >── categories (tree: parent_category_id)
    │  └── referred_by (a customer invited by another customer)      └── suppliers
    │            orders ──── products
employees (manager_id → employees: the org chart)
coupons   (orders.coupon_code → coupons.coupon_code)
web_events (website clicks: page_view → add_to_cart → checkout → purchase)
```

`A ──< B` means "one A has many B". One customer has many orders, and one order has many order items.

> 💡 **Money rules used everywhere in this course**
> 
> • Line revenue = `quantity * unit_price * (1 - discount)` (from `order_items`)
> 
> • `products.price` is *today's* price. `order_items.unit_price` is what the customer actually paid.
> 
> • Profit per unit = `price - cost`.
> 
> • Dates are stored as text: `'2024-11-29'` or `'2024-11-29 14:05:00'` (ISO format, which sorts correctly).

#### 3. What is SQL?

**SQL** (Structured Query Language, said "S-Q-L" or "sequel") is how you talk to a relational database. It is **declarative**:
you describe *what* you want and the database works out *how* to get it.

SQL has a few families of commands:

- **DQL** (query): `SELECT` reads data. This is 80% of real-world SQL and most of this course.
- **DML** (manipulation): `INSERT`, `UPDATE`, `DELETE` change rows.
- **DDL** (definition): `CREATE`, `ALTER`, `DROP` change the structure.
- **TCL** (transactions): `BEGIN`, `COMMIT`, `ROLLBACK`.

#### 4. Your first query

Every query that reads data has at least two parts: `SELECT` (which columns) and `FROM` (which table). The `*` means "all columns".

```sql
SELECT * FROM categories;
```

Press **▶ Run** on any grey code box in a lesson to see its result right there. Try it!

- SQL keywords are **not case-sensitive**: `select`, `SELECT` and `SeLeCt` all work. By convention we write keywords in CAPITALS.
- The `;` ends a statement. With one statement it's optional, but it's a good habit.
- Spaces and new lines don't matter. Spread long queries over several lines so they're easy to read.
- `-- two dashes` start a comment. The rest of that line is ignored. `/* ... */` comments out a block.

```sql
-- You don't even need a table to SELECT something:
SELECT 'Hello, SQL!' AS greeting, 6 * 7 AS answer;
```

#### 5. How the game works

- Each world = a lesson (read it, run the examples) + challenges.
- Write SQL in the editor and press **Ctrl+Enter**. Your result is compared with the correct result: same columns (in the same order), same rows.
Column *names* don't matter. Row order only matters when the challenge says so.

- Easy = 10 XP, Medium = 20, Hard = 35, Boss = 60. A hint halves the XP. Showing the solution gives 0.
- After solving, **always read the other solutions**. Seeing 2–3 ways to write the same query is the fastest way to get fluent.
- 🎲 **Practice** picks a random challenge. Use it daily to repeat what you've learned. That's how it sticks.
- 🧪 **Sandbox** is a free playground: try anything, even `DELETE`. Reset brings the data back.

### 🎯 Challenges

#### 0.1 Hello, database  ·  Easy (10 XP)

Show **everything** in the `categories` table: all columns, all rows.

<details><summary>💡 Hint</summary>

Use `SELECT * FROM table_name`.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT * FROM categories;
```

`*` = every column, in the order they were defined.

**Way 2: listing columns**

```sql
SELECT category_id, name, parent_category_id FROM categories;
```

Same result. In real projects listing columns is preferred: it's clearer and doesn't break if someone adds a column.

</details>

#### 0.2 Meet the coupons  ·  Easy (10 XP)

Marketing wants to see every discount code. Show all columns of the `coupons` table.

<details><summary>💡 Hint</summary>

Same pattern as before, different table.

</details>

<details><summary>✅ Solution</summary>

**Way 1**

```sql
SELECT * FROM coupons;
```

</details>

#### 0.3 SQL as a calculator  ·  Easy (10 XP)

A query doesn't always need a table. Return **one row** with two columns: the text `ShopVerse` and the result of `19 * 7`.

<details><summary>💡 Hint</summary>

Text goes inside single quotes: `'ShopVerse'`. Separate columns with a comma.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT 'ShopVerse', 19 * 7;
```

**Way 2: with aliases**

```sql
SELECT 'ShopVerse' AS store, 19 * 7 AS result;
```

`AS` gives a column a name. More on that in World 1.

</details>

---

<a id="world-1"></a>
## World 1: 🔍 SELECT: Asking for Data

*Pick columns, rename them, calculate new ones, and remove duplicates.*

**Keywords:** `SELECT` `FROM` `*` `AS` `+ - * / %` `||` `DISTINCT` `-- comments` `'text'` `"identifiers"`

### 📖 Lesson

Your manager's first request: *"Can you pull me a list of…"*. Every such request starts with `SELECT`.

#### SELECT … FROM …

```sql
SELECT column1, column2, ...
FROM table_name;
```

- `SELECT` lists the columns you want, separated by commas. They come back **in the order you list them**.
- `FROM` names the table to read from.
- `*` means all columns. It's handy for exploring, but in real reports name the columns you need.

```sql
SELECT first_name, last_name, country
FROM customers;
```

> ⚠️ A common beginner error is a trailing comma before FROM: `SELECT name, price, FROM products` gives a syntax error.

#### AS: aliases (renaming output columns)

```sql
SELECT name AS product_name, price AS current_price
FROM products;
```

- `AS` renames a column **in the result only**. The table itself is not changed.
- `AS` is optional: `SELECT name product_name` works too, but writing `AS` is clearer.
- If the alias contains spaces or is a reserved word, wrap it in **double quotes**: `AS "Product Name"`.

> ℹ️ **Quotes matter in SQL!**
> 
> `'single quotes'` = a **text value** (a string literal), e.g. `'Mumbai'`.
> 
> `"double quotes"` = an **identifier** (a column or table name), e.g. `"Product Name"`.
> 
> To put an apostrophe inside text, double it: `'O''Brien'`.
> 
> (MySQL also accepts ``backticks`` for identifiers, and SQL Server uses `[brackets]`.)

#### Calculated columns (expressions)

You can compute new values for every row. The table is not changed.

| Operator | Meaning | Example |
|---|---|---|
| `+ - * /` | add, subtract, multiply, divide | `price - cost` |
| `%` | remainder (modulo) | `17 % 5` → 2 |
| `\|\|` | joins text together (concatenation) | `first_name \|\| ' ' \|\| last_name` |
| `( )` | control the order of operations | `(price - cost) / price` |

```sql
SELECT name,
       price,
       cost,
       price - cost              AS profit_per_unit,
       (price - cost) / price * 100 AS margin_pct
FROM products;
```

> ⚠️ **Integer division trap:** when *both* numbers are integers, SQLite (also PostgreSQL and SQL Server) throws away the decimals:
> `7 / 2` = **3**. Make one of them a decimal to get `3.5`: write `7 / 2.0` or `7 * 1.0 / 2`. MySQL is different: there `7 / 2` = 3.5.

```sql
SELECT 7 / 2 AS int_division, 7 / 2.0 AS real_division, 7 % 2 AS remainder;
```

> ⚠️ **NULL spreads:** any arithmetic or `||` with NULL gives NULL. `5 + NULL` is NULL, and `'abc' || NULL` is NULL. World 4 shows how to handle this.

#### Literals: constant values

```sql
SELECT name, 'in stock' AS note, 1 AS one
FROM products;
```

A literal is repeated on every row. This is useful for labels, and later for `UNION`.

#### DISTINCT: remove duplicate rows

```sql
SELECT DISTINCT country
FROM customers;
```

- `DISTINCT` goes right after `SELECT` and applies to the **whole row**, not to one column.
- `SELECT DISTINCT city, country` returns each unique *combination* of city and country.
- NULLs are treated as equal by DISTINCT, so you get at most one NULL row.

```sql
SELECT DISTINCT city, country
FROM customers;
```

#### Comments

```sql
-- A single-line comment
SELECT name,   -- comments can also go at the end of a line
       price
/* a multi-line
   comment */
FROM products;
```

> 💡 **How SQL reads your query:** you *write* `SELECT … FROM …`, but the database *runs* `FROM` first (find the table), then `SELECT` (pick and compute columns), then `DISTINCT`.
> Remembering this "logical order" explains many errors later on.

### 🎯 Challenges

#### 1.1 The customer list  ·  Easy (10 XP)

Customer support needs a list of every customer's **first_name, last_name and city** (in that column order).

<details><summary>💡 Hint</summary>

List the three columns after SELECT, separated by commas.

</details>

<details><summary>✅ Solution</summary>

**Way 1**

```sql
SELECT first_name, last_name, city
FROM customers;
```

</details>

#### 1.2 Price tags  ·  Easy (10 XP)

Show each product's **name** and **price**.

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT name, price
FROM products;
```

**Way 2: with aliases**

```sql
SELECT name AS product, price AS price_usd
FROM products;
```

Aliases change only the header, so this is accepted too.

</details>

#### 1.3 Every status we use  ·  Easy (10 XP)

What different values does the `status` column of `orders` contain? Return each status **once**.

<details><summary>💡 Hint</summary>

SELECT DISTINCT …

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT DISTINCT status
FROM orders;
```

**Way 2: preview: World 5**

```sql
SELECT status
FROM orders
GROUP BY status;
```

GROUP BY also gives one row per value. You'll learn it in World 5.

</details>

#### 1.4 Where do our customers live?  ·  Easy (10 XP)

List every unique **country** that has customers.

<details><summary>✅ Solution</summary>

**Way 1**

```sql
SELECT DISTINCT country
FROM customers;
```

</details>

#### 1.5 City + country combos  ·  Medium (20 XP)

Logistics wants every unique **(city, country)** pair from customers. Columns: `city, country`.

<details><summary>💡 Hint</summary>

DISTINCT works on the whole row, so put both columns after it.

</details>

<details><summary>✅ Solution</summary>

**Way 1**

```sql
SELECT DISTINCT city, country
FROM customers;
```

</details>

#### 1.6 Full names  ·  Easy (10 XP)

Build an address book: one column **full_name** (first name, a space, last name, e.g. `Aarav Sharma`) and then **email**.

<details><summary>💡 Hint</summary>

Glue text with `||`, and don't forget the `' '` in the middle.

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
SELECT first_name || ' ' || last_name AS full_name, email
FROM customers;
```

**Way 2: concat function**

```sql
SELECT concat(first_name, ' ', last_name) AS full_name, email
FROM customers;
```

`concat()` exists in SQLite 3.44+, MySQL, PostgreSQL and SQL Server. Unlike `||`, it treats NULL as empty text.

**Way 3: alias with spaces**

```sql
SELECT first_name || ' ' || last_name AS "Full Name", email AS "E-mail"
FROM customers;
```

Double quotes allow spaces in an alias.

</details>

#### 1.7 Profit per unit  ·  Easy (10 XP)

Finance wants **name, price, cost** and a 4th column **profit** = price minus cost, for every product.

<details><summary>✅ Solution</summary>

**Way 1**

```sql
SELECT name, price, cost, price - cost AS profit
FROM products;
```

</details>

#### 1.8 Stock value  ·  Easy (10 XP)

How much money is sitting in the warehouse? For each product show **name, stock_qty** and **stock_value** = stock_qty × cost.

<details><summary>✅ Solution</summary>

**Way 1**

```sql
SELECT name, stock_qty, stock_qty * cost AS stock_value
FROM products;
```

</details>

#### 1.9 Swedish prices  ·  Medium (20 XP)

Sweden adds 25% VAT. Show **name**, **price** and **price_with_vat** (price + 25%).

<details><summary>💡 Hint</summary>

Adding 25% is the same as multiplying by 1.25.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT name, price, price * 1.25 AS price_with_vat
FROM products;
```

**Way 2: add the tax**

```sql
SELECT name, price, price + price * 0.25 AS price_with_vat
FROM products;
```

</details>

#### 1.10 Margin percentage  ·  Medium (20 XP)

For each product show **name** and **margin_pct**: profit as a percentage of price, i.e. (price − cost) ÷ price × 100. (A product with price 100 and cost 60 has margin 40.)

<details><summary>💡 Hint</summary>

Use parentheses: without them, `price - cost / price * 100` does the division first.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT name, (price - cost) / price * 100 AS margin_pct
FROM products;
```

**Way 2: rearranged**

```sql
SELECT name, 100 - cost * 100 / price AS margin_pct
FROM products;
```

Algebra still works in SQL: (p − c)/p × 100 = 100 − 100c/p.

</details>

#### 1.11 The integer division trap  ·  Medium (20 XP)

HR stores yearly `salary` as an INTEGER. Show **first_name, last_name, salary** and **monthly** = salary ÷ 12 **with decimals** (250000 → 20833.33…, not 20833).

<details><summary>💡 Hint</summary>

INTEGER / INTEGER drops the decimals. Make one side a decimal number.

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
SELECT first_name, last_name, salary, salary / 12.0 AS monthly
FROM employees;
```

**Way 2: multiply by 1.0**

```sql
SELECT first_name, last_name, salary, salary * 1.0 / 12 AS monthly
FROM employees;
```

**Way 3: preview: World 4**

```sql
SELECT first_name, last_name, salary, CAST(salary AS REAL) / 12 AS monthly
FROM employees;
```

`CAST` converts a value to another type explicitly.

</details>

#### 1.12 Order line maths  ·  Medium (20 XP)

For each row of `order_items` show: **order_item_id**, **gross** = quantity × unit_price, and **net** = gross after the line `discount` (0.10 means 10% off).

<details><summary>💡 Hint</summary>

Paying 10% less means paying × (1 − 0.10).

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT order_item_id,
       quantity * unit_price AS gross,
       quantity * unit_price * (1 - discount) AS net
FROM order_items;
```

**Way 2: subtract the discount**

```sql
SELECT order_item_id,
       quantity * unit_price AS gross,
       quantity * unit_price - quantity * unit_price * discount AS net
FROM order_items;
```

</details>

---

<a id="world-2"></a>
## World 2: 🧹 WHERE: Filtering Rows

*Keep only the rows you need: comparisons, AND/OR/NOT, ranges, lists, patterns and NULL.*

**Keywords:** `WHERE` `= <> != < > <= >=` `AND` `OR` `NOT` `BETWEEN` `IN` `NOT IN` `LIKE` `% _` `ESCAPE` `GLOB` `IS NULL` `IS NOT NULL`

### 📖 Lesson

So far every query returned *all* rows. In real life nobody wants all 1,780 orders. They want
*"the cancelled orders from last November"*. `WHERE` keeps only the rows that match a condition.

#### WHERE

```sql
SELECT column1, column2
FROM table_name
WHERE condition;
```

The database checks the condition on **each row**. Rows where it is **true** are kept. Rows where it is false *or unknown (NULL)* are dropped.

```sql
SELECT first_name, last_name, city
FROM customers
WHERE country = 'Sweden';
```

> 💡 **Logical order so far:** `FROM` → `WHERE` → `SELECT`. WHERE runs *before* SELECT, so in most databases you can't use a column alias from SELECT inside WHERE. (SQLite allows it, but PostgreSQL, SQL Server and MySQL don't, so avoid the habit.)

#### Comparison operators

| Operator | Meaning | Example |
|---|---|---|
| `=` | equal (one `=`, not `==`) | `status = 'cancelled'` |
| `<>` or `!=` | not equal (`<>` is the SQL standard; both work almost everywhere) | `country <> 'India'` |
| `<  >` | less than / greater than | `price > 500` |
| `<=  >=` | less / greater than or equal | `rating >= 4` |

```sql
SELECT name, price
FROM products
WHERE price >= 1000;
```

- **Text** values go in single quotes: `WHERE city = 'Mumbai'`. Without quotes, SQL thinks `Mumbai` is a column name.
- In SQLite, `=` on text is **case-sensitive**: `'mumbai'` does not match `'Mumbai'`. (MySQL usually ignores case; PostgreSQL and SQLite don't.)
- Text is compared alphabetically: `name ` work on them: `signup_date >= '2025-01-01'`.

#### AND, OR, NOT

```sql
WHERE condition1 AND condition2   -- both must be true
WHERE condition1 OR  condition2   -- at least one must be true
WHERE NOT condition               -- flips true and false
```

```sql
SELECT first_name, last_name, country, loyalty_tier
FROM customers
WHERE country = 'Germany' AND loyalty_tier = 'Gold';
```

##### Precedence: AND runs before OR

Just like `*` runs before `+` in maths, **AND binds tighter than OR**. This is one of the most common bugs in real SQL:

```sql
-- Intended: Gold customers from Sweden or Germany
-- Actually means: (Gold AND Sweden) OR (anyone from Germany)
SELECT first_name, country, loyalty_tier
FROM customers
WHERE loyalty_tier = 'Gold' AND country = 'Sweden' OR country = 'Germany';
```

```sql
-- Fixed with parentheses
SELECT first_name, country, loyalty_tier
FROM customers
WHERE loyalty_tier = 'Gold' AND (country = 'Sweden' OR country = 'Germany');
```

> ⚠️ Whenever you mix AND and OR, **always use parentheses**, even if you think they're not needed. Your future self will thank you.

#### BETWEEN … AND …: ranges

```sql
WHERE column BETWEEN low AND high     -- same as: column >= low AND column <= high
WHERE column NOT BETWEEN low AND high
```

```sql
SELECT name, price
FROM products
WHERE price BETWEEN 100 AND 200;   -- 100 and 200 are INCLUDED
```

- BETWEEN is **inclusive** on both ends.
- Write the low value first: `BETWEEN 200 AND 100` returns nothing.

> ⚠️ **The datetime trap.** `order_date` holds date *and time*, e.g. `'2024-01-31 14:05:00'`.
> `order_date BETWEEN '2024-01-01' AND '2024-01-31'` stops at `'2024-01-31'` exactly, which is midnight. So it **misses every order placed on Jan 31 after 00:00**!
> The safe pattern for a period is a **half-open range**: `order_date >= '2024-01-01' AND order_date < '2024-02-01'`.

```sql
-- Compare the two counts (COUNT(*) counts rows, see World 5)
SELECT
  (SELECT COUNT(*) FROM orders WHERE order_date BETWEEN '2024-01-01' AND '2024-01-31') AS with_between,
  (SELECT COUNT(*) FROM orders WHERE order_date >= '2024-01-01' AND order_date < '2024-02-01') AS half_open;
```

#### IN and NOT IN: lists of values

```sql
WHERE column IN (value1, value2, value3)       -- short for: = v1 OR = v2 OR = v3
WHERE column NOT IN (value1, value2, value3)
```

```sql
SELECT order_id, status
FROM orders
WHERE status IN ('cancelled', 'returned');
```

`IN` is shorter and easier to read than a chain of ORs. In World 7 you'll put a whole query inside the parentheses (a subquery).

#### LIKE: pattern matching on text

```sql
WHERE column LIKE 'pattern'
WHERE column NOT LIKE 'pattern'
```

| Wildcard | Matches | Example | Finds |
|---|---|---|---|
| `%` | any number of characters (even zero) | `'%phone%'` | anything containing "phone" |
| `_` | exactly one character | `'_r%'` | 2nd letter is r: *Arjun*, *Freya* |

```sql
SELECT name FROM products WHERE name LIKE 'Aero%';     -- starts with Aero
SELECT name FROM products WHERE name LIKE '%Laptop';   -- ends with Laptop
```

(When you run several statements, the game shows the result of the last one.)

- **Case:** in SQLite, LIKE ignores case for plain A–Z letters, so `'%PHONE%'` finds "Smartphone". MySQL also ignores case. **PostgreSQL's LIKE is case-sensitive** and has `ILIKE` for case-insensitive matching.
- **Apostrophes:** to search for *Men's*, double the quote: `LIKE 'Men''s%'`.
- **ESCAPE:** to search for a literal `%` or `_`, pick an escape character:
`LIKE '%10\%%' ESCAPE '\'` means "contains 10%".

- **GLOB** (SQLite only) is a case-sensitive cousin that uses Unix wildcards: `*` = any characters, `?` = one character. `name GLOB 'Nova*'`.
- A pattern starting with `%` can't use an index, so it's slow on huge tables (see World 11).

```sql
SELECT 'a_b' LIKE 'a\_b' ESCAPE '\' AS escaped_match,
       'axb' LIKE 'a\_b' ESCAPE '\' AS should_be_0,
       'Nova X1' GLOB 'nova*'        AS glob_is_case_sensitive;
```

#### NULL: IS NULL and IS NOT NULL

NULL means *unknown*. Comparing anything with unknown gives **unknown**, never true. Not even `NULL = NULL` is true!

```sql
-- WRONG: returns 0 rows, because "phone = NULL" is never true
SELECT first_name FROM customers WHERE phone = NULL;
```

```sql
-- RIGHT
SELECT first_name, last_name FROM customers WHERE phone IS NULL;
```

##### Three-valued logic

Conditions in SQL are TRUE, FALSE or **UNKNOWN**. WHERE keeps only TRUE.

| Expression | Result |
|---|---|
| `NULL = 5`, `NULL <> 5`, `NULL = NULL` | UNKNOWN |
| `TRUE AND UNKNOWN` | UNKNOWN |
| `FALSE AND UNKNOWN` | FALSE |
| `TRUE OR UNKNOWN` | TRUE |
| `NOT UNKNOWN` | UNKNOWN |

> ⚠️ **Trap 1:** `WHERE loyalty_tier <> 'Gold'` does **not** return customers whose tier is NULL. If you want them, add `OR loyalty_tier IS NULL`.
> 
> **Trap 2:** `x NOT IN (1, 2, NULL)` is never true, so it returns **no rows at all**. This matters a lot with subqueries in World 7.

```sql
SELECT 5 NOT IN (1, 2, NULL) AS is_it_true,   -- NULL (unknown), not 1
       5 NOT IN (1, 2)       AS without_null;
```

SQLite also has `IS` and `IS NOT` for "NULL-safe" equality: `a IS b` is true when both are NULL. The standard spelling is `IS NOT DISTINCT FROM` (PostgreSQL), and MySQL uses ``.

#### Filtering on calculations

The condition can be any expression, not just a column:

```sql
SELECT name, price, cost
FROM products
WHERE price - cost > 300;
```

> 💡 **Checklist when your WHERE returns the wrong rows:** ① Are text values in single quotes? ② Did you mix AND/OR without parentheses? ③ Does the column contain NULLs? ④ Does a date column also contain times? ⑤ Are uppercase letters or extra spaces hiding in the data?

### 🎯 Challenges

#### 2.1 Our Swedish customers  ·  Easy (10 XP)

The Stockholm office wants to meet local customers. Show **first_name, last_name, city** of every customer whose country is `Sweden`.

<details><summary>💡 Hint</summary>

`WHERE country = 'Sweden'`. Text goes in single quotes.

</details>

<details><summary>✅ Solution</summary>

**Way 1**

```sql
SELECT first_name, last_name, city
FROM customers
WHERE country = 'Sweden';
```

</details>

#### 2.2 Premium products  ·  Easy (10 XP)

Show the **name** and **price** of every product that costs **more than 500**.

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT name, price
FROM products
WHERE price > 500;
```

**Way 2: NOT**

```sql
SELECT name, price
FROM products
WHERE NOT price <= 500;
```

Works, but a direct comparison is easier to read.

</details>

#### 2.3 Not delivered (yet)  ·  Easy (10 XP)

List **order_id** and **status** of every order whose status is anything **except** `delivered`.

<details><summary>✅ Solutions (4 ways)</summary>

**Way 1**

```sql
SELECT order_id, status
FROM orders
WHERE status <> 'delivered';
```

`<>` is the SQL standard.

**Way 2: !=**

```sql
SELECT order_id, status
FROM orders
WHERE status != 'delivered';
```

**Way 3: NOT**

```sql
SELECT order_id, status
FROM orders
WHERE NOT status = 'delivered';
```

**Way 4: IN**

```sql
SELECT order_id, status
FROM orders
WHERE status IN ('processing', 'shipped', 'cancelled', 'returned');
```

Works today, but it silently breaks if a new status is added. Prefer the negative condition here.

</details>

#### 2.4 Digital goods  ·  Easy (10 XP)

Digital products (e-books, gift cards) have no weight. Show **product_id, name** of products whose `weight_kg` is missing.

<details><summary>💡 Hint</summary>

Missing = NULL, and you can't use `= NULL`.

</details>

<details><summary>✅ Solution</summary>

**Way 1**

```sql
SELECT product_id, name
FROM products
WHERE weight_kg IS NULL;
```

</details>

#### 2.5 The mid-range shelf  ·  Easy (10 XP)

Show **name, price** of products priced from **100 to 200, both included**.

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT name, price
FROM products
WHERE price BETWEEN 100 AND 200;
```

**Way 2: >= AND <=**

```sql
SELECT name, price
FROM products
WHERE price >= 100 AND price <= 200;
```

Exactly what BETWEEN means: both ends inclusive.

</details>

#### 2.6 Gold in the north  ·  Medium (20 XP)

Show **first_name, last_name, country** of **Gold** tier customers who live in **Sweden or Germany**.

<details><summary>💡 Hint</summary>

AND is evaluated before OR. Use parentheses, or IN.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT first_name, last_name, country
FROM customers
WHERE loyalty_tier = 'Gold'
  AND country IN ('Sweden', 'Germany');
```

**Way 2: OR with parentheses**

```sql
SELECT first_name, last_name, country
FROM customers
WHERE loyalty_tier = 'Gold'
  AND (country = 'Sweden' OR country = 'Germany');
```

</details>

#### 2.7 January 2024 orders  ·  Medium (20 XP)

Show **order_id, order_date** for every order placed in **January 2024** (all 31 days, at any time of day).

<details><summary>💡 Hint 1</summary>

`order_date` contains a time too, e.g. `'2024-01-31 14:05:00'`.

</details>

<details><summary>💡 Hint 2</summary>

Use a half-open range: on or after Jan 1, before Feb 1.

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1: half-open range**

```sql
SELECT order_id, order_date
FROM orders
WHERE order_date >= '2024-01-01'
  AND order_date < '2024-02-01';
```

The professional pattern. It works for any date or datetime type in any database, and it can use an index.

**Way 2: LIKE**

```sql
SELECT order_id, order_date
FROM orders
WHERE order_date LIKE '2024-01%';
```

Works because dates are stored as ISO text. In databases with real DATE types, use ranges instead.

**Way 3: preview: World 4**

```sql
SELECT order_id, order_date
FROM orders
WHERE strftime('%Y-%m', order_date) = '2024-01';
```

Date functions are readable, but wrapping the column in a function stops an index from being used.

</details>

#### 2.8 No phone on file  ·  Easy (10 XP)

Support can only email some customers. Show **customer_id, first_name, last_name, email** of customers **without** a phone number.

<details><summary>✅ Solution</summary>

**Way 1**

```sql
SELECT customer_id, first_name, last_name, email
FROM customers
WHERE phone IS NULL;
```

</details>

#### 2.9 Big wallet & PayPal payments  ·  Medium (20 XP)

Fraud check: show **payment_id, method, amount, status** of payments made with `paypal` or `wallet` where the amount is **above 500**.

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT payment_id, method, amount, status
FROM payments
WHERE method IN ('paypal', 'wallet')
  AND amount > 500;
```

**Way 2: OR + parentheses**

```sql
SELECT payment_id, method, amount, status
FROM payments
WHERE (method = 'paypal' OR method = 'wallet')
  AND amount > 500;
```

</details>

#### 2.10 Gmail users (messy data!)  ·  Medium (20 XP)

Show **customer_id, email** of every customer whose email contains `@gmail.com`. Careful: some emails were typed in CAPITALS and some have extra spaces at the start or end. Include those too.

<details><summary>💡 Hint 1</summary>

SQLite's LIKE ignores case for A–Z.

</details>

<details><summary>💡 Hint 2</summary>

Trailing spaces mean the email doesn't *end* with gmail.com. Use `%` on both sides.

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
SELECT customer_id, email
FROM customers
WHERE email LIKE '%@gmail.com%';
```

**Way 2: preview: World 4**

```sql
SELECT customer_id, email
FROM customers
WHERE lower(trim(email)) LIKE '%@gmail.com';
```

Clean first (trim spaces, lowercase), then match. In PostgreSQL you'd need this, or ILIKE, because its LIKE is case-sensitive.

**Way 3: preview: World 4**

```sql
SELECT customer_id, email
FROM customers
WHERE instr(lower(email), '@gmail.com') > 0;
```

`instr` returns the position of a substring (0 = not found).

</details>

#### 2.11 Second letter R  ·  Medium (20 XP)

A marketing game needs customers whose first name has **r as the second letter** (like *Arjun* or *Freya*). Show **customer_id, first_name**.

<details><summary>💡 Hint</summary>

`_` matches exactly one character.

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
SELECT customer_id, first_name
FROM customers
WHERE first_name LIKE '_r%';
```

**Way 2: GLOB**

```sql
SELECT customer_id, first_name
FROM customers
WHERE first_name GLOB '?r*';
```

SQLite-only. `?` = one character, `*` = any. Case-sensitive.

**Way 3: preview: World 4**

```sql
SELECT customer_id, first_name
FROM customers
WHERE substr(first_name, 2, 1) = 'r';
```

Take 1 character starting at position 2.

</details>

#### 2.12 Men's collection  ·  Medium (20 XP)

Show **name, price** of products whose name **starts with** `Men's`. (Watch out for the apostrophe, and for *Wo**men's*** products!)

<details><summary>💡 Hint</summary>

Inside a text literal, write an apostrophe as two: `''`.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT name, price
FROM products
WHERE name LIKE 'Men''s%';
```

**Way 2: preview: World 4**

```sql
SELECT name, price
FROM products
WHERE substr(name, 1, 5) = 'Men''s';
```

</details>

#### 2.13 Big discounts on bulk lines  ·  Medium (20 XP)

Show **order_item_id, order_id, quantity, discount** for order lines with a discount of **at least 20%** (0.2) **and** a quantity of **2 or more**.

<details><summary>✅ Solution</summary>

**Way 1**

```sql
SELECT order_item_id, order_id, quantity, discount
FROM order_items
WHERE discount >= 0.2 AND quantity >= 2;
```

</details>

#### 2.14 Fat margins  ·  Medium (20 XP)

Show **name, price, cost** of products where we earn **more than 200 per unit** (price − cost > 200).

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT name, price, cost
FROM products
WHERE price - cost > 200;
```

**Way 2: rearranged**

```sql
SELECT name, price, cost
FROM products
WHERE price > cost + 200;
```

</details>

#### 2.15 Not Gold, not Platinum  ·  Hard (35 XP)

We're sending an upgrade offer to everyone who is **not** Gold or Platinum. That **includes customers with no tier at all** (NULL). Show **customer_id, first_name, loyalty_tier**.

<details><summary>💡 Hint 1</summary>

What does `NULL NOT IN ('Gold','Platinum')` evaluate to?

</details>

<details><summary>💡 Hint 2</summary>

Add `OR loyalty_tier IS NULL`, and mind the parentheses if you add more conditions.

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
SELECT customer_id, first_name, loyalty_tier
FROM customers
WHERE loyalty_tier NOT IN ('Gold', 'Platinum')
   OR loyalty_tier IS NULL;
```

**Way 2: positive list**

```sql
SELECT customer_id, first_name, loyalty_tier
FROM customers
WHERE loyalty_tier IN ('Bronze', 'Silver')
   OR loyalty_tier IS NULL;
```

**Way 3: preview: World 4**

```sql
SELECT customer_id, first_name, loyalty_tier
FROM customers
WHERE coalesce(loyalty_tier, 'none') NOT IN ('Gold', 'Platinum');
```

`coalesce` replaces NULL with a value, so the NULL rows are no longer unknown.

</details>

#### 2.16 BOSS: The campaign list  ·  Boss (60 XP)

Marketing's new campaign targets customers who match **all** of these:

- live in **India or the USA**
- signed up during **2024**
- **have** a phone number
- and are **either** Gold/Platinum tier **or** were referred by another customer (`referred_by` is filled in)

Show **customer_id, first_name, country, signup_date, loyalty_tier, referred_by**.

<details><summary>💡 Hint 1</summary>

Four conditions joined by AND. The last one is itself an OR.

</details>

<details><summary>💡 Hint 2</summary>

Wrap the OR part in parentheses.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT customer_id, first_name, country, signup_date, loyalty_tier, referred_by
FROM customers
WHERE country IN ('India', 'USA')
  AND signup_date >= '2024-01-01' AND signup_date < '2025-01-01'
  AND phone IS NOT NULL
  AND (loyalty_tier IN ('Gold', 'Platinum') OR referred_by IS NOT NULL);
```

**Way 2: BETWEEN + LIKE**

```sql
SELECT customer_id, first_name, country, signup_date, loyalty_tier, referred_by
FROM customers
WHERE (country = 'India' OR country = 'USA')
  AND signup_date LIKE '2024%'
  AND NOT phone IS NULL
  AND (loyalty_tier = 'Gold' OR loyalty_tier = 'Platinum' OR referred_by IS NOT NULL);
```

`signup_date` has no time part, so `BETWEEN '2024-01-01' AND '2024-12-31'` would also work here.

</details>

---

<a id="world-3"></a>
## World 3: 🏆 ORDER BY & LIMIT: Sorting and Top-N

*Sort results, break ties, put NULLs where you want them, and grab the top N or one page.*

**Keywords:** `ORDER BY` `ASC` `DESC` `NULLS FIRST` `NULLS LAST` `LIMIT` `OFFSET` `TOP` `FETCH FIRST`

### 📖 Lesson

Managers love rankings: *"top 5 products"*, *"latest 10 orders"*, *"page 3 of the catalogue"*. That takes two tools: `ORDER BY` to sort and `LIMIT` to cut.

#### ORDER BY

```sql
SELECT columns
FROM table
WHERE condition
ORDER BY column1 [ASC | DESC], column2 [ASC | DESC], ...;
```

- `ASC` = ascending (A→Z, 1→9, old→new). It's the **default**, so you can leave it out.
- `DESC` = descending (Z→A, 9→1, new→old).
- `ORDER BY` comes **after** WHERE. It is almost always the last clause (only LIMIT comes after it).

```sql
SELECT name, price
FROM products
ORDER BY price DESC;
```

> ⚠️ **Without ORDER BY, row order is NOT guaranteed.** Rows often come back in insertion order, but that is luck, not a promise.
> It can change after an update, a new index or a database upgrade. If order matters, say so with ORDER BY.

#### Several sort keys and tie-breakers

The 2nd column is only used to sort rows that are **tied** on the 1st, the 3rd only for ties on the first two, and so on. Each column gets its own ASC/DESC.

```sql
SELECT department, first_name, last_name, salary
FROM employees
ORDER BY department ASC, salary DESC, last_name ASC;
```

> 💡 If two rows can tie on your sort key (e.g. two products both cost 29), the order between them is random. Add a **tie-breaker** that is unique, such as the id or name, to make results repeatable.
> This is essential with LIMIT: without it, "the top 5" can change from run to run.

#### What can you sort by?

```sql
-- 1) An expression
SELECT name, price, cost FROM products ORDER BY price - cost DESC;
```

```sql
-- 2) A column alias from SELECT (works in all major databases)
SELECT name, price - cost AS profit FROM products ORDER BY profit DESC;
```

```sql
-- 3) A column position (2 = the 2nd column in SELECT)
SELECT name, price FROM products ORDER BY 2 DESC;
```

```sql
-- 4) A column that is NOT in the SELECT list
SELECT name FROM products ORDER BY launch_date;
```

Ordering by position (`ORDER BY 2`) is quick for exploring, but it breaks silently if someone reorders the SELECT list. Avoid it in saved queries.

> ℹ️ **Why can ORDER BY use an alias but WHERE can't?** The logical order is `FROM → WHERE → SELECT → DISTINCT → ORDER BY → LIMIT`. ORDER BY runs *after* SELECT, so the aliases already exist.

#### NULLs in sorting

Where should "unknown" go? Databases disagree:

| Database | ASC | DESC |
|---|---|---|
| SQLite, MySQL, SQL Server | NULLs **first** (treated as smallest) | NULLs last |
| PostgreSQL, Oracle | NULLs **last** (treated as largest) | NULLs first |

Take control with `NULLS FIRST` / `NULLS LAST` (SQLite 3.30+, PostgreSQL, Oracle):

```sql
SELECT name, rating
FROM suppliers
ORDER BY rating ASC NULLS LAST;
```

In MySQL / SQL Server, which lack NULLS LAST, use a trick: sort by "is it NULL?" first. `rating IS NULL` is 0 for real values and 1 for NULL:

```sql
SELECT name, rating
FROM suppliers
ORDER BY rating IS NULL, rating;
```

#### LIMIT and OFFSET

```sql
... ORDER BY something
LIMIT n            -- return at most n rows
OFFSET m;          -- but first skip m rows
```

```sql
-- The 5 most expensive products
SELECT name, price
FROM products
ORDER BY price DESC
LIMIT 5;
```

##### Pagination

To show page *p* with *n* rows per page: `LIMIT n OFFSET (p - 1) * n`.

```sql
-- Page 2 of the catalogue, 10 products per page, sorted by name
SELECT product_id, name
FROM products
ORDER BY name
LIMIT 10 OFFSET 10;
```

> ⚠️ LIMIT without ORDER BY gives "any 5 rows", not "the top 5". Always pair them.
> 
> Large OFFSETs are slow (the database still reads and throws away all the skipped rows). Real apps paginate with `WHERE id > last_seen_id` ("keyset pagination").

##### Dialect differences

| Database | Top 5 | Rows 11–20 |
|---|---|---|
| SQLite, PostgreSQL, MySQL | `LIMIT 5` | `LIMIT 10 OFFSET 10` |
| MySQL / SQLite shortcut |  | `LIMIT 10, 10` (offset first!) |
| SQL Server | `SELECT TOP 5 …` | `OFFSET 10 ROWS FETCH NEXT 10 ROWS ONLY` |
| SQL standard / Oracle / PostgreSQL | `FETCH FIRST 5 ROWS ONLY` | `OFFSET 10 ROWS FETCH NEXT 10 ROWS ONLY` |

#### The full skeleton so far

```sql
SELECT DISTINCT columns / expressions AS aliases   -- 4 (5: DISTINCT)
FROM table                                        -- 1
WHERE row filter                                  -- 2
ORDER BY sort keys                                -- 6
LIMIT n OFFSET m;                                 -- 7
```

(Step 3 comes in World 5: GROUP BY.)

### 🎯 Challenges

#### 3.1 Cheapest first  ·  Easy (10 XP)

Show **name, price** of all products from **cheapest to most expensive**. Several products share a price, so sort those alphabetically by name.

*Row order matters.*

<details><summary>💡 Hint</summary>

`ORDER BY price, name`. ASC is the default.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT name, price
FROM products
ORDER BY price ASC, name ASC;
```

**Way 2: defaults**

```sql
SELECT name, price
FROM products
ORDER BY price, name;
```

ASC is the default, so you can omit it.

</details>

#### 3.2 Latest 10 orders  ·  Easy (10 XP)

The operations dashboard shows the **10 most recent orders**: **order_id, customer_id, order_date, status**, newest first.

*Row order matters.*

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT order_id, customer_id, order_date, status
FROM orders
ORDER BY order_date DESC
LIMIT 10;
```

**Way 2: position**

```sql
SELECT order_id, customer_id, order_date, status
FROM orders
ORDER BY 3 DESC
LIMIT 10;
```

Sorts by the 3rd selected column. Fine for exploring, fragile in saved queries.

</details>

#### 3.3 Top 5 most expensive  ·  Easy (10 XP)

Show the **5 most expensive products**: **name, price**, highest price first.

*Row order matters.*

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT name, price
FROM products
ORDER BY price DESC
LIMIT 5;
```

**Way 2: FETCH FIRST (standard SQL)**

```sql
SELECT name, price
FROM products
ORDER BY price DESC
LIMIT 5 OFFSET 0;
```

In PostgreSQL / Oracle you could write `FETCH FIRST 5 ROWS ONLY`; in SQL Server, `SELECT TOP 5 name, price …`.

</details>

#### 3.4 The org chart, sorted  ·  Medium (20 XP)

HR wants **department, first_name, last_name, salary** of all employees sorted by **department A→Z**, then **highest salary first** within each department. Equal salaries are sorted by **last_name A→Z**.

*Row order matters.*

<details><summary>💡 Hint</summary>

Three sort keys, each with its own direction.

</details>

<details><summary>✅ Solution</summary>

**Way 1**

```sql
SELECT department, first_name, last_name, salary
FROM employees
ORDER BY department, salary DESC, last_name;
```

</details>

#### 3.5 Most profitable products  ·  Medium (20 XP)

Show the **10 products with the biggest profit per unit**: **name, profit** (price − cost), biggest first.

*Row order matters.*

<details><summary>💡 Hint</summary>

You can ORDER BY an alias defined in SELECT.

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1: alias**

```sql
SELECT name, price - cost AS profit
FROM products
ORDER BY profit DESC
LIMIT 10;
```

**Way 2: expression**

```sql
SELECT name, price - cost AS profit
FROM products
ORDER BY price - cost DESC
LIMIT 10;
```

**Way 3: position**

```sql
SELECT name, price - cost
FROM products
ORDER BY 2 DESC
LIMIT 10;
```

</details>

#### 3.6 Worst suppliers first, unknowns last  ·  Medium (20 XP)

Purchasing wants to review suppliers starting with the **lowest rating**. Suppliers with **no rating** (NULL) should come at the very **end**. Show **name, rating**.

*Row order matters.*

<details><summary>💡 Hint</summary>

In SQLite, NULLs sort first in ascending order. Override that.

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
SELECT name, rating
FROM suppliers
ORDER BY rating ASC NULLS LAST;
```

**Way 2: IS NULL trick**

```sql
SELECT name, rating
FROM suppliers
ORDER BY rating IS NULL, rating;
```

Works in MySQL too, which has no NULLS LAST. `rating IS NULL` is 0 or 1, so NULL rows (1) go last.

**Way 3: preview: World 4**

```sql
SELECT name, rating
FROM suppliers
ORDER BY CASE WHEN rating IS NULL THEN 1 ELSE 0 END, rating;
```

The portable version that works everywhere, including SQL Server.

</details>

#### 3.7 Catalogue page 3  ·  Medium (20 XP)

The website shows products alphabetically by name, **10 per page**. Return **page 3**: **product_id, name, price**.

*Row order matters.*

<details><summary>💡 Hint</summary>

Page 3 skips the first (3 − 1) × 10 rows.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT product_id, name, price
FROM products
ORDER BY name
LIMIT 10 OFFSET 20;
```

**Way 2: LIMIT offset, count**

```sql
SELECT product_id, name, price
FROM products
ORDER BY name
LIMIT 20, 10;
```

The MySQL/SQLite shortcut. Careful: the **offset comes first** here, which confuses many people.

</details>

#### 3.8 Oldest customers we know about  ·  Medium (20 XP)

Show the **5 oldest customers** by `birth_date`: **first_name, last_name, birth_date**, oldest first. Some customers have no birth date. They must **not** appear.

*Row order matters.*

<details><summary>💡 Hint</summary>

In SQLite, NULLs come first when sorting ascending. Filter them out or push them to the end.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT first_name, last_name, birth_date
FROM customers
WHERE birth_date IS NOT NULL
ORDER BY birth_date
LIMIT 5;
```

**Way 2: NULLS LAST**

```sql
SELECT first_name, last_name, birth_date
FROM customers
ORDER BY birth_date NULLS LAST
LIMIT 5;
```

Also correct, because there are far more than 5 known birth dates.

</details>

#### 3.9 Biggest successful payments  ·  Medium (20 XP)

Finance wants the **3 largest successful payments** (`status = 'success'`): **payment_id, order_id, method, amount**, largest first.

*Row order matters.*

<details><summary>✅ Solution</summary>

**Way 1**

```sql
SELECT payment_id, order_id, method, amount
FROM payments
WHERE status = 'success'
ORDER BY amount DESC
LIMIT 3;
```

Here the top 3 payments happen to all be successful, but without the WHERE you'd be trusting luck: a big failed or refunded payment would sneak into the list.

</details>

#### 3.10 BOSS: Runners-up on the budget shelf  ·  Boss (60 XP)

The "Under 100" page already features the 5 priciest products below 100. Now marketing wants the **next 5** (6th to 10th most expensive) among products that cost **less than 100**, are **active** (`is_active = 1`) and are **in stock** (`stock_qty > 0`).

Show **product_id, name, price, price_with_vat** (price + 25%), most expensive first. Break price ties by **name A→Z**.

*Row order matters.*

<details><summary>💡 Hint 1</summary>

Filter first (WHERE), then sort, then skip 5 and take 5.

</details>

<details><summary>💡 Hint 2</summary>

LIMIT 5 OFFSET 5

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT product_id, name, price, price * 1.25 AS price_with_vat
FROM products
WHERE price < 100 AND is_active = 1 AND stock_qty > 0
ORDER BY price DESC, name
LIMIT 5 OFFSET 5;
```

**Way 2: LIMIT offset, count**

```sql
SELECT product_id, name, price, price + price * 0.25 AS price_with_vat
FROM products
WHERE price < 100
  AND is_active = 1
  AND stock_qty > 0
ORDER BY 3 DESC, 2
LIMIT 5, 5;
```

Ordering by position is compact, but `ORDER BY price DESC, name` says what you mean.

</details>

---

<a id="world-4"></a>
## World 4: 🧰 Functions: Text, Numbers, Dates, CASE & NULL

*Clean messy text, round money, do date maths, add if/else logic and handle missing values.*

**Keywords:** `UPPER` `LOWER` `LENGTH` `TRIM` `SUBSTR` `REPLACE` `INSTR` `printf` `ROUND` `ABS` `CAST` `typeof` `date` `datetime` `strftime` `julianday` `unixepoch` `CASE` `IIF` `COALESCE` `IFNULL` `NULLIF`

### 📖 Lesson

Real data is messy. Emails have stray spaces, dates need to be split into months, and prices need rounding. **Functions** take one or more values and return a new one, for every row.
The general shape is `function_name(argument1, argument2, ...)`. You can use them in `SELECT`, `WHERE`, `ORDER BY` and anywhere else a value is allowed, and you can nest them: `LOWER(TRIM(email))`.

#### 1. Text functions

| Function | What it does | Example → result |
|---|---|---|
| `UPPER(s)` / `LOWER(s)` | Change case | `UPPER('nova')` → `'NOVA'` |
| `LENGTH(s)` | Number of characters | `LENGTH('SQL')` → 3 |
| `TRIM(s)`, `LTRIM(s)`, `RTRIM(s)` | Remove spaces from both ends / left / right | `TRIM('  hi ')` → `'hi'` |
| `TRIM(s, chars)` | Remove the given characters instead of spaces | `TRIM('--x--', '-')` → `'x'` |
| `SUBSTR(s, start, len)` | Cut out part of a string. Positions start at **1**. Leave out `len` to take the rest | `SUBSTR('ShopVerse', 1, 4)` → `'Shop'` |
| `REPLACE(s, find, with)` | Replace every occurrence | `REPLACE('a-b-c', '-', '')` → `'abc'` |
| `INSTR(s, find)` | Position of the first match (0 = not found) | `INSTR('a@b.com', '@')` → 2 |
| `s1 \|\| s2` | Concatenate (glue) text | `'Hi ' \|\| 'there'` |
| `printf(fmt, ...)` (alias `format`) | Format values into text. `%s` text, `%d` integer, `%.2f` 2 decimals, `%5d` pad to width 5 | `printf('%.2f', 3.14159)` → `'3.14'` |

```sql
SELECT email,
       TRIM(email)                         AS trimmed,
       LOWER(TRIM(email))                  AS clean,
       LENGTH(email)                       AS len,
       INSTR(email, '@')                   AS at_position,
       SUBSTR(email, 1, INSTR(email, '@') - 1) AS username
FROM customers
WHERE customer_id IN (15, 72, 241);
```

> 💡 **Cleaning pattern:** `LOWER(TRIM(col))` is the standard way to compare text a human typed. ShopVerse has customers whose emails contain CAPITALS and stray spaces. Can you find them? (Hint: `WHERE email <> LOWER(TRIM(email))`.)

```sql
SELECT name, printf('%-30s|%8.2f', name, price) AS formatted
FROM products
LIMIT 5;
```

#### 2. Number functions

| Function | What it does | Example → result |
|---|---|---|
| `ROUND(x, n)` | Round to `n` decimals (default 0) | `ROUND(2.678, 2)` → 2.68 |
| `ABS(x)` | Absolute value (drops the minus sign) | `ABS(-5)` → 5 |
| `CAST(x AS type)` | Convert to INTEGER, REAL, TEXT… | `CAST('42' AS INTEGER)` → 42, `CAST(9.99 AS INTEGER)` → 9 (cuts off, doesn't round) |
| `typeof(x)` | SQLite only: tells you the storage type | `typeof(1.5)` → `'real'` |
| `x % y` | Remainder | `10 % 3` → 1 |

```sql
SELECT ROUND(1234.5678, 2) AS r2,
       ROUND(1234.5678)    AS r0,
       ABS(-7.5)           AS absolute,
       CAST(9.99 AS INTEGER) AS truncated,
       CAST(price AS TEXT) || ' USD' AS price_text,
       typeof(price)       AS t1,
       typeof('2024-01-01') AS t2,
       7 / 2               AS int_div,
       CAST(7 AS REAL) / 2 AS real_div
FROM products
LIMIT 1;
```

> ⚠️ Always round money **at the end** of a calculation, not in the middle: `ROUND(price * 1.25, 2)`, not `ROUND(price, 2) * 1.25`.

> ℹ️ **Other databases:** PostgreSQL also has `price::numeric` for casting, plus `CEIL` and `FLOOR`. SQL Server uses `CONVERT`. ROUND, ABS and CAST work everywhere.

#### 3. Dates and times

SQLite stores dates as **text** in ISO format (`'2025-11-28 14:03:00'`). Because the format is year-month-day, text comparison and sorting work correctly. Date functions read that text and calculate:

| Function | Returns | Example → result |
|---|---|---|
| `date(t, modifiers...)` | `'YYYY-MM-DD'` | `date('2025-11-28 14:03:00')` → `'2025-11-28'` |
| `time(t)` | `'HH:MM:SS'` | `time('2025-11-28 14:03:00')` → `'14:03:00'` |
| `datetime(t, modifiers...)` | `'YYYY-MM-DD HH:MM:SS'` | `datetime('2025-11-28', '+36 hours')` |
| `strftime(format, t)` | Any piece of the date, as **text** | `strftime('%Y-%m', '2025-11-28')` → `'2025-11'` |
| `julianday(t)` | Days since 4714 BC as a decimal number. Subtract two of them to get the days between dates | `julianday('2025-03-10') - julianday('2025-03-01')` → 9.0 |
| `unixepoch(t)` | Seconds since 1970-01-01 | `unixepoch('1970-01-02')` → 86400 |

**strftime format codes:** `%Y` year (2025), `%m` month 01–12, `%d` day 01–31, `%H` hour 00–23, `%M` minute,
`%S` second, `%w` weekday 0–6 (**0 = Sunday**), `%j` day of the year, `%W` week of the year.

**Modifiers** shift a date: `'+7 days'`, `'-1 month'`, `'+2 years'`, `'start of month'`, `'start of year'`,
`'weekday N'` (move *forward* to the next weekday N, or stay if already on it). They are applied left to right.

```sql
SELECT order_date,
       date(order_date)                        AS just_date,
       strftime('%Y', order_date)              AS year,
       strftime('%m', order_date)              AS month,
       strftime('%w', order_date)              AS weekday_0_sun,
       date(order_date, '+7 days')             AS plus_week,
       date(order_date, 'start of month')      AS month_start,
       date(order_date, 'start of month', '+1 month', '-1 day') AS month_end,
       ROUND(julianday(delivered_date) - julianday(order_date), 2) AS days_to_deliver
FROM orders
WHERE order_id <= 5;
```

> ℹ️ **'now':** `date('now')`, `datetime('now')` return the current UTC date/time (`CURRENT_DATE` and `CURRENT_TIMESTAMP` work too).
> Great for real reports ("orders in the last 30 days": `WHERE order_date >= date('now', '-30 days')`), but challenges never use it because the answer would change every day.

> ⚠️ `strftime` returns **text**. `strftime('%m', d) = 3` is false. Compare with `'03'`, or `CAST(strftime('%m', d) AS INTEGER) = 3`.

> ℹ️ **Dialect cheat sheet for dates:**
> 
> • PostgreSQL: `EXTRACT(YEAR FROM d)`, `DATE_TRUNC('month', d)`, `d + INTERVAL '7 days'`, `d2 - d1` gives the days between.
> 
> • MySQL: `YEAR(d)`, `MONTH(d)`, `DATE_FORMAT(d, '%Y-%m')`, `DATE_ADD(d, INTERVAL 7 DAY)`, `DATEDIFF(d2, d1)`.
> 
> • SQL Server: `YEAR(d)`, `DATEPART(month, d)`, `DATEADD(day, 7, d)`, `DATEDIFF(day, d1, d2)`, `FORMAT(d, 'yyyy-MM')`.
> 
> The ideas are the same everywhere; only the names change.

#### 4. CASE: if / else inside SQL

**Searched CASE**: each WHEN has its own condition. They're checked top to bottom, and the **first true one wins**.

```sql
CASE
  WHEN condition1 THEN result1
  WHEN condition2 THEN result2
  ELSE default_result        -- optional; without ELSE you get NULL
END
```

```sql
SELECT name, price,
       CASE
         WHEN price < 50  THEN 'Budget'
         WHEN price < 300 THEN 'Mid-range'
         ELSE 'Premium'
       END AS price_band
FROM products;
```

**Simple CASE**: compare one expression against several values:

```sql
SELECT order_id, status,
       CASE status
         WHEN 'delivered' THEN '✅'
         WHEN 'cancelled' THEN '❌'
         ELSE '⏳'
       END AS icon
FROM orders
LIMIT 10;
```

`IIF(condition, if_true, if_false)` is a short CASE with one branch (SQLite, SQL Server; MySQL calls it `IF()`):

```sql
SELECT name, stock_qty, IIF(stock_qty = 0, 'SOLD OUT', 'available') AS availability
FROM products;
```

> ⚠️ A simple CASE uses `=`, so `CASE phone WHEN NULL THEN …` **never matches**. For NULL checks use the searched form: `CASE WHEN phone IS NULL THEN …`.

#### 5. NULL helpers

| Function | What it does | Example → result |
|---|---|---|
| `COALESCE(a, b, c, ...)` | First value that is not NULL (standard SQL, works everywhere) | `COALESCE(NULL, NULL, 'x')` → `'x'` |
| `IFNULL(a, b)` | Two-argument COALESCE (SQLite/MySQL; SQL Server: `ISNULL`) | `IFNULL(phone, '-')` |
| `NULLIF(a, b)` | Returns NULL if a = b, otherwise a | `NULLIF(0, 0)` → NULL |

```sql
SELECT first_name,
       phone,
       COALESCE(phone, 'no phone') AS phone_display,
       IFNULL(loyalty_tier, 'None') AS tier,
       first_name || ' ' || COALESCE(loyalty_tier, '') AS label
FROM customers
LIMIT 12;
```

**Divide-by-zero guard:** in SQLite, `x / 0` gives NULL, but in PostgreSQL and SQL Server it is an **error** that stops the query. The portable fix is `x / NULLIF(y, 0)`:

```sql
SELECT name, price, stock_qty, ROUND(price / NULLIF(stock_qty, 0), 2) AS price_per_unit_in_stock
FROM products
WHERE stock_qty < 10;
```

> ℹ️ **Dialect notes:** `CONCAT(a, b)` works in MySQL, PostgreSQL, SQL Server and SQLite 3.44+ (it skips NULLs). SQL Server uses `LEN()` instead of LENGTH, and `+` instead of `||` for text.
> PostgreSQL has `POSITION('@' IN email)` and MySQL has `LOCATE('@', email)`, both like INSTR.

### 🎯 Challenges

#### 4.1 Clean every email  ·  Easy (10 XP)

Some emails were typed with CAPITALS and extra spaces. Show **customer_id** and **clean_email**: the email with spaces trimmed and in lower case, for **all** customers.

<details><summary>💡 Hint</summary>

Nest two functions: one removes spaces, the other changes case.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT customer_id, LOWER(TRIM(email)) AS clean_email
FROM customers;
```

**Way 2: other order**

```sql
SELECT customer_id, TRIM(LOWER(email)) AS clean_email
FROM customers;
```

The order doesn't matter here: trimming and lower-casing are independent.

</details>

#### 4.2 Long product names  ·  Easy (10 XP)

The mobile app can't show product names longer than 25 characters. Show **name** and **name_length** for products whose name is **longer than 25** characters.

<details><summary>✅ Solution</summary>

**Way 1**

```sql
SELECT name, LENGTH(name) AS name_length
FROM products
WHERE LENGTH(name) > 25;
```

</details>

#### 4.3 Employee initials  ·  Easy (10 XP)

Badges need initials. Show **first_name, last_name** and **initials** in the form `S.L.` (first letter of each name followed by a dot) for every employee.

<details><summary>💡 Hint</summary>

`SUBSTR(text, 1, 1)` gives the first character.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT first_name, last_name,
       SUBSTR(first_name, 1, 1) || '.' || SUBSTR(last_name, 1, 1) || '.' AS initials
FROM employees;
```

**Way 2: printf**

```sql
SELECT first_name, last_name,
       printf('%s.%s.', SUBSTR(first_name, 1, 1), SUBSTR(last_name, 1, 1)) AS initials
FROM employees;
```

printf keeps the template readable when there's a lot of gluing.

</details>

#### 4.4 Which email providers?  ·  Medium (20 XP)

Show **customer_id** and **domain**: the part of the cleaned email (trimmed, lower case) **after** the `@`, e.g. `gmail.com`.

<details><summary>💡 Hint 1</summary>

Find the position of '@' with INSTR.

</details>

<details><summary>💡 Hint 2</summary>

SUBSTR(text, start) without a length takes everything up to the end. Start one character after the @.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT customer_id,
       SUBSTR(LOWER(TRIM(email)), INSTR(LOWER(TRIM(email)), '@') + 1) AS domain
FROM customers;
```

**Way 2: trim afterwards**

```sql
SELECT customer_id,
       LOWER(TRIM(SUBSTR(email, INSTR(email, '@') + 1))) AS domain
FROM customers;
```

Leading spaces don't change the text after the @, so only the trailing spaces need trimming. That can be done last.

</details>

#### 4.5 Phone numbers without spaces  ·  Medium (20 XP)

The SMS system needs phone numbers with **no spaces** (e.g. `+91123456789`). Show **customer_id** and **sms_number** for customers that **have** a phone.

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT customer_id, REPLACE(phone, ' ', '') AS sms_number
FROM customers
WHERE phone IS NOT NULL;
```

**Way 2: LENGTH trick**

```sql
SELECT customer_id, REPLACE(phone, ' ', '') AS sms_number
FROM customers
WHERE LENGTH(phone) > 0;
```

LENGTH(NULL) is NULL, and a NULL condition is not true, so NULL phones drop out too. It works, but `IS NOT NULL` says what you mean.

</details>

#### 4.6 Distance from 100k  ·  Easy (10 XP)

HR is curious how far each salary is from 100,000. Show **first_name, salary** and **distance**: the absolute difference between salary and 100000 (always positive).

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT first_name, salary, ABS(salary - 100000) AS distance
FROM employees;
```

**Way 2: CASE**

```sql
SELECT first_name, salary,
       CASE WHEN salary >= 100000 THEN salary - 100000 ELSE 100000 - salary END AS distance
FROM employees;
```

</details>

#### 4.7 Black Friday prices  ·  Easy (10 XP)

Everything is 30% off! Show **name, price** and **sale_price** = price minus 30%, **rounded to 2 decimals**, for **active** products only (`is_active = 1`).

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT name, price, ROUND(price * 0.7, 2) AS sale_price
FROM products
WHERE is_active = 1;
```

**Way 2**

```sql
SELECT name, price, ROUND(price - price * 0.30, 2) AS sale_price
FROM products
WHERE is_active = 1;
```

</details>

#### 4.8 Year and month of each order  ·  Easy (10 XP)

Show **order_id**, **order_year** (like `2024`) and **order_month** as 2-digit text (like `03`) for every order.

<details><summary>💡 Hint</summary>

strftime('%Y', …) and strftime('%m', …).

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT order_id,
       strftime('%Y', order_date) AS order_year,
       strftime('%m', order_date) AS order_month
FROM orders;
```

**Way 2: SUBSTR on ISO text**

```sql
SELECT order_id,
       SUBSTR(order_date, 1, 4) AS order_year,
       SUBSTR(order_date, 6, 2) AS order_month
FROM orders;
```

This works because ISO dates always have the same layout. It's quick, but strftime says what you mean.

</details>

#### 4.9 Weekend shoppers in December 2025  ·  Medium (20 XP)

Show **order_id** and **order_date** of orders placed on a **Saturday or Sunday** in **December 2025**.

<details><summary>💡 Hint 1</summary>

`strftime('%w', d)` gives '0' for Sunday … '6' for Saturday, as text.

</details>

<details><summary>💡 Hint 2</summary>

Restrict the date with BETWEEN or LIKE '2025-12%'.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT order_id, order_date
FROM orders
WHERE strftime('%w', order_date) IN ('0', '6')
  AND order_date LIKE '2025-12%';
```

**Way 2: numbers + ranges**

```sql
SELECT order_id, order_date
FROM orders
WHERE CAST(strftime('%w', order_date) AS INTEGER) IN (0, 6)
  AND order_date >= '2025-12-01' AND order_date < '2026-01-01';
```

A half-open range (>= start AND < next start) is the safest date filter: it can use an index and never misses times on the last day.

</details>

#### 4.10 How fast do we deliver?  ·  Medium (20 XP)

For **delivered** orders show **order_id** and **days_to_deliver**: the time between order_date and delivered_date in days, **rounded to 1 decimal**.

<details><summary>💡 Hint</summary>

Subtract two julianday() values.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT order_id,
       ROUND(julianday(delivered_date) - julianday(order_date), 1) AS days_to_deliver
FROM orders
WHERE status = 'delivered';
```

**Way 2: unixepoch**

```sql
SELECT order_id,
       ROUND((unixepoch(delivered_date) - unixepoch(order_date)) / 86400.0, 1) AS days_to_deliver
FROM orders
WHERE status = 'delivered';
```

Seconds ÷ 86400 = days. Note the `.0`, which avoids integer division.

</details>

#### 4.11 Return deadline  ·  Medium (20 XP)

Customers can return items within 30 days of ordering. For **delivered** orders placed in **November 2025**, show **order_id**, **order_day** (date only, `YYYY-MM-DD`) and **return_by** (the date 30 days after order_day).

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT order_id,
       date(order_date) AS order_day,
       date(order_date, '+30 days') AS return_by
FROM orders
WHERE status = 'delivered'
  AND order_date BETWEEN '2025-11-01' AND '2025-11-30 23:59:59';
```

**Way 2: julianday arithmetic**

```sql
SELECT order_id,
       date(order_date) AS order_day,
       date(julianday(date(order_date)) + 30) AS return_by
FROM orders
WHERE status = 'delivered'
  AND strftime('%Y-%m', order_date) = '2025-11';
```

julianday is just a number, so +30 adds 30 days, and date() turns it back into text.

</details>

#### 4.12 Price bands  ·  Easy (10 XP)

Show **name, price** and **band**: `'Budget'` if price is under 50, `'Mid-range'` if under 300, otherwise `'Premium'`.

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
SELECT name, price,
       CASE
         WHEN price < 50 THEN 'Budget'
         WHEN price < 300 THEN 'Mid-range'
         ELSE 'Premium'
       END AS band
FROM products;
```

The order of the WHENs matters: the first true one wins, so the second WHEN doesn't need `price >= 50`.

**Way 2: nested IIF**

```sql
SELECT name, price,
       IIF(price < 50, 'Budget', IIF(price < 300, 'Mid-range', 'Premium')) AS band
FROM products;
```

Works, but nested IIFs get unreadable fast. Prefer CASE.

**Way 3: explicit ranges**

```sql
SELECT name, price,
       CASE
         WHEN price >= 300 THEN 'Premium'
         WHEN price >= 50 AND price < 300 THEN 'Mid-range'
         ELSE 'Budget'
       END AS band
FROM products;
```

</details>

#### 4.13 Friendly order status  ·  Medium (20 XP)

Customers see simpler labels. Show **order_id, status** and **label**: `'Done'` for delivered, `'On the way'` for shipped or processing, `'Problem'` for cancelled or returned.

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1: simple CASE**

```sql
SELECT order_id, status,
       CASE status
         WHEN 'delivered' THEN 'Done'
         WHEN 'shipped' THEN 'On the way'
         WHEN 'processing' THEN 'On the way'
         ELSE 'Problem'
       END AS label
FROM orders;
```

**Way 2: searched CASE + IN**

```sql
SELECT order_id, status,
       CASE
         WHEN status = 'delivered' THEN 'Done'
         WHEN status IN ('shipped', 'processing') THEN 'On the way'
         WHEN status IN ('cancelled', 'returned') THEN 'Problem'
       END AS label
FROM orders;
```

With no ELSE, an unexpected status would show NULL. That's often useful for spotting bad data.

</details>

#### 4.14 No phone? Say so  ·  Easy (10 XP)

Show **customer_id, first_name** and **contact**: the phone number, or the text `'no phone'` if it's missing.

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
SELECT customer_id, first_name, COALESCE(phone, 'no phone') AS contact
FROM customers;
```

**Way 2**

```sql
SELECT customer_id, first_name, IFNULL(phone, 'no phone') AS contact
FROM customers;
```

**Way 3**

```sql
SELECT customer_id, first_name,
       CASE WHEN phone IS NULL THEN 'no phone' ELSE phone END AS contact
FROM customers;
```

</details>

#### 4.15 Best contact method  ·  Medium (20 XP)

Show **customer_id** and **contact**: the phone if they have one, otherwise the email (trimmed and lower case). Keep the phone exactly as stored.

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT customer_id, COALESCE(phone, LOWER(TRIM(email))) AS contact
FROM customers;
```

COALESCE can take any number of fallbacks, e.g. COALESCE(mobile, phone, email, 'unknown').

**Way 2**

```sql
SELECT customer_id,
       IIF(phone IS NULL, LOWER(TRIM(email)), phone) AS contact
FROM customers;
```

</details>

#### 4.16 Treat 0 as 'no minimum'  ·  Medium (20 XP)

In `coupons`, `min_order_value = 0` really means "no minimum". Show **coupon_code** and **min_order**, which is NULL when the minimum is 0 and the value otherwise.

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT coupon_code, NULLIF(min_order_value, 0) AS min_order
FROM coupons;
```

NULLIF(a, b) is a shortcut for CASE WHEN a = b THEN NULL ELSE a END.

**Way 2**

```sql
SELECT coupon_code,
       CASE WHEN min_order_value = 0 THEN NULL ELSE min_order_value END AS min_order
FROM coupons;
```

</details>

#### 4.17 Monday of the week  ·  Hard (35 XP)

Weekly reports start on Monday. For orders placed in **December 2025** show **order_id**, **order_day** (`YYYY-MM-DD`) and **week_start**: the date of the Monday on or before order_day.

<details><summary>💡 Hint 1</summary>

The modifier `'weekday 1'` moves *forward* to the next Monday (or stays if it's already Monday).

</details>

<details><summary>💡 Hint 2</summary>

So go back 6 days first, then move forward to Monday.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT order_id,
       date(order_date) AS order_day,
       date(order_date, '-6 days', 'weekday 1') AS week_start
FROM orders
WHERE order_date >= '2025-12-01' AND order_date < '2026-01-01';
```

**Way 2: maths with %w**

```sql
SELECT order_id,
       date(order_date) AS order_day,
       date(order_date, '-' || ((CAST(strftime('%w', order_date) AS INTEGER) + 6) % 7) || ' days') AS week_start
FROM orders
WHERE strftime('%Y-%m', order_date) = '2025-12';
```

(%w + 6) % 7 is how many days we are past Monday (Mon→0 … Sun→6). Build the modifier text like '-3 days'.

</details>

#### 4.18 Age at signup  ·  Hard (35 XP)

Marketing wants each customer's age (whole years) on the day they signed up. For customers with a known birth_date show **customer_id, birth_date, signup_date** and **age**.
      Age = signup year − birth year, minus 1 if the birthday hadn't happened yet that year.

<details><summary>💡 Hint 1</summary>

Compare month-day text: strftime('%m-%d', signup_date) < strftime('%m-%d', birth_date).

</details>

<details><summary>💡 Hint 2</summary>

In SQLite a comparison is 1 (true) or 0 (false), so you can subtract it, or use a CASE.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT customer_id, birth_date, signup_date,
       CAST(strftime('%Y', signup_date) AS INTEGER) - CAST(strftime('%Y', birth_date) AS INTEGER)
         - CASE WHEN strftime('%m-%d', signup_date) < strftime('%m-%d', birth_date) THEN 1 ELSE 0 END AS age
FROM customers
WHERE birth_date IS NOT NULL;
```

**Way 2: SUBSTR + boolean maths**

```sql
SELECT customer_id, birth_date, signup_date,
       SUBSTR(signup_date, 1, 4) - SUBSTR(birth_date, 1, 4)
         - (SUBSTR(signup_date, 6, 5) < SUBSTR(birth_date, 6, 5)) AS age
FROM customers
WHERE birth_date IS NOT NULL;
```

SQLite converts '2024' to a number automatically for `-`, and `(a < b)` is 0 or 1. Short, but SQLite-specific.

</details>

#### 4.19 BOSS: Email data-quality report  ·  Boss (60 XP)

The CRM team wants to fix bad emails. List customers whose stored email is **not already clean** (it differs from its trimmed, lower-case version). Columns:

- **customer_id**
- **clean_email**: trimmed and lower case
- **domain**: the part of clean_email after the @
- **issue**: `'extra spaces'` if the stored email has leading/trailing spaces, otherwise `'capital letters'`

Sort by customer_id.

*Row order matters.*

<details><summary>💡 Hint 1</summary>

Filter: WHERE email <> LOWER(TRIM(email)).

</details>

<details><summary>💡 Hint 2</summary>

Spaces test: email <> TRIM(email), or compare LENGTHs.

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
SELECT customer_id,
       LOWER(TRIM(email)) AS clean_email,
       SUBSTR(LOWER(TRIM(email)), INSTR(LOWER(TRIM(email)), '@') + 1) AS domain,
       CASE WHEN email <> TRIM(email) THEN 'extra spaces' ELSE 'capital letters' END AS issue
FROM customers
WHERE email <> LOWER(TRIM(email))
ORDER BY customer_id;
```

**Way 2: LENGTH comparison**

```sql
SELECT customer_id,
       LOWER(TRIM(email)) AS clean_email,
       LOWER(RTRIM(SUBSTR(email, INSTR(email, '@') + 1))) AS domain,
       IIF(LENGTH(email) > LENGTH(TRIM(email)), 'extra spaces', 'capital letters') AS issue
FROM customers
WHERE email <> LOWER(TRIM(email))
ORDER BY customer_id;
```

**Way 3: preview: World 9 (CTE)**

```sql
WITH e AS (
  SELECT customer_id, email, LOWER(TRIM(email)) AS clean
  FROM customers
)
SELECT customer_id, clean, SUBSTR(clean, INSTR(clean, '@') + 1),
       CASE WHEN email <> TRIM(email) THEN 'extra spaces' ELSE 'capital letters' END
FROM e
WHERE email <> clean
ORDER BY customer_id;
```

A CTE calculates `clean` once, so you don't repeat LOWER(TRIM(email)) three times.

</details>

---

<a id="world-5"></a>
## World 5: 📊 GROUP BY: Summarising Data

*Count, sum and average. Turn thousands of rows into a report.*

**Keywords:** `COUNT` `COUNT(DISTINCT)` `SUM` `AVG` `MIN` `MAX` `TOTAL` `GROUP_CONCAT` `GROUP BY` `HAVING` `FILTER`

### 📖 Lesson

So far every query returned one output row per input row. Managers rarely want 1,780 order rows, though. They ask *"how many orders per month?"* or *"what's the revenue per product?"*.
**Aggregate functions** squash many rows into one value, and **GROUP BY** decides which rows get squashed together.

#### 1. Aggregate functions

| Function | Returns | NULLs? |
|---|---|---|
| `COUNT(*)` | Number of rows | Counts every row, NULLs included |
| `COUNT(col)` | Number of rows where col is **not NULL** | Skips NULLs |
| `COUNT(DISTINCT col)` | Number of different non-NULL values | Skips NULLs |
| `SUM(col)` | Total | Skips NULLs. All NULL (or no rows) → **NULL** |
| `TOTAL(col)` | Like SUM but returns 0.0 instead of NULL (SQLite only) |  |
| `AVG(col)` | Average = SUM / COUNT(col) | Skips NULLs. They are **not** counted as 0 |
| `MIN(col)` / `MAX(col)` | Smallest / largest (also works on text and dates) | Skips NULLs |
| `GROUP_CONCAT(col, sep)` | Glues the values into one text: `'a, b, c'` | Skips NULLs |

```sql
SELECT COUNT(*)            AS customers,
       COUNT(phone)        AS with_phone,
       COUNT(DISTINCT country) AS countries,
       MIN(signup_date)    AS first_signup,
       MAX(signup_date)    AS last_signup
FROM customers;
```

Without GROUP BY, the whole table is **one group**, so you always get exactly one row back, even from an empty table.

> ⚠️ **NULLs and AVG:** one supplier has no rating. `AVG(rating)` divides by 10 (the rated suppliers), not 11. If "unrated" should count as 0, write `AVG(COALESCE(rating, 0))`. Run this to see the difference:

```sql
SELECT AVG(rating), SUM(rating) / COUNT(*), AVG(COALESCE(rating, 0)), COUNT(*), COUNT(rating)
FROM suppliers;
```

> ℹ️ **AVG of integers:** SQLite's AVG always returns a decimal. In PostgreSQL, `AVG(int)` returns numeric and is fine, but in SQL Server `AVG(int)` returns an **integer** (4.6 becomes 4). Hand-made averages like `SUM(x)/COUNT(*)` hit integer division everywhere, so multiply by `1.0`.

#### 2. GROUP BY

```sql
SELECT group_column, AGG(other_column)
FROM table
GROUP BY group_column;
```

GROUP BY sorts rows into buckets with the same value, and each bucket becomes one output row:

```sql
SELECT country, COUNT(*) AS customers
FROM customers
GROUP BY country;
```

Group by **several columns** to get one row per unique combination:

```sql
SELECT country, loyalty_tier, COUNT(*) AS customers
FROM customers
GROUP BY country, loyalty_tier
ORDER BY country, loyalty_tier;
```

NULL forms its own group (see the rows with an empty loyalty_tier above). You can also group by an **expression**:

```sql
SELECT strftime('%Y-%m', order_date) AS month, COUNT(*) AS orders
FROM orders
GROUP BY strftime('%Y-%m', order_date)
ORDER BY month;
```

> ⚠️ **The golden rule:** every column in SELECT must either be in GROUP BY or be inside an aggregate function.
> `SELECT country, city, COUNT(*) FROM customers GROUP BY country` asks for one row per country, so which city should it show?
> PostgreSQL, SQL Server and Oracle reject this with an error. MySQL rejects it by default (ONLY_FULL_GROUP_BY). **SQLite silently picks a random city.** Don't rely on that.

#### 3. HAVING: filter groups

`WHERE` filters **rows before** grouping. `HAVING` filters **groups after** grouping, so it can use aggregates:

```sql
SELECT customer_id, COUNT(*) AS orders
FROM orders
WHERE status = 'delivered'          -- 1. keep only delivered rows
GROUP BY customer_id                -- 2. one bucket per customer
HAVING COUNT(*) >= 40              -- 3. keep only big buckets
ORDER BY orders DESC;
```

> 💡 Ask yourself: "can I decide this from a single row?" If yes, use WHERE (it's also faster, since fewer rows get grouped). If you need the count, sum or average of a group, use HAVING.

#### 4. Conditional aggregation

Count or sum only some rows inside each group, giving several numbers in one pass. It's one of the most useful tricks in SQL:

```sql
SELECT strftime('%Y', order_date) AS year,
       COUNT(*) AS all_orders,
       SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled,
       COUNT(CASE WHEN status = 'returned' THEN 1 END)        AS returned,   -- no ELSE → NULL → not counted
       COUNT(*) FILTER (WHERE coupon_code IS NOT NULL)        AS with_coupon -- standard SQL FILTER clause
FROM orders
GROUP BY year;
```

The `FILTER (WHERE …)` clause works in SQLite and PostgreSQL. The `CASE` version works everywhere. In SQLite and MySQL, `SUM(status = 'cancelled')` also works because a true comparison equals 1.

#### 5. GROUP_CONCAT / STRING_AGG

```sql
SELECT department, COUNT(*) AS people,
       GROUP_CONCAT(first_name, ', ' ORDER BY first_name) AS names
FROM employees
GROUP BY department;
```

PostgreSQL and SQL Server call it `STRING_AGG(col, ', ')` (SQLite accepts that name too), and MySQL uses `GROUP_CONCAT(col SEPARATOR ', ')`. Add `ORDER BY` inside to control the order.

#### 6. The logical order of a query

This is the order you **write** a query in:

```sql
SELECT … FROM … WHERE … GROUP BY … HAVING … ORDER BY … LIMIT …
```

And this is the order the database **runs** it in:

| # | Step | What happens |
|---|---|---|
| 1 | `FROM` (and JOINs) | Get the rows |
| 2 | `WHERE` | Throw away rows |
| 3 | `GROUP BY` | Make buckets |
| 4 | `HAVING` | Throw away buckets |
| 5 | `SELECT` | Compute output columns and aliases |
| 6 | `DISTINCT` | Remove duplicate output rows |
| 7 | `ORDER BY` | Sort (aliases are allowed here) |
| 8 | `LIMIT / OFFSET` | Cut |

That's why `WHERE COUNT(*) > 5` is an error (no groups exist yet at step 2), and why `WHERE my_alias > 5` fails in PostgreSQL and SQL Server (aliases are created at step 5).
SQLite is lenient and also accepts aliases in WHERE, GROUP BY and HAVING, but write portable SQL when you can.

### 🎯 Challenges

#### 5.1 How big is ShopVerse?  ·  Easy (10 XP)

Return one row with three columns: **total_orders** (number of rows in orders) and **first_order** and **last_order** (earliest and latest order_date).

<details><summary>✅ Solution</summary>

**Way 1**

```sql
SELECT COUNT(*) AS total_orders, MIN(order_date) AS first_order, MAX(order_date) AS last_order
FROM orders;
```

</details>

#### 5.2 Who left a phone number?  ·  Easy (10 XP)

Show **total_customers**, **with_phone** and **without_phone** as one row.

<details><summary>💡 Hint</summary>

COUNT(*) counts all rows, but COUNT(phone) skips NULLs.

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
SELECT COUNT(*) AS total_customers,
       COUNT(phone) AS with_phone,
       COUNT(*) - COUNT(phone) AS without_phone
FROM customers;
```

**Way 2: conditional SUM**

```sql
SELECT COUNT(*),
       SUM(CASE WHEN phone IS NOT NULL THEN 1 ELSE 0 END),
       SUM(CASE WHEN phone IS NULL THEN 1 ELSE 0 END)
FROM customers;
```

**Way 3: FILTER**

```sql
SELECT COUNT(*),
       COUNT(*) FILTER (WHERE phone IS NOT NULL),
       COUNT(*) FILTER (WHERE phone IS NULL)
FROM customers;
```

</details>

#### 5.3 Price statistics  ·  Easy (10 XP)

For **active** products show **cheapest**, **most_expensive** and **avg_price** (rounded to 2 decimals).

<details><summary>✅ Solution</summary>

**Way 1**

```sql
SELECT MIN(price) AS cheapest, MAX(price) AS most_expensive, ROUND(AVG(price), 2) AS avg_price
FROM products
WHERE is_active = 1;
```

</details>

#### 5.4 Customers per country  ·  Easy (10 XP)

Show **country** and **customers** (how many customers live there), biggest country first.

*Row order matters.*

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT country, COUNT(*) AS customers
FROM customers
GROUP BY country
ORDER BY customers DESC;
```

**Way 2: ORDER BY the aggregate**

```sql
SELECT country, COUNT(customer_id)
FROM customers
GROUP BY country
ORDER BY COUNT(customer_id) DESC;
```

COUNT(customer_id) = COUNT(*) here because a primary key is never NULL.

</details>

#### 5.5 How many customers actually bought?  ·  Medium (20 XP)

Using only the `orders` table, return one number: **buyers**, the number of **different** customers who placed at least one order.

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT COUNT(DISTINCT customer_id) AS buyers
FROM orders;
```

**Way 2: preview: World 7**

```sql
SELECT COUNT(*)
FROM (SELECT DISTINCT customer_id FROM orders);
```

Make the distinct list first, then count it.

</details>

#### 5.6 Orders by year and status  ·  Medium (20 XP)

Show **year** (text like `2024`), **status** and **orders** (count), sorted by year then status.

*Row order matters.*

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT strftime('%Y', order_date) AS year, status, COUNT(*) AS orders
FROM orders
GROUP BY strftime('%Y', order_date), status
ORDER BY year, status;
```

**Way 2: GROUP BY positions**

```sql
SELECT SUBSTR(order_date, 1, 4), status, COUNT(*)
FROM orders
GROUP BY 1, 2
ORDER BY 1, 2;
```

`GROUP BY 1, 2` means the 1st and 2nd SELECT columns. It's handy for exploring; in production code names are clearer.

</details>

#### 5.7 Top 5 products by revenue  ·  Medium (20 XP)

Using `order_items`, show **product_id** and **revenue** (sum of quantity × unit_price × (1 − discount), rounded to 2 decimals) for the **5** products with the highest revenue, highest first.

*Row order matters.*

<details><summary>✅ Solution</summary>

**Way 1**

```sql
SELECT product_id,
       ROUND(SUM(quantity * unit_price * (1 - discount)), 2) AS revenue
FROM order_items
GROUP BY product_id
ORDER BY revenue DESC
LIMIT 5;
```

</details>

#### 5.8 Loyal customers  ·  Medium (20 XP)

Show **customer_id** and **orders** for customers with **40 or more** orders (any status), most orders first, ties broken by customer_id.

*Row order matters.*

<details><summary>💡 Hint</summary>

Filtering on a COUNT needs HAVING, not WHERE.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT customer_id, COUNT(*) AS orders
FROM orders
GROUP BY customer_id
HAVING COUNT(*) >= 40
ORDER BY orders DESC, customer_id;
```

**Way 2: preview: World 7**

```sql
SELECT customer_id, orders
FROM (SELECT customer_id, COUNT(*) AS orders FROM orders GROUP BY customer_id)
WHERE orders >= 40
ORDER BY orders DESC, customer_id;
```

Wrap the grouped query, and the count becomes an ordinary column you can use in WHERE.

</details>

#### 5.9 WHERE or HAVING?  ·  Medium (20 XP)

VIP-heavy cities: count customers with loyalty tier **Gold or Platinum** per **city**, and keep only cities with **at least 4** such customers. Columns: **city, vip_customers**.

<details><summary>💡 Hint</summary>

The tier filter is about single rows, so it goes in WHERE. The 'at least 4' is about groups, so it goes in HAVING.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT city, COUNT(*) AS vip_customers
FROM customers
WHERE loyalty_tier IN ('Gold', 'Platinum')
GROUP BY city
HAVING COUNT(*) >= 4;
```

**Way 2: conditional count in HAVING**

```sql
SELECT city, SUM(loyalty_tier IN ('Gold', 'Platinum')) AS vip_customers
FROM customers
GROUP BY city
HAVING SUM(loyalty_tier IN ('Gold', 'Platinum')) >= 4;
```

This also works, but it groups every customer first. Filtering early with WHERE is simpler and faster.

</details>

#### 5.10 Monthly orders in 2025  ·  Medium (20 XP)

Show **month** (text like `2025-01`) and **orders** for every month of **2025**, in calendar order.

*Row order matters.*

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT strftime('%Y-%m', order_date) AS month, COUNT(*) AS orders
FROM orders
WHERE order_date >= '2025-01-01' AND order_date < '2026-01-01'
GROUP BY month
ORDER BY month;
```

**Way 2**

```sql
SELECT SUBSTR(order_date, 1, 7) AS month, COUNT(*)
FROM orders
WHERE order_date LIKE '2025%'
GROUP BY SUBSTR(order_date, 1, 7)
ORDER BY 1;
```

</details>

#### 5.11 Best-rated products  ·  Medium (20 XP)

Using `reviews`, show **product_id**, **reviews** (count) and **avg_rating** (rounded to 2 decimals) for products with **at least 15 reviews**, best average first.

*Row order matters.*

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT product_id, COUNT(*) AS reviews, ROUND(AVG(rating), 2) AS avg_rating
FROM reviews
GROUP BY product_id
HAVING COUNT(*) >= 15
ORDER BY avg_rating DESC;
```

**Way 2: manual average**

```sql
SELECT product_id, COUNT(*), ROUND(SUM(rating) * 1.0 / COUNT(*), 2) AS a
FROM reviews
GROUP BY product_id
HAVING COUNT(*) >= 15
ORDER BY a DESC;
```

rating is INTEGER, so without the `* 1.0` you'd get integer division (4.27 → 4).

</details>

#### 5.12 Payment method success rate  ·  Hard (35 XP)

For each payment **method** show **attempts** (all rows), **successful** (status = 'success'), **failed** (status = 'failed') and **success_rate** = successful ÷ attempts × 100, rounded to 2 decimals.

<details><summary>💡 Hint 1</summary>

Conditional aggregation: SUM(CASE WHEN status = 'success' THEN 1 ELSE 0 END).

</details>

<details><summary>💡 Hint 2</summary>

Beware integer division in the rate: use 100.0.

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
SELECT method,
       COUNT(*) AS attempts,
       SUM(CASE WHEN status = 'success' THEN 1 ELSE 0 END) AS successful,
       SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed,
       ROUND(100.0 * SUM(CASE WHEN status = 'success' THEN 1 ELSE 0 END) / COUNT(*), 2) AS success_rate
FROM payments
GROUP BY method;
```

**Way 2: FILTER clause**

```sql
SELECT method,
       COUNT(*),
       COUNT(*) FILTER (WHERE status = 'success'),
       COUNT(*) FILTER (WHERE status = 'failed'),
       ROUND(100.0 * COUNT(*) FILTER (WHERE status = 'success') / COUNT(*), 2)
FROM payments
GROUP BY method;
```

**Way 3: boolean SUM + AVG**

```sql
SELECT method,
       COUNT(*),
       SUM(status = 'success'),
       SUM(status = 'failed'),
       ROUND(AVG(status = 'success') * 100, 2)
FROM payments
GROUP BY method;
```

The average of a list of 0/1 values is the fraction of 1s. It's a neat trick (SQLite/MySQL).

</details>

#### 5.13 Who works where?  ·  Medium (20 XP)

Show **department**, **headcount**, **avg_salary** (rounded to 0 decimals) and **names**: the first names of everyone in the department, alphabetically, separated by `', '` (comma + space). Sort by department.

*Row order matters.*

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT department,
       COUNT(*) AS headcount,
       ROUND(AVG(salary)) AS avg_salary,
       GROUP_CONCAT(first_name, ', ' ORDER BY first_name) AS names
FROM employees
GROUP BY department
ORDER BY department;
```

**Way 2: STRING_AGG**

```sql
SELECT department, COUNT(*), ROUND(AVG(salary), 0),
       STRING_AGG(first_name, ', ' ORDER BY first_name)
FROM employees
GROUP BY department
ORDER BY department;
```

STRING_AGG is the PostgreSQL / SQL Server name. SQLite 3.44+ accepts both.

</details>

#### 5.14 Brands with a real range  ·  Medium (20 XP)

Among **active** products that **have a brand**, show **brand**, **products** (count) and **avg_price** (2 decimals) for brands with **3 or more** products. Sort by products descending, then brand A→Z.

*Row order matters.*

<details><summary>✅ Solution</summary>

**Way 1**

```sql
SELECT brand, COUNT(*) AS products, ROUND(AVG(price), 2) AS avg_price
FROM products
WHERE is_active = 1 AND brand IS NOT NULL
GROUP BY brand
HAVING COUNT(*) >= 3
ORDER BY products DESC, brand;
```

</details>

#### 5.15 Fair average rating  ·  Hard (35 XP)

One supplier has no rating yet. Return one row with: **avg_rated** (average over rated suppliers only) and **avg_all** (average where an unrated supplier counts as 0), both rounded to 2 decimals.

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
SELECT ROUND(AVG(rating), 2) AS avg_rated,
       ROUND(AVG(COALESCE(rating, 0)), 2) AS avg_all
FROM suppliers;
```

**Way 2: SUM / COUNT**

```sql
SELECT ROUND(SUM(rating) / COUNT(rating), 2),
       ROUND(SUM(rating) / COUNT(*), 2)
FROM suppliers;
```

AVG(x) = SUM(x)/COUNT(x). Divide by COUNT(*) instead and the NULL rows count as zeros. rating is REAL, so there's no integer-division problem here.

**Way 3: TOTAL**

```sql
SELECT ROUND(AVG(rating), 2), ROUND(TOTAL(rating) / COUNT(*), 2)
FROM suppliers;
```

</details>

#### 5.16 Whale orders  ·  Hard (35 XP)

Using `order_items`, find orders worth more than **5000**. Show **order_id**, **lines** (number of item rows), **units** (total quantity) and **order_value** (net line revenue, 2 decimals). Biggest first.

*Row order matters.*

<details><summary>✅ Solution</summary>

**Way 1**

```sql
SELECT order_id,
       COUNT(*) AS lines,
       SUM(quantity) AS units,
       ROUND(SUM(quantity * unit_price * (1 - discount)), 2) AS order_value
FROM order_items
GROUP BY order_id
HAVING SUM(quantity * unit_price * (1 - discount)) > 5000
ORDER BY order_value DESC;
```

Repeating the expression in HAVING is portable. SQLite also lets you write `HAVING order_value > 5000`.

</details>

#### 5.17 BOSS: The yearly scorecard  ·  Boss (60 XP)

The CEO wants one row per **year** from the `orders` table, sorted by year, with:

- **year** (text, e.g. `2023`)
- **orders**: all orders
- **customers**: different customers who ordered
- **delivered**, **cancelled**, **returned**: counts by status
- **cancel_rate**: cancelled ÷ orders × 100, 2 decimals
- **coupon_orders**: orders that used any coupon code
- **avg_shipping**: average shipping_fee, 2 decimals

*Row order matters.*

<details><summary>💡 Hint 1</summary>

Group by the year expression.

</details>

<details><summary>💡 Hint 2</summary>

COUNT(coupon_code) only counts non-NULL codes.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT strftime('%Y', order_date) AS year,
       COUNT(*) AS orders,
       COUNT(DISTINCT customer_id) AS customers,
       SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) AS delivered,
       SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled,
       SUM(CASE WHEN status = 'returned' THEN 1 ELSE 0 END) AS returned,
       ROUND(100.0 * SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) / COUNT(*), 2) AS cancel_rate,
       COUNT(coupon_code) AS coupon_orders,
       ROUND(AVG(shipping_fee), 2) AS avg_shipping
FROM orders
GROUP BY strftime('%Y', order_date)
ORDER BY year;
```

**Way 2: FILTER + boolean tricks**

```sql
SELECT SUBSTR(order_date, 1, 4) AS year,
       COUNT(*),
       COUNT(DISTINCT customer_id),
       COUNT(*) FILTER (WHERE status = 'delivered'),
       COUNT(*) FILTER (WHERE status = 'cancelled'),
       COUNT(*) FILTER (WHERE status = 'returned'),
       ROUND(AVG(status = 'cancelled') * 100, 2),
       SUM(coupon_code IS NOT NULL),
       ROUND(AVG(shipping_fee), 2)
FROM orders
GROUP BY year
ORDER BY year;
```

</details>

---

<a id="world-6"></a>
## World 6: 🔗 JOINs: Combining Tables

*Link customers, orders, products and more. This is where SQL gets powerful.*

**Keywords:** `JOIN` `INNER JOIN` `ON` `USING` `LEFT JOIN` `RIGHT JOIN` `FULL OUTER JOIN` `CROSS JOIN` `self join` `anti-join` `aliases`

### 📖 Lesson

Your manager asks: *"Which **category** earns the most?"* The answer is spread over 4 tables: `orders`, `order_items`, `products` and `categories`.
A **JOIN** puts rows from different tables side by side, so you can answer questions like this.

#### 1. Why is the data split into tables?

Imagine putting everything in one giant sheet: every order line would repeat the customer's name, email and city, plus the product's name, brand and category.
If a customer changes their email, you'd have to fix hundreds of rows, and one missed row means the data is now inconsistent.

So databases are **normalised**: every fact is stored **once**, in the table where it belongs, and tables point at each other with **keys**.

- **Primary key (PK)**: uniquely identifies a row. `customers.customer_id`.
- **Foreign key (FK)**: a column holding another table's PK. `orders.customer_id` says *which* customer placed the order.

A JOIN follows those pointers back. Joining on the PK = FK pair is the most common pattern by far.

#### 2. INNER JOIN … ON

```sql
SELECT columns
FROM table_a
INNER JOIN table_b ON table_a.some_col = table_b.some_col;
```

For every pair of rows where the `ON` condition is true, you get one combined row. Rows with **no match are dropped** from both sides. `JOIN` on its own means `INNER JOIN`.

| products (simplified) |  | categories |  | INNER JOIN result |
|---|---|---|---|---|
| Nova X1 | cat 2 | ⟶ | 2 | Phones | ⟶ | Nova X1 | Phones |
| AeroBook 14 | cat 3 | 3 | Laptops | AeroBook 14 | Laptops |
| Pixelite 8 | cat 2 | 18 | Gaming | Pixelite 8 | Phones |
|  |  |  |  | *Gaming has no products, so it disappears* |

```sql
SELECT products.name, categories.name
FROM products
JOIN categories ON products.category_id = categories.category_id;
```

##### Table aliases and qualified columns

Writing full table names gets long, so give each table a short **alias** right after its name (the `AS` is optional here):

```sql
SELECT p.name AS product, c.name AS category, p.price
FROM products AS p
JOIN categories c ON p.category_id = c.category_id;
```

`p.name` is a **qualified** column name: "the name column of p". Both tables have a column called `name`, so leaving out the prefix causes an error:

> ⚠️ `ambiguous column name: name` means two joined tables both have that column. Prefix it with the alias, e.g. `p.name`.
> Good habit: in a join query, prefix **every** column, even the unambiguous ones. It makes the query easier to read.

##### USING: a shortcut when the column names are identical

```sql
SELECT o.order_id, o.order_date, c.first_name, c.last_name
FROM orders o
JOIN customers c USING (customer_id)
LIMIT 5;
```

`USING (customer_id)` = `ON o.customer_id = c.customer_id`, and the result has only one `customer_id` column. It works only when both columns have exactly the same name.
(Not supported in SQL Server.)

> ⚠️ **NATURAL JOIN** automatically joins on *every* column with the same name. Here `products` and `categories` both have `name`, so a NATURAL JOIN would also require the product name to equal the category name, and you'd silently get nothing.
> Avoid it: be explicit with `ON` or `USING`.

#### 3. LEFT JOIN: keep everything on the left

`LEFT JOIN` (or `LEFT OUTER JOIN`) keeps **every row of the left table**. When there is no match on the right, the right-side columns are filled with **NULL**.

| customers | orders | customers LEFT JOIN orders |
|---|---|---|
| 1 | Aarav | 101 | cust 1 | 1 | Aarav | 101 |
| 2 | Emma | 102 | cust 1 | 1 | Aarav | 102 |
| 3 | Saga | 103 | cust 2 | 2 | Emma | 103 |
|  |  |  |  | 3 | Saga | NULL |

```sql
SELECT c.customer_id, c.first_name, o.order_id
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.customer_id
ORDER BY c.customer_id
LIMIT 15;
```

##### The anti-join: "who has NO …?"

Rows where the right side came back NULL are exactly the rows with **no match**. Filter for them with `IS NULL` on a right-side column that is never NULL on a real match (the key is best):

```sql
-- customers who never placed an order
SELECT c.customer_id, c.first_name, c.last_name
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.customer_id
WHERE o.order_id IS NULL;
```

This pattern, **LEFT JOIN + IS NULL**, is called an **anti-join**. You'll see two other ways to write it later: `NOT EXISTS` (World 7) and `EXCEPT` (World 8).

##### ⚠️ The #1 LEFT JOIN trap: filtering the right table in WHERE

Task: every Swedish customer and their **cancelled** orders, keeping customers who have none.

```sql
-- WRONG: the WHERE throws away every customer whose o.status is NULL,
-- which quietly turns the LEFT JOIN back into an INNER JOIN
SELECT c.first_name, o.order_id
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.customer_id
WHERE c.country = 'Sweden' AND o.status = 'cancelled';
```

```sql
-- RIGHT: conditions on the RIGHT table go in ON,
-- conditions on the LEFT table go in WHERE
SELECT c.first_name, o.order_id
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.customer_id AND o.status = 'cancelled'
WHERE c.country = 'Sweden';
```

> 💡 How to remember it: `ON` decides *which rows match*. `WHERE` runs *after* the join and removes rows from the result. With an INNER JOIN the two give the same answer. With an OUTER JOIN they don't.

##### COUNT with LEFT JOIN

To count matches including zeros, count a **right-side column**. `COUNT(*)` counts the NULL-filled row as 1:

```sql
SELECT cat.name, COUNT(p.product_id) AS products, COUNT(*) AS wrong_count
FROM categories cat
LEFT JOIN products p ON p.category_id = cat.category_id
GROUP BY cat.category_id, cat.name;
```

#### 4. RIGHT JOIN, FULL OUTER JOIN, CROSS JOIN

| Join | Keeps |
|---|---|
| `A INNER JOIN B` | only matching pairs |
| `A LEFT JOIN B` | all of A, plus matches from B (NULL if none) |
| `A RIGHT JOIN B` | all of B, plus matches from A. Same as `B LEFT JOIN A` |
| `A FULL OUTER JOIN B` | all of A **and** all of B, matched where possible, NULLs elsewhere |
| `A CROSS JOIN B` | every row of A paired with every row of B (rows A × rows B). No ON |

RIGHT JOIN is rarely used, because people usually swap the tables and write a LEFT JOIN. FULL OUTER JOIN is great for **reconciliation**: "what's in list A but not B, and vice versa?"
(Older SQLite versions and MySQL don't support FULL JOIN. In MySQL you emulate it with a LEFT JOIN UNION a RIGHT JOIN.)

```sql
-- every coupon code in the coupons table AND every code used on orders
SELECT DISTINCT c.coupon_code AS in_coupon_table, o.coupon_code AS used_on_orders
FROM coupons c
FULL OUTER JOIN orders o ON o.coupon_code = c.coupon_code
WHERE c.coupon_code IS NOT NULL OR o.coupon_code IS NOT NULL;
```

```sql
-- CROSS JOIN: 3 devices x 8 coupons = 24 rows
SELECT d.device, c.coupon_code
FROM (SELECT 'mobile' AS device UNION ALL SELECT 'desktop' UNION ALL SELECT 'tablet') d
CROSS JOIN coupons c;
```

> ⚠️ If you forget the ON condition, or join on the wrong column, you get an accidental cross join: 1780 orders × 3414 items = 6 million rows. If a count looks huge, check your join conditions.

#### 5. SELF JOIN: a table joined to itself

`employees.manager_id` points to another row in the *same* table. To get the manager's name, join the table to itself using two different aliases:

```sql
SELECT e.first_name AS employee, e.job_title,
       m.first_name AS manager, m.job_title AS manager_title
FROM employees e
LEFT JOIN employees m ON m.employee_id = e.manager_id;
```

It's a LEFT JOIN, so the CEO (no manager) still appears, with a NULL manager. `customers.referred_by` works the same way.

#### 6. Joining many tables

Just keep adding JOINs. Each new table joins to one already in the query. Follow the arrows in the schema:

```sql
SELECT c.first_name, o.order_id, o.order_date, p.name AS product, cat.name AS category, oi.quantity
FROM customers c
JOIN orders o        ON o.customer_id = c.customer_id
JOIN order_items oi  ON oi.order_id   = o.order_id
JOIN products p      ON p.product_id  = oi.product_id
JOIN categories cat  ON cat.category_id = p.category_id
WHERE o.order_id = 500;
```

##### JOIN + GROUP BY

```sql
SELECT cat.name AS category,
       ROUND(SUM(oi.quantity * oi.unit_price * (1 - oi.discount)), 2) AS revenue
FROM order_items oi
JOIN products p     ON p.product_id = oi.product_id
JOIN categories cat ON cat.category_id = p.category_id
GROUP BY cat.category_id, cat.name
ORDER BY revenue DESC;
```

##### ⚠️ The fan-out (double counting) trap

An order has many items **and** many payments. Join orders to *both* and each item gets paired with each payment.
An order with 3 items and 2 payments becomes 6 rows, and your SUM of payments comes out 3× too big.

```sql
-- order 12: compare the true numbers with the fanned-out join
SELECT o.order_id, COUNT(*) AS joined_rows,
       COUNT(DISTINCT oi.order_item_id) AS items,
       COUNT(DISTINCT p.payment_id) AS payments,
       SUM(p.amount) AS inflated_payment_sum
FROM orders o
JOIN order_items oi ON oi.order_id = o.order_id
JOIN payments p     ON p.order_id = o.order_id
WHERE o.order_id IN (12, 13, 14)
GROUP BY o.order_id;
```

> 💡 The fix: aggregate each "many" table **separately first** (in subqueries or CTEs, Worlds 7 and 9), then join the totals. Rule of thumb: never SUM across two different one-to-many joins at once.

#### 7. Non-equi joins

The ON condition doesn't have to be `=`. Any true/false expression works, for example "the order date falls inside the coupon's valid period":

```sql
SELECT o.order_id, o.order_date, c.coupon_code
FROM orders o
JOIN coupons c ON date(o.order_date) BETWEEN c.valid_from AND c.valid_to
WHERE o.order_id = 900;
```

#### 8. Old-style comma joins

You will see this in older code:

```sql
SELECT p.name, c.name
FROM products p, categories c
WHERE p.category_id = c.category_id;
```

A comma is a CROSS JOIN, and the WHERE turns it into an inner join. It works, but if you forget the WHERE line you get a cross join of everything. Prefer explicit `JOIN … ON`.

> ℹ️ **Logical order so far:** FROM + JOINs → WHERE → GROUP BY → HAVING → SELECT → DISTINCT → ORDER BY → LIMIT.

### 🎯 Challenges

#### 6.1 Products with their category  ·  Easy (10 XP)

The catalogue team wants every product's **name** next to its **category name**. Columns: `product, category`.

<details><summary>💡 Hint</summary>

Join `products` to `categories` on `category_id`. Both tables have a `name` column, so prefix them.

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
SELECT p.name AS product, c.name AS category
FROM products p
JOIN categories c ON c.category_id = p.category_id;
```

**Way 2: USING**

```sql
SELECT p.name AS product, c.name AS category
FROM products p
JOIN categories c USING (category_id);
```

The column has the same name in both tables, so USING works.

**Way 3: old comma style**

```sql
SELECT p.name, c.name
FROM products p, categories c
WHERE p.category_id = c.category_id;
```

Same result, but explicit JOIN is preferred.

</details>

#### 6.2 Who returned what?  ·  Easy (10 XP)

Support is reviewing **returned** orders. Show **order_id, order_date, first_name, last_name** of the customer for every order with status `'returned'`.

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT o.order_id, o.order_date, c.first_name, c.last_name
FROM orders o
JOIN customers c ON c.customer_id = o.customer_id
WHERE o.status = 'returned';
```

**Way 2: USING**

```sql
SELECT order_id, order_date, first_name, last_name
FROM orders
JOIN customers USING (customer_id)
WHERE status = 'returned';
```

Unprefixed columns work here because no column name is ambiguous, but prefixes are still easier to read.

</details>

#### 6.3 Inside order #1000  ·  Easy (10 XP)

A customer is calling about order **1000**. Show each line: **product name, quantity, unit_price**.

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT p.name, oi.quantity, oi.unit_price
FROM order_items oi
JOIN products p ON p.product_id = oi.product_id
WHERE oi.order_id = 1000;
```

**Way 2: USING**

```sql
SELECT p.name, oi.quantity, oi.unit_price
FROM order_items oi
JOIN products p USING (product_id)
WHERE oi.order_id = 1000;
```

</details>

#### 6.4 Every product and its supplier  ·  Medium (20 XP)

Purchasing wants **every product** (all of them!) with its supplier: columns `product_name, supplier_name, supplier_country`. A product without a supplier should still appear, with NULLs.

<details><summary>💡 Hint 1</summary>

Count products first (58). Does an INNER JOIN return all of them?

</details>

<details><summary>💡 Hint 2</summary>

One product has `supplier_id` NULL. Use LEFT JOIN to keep it.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT p.name AS product_name, s.name AS supplier_name, s.country AS supplier_country
FROM products p
LEFT JOIN suppliers s ON s.supplier_id = p.supplier_id;
```

**Way 2: RIGHT JOIN**

```sql
SELECT p.name, s.name, s.country
FROM suppliers s
RIGHT JOIN products p ON s.supplier_id = p.supplier_id;
```

A RIGHT JOIN keeps every row of the table on the right. It's the same as a LEFT JOIN with the tables swapped. Most people only use LEFT.

</details>

#### 6.5 Customers who never ordered  ·  Medium (20 XP)

Marketing wants to send a "we miss you" email to customers who **never placed a single order**. Show **customer_id, first_name, last_name, email**.

<details><summary>💡 Hint 1</summary>

LEFT JOIN customers to orders.

</details>

<details><summary>💡 Hint 2</summary>

Keep only the rows where the order side is NULL: `WHERE o.order_id IS NULL`.

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1: anti-join**

```sql
SELECT c.customer_id, c.first_name, c.last_name, c.email
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.customer_id
WHERE o.order_id IS NULL;
```

The classic LEFT JOIN + IS NULL anti-join.

**Way 2: preview: World 7 (NOT EXISTS)**

```sql
SELECT c.customer_id, c.first_name, c.last_name, c.email
FROM customers c
WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id);
```

Reads like English and is often the fastest. A favourite of experienced SQL writers.

**Way 3: preview: World 7 (NOT IN)**

```sql
SELECT customer_id, first_name, last_name, email
FROM customers
WHERE customer_id NOT IN (SELECT customer_id FROM orders);
```

Fine here because orders.customer_id is NOT NULL. If the subquery can return a NULL, NOT IN returns nothing at all (World 7 explains why).

</details>

#### 6.6 Products nobody bought  ·  Medium (20 XP)

Which products have **never appeared in any order**? Show **product_id, name, launch_date**.

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
SELECT p.product_id, p.name, p.launch_date
FROM products p
LEFT JOIN order_items oi ON oi.product_id = p.product_id
WHERE oi.order_item_id IS NULL;
```

**Way 2: RIGHT JOIN**

```sql
SELECT p.product_id, p.name, p.launch_date
FROM order_items oi
RIGHT JOIN products p ON oi.product_id = p.product_id
WHERE oi.order_item_id IS NULL;
```

**Way 3: preview: World 8 (EXCEPT)**

```sql
SELECT product_id, name, launch_date FROM products
WHERE product_id IN (
  SELECT product_id FROM products
  EXCEPT
  SELECT product_id FROM order_items
);
```

</details>

#### 6.7 Products per category (zeros too)  ·  Medium (20 XP)

For **every** category, show **name** and **product_count**: how many products are directly in it. Categories with no products must show **0**.

<details><summary>💡 Hint 1</summary>

LEFT JOIN categories to products, then GROUP BY the category.

</details>

<details><summary>💡 Hint 2</summary>

`COUNT(*)` counts the NULL-filled row as 1. Count a column from products instead.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT c.name, COUNT(p.product_id) AS product_count
FROM categories c
LEFT JOIN products p ON p.category_id = c.category_id
GROUP BY c.category_id, c.name;
```

Grouping by category_id as well as name is a safe habit, in case two categories share a name.

**Way 2: preview: World 7 (scalar subquery)**

```sql
SELECT c.name,
       (SELECT COUNT(*) FROM products p WHERE p.category_id = c.category_id) AS product_count
FROM categories c;
```

</details>

#### 6.8 The ON vs WHERE trap  ·  Hard (35 XP)

For **every customer in Sweden**, show **customer_id, first_name** and **cancelled_orders**: how many of their orders have status `'cancelled'`.
Customers with no cancelled orders (or no orders at all) must still appear, with **0**.

<details><summary>💡 Hint 1</summary>

Start from customers and LEFT JOIN orders.

</details>

<details><summary>💡 Hint 2</summary>

Put `o.status = 'cancelled'` in the ON clause, not in WHERE. In WHERE it would remove every customer without a cancellation.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT c.customer_id, c.first_name, COUNT(o.order_id) AS cancelled_orders
FROM customers c
LEFT JOIN orders o
       ON o.customer_id = c.customer_id
      AND o.status = 'cancelled'
WHERE c.country = 'Sweden'
GROUP BY c.customer_id, c.first_name;
```

**Way 2: conditional aggregation**

```sql
SELECT c.customer_id, c.first_name,
       SUM(CASE WHEN o.status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled_orders
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.customer_id
WHERE c.country = 'Sweden'
GROUP BY c.customer_id, c.first_name;
```

Join all orders, then count only the cancelled ones with CASE. For customers with no orders, o.status is NULL, so the CASE gives 0.

</details>

#### 6.9 Who's your boss?  ·  Medium (20 XP)

HR wants the org chart as a list: **employee** (first_name and last_name with a space between them), **job_title**, and **manager** (the manager's full name, the same way).
All 30 employees must appear. The CEO has no manager, so show NULL.

<details><summary>💡 Hint 1</summary>

Join `employees` to itself: `employees e` and `employees m`.

</details>

<details><summary>💡 Hint 2</summary>

Match `m.employee_id = e.manager_id` and use LEFT JOIN so the CEO stays.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT e.first_name || ' ' || e.last_name AS employee,
       e.job_title,
       m.first_name || ' ' || m.last_name AS manager
FROM employees e
LEFT JOIN employees m ON m.employee_id = e.manager_id;
```

**Way 2: preview: World 7 (scalar subquery)**

```sql
SELECT e.first_name || ' ' || e.last_name, e.job_title,
       (SELECT m.first_name || ' ' || m.last_name FROM employees m WHERE m.employee_id = e.manager_id)
FROM employees e;
```

</details>

#### 6.10 International referrals  ·  Medium (20 XP)

Customers can invite friends (`referred_by` holds the inviter's customer_id). Find referrals that crossed a border: show **customer_id, country** of the invited customer,
then **referrer_id, referrer_country**, but only where the two countries are **different**.

<details><summary>💡 Hint</summary>

Self-join customers: `customers c JOIN customers r ON r.customer_id = c.referred_by`.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT c.customer_id, c.country, r.customer_id AS referrer_id, r.country AS referrer_country
FROM customers c
JOIN customers r ON r.customer_id = c.referred_by
WHERE c.country <> r.country;
```

**Way 2: condition in ON**

```sql
SELECT c.customer_id, c.country, r.customer_id, r.country
FROM customers c
JOIN customers r ON r.customer_id = c.referred_by AND r.country <> c.country;
```

With an INNER JOIN, a condition gives the same result in ON or in WHERE.

</details>

#### 6.11 Top 10 most loyal customers  ·  Medium (20 XP)

Show the 10 customers with the **most orders** (any status): **customer_id, first_name, last_name, order_count**,
sorted by order_count from highest to lowest, ties broken by customer_id (lowest first).

*Row order matters.*

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT c.customer_id, c.first_name, c.last_name, COUNT(*) AS order_count
FROM customers c
JOIN orders o ON o.customer_id = c.customer_id
GROUP BY c.customer_id, c.first_name, c.last_name
ORDER BY order_count DESC, c.customer_id
LIMIT 10;
```

**Way 2: group by the key only**

```sql
SELECT c.customer_id, c.first_name, c.last_name, COUNT(o.order_id) AS order_count
FROM orders o
JOIN customers c USING (customer_id)
GROUP BY c.customer_id
ORDER BY order_count DESC, c.customer_id
LIMIT 10;
```

Grouping only by the primary key is allowed in SQLite, PostgreSQL and MySQL, because the other columns depend on it. SQL Server requires listing them.

</details>

#### 6.12 Revenue by category  ·  Hard (35 XP)

The CEO asks: *which category earns the most?* Using only **delivered** orders, show **category** (the category name) and **revenue** = SUM(quantity × unit_price × (1 − discount)) rounded to 2 decimals.
Sort by revenue, highest first.

*Row order matters.*

<details><summary>💡 Hint 1</summary>

You need 4 tables: orders → order_items → products → categories.

</details>

<details><summary>💡 Hint 2</summary>

Filter `o.status = 'delivered'`, group by category, then ORDER BY revenue DESC.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT cat.name AS category,
       ROUND(SUM(oi.quantity * oi.unit_price * (1 - oi.discount)), 2) AS revenue
FROM orders o
JOIN order_items oi ON oi.order_id = o.order_id
JOIN products p     ON p.product_id = oi.product_id
JOIN categories cat ON cat.category_id = p.category_id
WHERE o.status = 'delivered'
GROUP BY cat.category_id, cat.name
ORDER BY revenue DESC;
```

**Way 2: different join order**

```sql
SELECT cat.name, ROUND(SUM(oi.quantity * oi.unit_price * (1 - oi.discount)), 2) AS revenue
FROM categories cat
JOIN products p     USING (category_id)
JOIN order_items oi USING (product_id)
JOIN orders o       USING (order_id)
WHERE o.status = 'delivered'
GROUP BY cat.category_id
ORDER BY revenue DESC;
```

For INNER JOINs the order you write the tables in doesn't change the result. The database's optimizer picks the actual order.

</details>

#### 6.13 Which coupons were valid that day?  ·  Hard (35 XP)

For orders placed from **2024-11-01 to 2024-11-07** (inclusive), list every coupon that was valid on the order's date, whether or not the customer used it.
Columns: **order_id, order_date, coupon_code**. A coupon is valid if the order's *date* is between `valid_from` and `valid_to` (both inclusive).

<details><summary>💡 Hint 1</summary>

This is a non-equi join: `JOIN coupons c ON date(o.order_date) BETWEEN c.valid_from AND c.valid_to`.

</details>

<details><summary>💡 Hint 2</summary>

order_date has a time part, so compare `date(o.order_date)` for the week filter too.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT o.order_id, o.order_date, c.coupon_code
FROM orders o
JOIN coupons c ON date(o.order_date) BETWEEN c.valid_from AND c.valid_to
WHERE date(o.order_date) BETWEEN '2024-11-01' AND '2024-11-07';
```

**Way 2: >= and <=**

```sql
SELECT o.order_id, o.order_date, c.coupon_code
FROM orders o
JOIN coupons c
  ON date(o.order_date) >= c.valid_from
 AND date(o.order_date) <= c.valid_to
WHERE o.order_date >= '2024-11-01' AND o.order_date < '2024-11-08';
```

A half-open range (>= start AND < day after end) is the safest way to filter timestamps. It also lets the database use an index on order_date.

</details>

#### 6.14 Price under every coupon  ·  Medium (20 XP)

For the product named `Nova X1 Smartphone`, show what it would cost with **each** coupon: **coupon_code, discount_pct, new_price**
where new_price = price reduced by discount_pct percent, rounded to 2 decimals.

<details><summary>💡 Hint 1</summary>

Pair one product with every coupon: CROSS JOIN.

</details>

<details><summary>💡 Hint 2</summary>

discount_pct is an INTEGER, so `discount_pct / 100` is 0! Use `100.0`.

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
SELECT c.coupon_code, c.discount_pct, ROUND(p.price * (1 - c.discount_pct / 100.0), 2) AS new_price
FROM products p
CROSS JOIN coupons c
WHERE p.name = 'Nova X1 Smartphone';
```

**Way 2: comma join**

```sql
SELECT c.coupon_code, c.discount_pct, ROUND(p.price - p.price * c.discount_pct / 100.0, 2)
FROM products p, coupons c
WHERE p.name = 'Nova X1 Smartphone';
```

A comma with no join condition is a cross join.

**Way 3: join with ON 1 = 1**

```sql
SELECT c.coupon_code, c.discount_pct, ROUND(p.price * (100 - c.discount_pct) / 100.0, 2)
FROM coupons c
JOIN products p ON p.name = 'Nova X1 Smartphone';
```

Any condition works in ON, even one that doesn't mention the other table.

</details>

#### 6.15 Swedish furniture buyers  ·  Hard (35 XP)

The Nordic Home supplier wants to know: which customers from **Sweden** bought at least one product in the **Furniture** category in **2025** (orders that weren't cancelled)?
Show **customer_id, first_name, last_name**, each customer once.

<details><summary>💡 Hint 1</summary>

customers → orders → order_items → products → categories.

</details>

<details><summary>💡 Hint 2</summary>

A customer who bought 2 tables would appear twice. Remove duplicates with DISTINCT (or GROUP BY).

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
SELECT DISTINCT c.customer_id, c.first_name, c.last_name
FROM customers c
JOIN orders o       ON o.customer_id = c.customer_id
JOIN order_items oi ON oi.order_id = o.order_id
JOIN products p     ON p.product_id = oi.product_id
JOIN categories cat ON cat.category_id = p.category_id
WHERE c.country = 'Sweden'
  AND cat.name = 'Furniture'
  AND o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01'
  AND o.status <> 'cancelled';
```

**Way 2: GROUP BY**

```sql
SELECT c.customer_id, c.first_name, c.last_name
FROM customers c
JOIN orders o       ON o.customer_id = c.customer_id
JOIN order_items oi ON oi.order_id = o.order_id
JOIN products p     ON p.product_id = oi.product_id
JOIN categories cat ON cat.category_id = p.category_id
WHERE c.country = 'Sweden' AND cat.name = 'Furniture'
  AND strftime('%Y', o.order_date) = '2025' AND o.status != 'cancelled'
GROUP BY c.customer_id, c.first_name, c.last_name;
```

**Way 3: preview: World 7 (EXISTS)**

```sql
SELECT c.customer_id, c.first_name, c.last_name
FROM customers c
WHERE c.country = 'Sweden'
  AND EXISTS (
    SELECT 1
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.order_id
    JOIN products p ON p.product_id = oi.product_id
    JOIN categories cat ON cat.category_id = p.category_id
    WHERE o.customer_id = c.customer_id AND cat.name = 'Furniture'
      AND o.order_date LIKE '2025%' AND o.status <> 'cancelled');
```

EXISTS avoids creating duplicates in the first place, so no DISTINCT is needed.

</details>

#### 6.16 Coupon audit (FULL OUTER JOIN)  ·  Hard (35 XP)

Finance wants to reconcile coupon codes. Include every code in the `coupons` table (even unused ones) **and** every code that appears on orders (even codes missing from the coupons table).
Columns: **coupon_code**, **discount_pct** (NULL if the code isn't in the coupons table), **times_used** (number of orders using it, 0 if never).

<details><summary>💡 Hint 1</summary>

`coupons FULL OUTER JOIN orders ON o.coupon_code = c.coupon_code` keeps unmatched rows from both sides.

</details>

<details><summary>💡 Hint 2</summary>

The code can come from either side: `COALESCE(c.coupon_code, o.coupon_code)`. Drop rows where both are NULL (orders without a coupon), then GROUP BY.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT COALESCE(c.coupon_code, o.coupon_code) AS coupon_code,
       c.discount_pct,
       COUNT(o.order_id) AS times_used
FROM coupons c
FULL OUTER JOIN orders o ON o.coupon_code = c.coupon_code
WHERE COALESCE(c.coupon_code, o.coupon_code) IS NOT NULL
GROUP BY COALESCE(c.coupon_code, o.coupon_code), c.discount_pct;
```

The result shows SPRING10 was never used, and OLDCODE50 is used on orders but missing from the coupons table. Reconciliation questions like this are what FULL JOIN is for.

**Way 2: preview: World 8 (LEFT JOIN + UNION ALL)**

```sql
SELECT c.coupon_code, c.discount_pct, COUNT(o.order_id)
FROM coupons c
LEFT JOIN orders o ON o.coupon_code = c.coupon_code
GROUP BY c.coupon_code, c.discount_pct
UNION ALL
SELECT o.coupon_code, NULL, COUNT(*)
FROM orders o
LEFT JOIN coupons c ON c.coupon_code = o.coupon_code
WHERE o.coupon_code IS NOT NULL AND c.coupon_code IS NULL
GROUP BY o.coupon_code;
```

This is how you emulate FULL JOIN in MySQL: all coupons (LEFT JOIN), plus the used codes that have no match.

</details>

#### 6.17 BOSS: The fan-out trap  ·  Boss (60 XP)

Finance's report is wrong: payment totals look far too high. For every **delivered** order placed in **December 2025**, show:
**order_id**, **item_lines** (number of rows in order_items), and **paid** = total of its `'success'` payments, rounded to 2 decimals.

Joining orders to order_items *and* payments at the same time repeats each payment once per item line. Make sure your numbers are not inflated.

<details><summary>💡 Hint 1</summary>

Try the naive join first and compare `paid` with `SELECT SUM(amount) FROM payments WHERE order_id = …`. See the difference?

</details>

<details><summary>💡 Hint 2</summary>

Use `COUNT(DISTINCT oi.order_item_id)` for the lines. For the money, each payment is repeated once per item line, so you can divide the inflated SUM by the number of lines.

</details>

<details><summary>💡 Hint 3</summary>

Cleaner fix (World 7/9): total the items and the payments separately in subqueries, then join the totals.

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1: undo the fan-out**

```sql
SELECT o.order_id,
       COUNT(DISTINCT oi.order_item_id) AS item_lines,
       ROUND(SUM(p.amount) / COUNT(DISTINCT oi.order_item_id), 2) AS paid
FROM orders o
JOIN order_items oi ON oi.order_id = o.order_id
JOIN payments p     ON p.order_id = o.order_id AND p.status = 'success'
WHERE o.status = 'delivered'
  AND o.order_date >= '2025-12-01' AND o.order_date < '2026-01-01'
GROUP BY o.order_id;
```

Every payment row is repeated once per item line, so dividing the SUM by the number of lines gives back the true total. It works, but it's fragile. The next solution is the professional fix.

**Way 2: preview: World 7 (pre-aggregate, recommended)**

```sql
SELECT o.order_id, i.item_lines, ROUND(pay.paid, 2) AS paid
FROM orders o
JOIN (SELECT order_id, COUNT(*) AS item_lines FROM order_items GROUP BY order_id) i
  ON i.order_id = o.order_id
JOIN (SELECT order_id, SUM(amount) AS paid FROM payments WHERE status = 'success' GROUP BY order_id) pay
  ON pay.order_id = o.order_id
WHERE o.status = 'delivered'
  AND o.order_date >= '2025-12-01' AND o.order_date < '2026-01-01';
```

Total each 'many' table separately first, so there's one row per order on each side, then join. Nothing can be double-counted.

**Way 3: preview: World 7 (scalar subqueries)**

```sql
SELECT o.order_id,
       (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = o.order_id) AS item_lines,
       (SELECT ROUND(SUM(amount), 2) FROM payments p WHERE p.order_id = o.order_id AND p.status = 'success') AS paid
FROM orders o
WHERE o.status = 'delivered' AND o.order_date LIKE '2025-12%';
```

</details>

#### 6.18 BOSS: Suspicious reviews  ·  Boss (60 XP)

Trust & Safety suspects fake reviews. Find reviews where the reviewer **never had a delivered order containing that product**.
Show **review_id, customer_id, product_name, rating**.

<details><summary>💡 Hint 1</summary>

Start from reviews. LEFT JOIN to the purchases, matching both the product *and* the customer.

</details>

<details><summary>💡 Hint 2</summary>

A purchase needs two tables: `order_items` (product) and `orders` (customer, status). Put every condition in the ON clauses.

</details>

<details><summary>💡 Hint 3</summary>

Group by review and keep those with `COUNT(o.order_id) = 0`. Or use NOT EXISTS (World 7).

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1: LEFT JOINs + GROUP BY**

```sql
SELECT r.review_id, r.customer_id, p.name AS product_name, r.rating
FROM reviews r
JOIN products p ON p.product_id = r.product_id
LEFT JOIN order_items oi ON oi.product_id = r.product_id
LEFT JOIN orders o
       ON o.order_id = oi.order_id
      AND o.customer_id = r.customer_id
      AND o.status = 'delivered'
GROUP BY r.review_id, r.customer_id, p.name, r.rating
HAVING COUNT(o.order_id) = 0;
```

Every order line for the product is joined, and orders only match when they belong to the reviewer and were delivered. A review with zero matching orders is suspicious. It works, but it touches a lot of rows.

**Way 2: nested join**

```sql
SELECT r.review_id, r.customer_id, p.name, r.rating
FROM reviews r
JOIN products p ON p.product_id = r.product_id
LEFT JOIN (order_items oi
           JOIN orders o ON o.order_id = oi.order_id AND o.status = 'delivered')
       ON oi.product_id = r.product_id AND o.customer_id = r.customer_id
WHERE oi.order_item_id IS NULL;
```

Parentheses let you join order_items + orders first, then LEFT JOIN that combination as one unit. Then it's a normal anti-join.

**Way 3: preview: World 7 (NOT EXISTS, cleanest)**

```sql
SELECT r.review_id, r.customer_id, p.name, r.rating
FROM reviews r
JOIN products p ON p.product_id = r.product_id
WHERE NOT EXISTS (
  SELECT 1
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.order_id
  WHERE o.customer_id = r.customer_id
    AND oi.product_id = r.product_id
    AND o.status = 'delivered');
```

</details>

---

<a id="world-7"></a>
## World 7: 🪆 Subqueries: Queries inside Queries

*Use the answer of one query inside another: scalar, IN, EXISTS, correlated and derived tables.*

**Keywords:** `(SELECT …)` `IN (subquery)` `NOT IN` `EXISTS` `NOT EXISTS` `correlated` `derived table` `ANY / ALL`

### 📖 Lesson

The marketing lead asks: *"Which products cost more than the average product?"* You don't know the average yet,
but a query can work it out first. A **subquery** is a `SELECT` wrapped in parentheses and placed inside another query.
The inner query runs first (conceptually), and the outer query uses its answer.

#### 1. Scalar subqueries: one row, one column

A subquery that returns exactly **one value** can be used anywhere a single value can: in `WHERE`, in `SELECT`, even in arithmetic.

```sql
SELECT name, price
FROM products
WHERE price > (SELECT AVG(price) FROM products);
```

```sql
SELECT name,
       price,
       (SELECT AVG(price) FROM products)          AS avg_price,
       price - (SELECT AVG(price) FROM products)  AS diff_from_avg
FROM products;
```

> ⚠️ If a "scalar" subquery returns several rows, PostgreSQL and SQL Server raise an error
> (*"more than one row returned by a subquery used as an expression"*). SQLite and MySQL behave differently: SQLite silently uses the **first** row, and MySQL raises an error.
> Make sure your scalar subquery really returns one value, usually by using an aggregate such as `MAX` or `AVG`.
> If it returns **no rows**, the value is `NULL`.

#### 2. IN (subquery): a list of values

A subquery that returns **one column, many rows** works as a list for `IN`.

```sql
-- customers who placed at least one order in December 2025
SELECT customer_id, first_name, last_name
FROM customers
WHERE customer_id IN (SELECT customer_id
                      FROM orders
                      WHERE order_date >= '2025-12-01');
```

`IN` ignores duplicates in the list, so each customer appears once even if they ordered five times.
A `JOIN` would repeat them, and you'd need `DISTINCT`.

#### 3. NOT IN and the NULL trap ⚠️

`NOT IN` means "not equal to any value in the list". But `x <> NULL` is **unknown**, not true.
So if the list contains even **one NULL**, `NOT IN` is never true, and you get **zero rows**.

```sql
-- 0 rows! customers.referred_by contains NULLs
SELECT COUNT(*) AS never_referred_anyone
FROM customers
WHERE customer_id NOT IN (SELECT referred_by FROM customers);
```

```sql
-- fixed: remove NULLs from the list
SELECT COUNT(*) AS never_referred_anyone
FROM customers
WHERE customer_id NOT IN (SELECT referred_by FROM customers WHERE referred_by IS NOT NULL);
```

> 💡 Rule of thumb: prefer `NOT EXISTS` over `NOT IN` with a subquery. It has no NULL trap and is usually just as fast.

#### 4. EXISTS / NOT EXISTS

`EXISTS (subquery)` is true if the subquery returns **at least one row**. It doesn't care what the columns are, which is why people write `SELECT 1`.
The database can stop at the first matching row, so EXISTS is often very efficient.

```sql
-- suppliers that currently supply at least one active product
SELECT s.name
FROM suppliers s
WHERE EXISTS (SELECT 1
              FROM products p
              WHERE p.supplier_id = s.supplier_id
                AND p.is_active = 1);
```

Notice `p.supplier_id = s.supplier_id`: the inner query refers to the outer row `s`. That makes it a…

#### 5. Correlated subqueries

A **correlated** subquery uses a column from the outer query, so (logically) it is re-run **once per outer row**.
It's perfect for "compared to *its own* group" questions.

```sql
-- products more expensive than the average of THEIR OWN category
SELECT p.name, p.category_id, p.price
FROM products p
WHERE p.price > (SELECT AVG(p2.price)
                 FROM products p2
                 WHERE p2.category_id = p.category_id);
```

> ℹ️ Aliases (`p`, `p2`) are essential when the same table appears inside and outside. Otherwise `category_id = category_id` would compare a column with itself and always be true.

#### 6. Derived tables: a subquery in FROM

A subquery in `FROM` acts as a temporary table. Give it an alias (required in PostgreSQL and MySQL, and good style everywhere).
This is how you aggregate twice, e.g. "the average of per-order totals".

```sql
SELECT ROUND(AVG(order_total), 2) AS avg_order_value
FROM (SELECT order_id,
             SUM(quantity * unit_price * (1 - discount)) AS order_total
      FROM order_items
      GROUP BY order_id) AS t;
```

You can also `JOIN` to a derived table:

```sql
SELECT p.name, p.price, c.avg_price
FROM products p
JOIN (SELECT category_id, AVG(price) AS avg_price
      FROM products
      GROUP BY category_id) AS c
  ON c.category_id = p.category_id;
```

#### 7. Subqueries in HAVING

```sql
-- brands with more products than the average brand
SELECT brand, COUNT(*) AS n
FROM products
WHERE brand IS NOT NULL
GROUP BY brand
HAVING COUNT(*) > (SELECT AVG(cnt)
                   FROM (SELECT COUNT(*) AS cnt
                         FROM products
                         WHERE brand IS NOT NULL
                         GROUP BY brand));
```

#### 8. ANY / ALL (and how to live without them)

Standard SQL has `> ALL (subquery)` ("bigger than every value") and `> ANY (subquery)` ("bigger than at least one").
PostgreSQL, MySQL and SQL Server support them, but **SQLite does not**. Rewrite them with MAX/MIN:

| Standard | Equivalent |
|---|---|
| `x > ALL (SELECT v …)` | `x > (SELECT MAX(v) …)` |
| `x < ALL (SELECT v …)` | `x < (SELECT MIN(v) …)` |
| `x > ANY (SELECT v …)` | `x > (SELECT MIN(v) …)` |
| `x = ANY (SELECT v …)` | `x IN (SELECT v …)` |

> ⚠️ These rewrites differ in edge cases: `> ALL` of an *empty* list is true, but `> (SELECT MAX…)` of nothing is NULL, so it's false. NULLs inside the list behave differently too.

#### 9. Where can a subquery go?

| Place | Must return | Example use |
|---|---|---|
| `SELECT` list | one value per outer row | "show the average next to each row" |
| `WHERE` / `HAVING` with `= < >` | one value | "above average" |
| `WHERE … IN` | one column | "customers who…" |
| `WHERE EXISTS` | anything (rows are only counted) | "has at least one…" |
| `FROM` / `JOIN` | a whole table | aggregate of aggregates |

#### 10. Subquery or JOIN?

- Use a **JOIN** when you need **columns from both tables** in the output.
- Use **IN / EXISTS** when you only need to **filter** ("has / has not"). They never duplicate rows.
- Use a **derived table** when you need to aggregate first and then join or aggregate again.
- Modern optimizers often turn IN/EXISTS into joins internally ("semi-joins"), so pick the **most readable** version first and measure with `EXPLAIN` if it's slow.
- Correlated subqueries in the `SELECT` list can be slow on big tables (one lookup per row). An index on the correlated column, or a JOIN to a pre-aggregated derived table, fixes it.

> 💡 World 9 (CTEs) gives subqueries a name with `WITH`, which makes nested queries much easier to read.

### 🎯 Challenges

#### 7.1 Above average  ·  Easy (10 XP)

Which products cost more than the average price of all products? Show **name, price**.

<details><summary>💡 Hint</summary>

Compare price with `(SELECT AVG(price) FROM products)`.

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
SELECT name, price
FROM products
WHERE price > (SELECT AVG(price) FROM products);
```

**Way 2: join to a derived table**

```sql
SELECT p.name, p.price
FROM products p
CROSS JOIN (SELECT AVG(price) AS avg_price FROM products) a
WHERE p.price > a.avg_price;
```

The derived table has one row, so CROSS JOIN just attaches the average to every product.

**Way 3: preview: World 9**

```sql
WITH a AS (SELECT AVG(price) AS avg_price FROM products)
SELECT name, price
FROM products, a
WHERE price > a.avg_price;
```

</details>

#### 7.2 How far from average?  ·  Easy (10 XP)

For every product show **name, price** and **diff_from_avg** = price minus the average product price, rounded to 2 decimals.

<details><summary>💡 Hint</summary>

A scalar subquery can sit inside an expression in the SELECT list.

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
SELECT name, price,
       ROUND(price - (SELECT AVG(price) FROM products), 2) AS diff_from_avg
FROM products;
```

**Way 2: cross join**

```sql
SELECT p.name, p.price, ROUND(p.price - a.avg_price, 2) AS diff_from_avg
FROM products p
CROSS JOIN (SELECT AVG(price) AS avg_price FROM products) a;
```

**Way 3: preview: World 10**

```sql
SELECT name, price, ROUND(price - AVG(price) OVER (), 2) AS diff_from_avg
FROM products;
```

A window function computes the average without collapsing rows.

</details>

#### 7.3 The priciest product  ·  Easy (10 XP)

Show the **name, price** of the product(s) with the highest price. If several products shared the top price, all of them should appear.

<details><summary>💡 Hint</summary>

`WHERE price = (SELECT MAX(price) FROM products)`

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT name, price
FROM products
WHERE price = (SELECT MAX(price) FROM products);
```

Returns *all* products tied for the maximum.

**Way 2: ORDER BY + LIMIT**

```sql
SELECT name, price
FROM products
ORDER BY price DESC
LIMIT 1;
```

Works here because the top price is unique, but it would silently drop ties. The subquery version is safer.

</details>

#### 7.4 November 2025 shoppers  ·  Medium (20 XP)

Black Friday campaign review: which customers placed at least one order in **November 2025**? Show **customer_id, first_name, last_name**, one row per customer.

<details><summary>💡 Hint</summary>

`WHERE customer_id IN (SELECT customer_id FROM orders WHERE …)`

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
SELECT customer_id, first_name, last_name
FROM customers
WHERE customer_id IN (SELECT customer_id
                      FROM orders
                      WHERE order_date >= '2025-11-01'
                        AND order_date < '2025-12-01');
```

**Way 2: EXISTS**

```sql
SELECT c.customer_id, c.first_name, c.last_name
FROM customers c
WHERE EXISTS (SELECT 1 FROM orders o
              WHERE o.customer_id = c.customer_id
                AND strftime('%Y-%m', o.order_date) = '2025-11');
```

**Way 3: JOIN + DISTINCT**

```sql
SELECT DISTINCT c.customer_id, c.first_name, c.last_name
FROM customers c
JOIN orders o ON o.customer_id = c.customer_id
WHERE o.order_date LIKE '2025-11-%';
```

Without DISTINCT, customers with several November orders would appear several times. IN and EXISTS never duplicate.

</details>

#### 7.5 Signed up, never bought  ·  Medium (20 XP)

Find customers who have **never placed an order**. Show **customer_id, first_name, last_name**.

<details><summary>💡 Hint</summary>

NOT EXISTS, NOT IN or LEFT JOIN … IS NULL all work here.

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1: NOT EXISTS**

```sql
SELECT c.customer_id, c.first_name, c.last_name
FROM customers c
WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id);
```

The safest pattern for 'has no …'.

**Way 2: NOT IN**

```sql
SELECT customer_id, first_name, last_name
FROM customers
WHERE customer_id NOT IN (SELECT customer_id FROM orders);
```

Safe here only because `orders.customer_id` is NOT NULL.

**Way 3: anti-join**

```sql
SELECT c.customer_id, c.first_name, c.last_name
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.customer_id
WHERE o.order_id IS NULL;
```

</details>

#### 7.6 The NOT IN trap  ·  Hard (35 XP)

ShopVerse's referral program: `customers.referred_by` holds the id of the customer who invited them (NULL if nobody did).
      List customers who have **never referred anyone**: **customer_id, first_name, last_name**.

Be careful. The obvious `NOT IN` query returns nothing. Work out why!

<details><summary>💡 Hint 1</summary>

What does `5 NOT IN (1, 2, NULL)` evaluate to?

</details>

<details><summary>💡 Hint 2</summary>

Filter the NULLs out of the subquery, or use NOT EXISTS.

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1: NOT EXISTS**

```sql
SELECT c.customer_id, c.first_name, c.last_name
FROM customers c
WHERE NOT EXISTS (SELECT 1 FROM customers r WHERE r.referred_by = c.customer_id);
```

For rows with NULL referred_by, `r.referred_by = c.customer_id` is simply not true, so NULLs can't break anything.

**Way 2: NOT IN, NULLs removed**

```sql
SELECT customer_id, first_name, last_name
FROM customers
WHERE customer_id NOT IN (SELECT referred_by
                          FROM customers
                          WHERE referred_by IS NOT NULL);
```

**Way 3: anti self-join**

```sql
SELECT c.customer_id, c.first_name, c.last_name
FROM customers c
LEFT JOIN customers r ON r.referred_by = c.customer_id
WHERE r.customer_id IS NULL;
```

`x NOT IN (a, b, NULL)` means `x <> a AND x <> b AND x <> NULL`. The last part is UNKNOWN, so the whole condition can never be TRUE.

</details>

#### 7.7 One-star alarm  ·  Medium (20 XP)

Quality control wants every product that has received **at least one 1-star review**. Show **product_id, name**, one row per product.

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1: EXISTS**

```sql
SELECT p.product_id, p.name
FROM products p
WHERE EXISTS (SELECT 1 FROM reviews r
              WHERE r.product_id = p.product_id AND r.rating = 1);
```

**Way 2: IN**

```sql
SELECT product_id, name
FROM products
WHERE product_id IN (SELECT product_id FROM reviews WHERE rating = 1);
```

**Way 3: JOIN + DISTINCT**

```sql
SELECT DISTINCT p.product_id, p.name
FROM products p
JOIN reviews r ON r.product_id = p.product_id
WHERE r.rating = 1;
```

</details>

#### 7.8 Pricey for its category  ·  Hard (35 XP)

Which products are more expensive than the **average price of their own category**? Show **name, category_id, price**.

<details><summary>💡 Hint 1</summary>

You need a correlated subquery: the inner AVG must only look at the outer product's category.

</details>

<details><summary>💡 Hint 2</summary>

Alias the table twice: `products p` outside, `products p2` inside, then `WHERE p2.category_id = p.category_id`.

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1: correlated subquery**

```sql
SELECT p.name, p.category_id, p.price
FROM products p
WHERE p.price > (SELECT AVG(p2.price)
                 FROM products p2
                 WHERE p2.category_id = p.category_id);
```

**Way 2: join a derived table**

```sql
SELECT p.name, p.category_id, p.price
FROM products p
JOIN (SELECT category_id, AVG(price) AS avg_price
      FROM products
      GROUP BY category_id) c ON c.category_id = p.category_id
WHERE p.price > c.avg_price;
```

Computes every category average once, then joins. Often faster on big tables.

**Way 3: preview: World 10**

```sql
SELECT name, category_id, price
FROM (SELECT name, category_id, price,
             AVG(price) OVER (PARTITION BY category_id) AS cat_avg
      FROM products) t
WHERE price > cat_avg;
```

</details>

#### 7.9 Each customer's latest order  ·  Hard (35 XP)

For every customer who has ordered, show their **most recent** order: **customer_id, order_id, order_date**.

<details><summary>💡 Hint</summary>

Keep an order only if its order_date equals the MAX(order_date) of that same customer (correlated).

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1: correlated subquery**

```sql
SELECT o.customer_id, o.order_id, o.order_date
FROM orders o
WHERE o.order_date = (SELECT MAX(o2.order_date)
                      FROM orders o2
                      WHERE o2.customer_id = o.customer_id);
```

**Way 2: join to latest dates**

```sql
SELECT o.customer_id, o.order_id, o.order_date
FROM orders o
JOIN (SELECT customer_id, MAX(order_date) AS last_date
      FROM orders
      GROUP BY customer_id) l
  ON l.customer_id = o.customer_id AND l.last_date = o.order_date;
```

**Way 3: preview: World 10**

```sql
SELECT customer_id, order_id, order_date
FROM (SELECT customer_id, order_id, order_date,
             ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY order_date DESC) AS rn
      FROM orders) t
WHERE rn = 1;
```

The classic 'latest row per group' pattern. ROW_NUMBER always picks exactly one row, even with ties.

</details>

#### 7.10 Lines per order  ·  Medium (20 XP)

On average, how many **lines** (rows in `order_items`) does an order have? Return one column **avg_lines**, rounded to 2 decimals.

<details><summary>💡 Hint</summary>

First count lines per order in a subquery inside FROM, then AVG that count.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1: derived table**

```sql
SELECT ROUND(AVG(line_count), 2) AS avg_lines
FROM (SELECT order_id, COUNT(*) AS line_count
      FROM order_items
      GROUP BY order_id) AS t;
```

Aggregate of an aggregate needs two levels. A derived table is the classic way.

**Way 2: ratio**

```sql
SELECT ROUND(COUNT(*) * 1.0 / COUNT(DISTINCT order_id), 2) AS avg_lines
FROM order_items;
```

Total lines ÷ number of orders gives the same answer here without a subquery. Mind the integer division (* 1.0).

</details>

#### 7.11 Crowded categories  ·  Hard (35 XP)

Which categories have **more products than the average category**? Only count categories that have at least one product.
      Show **category_id, product_count**.

<details><summary>💡 Hint 1</summary>

GROUP BY category_id with HAVING COUNT(*) > (…)

</details>

<details><summary>💡 Hint 2</summary>

The (…) is the AVG of per-category counts, which is a derived table inside the subquery.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT category_id, COUNT(*) AS product_count
FROM products
GROUP BY category_id
HAVING COUNT(*) > (SELECT AVG(cnt)
                   FROM (SELECT COUNT(*) AS cnt
                         FROM products
                         GROUP BY category_id));
```

**Way 2: ratio instead of nested**

```sql
SELECT category_id, COUNT(*) AS product_count
FROM products
GROUP BY category_id
HAVING COUNT(*) > (SELECT COUNT(*) * 1.0 / COUNT(DISTINCT category_id) FROM products);
```

Average products per category = all products ÷ distinct categories.

</details>

#### 7.12 Beats every Audio product  ·  Medium (20 XP)

Show **name, price** of products more expensive than **every** product in the Audio category (`category_id = 4`).

Other databases write this as `price > ALL (SELECT …)`. SQLite doesn't support ALL, so find the equivalent.

<details><summary>💡 Hint</summary>

Bigger than all of them = bigger than the biggest one.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT name, price
FROM products
WHERE price > (SELECT MAX(price) FROM products WHERE category_id = 4);
```

In PostgreSQL/MySQL/SQL Server you could write `WHERE price > ALL (SELECT price FROM products WHERE category_id = 4)`.

**Way 2: NOT EXISTS**

```sql
SELECT p.name, p.price
FROM products p
WHERE NOT EXISTS (SELECT 1 FROM products a
                  WHERE a.category_id = 4 AND a.price >= p.price);
```

'There is no Audio product at least as expensive as me.' This is exactly the logic of ALL.

</details>

#### 7.13 Second highest salary  ·  Medium (20 XP)

A classic interview question: return the **second highest distinct salary** in `employees` as one column **second_highest** (one row).

<details><summary>💡 Hint</summary>

The highest salary that is lower than the highest salary…

</details>

<details><summary>✅ Solutions (4 ways)</summary>

**Way 1: MAX below MAX**

```sql
SELECT MAX(salary) AS second_highest
FROM employees
WHERE salary < (SELECT MAX(salary) FROM employees);
```

**Way 2: DISTINCT + OFFSET**

```sql
SELECT DISTINCT salary AS second_highest
FROM employees
ORDER BY salary DESC
LIMIT 1 OFFSET 1;
```

Generalises to the Nth highest: `OFFSET N-1`. Without DISTINCT, two people tied at the top would break it.

**Way 3: count the bigger ones**

```sql
SELECT DISTINCT e.salary AS second_highest
FROM employees e
WHERE (SELECT COUNT(DISTINCT e2.salary)
       FROM employees e2
       WHERE e2.salary > e.salary) = 1;
```

Nth highest = exactly N−1 distinct salaries are bigger. A correlated subquery that works in every database.

**Way 4: preview: World 10**

```sql
SELECT DISTINCT salary AS second_highest
FROM (SELECT salary, DENSE_RANK() OVER (ORDER BY salary DESC) AS r FROM employees)
WHERE r = 2;
```

</details>

#### 7.14 BOSS: Above-average spenders  ·  Boss (60 XP)

The CFO wants the VIP list: customers whose **total spend on delivered orders** is greater than the **average total spend per customer**
      (that average is also over customers with delivered orders).

Spend = SUM(quantity × unit_price × (1 − discount)) over items of orders with status `'delivered'`.
      Show **customer_id, total_spent** (rounded to 2 decimals).

<details><summary>💡 Hint 1</summary>

Step 1: a derived table with one row per customer: customer_id, total_spent.

</details>

<details><summary>💡 Hint 2</summary>

Step 2: compare each total with the AVG of that same derived table. You'll need it twice (or a CTE).

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1: derived table twice**

```sql
SELECT customer_id, ROUND(total_spent, 2) AS total_spent
FROM (SELECT o.customer_id, SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS total_spent
      FROM orders o
      JOIN order_items oi ON oi.order_id = o.order_id
      WHERE o.status = 'delivered'
      GROUP BY o.customer_id) t
WHERE total_spent > (SELECT AVG(total_spent)
                     FROM (SELECT SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS total_spent
                           FROM orders o
                           JOIN order_items oi ON oi.order_id = o.order_id
                           WHERE o.status = 'delivered'
                           GROUP BY o.customer_id));
```

**Way 2: HAVING**

```sql
SELECT o.customer_id, ROUND(SUM(oi.quantity * oi.unit_price * (1 - oi.discount)), 2) AS total_spent
FROM orders o
JOIN order_items oi ON oi.order_id = o.order_id
WHERE o.status = 'delivered'
GROUP BY o.customer_id
HAVING SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) >
       (SELECT SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) * 1.0 / COUNT(DISTINCT o.customer_id)
        FROM orders o JOIN order_items oi ON oi.order_id = o.order_id
        WHERE o.status = 'delivered');
```

Average per customer = total delivered revenue ÷ number of customers with delivered orders.

**Way 3: preview: World 9**

```sql
WITH spend AS (
  SELECT o.customer_id, SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS total_spent
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.order_id
  WHERE o.status = 'delivered'
  GROUP BY o.customer_id
)
SELECT customer_id, ROUND(total_spent, 2)
FROM spend
WHERE total_spent > (SELECT AVG(total_spent) FROM spend);
```

A CTE lets you write the per-customer query once and use it twice. That's the motivation for World 9.

</details>

---

<a id="world-8"></a>
## World 8: 🧩 Set Operations: UNION, INTERSECT, EXCEPT

*Stack query results on top of each other, and find overlaps and differences.*

**Keywords:** `UNION` `UNION ALL` `INTERSECT` `EXCEPT` `MINUS`

### 📖 Lesson

JOINs put tables **side by side** (more columns). Set operations put query results **on top of each other** (more rows), or compare two lists of rows.

```sql
SELECT ... FROM ...        -- query 1
UNION | UNION ALL | INTERSECT | EXCEPT
SELECT ... FROM ...        -- query 2
ORDER BY ...;              -- optional, only once, at the very end
```

| Operator | Returns | Picture |
|---|---|---|
| `UNION ALL` | all rows of query 1 followed by all rows of query 2, duplicates kept | A + B |
| `UNION` | the same, but duplicate rows removed | A ∪ B |
| `INTERSECT` | rows that appear in **both** results | A ∩ B |
| `EXCEPT` | rows in the first result that are **not** in the second (Oracle calls it `MINUS`) | A − B |

#### The rules

- Both queries must return the **same number of columns**.
- Columns are matched by **position**, not by name. Column 1 lines up with column 1, and so on. The types should be compatible.
- The result's column names come from the **first** query.
- `ORDER BY` and `LIMIT` may appear only **once, at the very end**, and apply to the whole combined result. To sort or limit one part, wrap it in a subquery.
- UNION, INTERSECT and EXCEPT compare **whole rows** and treat two NULLs as equal (unlike `=`).

#### UNION ALL vs UNION

```sql
-- every city where a customer OR an employee lives, duplicates removed
SELECT city FROM customers
UNION
SELECT city FROM employees
ORDER BY city;
```

```sql
-- UNION ALL keeps duplicates: much longer
SELECT city FROM customers
UNION ALL
SELECT city FROM employees;
```

> 💡 **Prefer UNION ALL** when you know there are no duplicates, or when you want them (for example when counting). `UNION` has to sort or hash the whole result to remove duplicates, which is slower on big data.
> Use `UNION` only when you actually need duplicates removed.

##### Tagging where each row came from

Add a literal column so you can tell the sources apart after stacking:

```sql
SELECT first_name, last_name, 'customer' AS person_type FROM customers
UNION ALL
SELECT first_name, last_name, 'employee' FROM employees
ORDER BY last_name, first_name
LIMIT 20;
```

##### Mismatched columns

```sql
SELECT first_name, last_name FROM customers
UNION
SELECT first_name FROM employees;
-- Error: SELECTs to the left and right of UNION do not have the same number of result columns
```

If one side lacks a column, fill it with `NULL` or a literal: `SELECT first_name, NULL FROM employees`.

#### INTERSECT: in both lists

```sql
-- countries where we have customers AND suppliers
SELECT country FROM customers
INTERSECT
SELECT country FROM suppliers;
```

#### EXCEPT: in the first list but not the second

```sql
-- supplier countries with no customers
SELECT country FROM suppliers
EXCEPT
SELECT country FROM customers;
```

> ⚠️ Order matters for EXCEPT: `A EXCEPT B` is not `B EXCEPT A`. Also note that INTERSECT and EXCEPT always remove duplicates. (PostgreSQL has `INTERSECT ALL` / `EXCEPT ALL`; SQLite doesn't.)

#### Set operations vs JOIN / EXISTS

Many set questions can also be written with joins or subqueries:

| Question | Set operation | Alternative |
|---|---|---|
| in A and in B | `INTERSECT` | `WHERE EXISTS (…)`, `IN (…)`, an inner join + DISTINCT |
| in A but not in B | `EXCEPT` | `NOT EXISTS (…)`, LEFT JOIN … IS NULL |

Set operations are short and NULL-safe, and they compare several columns at once easily. EXISTS-style queries let you return *other* columns (like a name) than the ones you compare.
A common trick is to use EXCEPT to find the ids, then `IN` to fetch the details:

```sql
SELECT customer_id, first_name, last_name
FROM customers
WHERE customer_id IN (
  SELECT customer_id FROM customers
  EXCEPT
  SELECT customer_id FROM orders
);
```

#### Precedence

In SQLite, compound operators run strictly **left to right**. In standard SQL (PostgreSQL, SQL Server), `INTERSECT` binds tighter than UNION and EXCEPT.
When you mix them, use subqueries to make the order explicit.

### 🎯 Challenges

#### 8.1 Shared countries  ·  Easy (10 XP)

In which countries do we have **both** customers and suppliers? Return one column **country**.

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
SELECT country FROM customers
INTERSECT
SELECT country FROM suppliers;
```

**Way 2: IN subquery**

```sql
SELECT DISTINCT country
FROM customers
WHERE country IN (SELECT country FROM suppliers);
```

**Way 3: JOIN + DISTINCT**

```sql
SELECT DISTINCT c.country
FROM customers c
JOIN suppliers s ON s.country = c.country;
```

The join makes many duplicate rows (every customer × every supplier in the same country), and DISTINCT removes them again. INTERSECT avoids that work.

</details>

#### 8.2 Supplier countries with no customers  ·  Easy (10 XP)

Which supplier countries have **no customers at all**? Return one column **country**.

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
SELECT country FROM suppliers
EXCEPT
SELECT country FROM customers;
```

**Way 2: NOT IN**

```sql
SELECT DISTINCT country
FROM suppliers
WHERE country NOT IN (SELECT country FROM customers);
```

**Way 3: NOT EXISTS**

```sql
SELECT DISTINCT s.country
FROM suppliers s
WHERE NOT EXISTS (SELECT 1 FROM customers c WHERE c.country = s.country);
```

</details>

#### 8.3 One big contact list  ·  Medium (20 XP)

Build a list of everyone ShopVerse knows: all customers and all employees. Columns: **first_name, last_name, email, person_type**,
where person_type is `'customer'` or `'employee'`. Keep every row.

<details><summary>💡 Hint</summary>

Two SELECTs with the same 4 columns, joined by UNION ALL. The 4th column is a literal.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT first_name, last_name, email, 'customer' AS person_type FROM customers
UNION ALL
SELECT first_name, last_name, email, 'employee' FROM employees;
```

The alias in the first query names the column. The second query's columns just need to line up by position.

**Way 2: UNION**

```sql
SELECT first_name, last_name, email, 'customer' FROM customers
UNION
SELECT first_name, last_name, email, 'employee' FROM employees;
```

Same result here, because the person_type column makes every row unique anyway. UNION ALL skips the pointless duplicate check.

</details>

#### 8.4 Every city we touch  ·  Medium (20 XP)

Logistics wants every **unique** city that appears anywhere: customer cities, employee cities and order shipping cities. One column **city**, each city once.

<details><summary>💡 Hint</summary>

Three SELECTs. You need duplicates removed, so which operator?

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT city FROM customers
UNION
SELECT city FROM employees
UNION
SELECT shipping_city FROM orders;
```

The column is named city because the first query names it.

**Way 2: UNION ALL + DISTINCT**

```sql
SELECT DISTINCT city FROM (
  SELECT city FROM customers
  UNION ALL
  SELECT city FROM employees
  UNION ALL
  SELECT shipping_city FROM orders
);
```

</details>

#### 8.5 Loyal since 2023  ·  Medium (20 XP)

Which customers ordered in **2023** and **also** ordered in **2025**? Return one column **customer_id**.

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
SELECT customer_id FROM orders WHERE order_date LIKE '2023%'
INTERSECT
SELECT customer_id FROM orders WHERE order_date LIKE '2025%';
```

**Way 2: GROUP BY + HAVING**

```sql
SELECT customer_id
FROM orders
GROUP BY customer_id
HAVING SUM(order_date LIKE '2023%') > 0
   AND SUM(order_date LIKE '2025%') > 0;
```

In SQLite a true/false comparison is 1/0, so SUM counts the matching rows. This version reads the table only once.

**Way 3: EXISTS**

```sql
SELECT DISTINCT o.customer_id
FROM orders o
WHERE o.order_date LIKE '2023%'
  AND EXISTS (SELECT 1 FROM orders o2
              WHERE o2.customer_id = o.customer_id AND o2.order_date LIKE '2025%');
```

</details>

#### 8.6 Churned customers  ·  Medium (20 XP)

Who ordered in **2024** but **not** in **2025**? Show **customer_id, first_name, last_name, email** so the retention team can contact them.

<details><summary>💡 Hint 1</summary>

EXCEPT gives you the ids: 2024 customers EXCEPT 2025 customers.

</details>

<details><summary>💡 Hint 2</summary>

Then fetch the details with `WHERE customer_id IN ( … EXCEPT … )`.

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
SELECT customer_id, first_name, last_name, email
FROM customers
WHERE customer_id IN (
  SELECT customer_id FROM orders WHERE order_date LIKE '2024%'
  EXCEPT
  SELECT customer_id FROM orders WHERE order_date LIKE '2025%'
);
```

**Way 2: EXISTS + NOT EXISTS**

```sql
SELECT c.customer_id, c.first_name, c.last_name, c.email
FROM customers c
WHERE EXISTS     (SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id AND o.order_date LIKE '2024%')
  AND NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id AND o.order_date LIKE '2025%');
```

**Way 3: GROUP BY + HAVING**

```sql
SELECT c.customer_id, c.first_name, c.last_name, c.email
FROM customers c
JOIN orders o ON o.customer_id = c.customer_id
GROUP BY c.customer_id, c.first_name, c.last_name, c.email
HAVING SUM(o.order_date LIKE '2024%') > 0
   AND SUM(o.order_date LIKE '2025%') = 0;
```

</details>

#### 8.7 Reviewed but never bought  ·  Hard (35 XP)

Find every **(customer_id, product_id)** pair that has a review, but where that customer **never ordered** that product (any order status). Columns: **customer_id, product_id**.

<details><summary>💡 Hint</summary>

EXCEPT compares whole rows, so it can compare two-column pairs: review pairs EXCEPT ordered pairs (orders JOIN order_items).

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT customer_id, product_id FROM reviews
EXCEPT
SELECT o.customer_id, oi.product_id
FROM orders o
JOIN order_items oi ON oi.order_id = o.order_id;
```

Comparing multiple columns at once is where EXCEPT really shines.

**Way 2: NOT EXISTS**

```sql
SELECT DISTINCT r.customer_id, r.product_id
FROM reviews r
WHERE NOT EXISTS (
  SELECT 1 FROM orders o
  JOIN order_items oi ON oi.order_id = o.order_id
  WHERE o.customer_id = r.customer_id AND oi.product_id = r.product_id);
```

DISTINCT is needed to match EXCEPT, which always removes duplicates.

</details>

#### 8.8 Report with a TOTAL row  ·  Hard (35 XP)

Build a payments summary for **successful** payments: **method, payments, amount** (count and ROUND(SUM(amount), 2)) for each method,
plus one extra final row with method `'TOTAL'` holding the grand totals. Sort the methods alphabetically, with the TOTAL row **last**.

*Row order matters.*

<details><summary>💡 Hint 1</summary>

Query 1 groups by method. Query 2 has no GROUP BY and selects the literal 'TOTAL'. Combine them with UNION ALL.

</details>

<details><summary>💡 Hint 2</summary>

ORDER BY on a compound query can only use result columns. Uppercase 'T' sorts before lowercase 'c', so wrap the UNION in a subquery and `ORDER BY method = 'TOTAL', method`.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT method, payments, amount
FROM (
  SELECT method, COUNT(*) AS payments, ROUND(SUM(amount), 2) AS amount
  FROM payments WHERE status = 'success'
  GROUP BY method
  UNION ALL
  SELECT 'TOTAL', COUNT(*), ROUND(SUM(amount), 2)
  FROM payments WHERE status = 'success'
)
ORDER BY method = 'TOTAL', method;
```

`method = 'TOTAL'` is 0 for normal rows and 1 for the total, so the total sorts last. PostgreSQL, SQL Server and MySQL offer `GROUP BY ROLLUP(method)` for this; SQLite doesn't.

**Way 2: hidden sort column**

```sql
SELECT method, payments, amount FROM (
  SELECT 1 AS sort_key, method, COUNT(*) AS payments, ROUND(SUM(amount), 2) AS amount
  FROM payments WHERE status = 'success' GROUP BY method
  UNION ALL
  SELECT 2, 'TOTAL', COUNT(*), ROUND(SUM(amount), 2)
  FROM payments WHERE status = 'success'
)
ORDER BY sort_key, method;
```

A sort-key column is the most portable trick, and it works in any database.

</details>

---

<a id="world-9"></a>
## World 9: 🌳 CTEs & Recursive Queries

*Name your subqueries with WITH, then use recursion to walk trees and generate series.*

**Keywords:** `WITH` `AS ( … )` `multiple CTEs` `WITH RECURSIVE` `anchor` `UNION ALL` `MATERIALIZED` `series` `hierarchy`

### 📖 Lesson

In World 7 the VIP query repeated the same subquery twice and nested three levels deep. It worked, but nobody wants to read it.
A **CTE** (Common Table Expression) gives a subquery a **name** at the top of the query, so the rest of the query can use it like a table.

#### 1. WITH: the basics

```sql
WITH cte_name AS (
    SELECT ...            -- any query
)
SELECT ...
FROM cte_name;            -- use it like a table
```

```sql
WITH order_totals AS (
    SELECT order_id,
           SUM(quantity * unit_price * (1 - discount)) AS total
    FROM order_items
    GROUP BY order_id
)
SELECT ROUND(AVG(total), 2) AS avg_order_value,
       ROUND(MAX(total), 2) AS biggest_order
FROM order_totals;
```

- The CTE exists **only for this one statement**. It is not saved anywhere.
- You can refer to it **several times** in the main query (in FROM, JOINs, subqueries).
- You can name its columns: `WITH t(id, total) AS (SELECT …)`.

#### 2. Multiple and chained CTEs

Separate CTEs with commas (write `WITH` only once). A later CTE can use an earlier one, so you build the answer step by step like a pipeline:

```sql
WITH line AS (                       -- step 1: revenue per line, with the month
    SELECT strftime('%Y-%m', o.order_date) AS month,
           oi.quantity * oi.unit_price * (1 - oi.discount) AS revenue
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.order_id
    WHERE o.status = 'delivered'
),
monthly AS (                         -- step 2: uses step 1
    SELECT month, SUM(revenue) AS revenue
    FROM line
    GROUP BY month
)
SELECT month, ROUND(revenue, 2) AS revenue      -- step 3: the final answer
FROM monthly
ORDER BY revenue DESC
LIMIT 3;
```

> 💡 **Why CTEs?** They are readable from top to bottom, you can test each step on its own (temporarily end with `SELECT * FROM line`), and you avoid copy-pasting the same subquery.
> A plain CTE is usually **not faster** than the equivalent subquery: the optimizer often produces the same plan.

##### CTE vs subquery vs view vs temp table

|  | Lives for | Reusable? |
|---|---|---|
| Subquery | one spot in one statement | no, copy-paste |
| CTE (`WITH`) | one statement | yes, within that statement |
| View (`CREATE VIEW`, World 11) | forever (stored query) | by every query |
| Temp table | your session | yes, and the data is stored (materialized) |

**MATERIALIZED hint:** SQLite and PostgreSQL let you write `WITH t AS MATERIALIZED (…)` to force the CTE to be computed once and stored,
or `AS NOT MATERIALIZED (…)` to let it be inlined like a subquery. You rarely need this; it's a performance tool for when a CTE is used many times.

```sql
WITH avg_price AS MATERIALIZED (SELECT AVG(price) AS a FROM products)
SELECT name, price
FROM products, avg_price
WHERE price > a;
```

#### 3. WITH RECURSIVE: queries that call themselves

Some questions have no fixed depth: *"everyone who reports to Rahul, directly or indirectly"*, *"the full path of a category"*, *"every month between two dates"*.
A **recursive CTE** keeps adding rows until there are none left to add.

```sql
WITH RECURSIVE cte(columns) AS (
    SELECT ...                -- ① ANCHOR member: the starting row(s)
    UNION ALL
    SELECT ...                -- ② RECURSIVE member: refers to cte itself
    FROM cte ...
    WHERE ...                 -- ③ TERMINATION: eventually returns no rows
)
SELECT * FROM cte;
```

How it runs:

- Run the anchor and put its rows in the result *and* in a "work queue".
- Take the rows from the queue, run the recursive member using them as `cte`, and add the new rows to the result and the queue.
- Repeat until the recursive member produces **no new rows**.

```sql
-- counting from 1 to 5
WITH RECURSIVE n(x) AS (
    SELECT 1               -- anchor
    UNION ALL
    SELECT x + 1 FROM n    -- recursive member
    WHERE x < 5            -- termination
)
SELECT x FROM n;
```

> ⚠️ **Infinite loops:** forget the `WHERE x < 5` and the query never ends. Protect yourself with a depth counter
> (`WHERE level < 20`) or a `LIMIT` on the outer query. SQL Server stops at 100 levels by default (`OPTION (MAXRECURSION n)`).
> Use `UNION` instead of `UNION ALL` if the same row could be reached twice (cycles): duplicates are then dropped and the loop ends.

> ℹ️ **Dialects:** PostgreSQL, MySQL 8+ and SQLite need the word `RECURSIVE`. SQL Server and Oracle write just `WITH`.
> PostgreSQL also has `generate_series()` for number and date series.

##### Date series: a calendar on the fly

```sql
WITH RECURSIVE days(d) AS (
    SELECT '2025-12-24'
    UNION ALL
    SELECT date(d, '+1 day') FROM days WHERE d < '2025-12-31'
)
SELECT d FROM days;
```

Why is this useful? `GROUP BY` only returns months that *have* data. To show **zeros** for empty months, generate every month first, then `LEFT JOIN` your data to it.

##### Walking a hierarchy (the org chart)

`employees.manager_id` points to another employee. Start from the CEO (no manager), then repeatedly add "people whose manager is already in the result":

```sql
WITH RECURSIVE org AS (
    SELECT employee_id, first_name, manager_id, 1 AS level
    FROM employees
    WHERE manager_id IS NULL                         -- anchor: the CEO
    UNION ALL
    SELECT e.employee_id, e.first_name, e.manager_id, org.level + 1
    FROM employees e
    JOIN org ON e.manager_id = org.employee_id       -- children of rows found so far
)
SELECT * FROM org
ORDER BY level, employee_id;
```

You can carry a **path string** along: `org.path || ' > ' || e.first_name`. You can also walk **upwards** (from an employee to the CEO) by flipping the join:
`JOIN org ON e.employee_id = org.manager_id`.

> 💡 The same pattern works for any "parent pointer" column: `categories.parent_category_id` (category tree) and `customers.referred_by` (referral chains).

### 🎯 Challenges

#### 9.1 Your first CTE  ·  Easy (10 XP)

Using a CTE called `order_totals` (order_id, total), count how many orders have an item total above **1000**
      (total = SUM of quantity × unit_price × (1 − discount)). Return one column **big_orders**.

<details><summary>💡 Hint</summary>

`WITH order_totals AS (SELECT order_id, SUM(…) AS total FROM order_items GROUP BY order_id) SELECT COUNT(*) …`

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
WITH order_totals AS (
    SELECT order_id, SUM(quantity * unit_price * (1 - discount)) AS total
    FROM order_items
    GROUP BY order_id
)
SELECT COUNT(*) AS big_orders
FROM order_totals
WHERE total > 1000;
```

**Way 2: derived table**

```sql
SELECT COUNT(*) AS big_orders
FROM (SELECT order_id, SUM(quantity * unit_price * (1 - discount)) AS total
      FROM order_items
      GROUP BY order_id) t
WHERE total > 1000;
```

Exactly the same logic. The CTE just moves the subquery to the top and names it.

**Way 3: HAVING + count**

```sql
SELECT COUNT(*) AS big_orders
FROM (SELECT order_id
      FROM order_items
      GROUP BY order_id
      HAVING SUM(quantity * unit_price * (1 - discount)) > 1000);
```

</details>

#### 9.2 Two CTEs, one report  ·  Medium (20 XP)

Build a country report with two CTEs: one counting customers per `customers.country`, one counting orders per `orders.shipping_country`.
      Join them. Columns: **country, customers, orders**.

<details><summary>💡 Hint</summary>

`WITH c AS (…), o AS (…) SELECT … FROM c JOIN o ON o.shipping_country = c.country`

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
WITH c AS (
    SELECT country, COUNT(*) AS customers
    FROM customers
    GROUP BY country
),
o AS (
    SELECT shipping_country, COUNT(*) AS orders
    FROM orders
    GROUP BY shipping_country
)
SELECT c.country, c.customers, o.orders
FROM c
JOIN o ON o.shipping_country = c.country;
```

**Way 2: scalar subqueries**

```sql
SELECT country,
       COUNT(*) AS customers,
       (SELECT COUNT(*) FROM orders o WHERE o.shipping_country = c.country) AS orders
FROM customers c
GROUP BY country;
```

Joining the raw tables first and then counting would multiply rows (every customer × every order of that country). Aggregate each table separately *before* joining. CTEs make that natural.

</details>

#### 9.3 Good months of 2025  ·  Medium (20 XP)

For **2025**, find the months whose delivered revenue is above the **2025 monthly average**.
      Revenue = SUM(quantity × unit_price × (1 − discount)) over items of `'delivered'` orders. Columns: **month** (`'YYYY-MM'`), **revenue** (rounded to 2 decimals).

<details><summary>💡 Hint 1</summary>

CTE 1: monthly revenue for 2025.

</details>

<details><summary>💡 Hint 2</summary>

Main query: WHERE revenue > (SELECT AVG(revenue) FROM monthly).

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
WITH monthly AS (
    SELECT strftime('%Y-%m', o.order_date) AS month,
           SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS revenue
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.order_id
    WHERE o.status = 'delivered' AND o.order_date LIKE '2025%'
    GROUP BY month
)
SELECT month, ROUND(revenue, 2) AS revenue
FROM monthly
WHERE revenue > (SELECT AVG(revenue) FROM monthly);
```

The CTE is used twice: once as the main table and once inside the subquery.

**Way 2: chained CTEs**

```sql
WITH monthly AS (
    SELECT strftime('%Y-%m', o.order_date) AS month,
           SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS revenue
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.order_id
    WHERE o.status = 'delivered' AND o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01'
    GROUP BY month
),
benchmark AS (
    SELECT AVG(revenue) AS avg_rev FROM monthly
)
SELECT m.month, ROUND(m.revenue, 2)
FROM monthly m
CROSS JOIN benchmark b
WHERE m.revenue > b.avg_rev;
```

</details>

#### 9.4 Count to ten  ·  Easy (10 XP)

Without using any table, return the numbers **1 to 10**, one per row, in a column **n**. Use a recursive CTE.

<details><summary>💡 Hint</summary>

Anchor `SELECT 1`, recursive member `SELECT n + 1 FROM nums WHERE n < 10`.

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
WITH RECURSIVE nums(n) AS (
    SELECT 1
    UNION ALL
    SELECT n + 1 FROM nums WHERE n < 10
)
SELECT n FROM nums;
```

**Way 2: LIMIT as the brake**

```sql
WITH RECURSIVE nums(n) AS (
    SELECT 1
    UNION ALL
    SELECT n + 1 FROM nums
)
SELECT n FROM nums LIMIT 10;
```

SQLite stops generating rows once the LIMIT is reached. Handy, but a WHERE inside the CTE is the portable, safe habit.

**Way 3: preview: World 8**

```sql
SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5
UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8 UNION ALL SELECT 9 UNION ALL SELECT 10;
```

Works, but imagine doing this for 1000 numbers.

</details>

#### 9.5 December calendar  ·  Medium (20 XP)

Generate every date of **December 2025** (`'2025-12-01'` … `'2025-12-31'`) in a column **day**.

<details><summary>💡 Hint</summary>

`date(day, '+1 day')` moves to the next date. Stop when you reach '2025-12-31'.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
WITH RECURSIVE cal(day) AS (
    SELECT '2025-12-01'
    UNION ALL
    SELECT date(day, '+1 day') FROM cal WHERE day < '2025-12-31'
)
SELECT day FROM cal;
```

**Way 2: number series + offset**

```sql
WITH RECURSIVE n(i) AS (
    SELECT 0 UNION ALL SELECT i + 1 FROM n WHERE i < 30
)
SELECT date('2025-12-01', '+' || i || ' days') AS day FROM n;
```

Generate 0…30, then add that many days to the first day.

</details>

#### 9.6 Mind the gaps  ·  Hard (35 XP)

The Australia team wants orders per month for **every month from 2023-01 to 2025-12**, including months with **zero** orders
      (a plain GROUP BY would skip them). Count orders with `shipping_country = 'Australia'`.
      Columns: **month** (`'YYYY-MM'`), **orders**. Sort by month.

*Row order matters.*

<details><summary>💡 Hint 1</summary>

Generate the 36 months with a recursive CTE: start at '2023-01-01' and use date(m, '+1 month').

</details>

<details><summary>💡 Hint 2</summary>

LEFT JOIN orders on strftime('%Y-%m', order_date) = the month, and COUNT(o.order_id), not COUNT(*).

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
WITH RECURSIVE months(m) AS (
    SELECT '2023-01-01'
    UNION ALL
    SELECT date(m, '+1 month') FROM months WHERE m < '2025-12-01'
)
SELECT strftime('%Y-%m', m) AS month,
       COUNT(o.order_id) AS orders
FROM months
LEFT JOIN orders o
  ON strftime('%Y-%m', o.order_date) = strftime('%Y-%m', m)
 AND o.shipping_country = 'Australia'
GROUP BY m
ORDER BY month;
```

The country filter goes in the **ON** clause. In WHERE it would remove the empty months again.

**Way 2: aggregate first, then join**

```sql
WITH RECURSIVE months(m) AS (
    SELECT '2023-01'
    UNION ALL
    SELECT strftime('%Y-%m', date(m || '-01', '+1 month')) FROM months WHERE m < '2025-12'
),
aus AS (
    SELECT strftime('%Y-%m', order_date) AS m, COUNT(*) AS n
    FROM orders
    WHERE shipping_country = 'Australia'
    GROUP BY 1
)
SELECT months.m AS month, COALESCE(aus.n, 0) AS orders
FROM months
LEFT JOIN aus ON aus.m = months.m
ORDER BY month;
```

Pre-aggregating keeps the join small, and COALESCE turns the missing months into 0.

</details>

#### 9.7 Org chart levels  ·  Medium (20 XP)

HR wants each employee's level in the hierarchy: the CEO is level **1**, their direct reports level 2, and so on.
      Columns: **employee_id, first_name, job_title, level**.

<details><summary>💡 Hint</summary>

Anchor: WHERE manager_id IS NULL with level 1. Recursive member: join employees whose manager_id = a row already found, level + 1.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
WITH RECURSIVE org AS (
    SELECT employee_id, first_name, job_title, 1 AS level
    FROM employees
    WHERE manager_id IS NULL
    UNION ALL
    SELECT e.employee_id, e.first_name, e.job_title, org.level + 1
    FROM employees e
    JOIN org ON e.manager_id = org.employee_id
)
SELECT employee_id, first_name, job_title, level FROM org;
```

**Way 2: walk upwards and count**

```sql
WITH RECURSIVE up(start_id, cur_id) AS (
    SELECT employee_id, employee_id FROM employees
    UNION ALL
    SELECT up.start_id, e.manager_id
    FROM up JOIN employees e ON e.employee_id = up.cur_id
    WHERE e.manager_id IS NOT NULL
)
SELECT e.employee_id, e.first_name, e.job_title, COUNT(*) AS level
FROM up JOIN employees e ON e.employee_id = up.start_id
GROUP BY e.employee_id;
```

From every employee, climb to the CEO. The number of steps (including yourself) is the level.

</details>

#### 9.8 Rahul's whole team  ·  Medium (20 XP)

List everyone who reports to **Rahul Mehta (employee_id 2)**, directly *or indirectly* (not Rahul himself).
      Columns: **employee_id, first_name, last_name**.

<details><summary>💡 Hint</summary>

Anchor: employees WHERE manager_id = 2. Then keep adding their reports.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
WITH RECURSIVE team AS (
    SELECT employee_id, first_name, last_name
    FROM employees
    WHERE manager_id = 2
    UNION ALL
    SELECT e.employee_id, e.first_name, e.last_name
    FROM employees e
    JOIN team t ON e.manager_id = t.employee_id
)
SELECT * FROM team;
```

**Way 2: start at Rahul, remove him later**

```sql
WITH RECURSIVE team AS (
    SELECT employee_id, first_name, last_name FROM employees WHERE employee_id = 2
    UNION ALL
    SELECT e.employee_id, e.first_name, e.last_name
    FROM employees e JOIN team t ON e.manager_id = t.employee_id
)
SELECT * FROM team WHERE employee_id <> 2;
```

</details>

#### 9.9 Chain of command  ·  Hard (35 XP)

For every employee, show the path of first names from the CEO down to them, joined with `' > '`
      (e.g. `Sofia > Rahul > Kiran > Neha`; the CEO's path is just `Sofia`).
      Columns: **employee_id, path**.

<details><summary>💡 Hint</summary>

Carry a text column through the recursion: anchor path = first_name, recursive path = org.path || ' > ' || e.first_name.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
WITH RECURSIVE org AS (
    SELECT employee_id, first_name AS path
    FROM employees
    WHERE manager_id IS NULL
    UNION ALL
    SELECT e.employee_id, org.path || ' > ' || e.first_name
    FROM employees e
    JOIN org ON e.manager_id = org.employee_id
)
SELECT employee_id, path FROM org;
```

**Way 2: build it bottom-up**

```sql
WITH RECURSIVE up AS (
    SELECT employee_id AS start_id, manager_id, first_name AS path
    FROM employees
    UNION ALL
    SELECT up.start_id, m.manager_id, m.first_name || ' > ' || up.path
    FROM up JOIN employees m ON m.employee_id = up.manager_id
)
SELECT start_id AS employee_id, path
FROM up
WHERE manager_id IS NULL;
```

Climb from each employee to the top, prepending names. Keep only the row that reached the CEO (no further manager).

</details>

#### 9.10 Category breadcrumbs  ·  Hard (35 XP)

The website needs breadcrumbs. For every category show **category_id** and **full_path** from the top-level category down,
      joined with `' > '`, e.g. `Electronics > Accessories > Chargers & Cables`. Top-level categories are just their own name.

<details><summary>💡 Hint</summary>

Same as the org chart: anchor parent_category_id IS NULL, then children of rows already found.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
WITH RECURSIVE tree AS (
    SELECT category_id, name AS full_path
    FROM categories
    WHERE parent_category_id IS NULL
    UNION ALL
    SELECT c.category_id, t.full_path || ' > ' || c.name
    FROM categories c
    JOIN tree t ON c.parent_category_id = t.category_id
)
SELECT category_id, full_path FROM tree;
```

**Way 2: self-joins (fixed depth)**

```sql
SELECT c.category_id,
       COALESCE(gp.name || ' > ', '') || COALESCE(p.name || ' > ', '') || c.name AS full_path
FROM categories c
LEFT JOIN categories p  ON p.category_id  = c.parent_category_id
LEFT JOIN categories gp ON gp.category_id = p.parent_category_id;
```

Works only because the tree is at most 3 levels deep. A 4th level would need another join. Recursion handles any depth.

</details>

#### 9.11 BOSS: Referral roots  ·  Boss (60 XP)

Growth team question: referrals form chains (A invited B, B invited C…). For every customer who **was referred**, find the
      **root referrer** (the person at the top of their chain, who was not referred by anyone) and the **depth**: 1 if the root invited them directly, 2 if via one person, and so on.
      Columns: **customer_id, root_referrer_id, depth**.

<details><summary>💡 Hint 1</summary>

Anchor: customers with referred_by IS NULL. They are roots: root = customer_id, depth = 0.

</details>

<details><summary>💡 Hint 2</summary>

Recursive: customers whose referred_by is a row already found. Keep the root, depth + 1. Finally keep depth ≥ 1.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1: top-down**

```sql
WITH RECURSIVE chain AS (
    SELECT customer_id, customer_id AS root_referrer_id, 0 AS depth
    FROM customers
    WHERE referred_by IS NULL
    UNION ALL
    SELECT c.customer_id, ch.root_referrer_id, ch.depth + 1
    FROM customers c
    JOIN chain ch ON c.referred_by = ch.customer_id
)
SELECT customer_id, root_referrer_id, depth
FROM chain
WHERE depth >= 1;
```

**Way 2: bottom-up**

```sql
WITH RECURSIVE up AS (
    SELECT customer_id AS start_id, referred_by AS cur, 1 AS depth
    FROM customers
    WHERE referred_by IS NOT NULL
    UNION ALL
    SELECT up.start_id, c.referred_by, up.depth + 1
    FROM up JOIN customers c ON c.customer_id = up.cur
    WHERE c.referred_by IS NOT NULL
)
SELECT start_id AS customer_id, cur AS root_referrer_id, depth
FROM up u
WHERE NOT EXISTS (SELECT 1 FROM up u2 WHERE u2.start_id = u.start_id AND u2.depth > u.depth);
```

Climb from each referred customer. The last step reached (largest depth) is the root.

</details>

#### 9.12 BOSS: Team payroll  ·  Boss (60 XP)

Finance wants, for every **manager** (anyone with at least one report), the size and cost of their **whole** team below them
      (direct and indirect reports, not the manager themself).
      Columns: **employee_id, first_name, team_size, team_salary**.

<details><summary>💡 Hint 1</summary>

Build every (boss, subordinate) pair: anchor = (manager_id, employee_id); recursive = go one level up from the boss.

</details>

<details><summary>💡 Hint 2</summary>

Then GROUP BY boss: COUNT(*) and SUM of the subordinates' salary.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1: ancestor pairs**

```sql
WITH RECURSIVE pairs(boss_id, emp_id) AS (
    SELECT manager_id, employee_id
    FROM employees
    WHERE manager_id IS NOT NULL
    UNION ALL
    SELECT m.manager_id, p.emp_id
    FROM pairs p
    JOIN employees m ON m.employee_id = p.boss_id
    WHERE m.manager_id IS NOT NULL
)
SELECT b.employee_id, b.first_name,
       COUNT(*) AS team_size,
       SUM(e.salary) AS team_salary
FROM pairs p
JOIN employees b ON b.employee_id = p.boss_id
JOIN employees e ON e.employee_id = p.emp_id
GROUP BY b.employee_id, b.first_name;
```

Every (boss, subordinate) pair at any distance. This structure is called a *transitive closure*.

**Way 2: walk down from every employee**

```sql
WITH RECURSIVE down(root_id, emp_id, salary) AS (
    SELECT m.employee_id, e.employee_id, e.salary
    FROM employees m JOIN employees e ON e.manager_id = m.employee_id
    UNION ALL
    SELECT d.root_id, e.employee_id, e.salary
    FROM down d JOIN employees e ON e.manager_id = d.emp_id
)
SELECT r.employee_id, r.first_name, COUNT(*) AS team_size, SUM(d.salary) AS team_salary
FROM down d JOIN employees r ON r.employee_id = d.root_id
GROUP BY r.employee_id, r.first_name;
```

</details>

---

<a id="world-10"></a>
## World 10: 🪟 Window Functions

*Rankings, running totals, moving averages and comparing a row with its neighbours, while keeping every row.*

**Keywords:** `OVER` `PARTITION BY` `ROW_NUMBER` `RANK` `DENSE_RANK` `NTILE` `LAG` `LEAD` `FIRST_VALUE` `LAST_VALUE` `NTH_VALUE` `ROWS BETWEEN` `RANGE` `WINDOW` `PERCENT_RANK` `CUME_DIST`

### 📖 Lesson

The CEO asks: *"Show me every employee, their salary, **and** how they rank in their department."*
`GROUP BY` can't do this, because it squashes each department into one row. **Window functions** calculate across a group of rows **and keep every row**.
They are the most powerful tool in analytics SQL, and the most popular interview topic.

#### GROUP BY vs a window

Input (a few rows of `employees`):

| first_name | department | salary |
|---|---|---|
| Grace | Sales | 120000 |
| Felix | Sales | 115000 |
| Kiran | Engineering | 140000 |
| Neha | Engineering | 118000 |

| GROUP BY department → 2 rows | AVG(salary) OVER (PARTITION BY department) → 4 rows |
|---|---|
|  0  |  1  |

#### The OVER clause

```sql
function(...) OVER (
    PARTITION BY col      -- optional: split rows into groups ("windows"); calculations restart in each one
    ORDER BY col          -- optional: order of rows inside each window
    ROWS BETWEEN ...      -- optional: the "frame", i.e. which rows around the current row are used
)
```

- `OVER ()` with empty brackets means the window is the whole result.
- `PARTITION BY` is like GROUP BY, but nothing is collapsed.
- The window's `ORDER BY` is independent of the query's final `ORDER BY`.

```sql
SELECT first_name, department, salary,
       AVG(salary) OVER (PARTITION BY department) AS dept_avg,
       SUM(salary) OVER ()                        AS company_payroll
FROM employees;
```

#### Ranking functions

| Function | What it does | Salaries 175k, 140k, 140k, 121k |
|---|---|---|
| `ROW_NUMBER()` | 1, 2, 3… always unique, so ties are split arbitrarily (add a tie-breaker!) | 1, 2, 3, 4 |
| `RANK()` | ties share a rank, then it **skips** (like Olympic medals) | 1, 2, 2, 4 |
| `DENSE_RANK()` | ties share a rank, **no gaps** | 1, 2, 2, 3 |
| `NTILE(n)` | splits the rows into n buckets of (almost) equal size | NTILE(2): 1, 1, 2, 2 |
| `PERCENT_RANK()` | (rank − 1) / (rows − 1), from 0 to 1 | 0, 0.33, 0.33, 1 |
| `CUME_DIST()` | share of rows ≤ this row (ties included) | 0.25, 0.75, 0.75, 1 |

Engineering has two managers on 140000. Watch how the three rankings treat them:

```sql
SELECT first_name, salary,
       ROW_NUMBER() OVER (ORDER BY salary DESC, employee_id) AS row_num,
       RANK()       OVER (ORDER BY salary DESC)              AS rnk,
       DENSE_RANK() OVER (ORDER BY salary DESC)              AS dense_rnk
FROM employees
WHERE department = 'Engineering';
```

With `PARTITION BY`, the numbering restarts in each group:

```sql
SELECT department, first_name, salary,
       RANK() OVER (PARTITION BY department ORDER BY salary DESC) AS rank_in_dept
FROM employees;
```

#### Aggregate windows and running totals

Any aggregate (`SUM AVG COUNT MIN MAX`) can be a window. Add `ORDER BY` inside OVER and it becomes **cumulative**:

```sql
SELECT order_id, order_date,
       SUM(shipping_fee) OVER (ORDER BY order_date, order_id) AS running_shipping_fees
FROM orders
WHERE customer_id = 35;
```

> ⚠️ **The default frame and ties.** When OVER has an ORDER BY but no frame, the default is
> `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`. **RANGE** means "every row whose ORDER BY value is ≤ mine", **including my ties**.
> So rows with the same date all get the same running total. If you want one row at a time, say `ROWS`, or make the ORDER BY unique.

| signup_date | COUNT(*) OVER (ORDER BY signup_date) | … ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW |
|---|---|---|
| 2022-12-01 | 33 | 33 |
| 2022-12-09 | **36** | 34 |
| 2022-12-09 | **36** | 35 |
| 2022-12-09 | **36** | 36 |

#### Explicit frames: ROWS BETWEEN

```sql
ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW     -- running total (row by row)
ROWS BETWEEN 2 PRECEDING AND CURRENT ROW             -- this row + the 2 before it (3-row moving window)
ROWS BETWEEN 1 PRECEDING AND 1 FOLLOWING             -- centred window
ROWS BETWEEN CURRENT ROW AND UNBOUNDED FOLLOWING     -- from here to the end
ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING  -- the whole partition
ROWS 2 PRECEDING                                     -- short form of "BETWEEN 2 PRECEDING AND CURRENT ROW"
```

- **ROWS** counts physical rows. **RANGE** works on values (peers with the same ORDER BY value move together). SQLite and PostgreSQL also have **GROUPS**.

```sql
WITH daily AS (
  SELECT date(order_date) AS day, COUNT(*) AS orders
  FROM orders
  WHERE order_date >= '2025-12-01'
  GROUP BY day
)
SELECT day, orders,
       ROUND(AVG(orders) OVER (ORDER BY day ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 2) AS moving_avg_3
FROM daily;
```

#### LAG and LEAD: look at the previous / next row

```sql
LAG(column, offset = 1, default = NULL)  OVER (ORDER BY ...)   -- value from 'offset' rows before
LEAD(column, offset = 1, default = NULL) OVER (ORDER BY ...)   -- value from 'offset' rows after
```

```sql
SELECT order_id, order_date,
       LAG(order_date)  OVER (ORDER BY order_date, order_id) AS previous_order,
       LEAD(order_date) OVER (ORDER BY order_date, order_id) AS next_order,
       LAG(order_id, 2, 0) OVER (ORDER BY order_date, order_id) AS two_orders_back
FROM orders
WHERE customer_id = 35;
```

This is the classic way to compute **month-over-month growth** or **days between purchases**, with no self-join needed.

#### FIRST_VALUE, LAST_VALUE, NTH_VALUE

```sql
SELECT name, category_id, price,
       FIRST_VALUE(name) OVER (PARTITION BY category_id ORDER BY price, product_id) AS cheapest,
       LAST_VALUE(name)  OVER (PARTITION BY category_id ORDER BY price, product_id
                               ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING) AS priciest,
       NTH_VALUE(name, 2) OVER (PARTITION BY category_id ORDER BY price, product_id
                               ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING) AS second_cheapest
FROM products;
```

> ⚠️ **The LAST_VALUE trap:** with the default frame, the window ends at the *current row*, so `LAST_VALUE` just returns the current row's value.
> Always give LAST_VALUE (and NTH_VALUE) a frame that reaches `UNBOUNDED FOLLOWING`, or use `FIRST_VALUE` with the order reversed (`DESC`).

#### Named windows: the WINDOW clause

```sql
SELECT name, category_id, price,
       MIN(price) OVER w AS min_in_cat,
       MAX(price) OVER w AS max_in_cat,
       ROUND(AVG(price) OVER w, 2) AS avg_in_cat
FROM products
WINDOW w AS (PARTITION BY category_id);
```

`WINDOW` goes after HAVING and before ORDER BY. It saves you from repeating the same OVER(...) again and again.

#### Where windows fit in query order

Logical order: `FROM → WHERE → GROUP BY → HAVING → **window functions** → SELECT → DISTINCT → ORDER BY → LIMIT`.

- So you **cannot** use a window function in `WHERE`, `GROUP BY` or `HAVING`. Compute it in a CTE or subquery, then filter outside.
- Windows run *after* GROUP BY, so you can window over aggregates: `SUM(SUM(x)) OVER ()` means the grand total of the group totals.

```sql
-- Top 2 earners per department: the classic "top-N per group" pattern
WITH ranked AS (
  SELECT department, first_name, salary,
         ROW_NUMBER() OVER (PARTITION BY department ORDER BY salary DESC, employee_id) AS rn
  FROM employees
)
SELECT department, first_name, salary
FROM ranked
WHERE rn <= 2;
```

> ℹ️ **Dialect notes.** Window functions work in PostgreSQL, SQL Server, Oracle, SQLite 3.25+ and MySQL 8+ (not MySQL 5.7).
> Snowflake, BigQuery, DuckDB and Teradata add `QUALIFY` to filter on a window directly:
> `SELECT … FROM employees QUALIFY ROW_NUMBER() OVER (PARTITION BY department ORDER BY salary DESC) = 1`.
> That doesn't work here, so use the CTE pattern.

#### Cheat sheet of patterns

| Question | Pattern |
|---|---|
| Top N per group | `ROW_NUMBER() OVER (PARTITION BY g ORDER BY x DESC)` in a CTE, then `WHERE rn <= N` |
| Latest row per group | Same, with `ORDER BY date DESC` and `rn = 1` |
| Remove duplicates | `ROW_NUMBER() OVER (PARTITION BY the duplicate key ORDER BY id)`, keep `rn = 1` |
| % of total | `100.0 * x / SUM(x) OVER ()` |
| Running total | `SUM(x) OVER (ORDER BY d ROWS UNBOUNDED PRECEDING)` |
| Growth vs previous | `x - LAG(x) OVER (ORDER BY d)` |
| Moving average | `AVG(x) OVER (ORDER BY d ROWS BETWEEN 6 PRECEDING AND CURRENT ROW)` |

### 🎯 Challenges

#### 10.1 Price leaderboard  ·  Medium (20 XP)

Number every product from most to least expensive. Columns: **name, price, position**, where position 1 is the most expensive. If two products have the same price, the lower `product_id` comes first.

<details><summary>💡 Hint</summary>

`ROW_NUMBER() OVER (ORDER BY price DESC, product_id)`

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT name, price,
       ROW_NUMBER() OVER (ORDER BY price DESC, product_id) AS position
FROM products;
```

**Way 2: without windows (correlated subquery)**

```sql
SELECT p.name, p.price,
       (SELECT COUNT(*)
        FROM products p2
        WHERE p2.price > p.price
           OR (p2.price = p.price AND p2.product_id <= p.product_id)) AS position
FROM products p;
```

Before windows existed, you counted how many rows come before this one. It works, but it's harder to read and re-scans the table for every row.

</details>

#### 10.2 Salary podium (with ties)  ·  Medium (20 XP)

Rank all employees by salary, highest first. People with the same salary share a rank, and the next rank is **skipped** (1, 2, 2, 4…). Columns: **first_name, last_name, salary, salary_rank**.

<details><summary>💡 Hint</summary>

Which ranking function leaves gaps after ties?

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT first_name, last_name, salary,
       RANK() OVER (ORDER BY salary DESC) AS salary_rank
FROM employees;
```

**Way 2: without windows**

```sql
SELECT e.first_name, e.last_name, e.salary,
       1 + (SELECT COUNT(*) FROM employees e2 WHERE e2.salary > e.salary) AS salary_rank
FROM employees e;
```

RANK = 1 + the number of rows strictly better than me.

</details>

#### 10.3 Rank inside each department  ·  Medium (20 XP)

Within each department, rank employees by salary (highest first) using a rank with **no gaps** after ties (1, 2, 2, 3…). Columns: **department, first_name, last_name, salary, dept_rank**.

<details><summary>💡 Hint</summary>

PARTITION BY restarts the numbering in each department. Which function doesn't skip numbers?

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT department, first_name, last_name, salary,
       DENSE_RANK() OVER (PARTITION BY department ORDER BY salary DESC) AS dept_rank
FROM employees;
```

**Way 2: without windows**

```sql
SELECT e.department, e.first_name, e.last_name, e.salary,
       1 + (SELECT COUNT(DISTINCT e2.salary)
            FROM employees e2
            WHERE e2.department = e.department AND e2.salary > e.salary) AS dept_rank
FROM employees e;
```

DENSE_RANK = 1 + the number of *distinct* higher salaries in the same department.

</details>

#### 10.4 Above or below the department average?  ·  Medium (20 XP)

For every employee show **first_name, last_name, department, salary, dept_avg** (average salary of their department, rounded to 2 decimals) and **diff_from_avg** = salary − department average (rounded to 2 decimals).

<details><summary>💡 Hint</summary>

`AVG(salary) OVER (PARTITION BY department)` gives the average without collapsing rows.

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
SELECT first_name, last_name, department, salary,
       ROUND(AVG(salary) OVER (PARTITION BY department), 2)          AS dept_avg,
       ROUND(salary - AVG(salary) OVER (PARTITION BY department), 2) AS diff_from_avg
FROM employees;
```

**Way 2: named window**

```sql
SELECT first_name, last_name, department, salary,
       ROUND(AVG(salary) OVER d, 2)          AS dept_avg,
       ROUND(salary - AVG(salary) OVER d, 2) AS diff_from_avg
FROM employees
WINDOW d AS (PARTITION BY department);
```

**Way 3: join to a grouped subquery**

```sql
SELECT e.first_name, e.last_name, e.department, e.salary,
       ROUND(a.avg_sal, 2)            AS dept_avg,
       ROUND(e.salary - a.avg_sal, 2) AS diff_from_avg
FROM employees e
JOIN (SELECT department, AVG(salary) AS avg_sal
      FROM employees
      GROUP BY department) a ON a.department = e.department;
```

The pre-window way: aggregate in a subquery, then join it back.

</details>

#### 10.5 Share of revenue by category  ·  Hard (35 XP)

For each category that has sales, show **category** (category name), **revenue** and **pct_of_total**, the percentage of all revenue. Revenue = sum of `quantity * unit_price * (1 - discount)` over items of orders that are **not cancelled**. Round both numbers to 2 decimals (compute the percentage from the unrounded values).

<details><summary>💡 Hint 1</summary>

First compute revenue per category (JOIN + GROUP BY), e.g. in a CTE.

</details>

<details><summary>💡 Hint 2</summary>

Then `100.0 * revenue / SUM(revenue) OVER ()`.

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
WITH cat_rev AS (
  SELECT c.name AS category,
         SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS revenue
  FROM order_items oi
  JOIN orders o     ON o.order_id = oi.order_id
  JOIN products p   ON p.product_id = oi.product_id
  JOIN categories c ON c.category_id = p.category_id
  WHERE o.status <> 'cancelled'
  GROUP BY c.category_id, c.name
)
SELECT category,
       ROUND(revenue, 2) AS revenue,
       ROUND(100.0 * revenue / SUM(revenue) OVER (), 2) AS pct_of_total
FROM cat_rev;
```

**Way 2: window over an aggregate**

```sql
SELECT c.name AS category,
       ROUND(SUM(oi.quantity * oi.unit_price * (1 - oi.discount)), 2) AS revenue,
       ROUND(100.0 * SUM(oi.quantity * oi.unit_price * (1 - oi.discount))
             / SUM(SUM(oi.quantity * oi.unit_price * (1 - oi.discount))) OVER (), 2) AS pct_of_total
FROM order_items oi
JOIN orders o     ON o.order_id = oi.order_id
JOIN products p   ON p.product_id = oi.product_id
JOIN categories c ON c.category_id = p.category_id
WHERE o.status <> 'cancelled'
GROUP BY c.category_id, c.name;
```

Windows run after GROUP BY, so `SUM(SUM(x)) OVER ()` adds up all the group sums.

**Way 3: without windows (cross join the total)**

```sql
WITH cat_rev AS (
  SELECT c.name AS category,
         SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS revenue
  FROM order_items oi
  JOIN orders o     ON o.order_id = oi.order_id
  JOIN products p   ON p.product_id = oi.product_id
  JOIN categories c ON c.category_id = p.category_id
  WHERE o.status <> 'cancelled'
  GROUP BY c.category_id, c.name
)
SELECT category, ROUND(revenue, 2),
       ROUND(100.0 * revenue / t.total, 2)
FROM cat_rev
CROSS JOIN (SELECT SUM(revenue) AS total FROM cat_rev) t;
```

</details>

#### 10.6 Running revenue in 2025  ·  Hard (35 XP)

For each month of 2025 show **month** (`'YYYY-MM'`), **revenue** for that month and **running_total** since January. Use revenue of non-cancelled orders (as in the previous challenge, by `order_date`). Round both to 2 decimals. **Sort by month.**

*Row order matters.*

<details><summary>💡 Hint 1</summary>

Build monthly revenue with `strftime('%Y-%m', order_date)` in a CTE.

</details>

<details><summary>💡 Hint 2</summary>

`SUM(revenue) OVER (ORDER BY month)`

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
WITH monthly AS (
  SELECT strftime('%Y-%m', o.order_date) AS month,
         SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS revenue
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.order_id
  WHERE o.status <> 'cancelled'
    AND o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01'
  GROUP BY month
)
SELECT month,
       ROUND(revenue, 2) AS revenue,
       ROUND(SUM(revenue) OVER (ORDER BY month ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW), 2) AS running_total
FROM monthly
ORDER BY month;
```

Months are unique here, so the default RANGE frame would give the same result. Writing ROWS explicitly is still a good habit.

**Way 2: without windows (correlated subquery)**

```sql
WITH monthly AS (
  SELECT strftime('%Y-%m', o.order_date) AS month,
         SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS revenue
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.order_id
  WHERE o.status <> 'cancelled'
    AND o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01'
  GROUP BY month
)
SELECT m.month, ROUND(m.revenue, 2),
       ROUND((SELECT SUM(m2.revenue) FROM monthly m2 WHERE m2.month <= m.month), 2)
FROM monthly m
ORDER BY m.month;
```

</details>

#### 10.7 Cumulative signups (ties!)  ·  Hard (35 XP)

Growth team: for every customer show **customer_id, signup_date, signups_so_far** = how many customers had signed up **on or before** that customer's signup date. Customers who signed up on the same day must get the same number.

<details><summary>💡 Hint</summary>

Which frame (the default one!) treats rows with the same ORDER BY value as a group?

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
SELECT customer_id, signup_date,
       COUNT(*) OVER (ORDER BY signup_date) AS signups_so_far
FROM customers;
```

The default frame is `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`, which includes every row that has the same signup_date.

**Way 2: explicit RANGE**

```sql
SELECT customer_id, signup_date,
       COUNT(*) OVER (ORDER BY signup_date RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS signups_so_far
FROM customers;
```

**Way 3: without windows**

```sql
SELECT c.customer_id, c.signup_date,
       (SELECT COUNT(*) FROM customers c2 WHERE c2.signup_date <= c.signup_date) AS signups_so_far
FROM customers c;
```

</details>

#### 10.8 3-month moving average  ·  Hard (35 XP)

Smooth out the seasonality. For every month of **2024 and 2025** show **month** ('YYYY-MM'), **revenue** and **moving_avg_3m** = the average revenue of this month and the 2 months before it (for the first months of 2024, only the months that exist in the result). Non-cancelled orders only, both rounded to 2 decimals. **Sort by month.**

*Row order matters.*

<details><summary>💡 Hint</summary>

`AVG(revenue) OVER (ORDER BY month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)`

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
WITH monthly AS (
  SELECT strftime('%Y-%m', o.order_date) AS month,
         SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS revenue
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.order_id
  WHERE o.status <> 'cancelled'
    AND o.order_date >= '2024-01-01' AND o.order_date < '2026-01-01'
  GROUP BY month
)
SELECT month,
       ROUND(revenue, 2) AS revenue,
       ROUND(AVG(revenue) OVER (ORDER BY month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 2) AS moving_avg_3m
FROM monthly
ORDER BY month;
```

**Way 2: without windows**

```sql
WITH monthly AS (
  SELECT strftime('%Y-%m', o.order_date) AS month,
         SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS revenue
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.order_id
  WHERE o.status <> 'cancelled'
    AND o.order_date >= '2024-01-01' AND o.order_date < '2026-01-01'
  GROUP BY month
)
SELECT m.month, ROUND(m.revenue, 2),
       ROUND((SELECT AVG(m2.revenue)
              FROM monthly m2
              WHERE m2.month BETWEEN strftime('%Y-%m', date(m.month || '-01', '-2 months')) AND m.month), 2)
FROM monthly m
ORDER BY m.month;
```

Works because every month has sales. A ROWS frame counts rows; this version counts calendar months. They only agree when no month is missing.

</details>

#### 10.9 Month-over-month growth  ·  Hard (35 XP)

For every month in the data (2023–2025) show **month, revenue, prev_revenue** (the month before; NULL for the first month) and **growth_pct** = (revenue − prev_revenue) ÷ prev_revenue × 100. Non-cancelled orders only. Round the three numbers to 2 decimals (calculate from unrounded values). **Sort by month.**

*Row order matters.*

<details><summary>💡 Hint</summary>

`LAG(revenue) OVER (ORDER BY month)` brings the previous row's value onto the current row.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
WITH monthly AS (
  SELECT strftime('%Y-%m', o.order_date) AS month,
         SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS revenue
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.order_id
  WHERE o.status <> 'cancelled'
  GROUP BY month
),
with_prev AS (
  SELECT month, revenue,
         LAG(revenue) OVER (ORDER BY month) AS prev_revenue
  FROM monthly
)
SELECT month,
       ROUND(revenue, 2)      AS revenue,
       ROUND(prev_revenue, 2) AS prev_revenue,
       ROUND(100.0 * (revenue - prev_revenue) / prev_revenue, 2) AS growth_pct
FROM with_prev
ORDER BY month;
```

**Way 2: without windows (self-join on the previous month)**

```sql
WITH monthly AS (
  SELECT strftime('%Y-%m', o.order_date) AS month,
         SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS revenue
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.order_id
  WHERE o.status <> 'cancelled'
  GROUP BY month
)
SELECT m.month, ROUND(m.revenue, 2), ROUND(p.revenue, 2),
       ROUND(100.0 * (m.revenue - p.revenue) / p.revenue, 2)
FROM monthly m
LEFT JOIN monthly p
       ON p.month = strftime('%Y-%m', date(m.month || '-01', '-1 month'))
ORDER BY m.month;
```

A LEFT JOIN so the first month (which has no previous month) is kept.

</details>

#### 10.10 How often does our best customer buy?  ·  Hard (35 XP)

Customer **35** orders the most. List all their orders with **order_id, order_date, days_since_previous** = whole calendar days between the *date part* of this order and of their previous order (NULL for their first order). Treat orders in order of `order_date`, then `order_id`.

<details><summary>💡 Hint 1</summary>

`LAG(order_date) OVER (ORDER BY order_date, order_id)`

</details>

<details><summary>💡 Hint 2</summary>

`julianday(date(a)) - julianday(date(b))` gives whole days.

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
SELECT order_id, order_date,
       julianday(date(order_date))
         - julianday(date(LAG(order_date) OVER (ORDER BY order_date, order_id))) AS days_since_previous
FROM orders
WHERE customer_id = 35;
```

**Way 2: CTE first, then maths**

```sql
WITH o AS (
  SELECT order_id, order_date,
         LAG(order_date) OVER (ORDER BY order_date, order_id) AS prev_date
  FROM orders
  WHERE customer_id = 35
)
SELECT order_id, order_date,
       CAST(julianday(date(order_date)) - julianday(date(prev_date)) AS INTEGER)
FROM o;
```

**Way 3: without windows**

```sql
SELECT o.order_id, o.order_date,
       julianday(date(o.order_date)) - julianday(date(
         (SELECT MAX(o2.order_date) FROM orders o2
          WHERE o2.customer_id = 35 AND o2.order_date < o.order_date))) AS days_since_previous
FROM orders o
WHERE o.customer_id = 35;
```

The previous order = the latest order before this one. It works here because this customer never placed two orders at the same second.

</details>

#### 10.11 Who joined next?  ·  Medium (20 XP)

HR builds a "new-joiner buddy" list. Within each department, order employees by `hire_date` (then `employee_id`). Show **department, first_name, hire_date, next_hire** = the first_name of the next person hired in the same department, or `'(nobody yet)'` if there is none.

<details><summary>💡 Hint</summary>

`LEAD(column, offset, default)`: the third argument replaces the NULL at the end.

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
SELECT department, first_name, hire_date,
       LEAD(first_name, 1, '(nobody yet)')
         OVER (PARTITION BY department ORDER BY hire_date, employee_id) AS next_hire
FROM employees;
```

**Way 2: COALESCE instead of a default**

```sql
SELECT department, first_name, hire_date,
       COALESCE(LEAD(first_name) OVER (PARTITION BY department ORDER BY hire_date, employee_id),
                '(nobody yet)') AS next_hire
FROM employees;
```

**Way 3: without windows**

```sql
SELECT e.department, e.first_name, e.hire_date,
       COALESCE((SELECT e2.first_name FROM employees e2
                 WHERE e2.department = e.department
                   AND (e2.hire_date > e.hire_date
                        OR (e2.hire_date = e.hire_date AND e2.employee_id > e.employee_id))
                 ORDER BY e2.hire_date, e2.employee_id
                 LIMIT 1), '(nobody yet)') AS next_hire
FROM employees e;
```

</details>

#### 10.12 Top 2 sellers per category  ·  Hard (35 XP)

For every category, find its **2 best-selling products** by units sold (sum of `quantity`, non-cancelled orders only). If two products sold the same number of units, the lower `product_id` wins. Columns: **category** (category name), **product** (product name), **units**. A category with only one product sold shows just one row.

<details><summary>💡 Hint 1</summary>

Units per product in a CTE.

</details>

<details><summary>💡 Hint 2</summary>

`ROW_NUMBER() OVER (PARTITION BY category ORDER BY units DESC, product_id)`, then keep rn ≤ 2 in an outer query.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
WITH units AS (
  SELECT p.product_id, p.name AS product, c.category_id, c.name AS category,
         SUM(oi.quantity) AS units
  FROM order_items oi
  JOIN orders o     ON o.order_id = oi.order_id
  JOIN products p   ON p.product_id = oi.product_id
  JOIN categories c ON c.category_id = p.category_id
  WHERE o.status <> 'cancelled'
  GROUP BY p.product_id, p.name, c.category_id, c.name
),
ranked AS (
  SELECT *, ROW_NUMBER() OVER (PARTITION BY category_id ORDER BY units DESC, product_id) AS rn
  FROM units
)
SELECT category, product, units
FROM ranked
WHERE rn <= 2;
```

**Way 2: without windows**

```sql
WITH units AS (
  SELECT p.product_id, p.name AS product, c.category_id, c.name AS category,
         SUM(oi.quantity) AS units
  FROM order_items oi
  JOIN orders o     ON o.order_id = oi.order_id
  JOIN products p   ON p.product_id = oi.product_id
  JOIN categories c ON c.category_id = p.category_id
  WHERE o.status <> 'cancelled'
  GROUP BY p.product_id, p.name, c.category_id, c.name
)
SELECT u.category, u.product, u.units
FROM units u
WHERE (SELECT COUNT(*) FROM units u2
       WHERE u2.category_id = u.category_id
         AND (u2.units > u.units OR (u2.units = u.units AND u2.product_id < u.product_id))) < 2;
```

Keep a product if fewer than 2 products in its category beat it.

</details>

#### 10.13 Each customer's latest order  ·  Hard (35 XP)

Support wants the **most recent order** of every customer who has ordered. Columns: **customer_id, order_id, order_date, status**.

<details><summary>💡 Hint</summary>

ROW_NUMBER partitioned by customer, ordered by order_date DESC (then order_id DESC), keep rn = 1.

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
WITH ranked AS (
  SELECT customer_id, order_id, order_date, status,
         ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY order_date DESC, order_id DESC) AS rn
  FROM orders
)
SELECT customer_id, order_id, order_date, status
FROM ranked
WHERE rn = 1;
```

**Way 2: join to MAX per group**

```sql
SELECT o.customer_id, o.order_id, o.order_date, o.status
FROM orders o
JOIN (SELECT customer_id, MAX(order_date) AS last_date
      FROM orders
      GROUP BY customer_id) m
  ON m.customer_id = o.customer_id AND m.last_date = o.order_date;
```

A classic pre-window approach. If a customer had two orders at the exact same time, it would return both. The window version always returns exactly one.

**Way 3: NOT EXISTS a later order**

```sql
SELECT o.customer_id, o.order_id, o.order_date, o.status
FROM orders o
WHERE NOT EXISTS (
  SELECT 1 FROM orders o2
  WHERE o2.customer_id = o.customer_id
    AND (o2.order_date > o.order_date
         OR (o2.order_date = o.order_date AND o2.order_id > o.order_id)));
```

</details>

#### 10.14 Find the duplicate accounts  ·  Hard (35 XP)

Some people signed up twice with the same email (only capitals or spaces differ). Normalise emails with `LOWER(TRIM(email))`. For every account that is **not** the first one (lowest `customer_id`) with its email, show **customer_id**, **clean_email** and **original_customer_id** (the lowest customer_id that uses that email).

<details><summary>💡 Hint 1</summary>

`ROW_NUMBER() OVER (PARTITION BY LOWER(TRIM(email)) ORDER BY customer_id)`: duplicates have rn > 1.

</details>

<details><summary>💡 Hint 2</summary>

`FIRST_VALUE(customer_id)` or `MIN(customer_id)` over the same partition gives the original.

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
WITH c AS (
  SELECT customer_id,
         LOWER(TRIM(email)) AS clean_email,
         ROW_NUMBER()  OVER (PARTITION BY LOWER(TRIM(email)) ORDER BY customer_id) AS rn,
         FIRST_VALUE(customer_id) OVER (PARTITION BY LOWER(TRIM(email)) ORDER BY customer_id) AS original_customer_id
  FROM customers
)
SELECT customer_id, clean_email, original_customer_id
FROM c
WHERE rn > 1;
```

**Way 2: MIN as a window**

```sql
SELECT customer_id, clean_email, original_customer_id
FROM (SELECT customer_id,
             LOWER(TRIM(email)) AS clean_email,
             MIN(customer_id) OVER (PARTITION BY LOWER(TRIM(email))) AS original_customer_id
      FROM customers)
WHERE customer_id <> original_customer_id;
```

**Way 3: without windows (join to GROUP BY)**

```sql
SELECT c.customer_id, LOWER(TRIM(c.email)), g.first_id
FROM customers c
JOIN (SELECT LOWER(TRIM(email)) AS em, MIN(customer_id) AS first_id
      FROM customers
      GROUP BY LOWER(TRIM(email))) g ON g.em = LOWER(TRIM(c.email))
WHERE c.customer_id > g.first_id;
```

</details>

#### 10.15 Customer spend quartiles  ·  Hard (35 XP)

Split every customer who has spent money into **4 equal-sized groups** by total spend (1 = top spenders). Total spend = line revenue of their non-cancelled orders. Break ties by `customer_id`. Columns: **customer_id, total_spent** (rounded to 2 decimals), **quartile**.

<details><summary>💡 Hint</summary>

`NTILE(4) OVER (ORDER BY total DESC, customer_id)`

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
WITH spend AS (
  SELECT o.customer_id,
         SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS total
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.order_id
  WHERE o.status <> 'cancelled'
  GROUP BY o.customer_id
)
SELECT customer_id,
       ROUND(total, 2) AS total_spent,
       NTILE(4) OVER (ORDER BY total DESC, customer_id) AS quartile
FROM spend;
```

When the rows don't divide evenly, NTILE makes the *first* buckets one row bigger.

**Way 2: NTILE by hand with ROW_NUMBER**

```sql
WITH spend AS (
  SELECT o.customer_id,
         SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS total
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.order_id
  WHERE o.status <> 'cancelled'
  GROUP BY o.customer_id
),
numbered AS (
  SELECT customer_id, total,
         ROW_NUMBER() OVER (ORDER BY total DESC, customer_id) - 1 AS i,
         COUNT(*) OVER () AS n
  FROM spend
)
SELECT customer_id, ROUND(total, 2),
       CASE WHEN i < (n % 4) * (n / 4 + 1)
            THEN i / (n / 4 + 1) + 1
            ELSE (i - (n % 4) * (n / 4 + 1)) / (n / 4) + (n % 4) + 1 END AS quartile
FROM numbered;
```

This is what NTILE does internally: the first n % 4 buckets get one extra row. You'd never write this, but it shows why NTILE is handy.

</details>

#### 10.16 Cheapest and priciest in the aisle  ·  Hard (35 XP)

For every product show **product_id, name, category_id, price, cheapest_in_category, priciest_in_category**: the *names* of the cheapest and most expensive product in the same category. If prices tie, the lower `product_id` counts as cheaper.

<details><summary>💡 Hint 1</summary>

FIRST_VALUE(name) over (PARTITION BY category_id ORDER BY price, product_id).

</details>

<details><summary>💡 Hint 2</summary>

LAST_VALUE needs `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING`. Or use FIRST_VALUE with DESC ordering.

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
SELECT product_id, name, category_id, price,
       FIRST_VALUE(name) OVER w AS cheapest_in_category,
       LAST_VALUE(name)  OVER w AS priciest_in_category
FROM products
WINDOW w AS (PARTITION BY category_id ORDER BY price, product_id
             ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING);
```

**Way 2: FIRST_VALUE twice (reverse the order)**

```sql
SELECT product_id, name, category_id, price,
       FIRST_VALUE(name) OVER (PARTITION BY category_id ORDER BY price, product_id)                AS cheapest_in_category,
       FIRST_VALUE(name) OVER (PARTITION BY category_id ORDER BY price DESC, product_id DESC) AS priciest_in_category
FROM products;
```

This avoids the LAST_VALUE frame trap completely.

**Way 3: without windows**

```sql
SELECT p.product_id, p.name, p.category_id, p.price,
       (SELECT p2.name FROM products p2 WHERE p2.category_id = p.category_id
        ORDER BY p2.price, p2.product_id LIMIT 1),
       (SELECT p2.name FROM products p2 WHERE p2.category_id = p.category_id
        ORDER BY p2.price DESC, p2.product_id DESC LIMIT 1)
FROM products p;
```

</details>

#### 10.17 Price percentiles  ·  Medium (20 XP)

Pricing wants to know where each product sits in the price range. Show **name, price, pct_rank** = `PERCENT_RANK()` by price (cheapest = 0) and **cume_dist** = `CUME_DIST()` by price, both rounded to 2 decimals.

<details><summary>💡 Hint</summary>

Both functions take no arguments: `PERCENT_RANK() OVER (ORDER BY price)`.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
SELECT name, price,
       ROUND(PERCENT_RANK() OVER (ORDER BY price), 2) AS pct_rank,
       ROUND(CUME_DIST()    OVER (ORDER BY price), 2) AS cume_dist
FROM products;
```

**Way 2: without windows (the formulas)**

```sql
SELECT p.name, p.price,
       ROUND((SELECT COUNT(*) FROM products p2 WHERE p2.price < p.price) * 1.0
             / ((SELECT COUNT(*) FROM products) - 1), 2) AS pct_rank,
       ROUND((SELECT COUNT(*) FROM products p2 WHERE p2.price <= p.price) * 1.0
             / (SELECT COUNT(*) FROM products), 2) AS cume_dist
FROM products p;
```

PERCENT_RANK = (rows strictly cheaper) / (n − 1). CUME_DIST = (rows cheaper or equal) / n.

</details>

#### 10.18 Third-highest salary per department  ·  Hard (35 XP)

A famous interview question ("find the Nth highest salary"). For each department show **department** and **third_highest_salary**, the third-highest *distinct* salary. If two people share an amount, it counts once: for salaries 185000, 140000, 140000, 121000 the answer is 121000. Leave out departments with fewer than 3 distinct salaries.

<details><summary>💡 Hint</summary>

DENSE_RANK treats equal salaries as one step, so keep the rows where it is 3 (and use DISTINCT).

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
WITH r AS (
  SELECT department, salary,
         DENSE_RANK() OVER (PARTITION BY department ORDER BY salary DESC) AS dr
  FROM employees
)
SELECT DISTINCT department, salary AS third_highest_salary
FROM r
WHERE dr = 3;
```

**Way 2: without windows (count distinct higher salaries)**

```sql
SELECT DISTINCT e.department, e.salary AS third_highest_salary
FROM employees e
WHERE (SELECT COUNT(DISTINCT e2.salary)
       FROM employees e2
       WHERE e2.department = e.department AND e2.salary > e.salary) = 2;
```

Exactly 2 distinct salaries above me means I'm the 3rd distinct salary.

**Way 3: NTH_VALUE over distinct salaries**

```sql
WITH d AS (SELECT DISTINCT department, salary FROM employees),
n AS (
  SELECT department,
         NTH_VALUE(salary, 3) OVER (PARTITION BY department ORDER BY salary DESC
                                    ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING) AS third
  FROM d
)
SELECT DISTINCT department, third
FROM n
WHERE third IS NOT NULL;
```

NTH_VALUE returns NULL when the partition has fewer than N rows.

</details>

#### 10.19 BOSS: The 80/20 rule  ·  Boss (60 XP)

The CEO has heard that "20% of products make 80% of revenue". Check it for **2025** (non-cancelled orders, line revenue).
Rank products by 2025 revenue (highest first, ties broken by `product_id`) and return the products needed to **reach 80%** of total 2025 revenue:
every product whose cumulative share *before* it was still below 80% (so the product that crosses 80% is included).

Columns: **product** (name), **revenue**, **cumulative_pct** (cumulative revenue including this product ÷ total × 100). Round both to 2 decimals. **Sort from the highest revenue down.**

*Row order matters.*

<details><summary>💡 Hint 1</summary>

CTE 1: revenue per product in 2025.

</details>

<details><summary>💡 Hint 2</summary>

CTE 2: `SUM(revenue) OVER (ORDER BY revenue DESC, product_id ROWS UNBOUNDED PRECEDING)` as the running total, and `SUM(revenue) OVER ()` as the total.

</details>

<details><summary>💡 Hint 3</summary>

Keep rows where `running - revenue < 0.8 * total`.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
WITH rev AS (
  SELECT p.product_id, p.name,
         SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS revenue
  FROM order_items oi
  JOIN orders o   ON o.order_id = oi.order_id
  JOIN products p ON p.product_id = oi.product_id
  WHERE o.status <> 'cancelled'
    AND o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01'
  GROUP BY p.product_id, p.name
),
cum AS (
  SELECT product_id, name, revenue,
         SUM(revenue) OVER (ORDER BY revenue DESC, product_id ROWS UNBOUNDED PRECEDING) AS running,
         SUM(revenue) OVER () AS total
  FROM rev
)
SELECT name AS product,
       ROUND(revenue, 2) AS revenue,
       ROUND(100.0 * running / total, 2) AS cumulative_pct
FROM cum
WHERE running - revenue < 0.8 * total
ORDER BY revenue DESC, product_id;
```

**Way 2: without windows**

```sql
WITH rev AS (
  SELECT p.product_id, p.name,
         SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS revenue
  FROM order_items oi
  JOIN orders o   ON o.order_id = oi.order_id
  JOIN products p ON p.product_id = oi.product_id
  WHERE o.status <> 'cancelled'
    AND o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01'
  GROUP BY p.product_id, p.name
),
cum AS (
  SELECT r.product_id, r.name, r.revenue,
         (SELECT SUM(r2.revenue) FROM rev r2
          WHERE r2.revenue > r.revenue
             OR (r2.revenue = r.revenue AND r2.product_id <= r.product_id)) AS running,
         (SELECT SUM(revenue) FROM rev) AS total
  FROM rev r
)
SELECT name, ROUND(revenue, 2), ROUND(100.0 * running / total, 2)
FROM cum
WHERE running - revenue < 0.8 * total
ORDER BY revenue DESC, product_id;
```

Compare how many products are on the list with the 52 products that sold. Is it really 20%?

</details>

#### 10.20 BOSS: Purchase rhythm of loyal customers  ·  Boss (60 XP)

For every customer with **at least 10 non-cancelled orders**, show:
**customer_id**, **orders** (number of non-cancelled orders), **avg_gap_days** (average whole days between consecutive orders, rounded to 2 decimals) and **max_gap_days** (the longest gap).
Use the date part of `order_date`, consider non-cancelled orders only, and order them by `order_date, order_id`.

<details><summary>💡 Hint 1</summary>

CTE: for each non-cancelled order, `julianday(date(order_date)) - julianday(date(LAG(order_date) OVER (PARTITION BY customer_id ORDER BY order_date, order_id)))` = gap.

</details>

<details><summary>💡 Hint 2</summary>

Then GROUP BY customer_id: COUNT(*), AVG(gap), MAX(gap) (AVG and MAX ignore the NULL first gap), HAVING COUNT(*) >= 10.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
WITH gaps AS (
  SELECT customer_id,
         julianday(date(order_date))
           - julianday(date(LAG(order_date) OVER (PARTITION BY customer_id ORDER BY order_date, order_id))) AS gap
  FROM orders
  WHERE status <> 'cancelled'
)
SELECT customer_id,
       COUNT(*) AS orders,
       ROUND(AVG(gap), 2) AS avg_gap_days,
       MAX(gap) AS max_gap_days
FROM gaps
GROUP BY customer_id
HAVING COUNT(*) >= 10;
```

**Way 2: maths shortcut for the average + correlated MAX**

```sql
WITH o AS (
  SELECT customer_id, order_id, order_date FROM orders WHERE status <> 'cancelled'
)
SELECT a.customer_id,
       COUNT(*) AS orders,
       ROUND((julianday(date(MAX(a.order_date))) - julianday(date(MIN(a.order_date)))) / (COUNT(*) - 1), 2) AS avg_gap_days,
       (SELECT MAX(julianday(date(x.order_date)) - julianday(date(
                 (SELECT MAX(y.order_date) FROM o y
                  WHERE y.customer_id = x.customer_id AND y.order_date < x.order_date))))
        FROM o x WHERE x.customer_id = a.customer_id) AS max_gap_days
FROM o a
GROUP BY a.customer_id
HAVING COUNT(*) >= 10;
```

The sum of all gaps simplifies to (last − first), so the average gap = (last − first) / (n − 1). The longest gap still needs the previous order of each order, and that is much easier with LAG.

</details>

---

<a id="world-11"></a>
## World 11: 🏗️ Building & Changing Data: DDL, DML, Transactions

*Create tables, insert, update and delete rows safely, and use views, indexes and transactions.*

**Keywords:** `CREATE TABLE` `PRIMARY KEY` `NOT NULL` `UNIQUE` `CHECK` `DEFAULT` `FOREIGN KEY` `ALTER TABLE` `DROP` `INSERT` `UPDATE` `DELETE` `ON CONFLICT` `RETURNING` `BEGIN` `COMMIT` `ROLLBACK` `SAVEPOINT` `VIEW` `INDEX` `TRIGGER`

### 📖 Lesson

So far you've only *read* data. Now the ShopVerse engineering team trusts you with write access. With that comes responsibility:
one `UPDATE` without a `WHERE` can change every row. Every **▶ Run** in this lesson works on a fresh copy of the database, so experiment freely.

#### 1. Data types

| SQLite type | Holds | PostgreSQL | MySQL | SQL Server |
|---|---|---|---|---|
| `INTEGER` | whole numbers | `INTEGER`, `BIGINT` | `INT`, `BIGINT` | `INT`, `BIGINT` |
| `REAL` | decimals (floating point) | `NUMERIC(10,2)`, `DOUBLE PRECISION` | `DECIMAL(10,2)`, `DOUBLE` | `DECIMAL(10,2)`, `FLOAT` |
| `TEXT` | strings | `TEXT`, `VARCHAR(n)` | `VARCHAR(n)`, `TEXT` | `NVARCHAR(n)` |
| `INTEGER` 0/1 | true/false | `BOOLEAN` | `BOOLEAN` (= TINYINT(1)) | `BIT` |
| `TEXT` 'YYYY-MM-DD' | dates | `DATE`, `TIMESTAMP` | `DATE`, `DATETIME` | `DATE`, `DATETIME2` |
| `INTEGER PRIMARY KEY` | auto-numbered id | `SERIAL` / `GENERATED ALWAYS AS IDENTITY` | `INT AUTO_INCREMENT` | `INT IDENTITY(1,1)` |

> ℹ️ **SQLite is relaxed about types.** A declared type is only a *preference* (called "type affinity"): SQLite will happily store `'hello'` in an INTEGER column.
> PostgreSQL, MySQL and SQL Server reject that. If you want strict checking in SQLite, add `STRICT` after the closing bracket: `CREATE TABLE t (...) STRICT;`

#### 2. CREATE TABLE and constraints

```sql
CREATE TABLE table_name (
    column_name  TYPE  [constraints],
    ...,
    [table-level constraints]
);
```

| Constraint | What it guarantees |
|---|---|
| `PRIMARY KEY` | Unique and not null. Identifies each row. In SQLite, `INTEGER PRIMARY KEY` auto-fills with the next number if you leave it out. |
| `AUTOINCREMENT` | (SQLite) Never reuse ids of deleted rows. Usually not needed. |
| `NOT NULL` | The column must always have a value. |
| `UNIQUE` | No two rows share the value (or the combination: `UNIQUE (a, b)`). Multiple NULLs are allowed. |
| `CHECK (condition)` | Every row must satisfy the condition, e.g. `CHECK (rating BETWEEN 1 AND 5)`. |
| `DEFAULT value` | The value used when an INSERT doesn't mention the column. |
| `REFERENCES t(col)` / `FOREIGN KEY (col) REFERENCES t(col)` | The value must exist in the other table (only enforced when switched on, see below). |

```sql
CREATE TABLE gift_messages (
    message_id  INTEGER PRIMARY KEY,                     -- auto-numbered
    order_id    INTEGER NOT NULL REFERENCES orders(order_id),
    message     TEXT    NOT NULL CHECK (length(message) <= 200),
    font        TEXT    NOT NULL DEFAULT 'Classic',
    is_printed  INTEGER NOT NULL DEFAULT 0 CHECK (is_printed IN (0, 1)),
    UNIQUE (order_id)                                    -- one message per order
);
INSERT INTO gift_messages (order_id, message) VALUES (12, 'Happy birthday!');
INSERT INTO gift_messages (order_id, message, font) VALUES (40, 'Congrats', 'Handwriting');
SELECT * FROM gift_messages;
```

Notice `message_id` filled itself (1, 2) and `font` / `is_printed` used their defaults.

> ⚠️ **Foreign keys are OFF by default in SQLite!** They are declared but not enforced until you run `PRAGMA foreign_keys = ON;` (once per connection).
> Other databases always enforce them.

```sql
PRAGMA foreign_keys = ON;
INSERT INTO gift_messages (order_id, message) VALUES (999999, 'Hi');
-- Error: FOREIGN KEY constraint failed   (order 999999 does not exist)
```

##### Copy a query into a new table: CREATE TABLE … AS SELECT

```sql
CREATE TABLE swedish_customers AS
SELECT customer_id, first_name, last_name, city
FROM customers
WHERE country = 'Sweden';
SELECT * FROM swedish_customers;
```

Quick and handy, but the new table gets **no constraints** (no primary key, no NOT NULL). PostgreSQL and MySQL support the same syntax. SQL Server uses `SELECT … INTO new_table FROM …`.

##### DROP TABLE

```sql
DROP TABLE IF EXISTS swedish_customers;   -- no error if it doesn't exist
SELECT name FROM sqlite_master WHERE type = 'table';
```

> ⚠️ `DROP` deletes the table **and all of its data**. There's no undo outside a transaction.

#### 3. ALTER TABLE: change the structure

```sql
ALTER TABLE t ADD COLUMN col TYPE [constraints];
ALTER TABLE t RENAME COLUMN old_name TO new_name;
ALTER TABLE t RENAME TO new_table_name;
ALTER TABLE t DROP COLUMN col;
```

```sql
ALTER TABLE suppliers ADD COLUMN contact_email TEXT;
ALTER TABLE suppliers RENAME COLUMN rating TO quality_score;
SELECT * FROM suppliers;
```

Existing rows get NULL in a new column, or the `DEFAULT` if you gave one. SQLite can't change a column's type. Other databases can, with `ALTER COLUMN` (PostgreSQL, SQL Server) or `MODIFY` (MySQL).

#### 4. INSERT: add rows

```sql
INSERT INTO table_name (col1, col2, ...) VALUES (v1, v2, ...);           -- one row
INSERT INTO table_name (col1, col2) VALUES (a1, a2), (b1, b2), (c1, c2); -- many rows
INSERT INTO table_name (col1, col2) SELECT x, y FROM other WHERE ...;    -- from a query
```

```sql
INSERT INTO categories (category_id, name, parent_category_id)
VALUES (19, 'Smart Home', 1),
       (20, 'Board Games', NULL);
SELECT * FROM categories WHERE category_id >= 17;
```

- **Always list the columns.** `INSERT INTO t VALUES (...)` without a column list depends on the exact column order and breaks when someone adds a column.
- Columns you leave out get their `DEFAULT`, or NULL.
- `INSERT … SELECT` copies the result of any query, with no `VALUES` keyword.

#### 5. UPDATE: change existing rows

```sql
UPDATE table_name
SET col1 = new_value, col2 = new_value
WHERE condition;          -- ⚠️ without WHERE, EVERY row changes
```

```sql
-- Safe workflow: 1) SELECT the rows you plan to change, 2) turn it into UPDATE with the same WHERE
SELECT product_id, name, price FROM products WHERE brand = 'ChargeIt';

UPDATE products
SET price = price - 1, stock_qty = stock_qty + 50
WHERE brand = 'ChargeIt';

SELECT product_id, name, price, stock_qty FROM products WHERE brand = 'ChargeIt';
```

The right side of `SET` can be any expression, including `CASE` and a subquery:

```sql
UPDATE suppliers
SET rating = (SELECT ROUND(AVG(r.rating), 1)
              FROM reviews r JOIN products p ON p.product_id = r.product_id
              WHERE p.supplier_id = suppliers.supplier_id)
WHERE supplier_id IN (SELECT supplier_id FROM products);
SELECT * FROM suppliers;
```

SQLite 3.33+, PostgreSQL and SQL Server also support `UPDATE … SET … FROM other_table WHERE …` to update from a join. MySQL writes it as `UPDATE a JOIN b ON … SET …`.

#### 6. DELETE: remove rows

```sql
DELETE FROM table_name WHERE condition;   -- ⚠️ without WHERE, the table is emptied
```

```sql
DELETE FROM web_events
WHERE session_id IN (SELECT session_id FROM web_events WHERE device = 'tablet');
SELECT device, COUNT(*) FROM web_events GROUP BY device;
```

> 💡 `DELETE FROM t` (no WHERE) keeps the table but removes all rows. `DROP TABLE t` removes the table itself.
> Other databases also have `TRUNCATE TABLE t`, a fast "delete everything".

#### 7. UPSERT: insert, or update if it already exists

```sql
INSERT INTO t (key, val) VALUES (...)
ON CONFLICT (key) DO NOTHING;                         -- skip duplicates

INSERT INTO t (key, val) VALUES (...)
ON CONFLICT (key) DO UPDATE SET val = excluded.val;   -- excluded = the row you tried to insert
```

```sql
CREATE TABLE stock_counts (product_id INTEGER PRIMARY KEY, qty INTEGER NOT NULL);
INSERT INTO stock_counts VALUES (1, 10), (2, 5);

INSERT INTO stock_counts (product_id, qty) VALUES (1, 3), (3, 7)
ON CONFLICT (product_id) DO UPDATE SET qty = stock_counts.qty + excluded.qty;

SELECT * FROM stock_counts;   -- product 1: 10+3 = 13, product 3 is new
```

- `INSERT OR IGNORE` (SQLite) = `ON CONFLICT DO NOTHING`. MySQL calls it `INSERT IGNORE`.
- `INSERT OR REPLACE` (SQLite) / `REPLACE INTO` (MySQL) **deletes** the old row and inserts the new one. Columns you didn't supply are lost!
- MySQL: `ON DUPLICATE KEY UPDATE`. SQL Server: `MERGE`.

##### RETURNING: see what you changed

```sql
UPDATE products SET stock_qty = stock_qty + 100
WHERE stock_qty = 0
RETURNING product_id, name, stock_qty;
```

Works in SQLite 3.35+ and PostgreSQL. SQL Server uses `OUTPUT`.

#### 8. Transactions: all or nothing

A **transaction** groups several statements so they succeed or fail *together*. Moving money, archiving orders, or anything with several steps should be a transaction.

```sql
BEGIN;                 -- (BEGIN TRANSACTION / START TRANSACTION in MySQL)
  ... statements ...
COMMIT;                -- make it permanent
-- or
ROLLBACK;              -- undo everything since BEGIN
```

```sql
BEGIN;
DELETE FROM payments;                         -- oops!
SELECT COUNT(*) AS during_mistake FROM payments;
ROLLBACK;                                     -- phew
SELECT COUNT(*) AS after_rollback FROM payments;
```

**SAVEPOINT** sets a checkpoint inside a transaction that you can roll back to without losing the rest:

```sql
BEGIN;
UPDATE products SET price = price * 1.05 WHERE category_id = 2;  -- keep this
SAVEPOINT before_laptops;
UPDATE products SET price = 0 WHERE category_id = 3;             -- mistake
ROLLBACK TO before_laptops;                                      -- undo only the mistake
COMMIT;
SELECT category_id, name, price FROM products WHERE category_id IN (2, 3);
```

> ℹ️ **ACID** is what a transaction guarantees:
> 
> **A**tomicity: all steps happen, or none do.
> 
> **C**onsistency: constraints still hold afterwards.
> 
> **I**solation: other users don't see your half-finished work.
> 
> **D**urability: once committed, it survives a crash.

#### 9. Views: saved queries

```sql
CREATE VIEW delivered_orders AS
SELECT order_id, customer_id, order_date
FROM orders
WHERE status = 'delivered';

SELECT COUNT(*) FROM delivered_orders;   -- use it like a table
```

- A view stores the **query**, not the data. It always shows current data.
- Use views to hide complexity (a long join becomes `FROM sales_report`) and to control what people can see.
- `DROP VIEW IF EXISTS name;` removes it. PostgreSQL also has *materialized* views, which do store the result.

#### 10. Indexes: make lookups fast

An index is like the index at the back of a book: the database finds rows without reading the whole table.

```sql
CREATE INDEX idx_name ON table_name (col);
CREATE UNIQUE INDEX idx_name ON table_name (col);       -- also enforces uniqueness
CREATE INDEX idx_name ON table_name (col_a, col_b);     -- composite: helps WHERE col_a = ? [AND col_b ...]
DROP INDEX idx_name;
```

```sql
EXPLAIN QUERY PLAN SELECT * FROM orders WHERE customer_id = 42;   -- SCAN orders  (reads every row)
CREATE INDEX idx_orders_customer ON orders (customer_id);
EXPLAIN QUERY PLAN SELECT * FROM orders WHERE customer_id = 42;   -- SEARCH orders USING INDEX
```

- Primary keys and UNIQUE columns are indexed automatically.
- Good candidates: columns used in `WHERE`, `JOIN … ON` and `ORDER BY` on big tables, especially foreign keys.
- Column order in a composite index matters: `(customer_id, order_date)` helps "orders of customer 42 in 2025", but not "all orders in 2025".
- **Indexes have a cost:** every INSERT, UPDATE and DELETE must update them too, and they use disk space. Don't index everything.
`EXPLAIN` (PostgreSQL / MySQL) shows the plan in other databases.

#### 11. Triggers (a quick look)

A trigger runs SQL automatically when something happens to a table:

```sql
CREATE TABLE price_log (product_id INTEGER, old_price REAL, new_price REAL);

CREATE TRIGGER trg_price_change
AFTER UPDATE OF price ON products
FOR EACH ROW
WHEN OLD.price <> NEW.price
BEGIN
    INSERT INTO price_log VALUES (OLD.product_id, OLD.price, NEW.price);
END;

UPDATE products SET price = 649 WHERE product_id = 1;
SELECT * FROM price_log;
```

Use triggers sparingly. Hidden logic surprises people.

#### 12. Normalisation: designing good tables

Why are customers, orders and order_items separate tables instead of one giant spreadsheet? To store each fact **once**.

- **1NF**: one value per cell, with no lists. ❌ `orders.products = 'Phone, Case, Cable'` ✅ one `order_items` row per product.
- **2NF**: every column depends on the *whole* key. ❌ storing `product_name` in `order_items` (key: order + product), because the name depends only on the product. ✅ keep it in `products`.
- **3NF**: no column depends on another non-key column. ❌ storing `customer_city` and `customer_country` in `orders`. ✅ they live in `customers`.

> 💡 Duplication causes **update anomalies**: change a product name in one place and it's still old in another.
> Sometimes we copy data on purpose (`order_items.unit_price` keeps the price *at purchase time*, and `orders.shipping_city` keeps where that parcel went). That's a design choice, not an accident.

### 🎯 Challenges

#### 11.1 A new supplier  ·  Easy (10 XP)

ShopVerse signed a new supplier. Add it to `suppliers`: id **12**, name **GreenLeaf Organics**, country **Sweden**, rating **4.6**.

Checked afterwards with:

```sql
SELECT * FROM suppliers;
```

<details><summary>💡 Hint</summary>

`INSERT INTO suppliers (supplier_id, name, country, rating) VALUES (…);`

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
INSERT INTO suppliers (supplier_id, name, country, rating)
VALUES (12, 'GreenLeaf Organics', 'Sweden', 4.6);
```

**Way 2: without a column list**

```sql
INSERT INTO suppliers
VALUES (12, 'GreenLeaf Organics', 'Sweden', 4.6);
```

Works because the values are in table order, but it's fragile. Prefer naming the columns.

**Way 3: let the id auto-fill**

```sql
INSERT INTO suppliers (name, country, rating)
VALUES ('GreenLeaf Organics', 'Sweden', 4.6);
```

`supplier_id` is an INTEGER PRIMARY KEY, so SQLite picks max + 1 = 12.

</details>

#### 11.2 Two coupons at once  ·  Easy (10 XP)

Marketing is planning 2026. Add two coupons in one go:

- **WINTER20**: 20%, valid 2026-01-01 to 2026-02-28, min order 50
- **VIP40**: 40%, valid 2026-01-01 to 2026-12-31, min order 500

Columns: `coupon_code, discount_pct, valid_from, valid_to, min_order_value`.

Checked afterwards with:

```sql
SELECT * FROM coupons;
```

<details><summary>💡 Hint</summary>

One INSERT can take several rows: `VALUES (…), (…);`

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
INSERT INTO coupons (coupon_code, discount_pct, valid_from, valid_to, min_order_value)
VALUES ('WINTER20', 20, '2026-01-01', '2026-02-28', 50),
       ('VIP40',    40, '2026-01-01', '2026-12-31', 500);
```

**Way 2: two statements**

```sql
INSERT INTO coupons (coupon_code, discount_pct, valid_from, valid_to, min_order_value)
VALUES ('WINTER20', 20, '2026-01-01', '2026-02-28', 50);
INSERT INTO coupons (coupon_code, discount_pct, valid_from, valid_to, min_order_value)
VALUES ('VIP40', 40, '2026-01-01', '2026-12-31', 500);
```

Same result. A multi-row INSERT is shorter and faster.

</details>

#### 11.3 Audio price increase  ·  Easy (10 XP)

The audio supplier raised its prices. Increase the `price` of every product in **category_id 4** (Audio) by **10%**. No other product may change!

Checked afterwards with:

```sql
SELECT product_id, price FROM products;
```

<details><summary>💡 Hint</summary>

`UPDATE … SET price = … WHERE …`. Test your WHERE with a SELECT first.

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
UPDATE products
SET price = price * 1.10
WHERE category_id = 4;
```

**Way 2: add 10%**

```sql
UPDATE products
SET price = price + price * 0.10
WHERE category_id = 4;
```

**Way 3: by category name**

```sql
UPDATE products
SET price = price * 1.10
WHERE category_id = (SELECT category_id FROM categories WHERE name = 'Audio');
```

A subquery avoids hard-coding the id.

</details>

#### 11.4 Everybody gets a tier  ·  Medium (20 XP)

Customers with no `loyalty_tier` (NULL) should become **Bronze**. Customers who already have a tier keep it.

Checked afterwards with:

```sql
SELECT customer_id, loyalty_tier FROM customers;
```

<details><summary>💡 Hint</summary>

How do you test for NULL? (Not with `= NULL`!)

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
UPDATE customers
SET loyalty_tier = 'Bronze'
WHERE loyalty_tier IS NULL;
```

**Way 2: COALESCE, no WHERE**

```sql
UPDATE customers
SET loyalty_tier = COALESCE(loyalty_tier, 'Bronze');
```

Touches every row but only NULLs actually change. The WHERE version is cheaper on big tables.

</details>

#### 11.5 Clean up low reviews  ·  Easy (10 XP)

The product team wants to remove star-only reviews (`review_text` is NULL) that have a rating of **2 or less**. Delete them.

Checked afterwards with:

```sql
SELECT review_id, rating, review_text FROM reviews;
```

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
DELETE FROM reviews
WHERE review_text IS NULL
  AND rating <= 2;
```

**Way 2: IN list**

```sql
DELETE FROM reviews
WHERE review_text IS NULL
  AND rating IN (1, 2);
```

</details>

#### 11.6 Suspicious reviews  ·  Medium (20 XP)

Some reviews were written by customers who have **never placed an order**. That looks fake. Delete every such review.

Checked afterwards with:

```sql
SELECT review_id, customer_id FROM reviews;
```

<details><summary>💡 Hint 1</summary>

Use a subquery in the WHERE of the DELETE.

</details>

<details><summary>💡 Hint 2</summary>

`WHERE customer_id NOT IN (SELECT customer_id FROM orders)`

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
DELETE FROM reviews
WHERE customer_id NOT IN (SELECT customer_id FROM orders);
```

**Way 2: NOT EXISTS**

```sql
DELETE FROM reviews
WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = reviews.customer_id);
```

Correlated subquery: refer to the outer table by its name.

</details>

#### 11.7 Retire products that never sold  ·  Medium (20 XP)

Set `is_active = 0` for every product that has **never appeared in any order**. Leave all other products unchanged (some products are already inactive for other reasons, so keep those as 0).

Checked afterwards with:

```sql
SELECT product_id, is_active FROM products;
```

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
UPDATE products
SET is_active = 0
WHERE product_id NOT IN (SELECT product_id FROM order_items);
```

**Way 2: NOT EXISTS**

```sql
UPDATE products
SET is_active = 0
WHERE NOT EXISTS (SELECT 1 FROM order_items oi WHERE oi.product_id = products.product_id);
```

</details>

#### 11.8 Cache the average rating  ·  Hard (35 XP)

To speed up product pages, a column `avg_rating` (REAL) has been added to `products` for you (it's empty, all NULL).
Fill it with each product's **average review rating, rounded to 1 decimal**. Products without reviews stay NULL.

Setup that runs first:

```sql
ALTER TABLE products ADD COLUMN avg_rating REAL;
```

Checked afterwards with:

```sql
SELECT product_id, avg_rating FROM products;
```

<details><summary>💡 Hint 1</summary>

The value in SET can be a correlated subquery.

</details>

<details><summary>💡 Hint 2</summary>

`SET avg_rating = (SELECT ROUND(AVG(rating), 1) FROM reviews r WHERE r.product_id = products.product_id)`

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
UPDATE products
SET avg_rating = (SELECT ROUND(AVG(r.rating), 1)
                  FROM reviews r
                  WHERE r.product_id = products.product_id);
```

For products without reviews, AVG over zero rows is NULL, which is exactly what we want.

**Way 2: UPDATE … FROM**

```sql
UPDATE products
SET avg_rating = s.avg_r
FROM (SELECT product_id, ROUND(AVG(rating), 1) AS avg_r
      FROM reviews
      GROUP BY product_id) AS s
WHERE s.product_id = products.product_id;
```

UPDATE … FROM (SQLite 3.33+, PostgreSQL, SQL Server) computes all averages once and joins. That's often faster on big tables.

**Way 3: WITH (CTE) first**

```sql
WITH s AS (SELECT product_id, ROUND(AVG(rating), 1) AS avg_r FROM reviews GROUP BY product_id)
UPDATE products
SET avg_rating = (SELECT avg_r FROM s WHERE s.product_id = products.product_id);
```

</details>

#### 11.9 Design the wishlist table  ·  Hard (35 XP)

Product wants a wishlist feature. Create a table **wishlists** with these columns, in this order:

- `wishlist_id`: INTEGER primary key (auto-numbered)
- `customer_id`: INTEGER, required
- `product_id`: INTEGER, required
- `priority`: INTEGER, required, default **3**, must be between **1 and 5**
- `added_on`: TEXT, required, default **'2026-01-01'**

A customer may wish for the same product only **once**. The check query tries to insert some good and some bad rows (using `INSERT OR IGNORE`, which silently skips rows that break a constraint).

Checked afterwards with:

```sql
INSERT OR IGNORE INTO wishlists (customer_id, product_id, priority) VALUES (1, 10, 1);
INSERT OR IGNORE INTO wishlists (customer_id, product_id) VALUES (1, 11);
INSERT OR IGNORE INTO wishlists (customer_id, product_id, priority) VALUES (1, 10, 2);
INSERT OR IGNORE INTO wishlists (customer_id, product_id, priority) VALUES (2, 10, 9);
INSERT OR IGNORE INTO wishlists (customer_id, product_id) VALUES (NULL, 12);
INSERT OR IGNORE INTO wishlists (customer_id, product_id, priority) VALUES (2, 10, 5);
SELECT wishlist_id, customer_id, product_id, priority, added_on FROM wishlists;
```

<details><summary>💡 Hint 1</summary>

Column constraints: `NOT NULL DEFAULT 3 CHECK (priority BETWEEN 1 AND 5)`

</details>

<details><summary>💡 Hint 2</summary>

For the 'only once' rule, add a table constraint: `UNIQUE (customer_id, product_id)`

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
CREATE TABLE wishlists (
    wishlist_id INTEGER PRIMARY KEY,
    customer_id INTEGER NOT NULL REFERENCES customers(customer_id),
    product_id  INTEGER NOT NULL REFERENCES products(product_id),
    priority    INTEGER NOT NULL DEFAULT 3 CHECK (priority BETWEEN 1 AND 5),
    added_on    TEXT    NOT NULL DEFAULT '2026-01-01',
    UNIQUE (customer_id, product_id)
);
```

**Way 2: unique index instead**

```sql
CREATE TABLE wishlists (
    wishlist_id INTEGER PRIMARY KEY,
    customer_id INTEGER NOT NULL,
    product_id  INTEGER NOT NULL,
    priority    INTEGER NOT NULL DEFAULT 3 CHECK (priority >= 1 AND priority <= 5),
    added_on    TEXT    NOT NULL DEFAULT '2026-01-01'
);
CREATE UNIQUE INDEX ux_wishlist_customer_product ON wishlists (customer_id, product_id);
```

A UNIQUE INDEX enforces the same rule, and you can add it later to an existing table.

</details>

#### 11.10 Customer summary table  ·  Medium (20 XP)

Create a table **customer_summary** with one row per customer who has at least one order, and the columns
`customer_id`, `orders_count` (all their orders, any status) and `first_order` (their earliest `order_date`).

Checked afterwards with:

```sql
SELECT customer_id, orders_count, first_order FROM customer_summary;
```

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
CREATE TABLE customer_summary AS
SELECT customer_id,
       COUNT(*)        AS orders_count,
       MIN(order_date) AS first_order
FROM orders
GROUP BY customer_id;
```

**Way 2: CREATE + INSERT … SELECT**

```sql
CREATE TABLE customer_summary (
    customer_id  INTEGER PRIMARY KEY,
    orders_count INTEGER NOT NULL,
    first_order  TEXT    NOT NULL
);
INSERT INTO customer_summary (customer_id, orders_count, first_order)
SELECT customer_id, COUNT(*), MIN(order_date)
FROM orders
GROUP BY customer_id;
```

More typing, but the table now has a primary key and NOT NULL constraints. CREATE TABLE AS doesn't copy constraints.

</details>

#### 11.11 A VIP flag  ·  Medium (20 XP)

Add a column **vip** to `customers`: INTEGER, NOT NULL, default **0**. Then set it to **1** for **Platinum** customers.

Checked afterwards with:

```sql
SELECT customer_id, loyalty_tier, vip FROM customers;
```

<details><summary>💡 Hint</summary>

Two statements: ALTER TABLE … ADD COLUMN …; then an UPDATE. A NOT NULL column you add needs a DEFAULT.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
ALTER TABLE customers ADD COLUMN vip INTEGER NOT NULL DEFAULT 0;
UPDATE customers SET vip = 1 WHERE loyalty_tier = 'Platinum';
```

**Way 2: CASE**

```sql
ALTER TABLE customers ADD COLUMN vip INTEGER NOT NULL DEFAULT 0;
UPDATE customers SET vip = CASE WHEN loyalty_tier = 'Platinum' THEN 1 ELSE 0 END;
```

</details>

#### 11.12 Daily sales counter (UPSERT)  ·  Hard (35 XP)

A table `daily_sales(product_id PRIMARY KEY, units)` already holds today's numbers: product 1 → 5 units, product 10 → 3 units.
A new batch arrives: **product 1 sold 2** more and **product 17 sold 4**. Add the units to existing products and insert new ones.
Expected: 1 → 7, 10 → 3, 17 → 4.

Setup that runs first:

```sql
CREATE TABLE daily_sales (product_id INTEGER PRIMARY KEY, units INTEGER NOT NULL);
INSERT INTO daily_sales VALUES (1, 5), (10, 3);
```

Checked afterwards with:

```sql
SELECT product_id, units FROM daily_sales;
```

<details><summary>💡 Hint 1</summary>

`INSERT … ON CONFLICT (product_id) DO UPDATE SET …`

</details>

<details><summary>💡 Hint 2</summary>

Inside DO UPDATE, `excluded.units` is the value you tried to insert.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
INSERT INTO daily_sales (product_id, units)
VALUES (1, 2), (17, 4)
ON CONFLICT (product_id) DO UPDATE SET units = daily_sales.units + excluded.units;
```

**Way 2: UPDATE then INSERT the missing**

```sql
UPDATE daily_sales SET units = units + 2 WHERE product_id = 1;
INSERT INTO daily_sales (product_id, units)
SELECT 17, 4
WHERE NOT EXISTS (SELECT 1 FROM daily_sales WHERE product_id = 17);
```

The classic pattern before UPSERT existed. Wrap it in a transaction in real life.

Why not `INSERT OR REPLACE`? It deletes the old row and inserts the new one, so product 1 would end up with 2 units, not 7.

</details>

#### 11.13 Newsletter import  ·  Medium (20 XP)

A table `newsletter(email PRIMARY KEY, source)` already has a few subscribers. Subscribe every **Gold** and **Platinum** customer,
storing their email **lower-cased and trimmed** with `source = 'loyalty'`.
Some of them are already subscribed: skip those and **keep their old source**.

Setup that runs first:

```sql
CREATE TABLE newsletter (email TEXT PRIMARY KEY, source TEXT NOT NULL);
INSERT INTO newsletter VALUES ('fan@example.com', 'website');
INSERT INTO newsletter SELECT lower(trim(email)), 'manual' FROM (SELECT email FROM customers WHERE loyalty_tier = 'Gold' ORDER BY customer_id LIMIT 3);
```

Checked afterwards with:

```sql
SELECT email, source FROM newsletter;
```

<details><summary>💡 Hint</summary>

`INSERT OR IGNORE INTO … SELECT …`, or `… ON CONFLICT DO NOTHING`

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
INSERT OR IGNORE INTO newsletter (email, source)
SELECT lower(trim(email)), 'loyalty'
FROM customers
WHERE loyalty_tier IN ('Gold', 'Platinum');
```

**Way 2: ON CONFLICT DO NOTHING**

```sql
INSERT INTO newsletter (email, source)
SELECT lower(trim(email)), 'loyalty'
FROM customers
WHERE loyalty_tier IN ('Gold', 'Platinum')
ON CONFLICT (email) DO NOTHING;
```

Standard (PostgreSQL) syntax. In SQLite, an INSERT … SELECT with ON CONFLICT needs a WHERE in the SELECT (even `WHERE true`) to avoid a parsing ambiguity.

**Way 3: filter first**

```sql
INSERT INTO newsletter (email, source)
SELECT lower(trim(email)), 'loyalty'
FROM customers
WHERE loyalty_tier IN ('Gold', 'Platinum')
  AND lower(trim(email)) NOT IN (SELECT email FROM newsletter);
```

</details>

#### 11.14 A reusable view  ·  Medium (20 XP)

Analysts keep re-typing the same query. Create a view **order_totals** with one row per order that has items, with columns
`order_id`, `customer_id`, `items_total` = sum of quantity × unit_price × (1 − discount) of its items, **rounded to 2 decimals**.

Checked afterwards with:

```sql
SELECT * FROM order_totals;
```

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
CREATE VIEW order_totals AS
SELECT o.order_id,
       o.customer_id,
       ROUND(SUM(oi.quantity * oi.unit_price * (1 - oi.discount)), 2) AS items_total
FROM orders o
JOIN order_items oi ON oi.order_id = o.order_id
GROUP BY o.order_id, o.customer_id;
```

**Way 2: correlated subquery**

```sql
CREATE VIEW order_totals AS
SELECT o.order_id,
       o.customer_id,
       (SELECT ROUND(SUM(quantity * unit_price * (1 - discount)), 2)
        FROM order_items oi WHERE oi.order_id = o.order_id) AS items_total
FROM orders o;
```

Every order has at least one item, so this gives the same rows.

</details>

#### 11.15 Speed up customer lookups  ·  Medium (20 XP)

The "My orders" page runs `WHERE customer_id = ? ORDER BY order_date` all the time. Create a **composite index** named
**idx_orders_cust_date** on `orders` covering `customer_id` then `order_date`.

Checked afterwards with:

```sql
SELECT seqno, name FROM pragma_index_info('idx_orders_cust_date');
```

<details><summary>💡 Hint</summary>

`CREATE INDEX name ON table (col1, col2);`. Column order matters.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1**

```sql
CREATE INDEX idx_orders_cust_date ON orders (customer_id, order_date);
```

**Way 2: IF NOT EXISTS**

```sql
CREATE INDEX IF NOT EXISTS idx_orders_cust_date
ON orders (customer_id, order_date);
```

Safe to run twice: handy in migration scripts.

Check it worked: `EXPLAIN QUERY PLAN SELECT * FROM orders WHERE customer_id = 42 ORDER BY order_date;` now says *SEARCH orders USING INDEX idx_orders_cust_date*, with no separate sort step.

</details>

#### 11.16 BOSS: Archive old cancelled orders  ·  Boss (60 XP)

The orders table is getting big. In **one transaction**:

- Create a table **orders_archive** with exactly the same columns as `orders`, holding every order with status **'cancelled'** placed **before 2025-01-01**.
- Delete those orders' rows from `order_items` and `payments`.
- Delete those orders from `orders`.

Delete child rows (items, payments) *before* the parent orders. With foreign keys switched on, the other order would fail.

Checked afterwards with:

```sql
SELECT (SELECT COUNT(*) FROM pragma_table_info('orders_archive')) AS archive_columns,
       (SELECT COUNT(*) FROM orders_archive) AS archived,
       (SELECT SUM(order_id) FROM orders_archive) AS archived_id_sum,
       (SELECT COUNT(*) FROM orders) AS orders_left,
       (SELECT COUNT(*) FROM order_items) AS items_left,
       (SELECT COUNT(*) FROM payments) AS payments_left,
       (SELECT COUNT(*) FROM order_items WHERE order_id NOT IN (SELECT order_id FROM orders)) AS orphan_items;
```

<details><summary>💡 Hint 1</summary>

Step 1: `CREATE TABLE orders_archive AS SELECT * FROM orders WHERE …;`

</details>

<details><summary>💡 Hint 2</summary>

Steps 2–3: `DELETE … WHERE order_id IN (SELECT order_id FROM orders_archive);`

</details>

<details><summary>💡 Hint 3</summary>

Wrap it all in `BEGIN; … COMMIT;`

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1**

```sql
BEGIN;

CREATE TABLE orders_archive AS
SELECT *
FROM orders
WHERE status = 'cancelled'
  AND order_date < '2025-01-01';

DELETE FROM order_items WHERE order_id IN (SELECT order_id FROM orders_archive);
DELETE FROM payments    WHERE order_id IN (SELECT order_id FROM orders_archive);
DELETE FROM orders      WHERE order_id IN (SELECT order_id FROM orders_archive);

COMMIT;
```

**Way 2: repeat the condition**

```sql
BEGIN;
CREATE TABLE orders_archive AS
SELECT * FROM orders WHERE status = 'cancelled' AND order_date < '2025-01-01';

DELETE FROM order_items
WHERE order_id IN (SELECT order_id FROM orders WHERE status = 'cancelled' AND order_date < '2025-01-01');
DELETE FROM payments
WHERE order_id IN (SELECT order_id FROM orders WHERE status = 'cancelled' AND order_date < '2025-01-01');
DELETE FROM orders
WHERE status = 'cancelled' AND order_date < '2025-01-01';
COMMIT;
```

Works, but repeating the condition 4 times invites typos. Referring to the archive table keeps one source of truth.

**Way 3: keep constraints, with a savepoint**

```sql
BEGIN;
CREATE TABLE orders_archive (
    order_id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL, order_date TEXT NOT NULL,
    status TEXT NOT NULL, coupon_code TEXT, shipping_fee REAL NOT NULL,
    shipping_city TEXT NOT NULL, shipping_country TEXT NOT NULL, delivered_date TEXT
);
INSERT INTO orders_archive
SELECT * FROM orders WHERE status = 'cancelled' AND order_date < '2025-01-01';
SAVEPOINT copied;
DELETE FROM order_items WHERE order_id IN (SELECT order_id FROM orders_archive);
DELETE FROM payments    WHERE order_id IN (SELECT order_id FROM orders_archive);
DELETE FROM orders      WHERE order_id IN (SELECT order_id FROM orders_archive);
RELEASE copied;
COMMIT;
```

Defining the archive table explicitly keeps the primary key and NOT NULLs. A SAVEPOINT lets you roll back just the deletes if a check fails.

</details>

---

<a id="world-12"></a>
## World 12: 🐉 Boss Levels: Real-World Analytics & Interview Classics

*Growth, cohorts, RFM, funnels, streaks, medians, pivots and other questions real analysts get asked.*

**Keywords:** `CTE chains` `LAG` `NTILE` `gaps & islands` `median` `pivot` `self-join` `cohorts` `funnels` `EXPLAIN QUERY PLAN`

### 📖 Lesson

You now know all the building blocks. Bosses don't test new keywords. They test whether you can **combine** them calmly on a messy, realistic question.
These are the questions ShopVerse's CEO, marketing team and interviewers actually ask.

#### 1. A method for any hard question

- **Restate the grain.** "One row per *what*?" Per month? Per customer? Per (customer, month)? Decide this before you write anything.
- **Write down the definitions.** What counts as revenue? Which statuses? Which date: order date or delivery date? Every prompt below says this explicitly, and in real life you should ask.
- **Build it in steps with CTEs.** One CTE per idea: *clean rows → aggregate → compare → format*. Run each step on its own before you add the next.
- **Sanity-check the counts.** After every JOIN ask: did my row count blow up? Use `SELECT COUNT(*)` and compare with what you expect.
- **Hunt for edge cases:** NULLs, ties, customers with zero orders, cancelled and returned orders, division by zero, the first month having no "previous month".

```sql
WITH base AS (      -- 1. the rows we care about, cleaned and filtered
  ...
), per_x AS (        -- 2. aggregate to the grain we need
  ...
), compared AS (     -- 3. window functions / joins to compare rows
  ...
)
SELECT ...           -- 4. final formatting: ROUND, aliases, ORDER BY
FROM compared;
```

##### The fan-out trap (the most common real-world bug)

Joining `orders` to `order_items` **and** to `payments` at the same time repeats each item once per payment, so sums are silently inflated.
**Aggregate each child table to the order level first**, then join the results.

```sql
-- Wrong: items are counted twice for orders with split / failed+retried payments
SELECT COUNT(*) AS rows_after_double_join
FROM orders o
JOIN order_items oi ON oi.order_id = o.order_id
JOIN payments p     ON p.order_id  = o.order_id;
```

```sql
-- Right: aggregate first, join second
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
LIMIT 5;
```

#### 2. Performance: reading query plans

`EXPLAIN QUERY PLAN` shows how SQLite will run a query. `SCAN` means it reads the whole table. `SEARCH … USING INDEX` means it jumps straight to the rows it needs.

```sql
EXPLAIN QUERY PLAN
SELECT * FROM orders WHERE customer_id = 42;
```

```sql
CREATE INDEX idx_orders_customer ON orders(customer_id);
EXPLAIN QUERY PLAN
SELECT * FROM orders WHERE customer_id = 42;
```

| Tip | Why |
|---|---|
| Keep filters **sargable**: `order_date >= '2025-01-01'` rather than `strftime('%Y', order_date) = '2025'` | A function wrapped around a column stops the index on that column from being used. |
| Index columns used in `JOIN … ON`, `WHERE` and `ORDER BY` | Turns a SCAN into a SEARCH. Indexes cost write speed and space, so add them where reads need them. |
| Avoid `SELECT *` in production | It reads and ships unneeded columns, and it breaks when the table's columns change. |
| `EXISTS` vs `IN` | EXISTS stops at the first match. `NOT IN` returns **nothing** if the subquery contains a NULL, so prefer `NOT EXISTS`. |
| Aggregate before joining | Joining fewer rows is faster, and it avoids fan-out. |
| Filter early (in the first CTE) | Every later step then works on less data. |

#### 3. Pattern library

##### Growth: month over month (MoM) and year over year (YoY)

```sql
WITH monthly AS (SELECT month, SUM(x) AS revenue FROM ... GROUP BY month)
SELECT month, revenue,
       LAG(revenue) OVER (ORDER BY month) AS prev,
       (revenue - LAG(revenue) OVER (ORDER BY month)) * 100.0
         / LAG(revenue) OVER (ORDER BY month)            AS growth_pct
FROM monthly;
```

> ⚠️ Apply `WHERE` filters **after** computing LAG (in an outer query). Otherwise the first kept month loses its "previous" row.

##### Cohorts and retention

A cohort is a group of customers who started in the same period. Turn dates into a "month index" so you can subtract months:

```sql
SELECT order_date,
       CAST(strftime('%Y', order_date) AS INTEGER) * 12
     + CAST(strftime('%m', order_date) AS INTEGER) AS month_index
FROM orders LIMIT 3;
```

Then *months since first order* = month_index − first month_index. Count distinct customers per (cohort, months_since).

##### RFM segmentation

**R**ecency (days since last order), **F**requency (number of orders), **M**onetary (money spent). `NTILE(4) OVER (ORDER BY …)` turns each into a score from 1 to 4.
Always add a tie-breaker (such as the id) so the buckets are deterministic.

##### Funnels

```sql
SELECT COUNT(DISTINCT session_id) AS sessions,
       COUNT(DISTINCT CASE WHEN event_type = 'add_to_cart' THEN session_id END) AS carts,
       COUNT(DISTINCT CASE WHEN event_type = 'purchase'    THEN session_id END) AS purchases
FROM web_events;
```

##### Gaps and islands (streaks)

For consecutive days, `date − ROW_NUMBER()` stays **constant inside a streak** and jumps when a day is missing. Group by that constant.

```sql
WITH d AS (SELECT DISTINCT date(order_date) AS day FROM orders WHERE order_date < '2023-01-15')
SELECT day,
       ROW_NUMBER() OVER (ORDER BY day)                       AS rn,
       julianday(day) - ROW_NUMBER() OVER (ORDER BY day)      AS island_key
FROM d;
```

##### Median (SQLite has no MEDIAN function)

Number the rows in order, then average the middle one (odd count) or the middle two (even count):
the rows where `rn IN ((n + 1) / 2, (n + 2) / 2)` using integer division.

##### Pivot (rows → columns)

```sql
SELECT status,
       SUM(CASE WHEN order_date LIKE '2024%' THEN 1 ELSE 0 END) AS y2024,
       SUM(CASE WHEN order_date LIKE '2025%' THEN 1 ELSE 0 END) AS y2025
FROM orders GROUP BY status;
```

##### Pairs (market basket)

Self-join a table to itself on the same order, keeping `a.product_id < b.product_id` so each pair is counted once (not as A-B *and* B-A, and never A-A).

##### Nth highest per group / Top-N per group

`DENSE_RANK() OVER (PARTITION BY group ORDER BY value DESC) = N`. DENSE_RANK keeps ties and leaves no gaps, which is usually what "Nth highest salary" means.

##### Pareto (80/20)

Sort customers by revenue, take a running SUM, and divide by the total. Count how many customers you need before the running share reaches 80%.

> 💡 In interviews, **say your definitions and edge cases out loud** before writing SQL. It's worth as much as the query.

### 🎯 Challenges

#### 12.1 Month-over-month growth  ·  Hard (35 XP)

The CEO wants the monthly revenue trend with growth.
**Revenue** = `SUM(quantity * unit_price * (1 - discount))` from `order_items` of orders whose status is `'delivered'` or `'shipped'`, grouped by the month of `order_date`.

Return one row per month (all 36 months) with: **month** (`'YYYY-MM'`), **revenue**, **prev_revenue** (previous month's revenue, NULL for the first month) and **growth_pct** = (revenue − prev) × 100 / prev.
Round all three numbers with `ROUND(x, 2)`, computing growth from the *unrounded* values. Sort by month.

*Row order matters.*

<details><summary>💡 Hint 1</summary>

First build a CTE with one row per month: `strftime('%Y-%m', order_date)` and the revenue SUM.

</details>

<details><summary>💡 Hint 2</summary>

`LAG(revenue) OVER (ORDER BY month)` gives the previous month's revenue.

</details>

<details><summary>💡 Hint 3</summary>

Growth: `(revenue - prev) * 100.0 / prev`. It's NULL automatically for the first month.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1: CTE + LAG**

```sql
WITH monthly AS (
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
ORDER BY month;
```

Two CTEs keep LAG in one place instead of repeating it three times.

**Way 2: self-join on the previous month**

```sql
WITH monthly AS (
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
ORDER BY m.month;
```

This is how it was done before window functions. It is also more robust if a month has *no* sales: LAG would compare with the last month that had data, while the self-join compares with the true calendar month.

November and December spike every year (seasonality), so January almost always shows negative MoM growth. That's why analysts also look at YoY, which is the next boss.

</details>

#### 12.2 Year over year, side by side  ·  Hard (35 XP)

Compare 2024 with 2025 month by month, using the same revenue definition as before (delivered + shipped orders).

Columns: **month_num** (`'01'`…`'12'`), **rev_2024**, **rev_2025**, **yoy_pct** = (rev_2025 − rev_2024) × 100 / rev_2024. Round all money and percentages with `ROUND(x, 2)` (compute the percentage from unrounded values). Sort by month_num.

*Row order matters.*

<details><summary>💡 Hint 1</summary>

This is a pivot: one row per month number, one column per year.

</details>

<details><summary>💡 Hint 2</summary>

`SUM(CASE WHEN strftime('%Y', order_date) = '2024' THEN line_revenue END)`

</details>

<details><summary>💡 Hint 3</summary>

Compute the two yearly sums in a CTE, then do the percentage in the outer query.

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1: conditional aggregation (CASE)**

```sql
WITH lines AS (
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
ORDER BY month_num;
```

**Way 2: FILTER clause**

```sql
WITH lines AS (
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
ORDER BY month_num;
```

`FILTER (WHERE …)` is standard SQL (SQLite, PostgreSQL). MySQL and SQL Server need the CASE version.

**Way 3: monthly table joined to itself**

```sql
WITH monthly AS (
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
ORDER BY a.month_num;
```

It works, but an inner join would silently drop a month missing in either year. Conditional aggregation can't lose months.

</details>

#### 12.3 Cohort retention  ·  Boss (60 XP)

Marketing asks: *"Do customers come back after their first purchase?"*

Use only orders with status **not** `'cancelled'`. A customer's **cohort** is the month of their first such order.
For every cohort that started in **2024**, return:
**cohort_month** (`'YYYY-MM'`), **cohort_size** (customers in the cohort),
**m1**, **m2**, **m3** = how many of those customers placed an order exactly 1, 2 and 3 calendar months after their cohort month. Sort by cohort_month.

*Row order matters.*

<details><summary>💡 Hint 1</summary>

Convert each order date to a month index: `year * 12 + month`. Months-since = index − first index.

</details>

<details><summary>💡 Hint 2</summary>

CTE 1: (customer_id, month_index) for non-cancelled orders. CTE 2: each customer's MIN(month_index).

</details>

<details><summary>💡 Hint 3</summary>

Join them, keep DISTINCT (customer, months_since), then `SUM(months_since = 1)` etc. per cohort.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1: month index arithmetic**

```sql
WITH o AS (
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
ORDER BY cohort_month;
```

`SUM(k = 1)` works because a comparison is 1 or 0 in SQLite. Elsewhere write `SUM(CASE WHEN k = 1 THEN 1 ELSE 0 END)`.

**Way 2: date modifiers + EXISTS**

```sql
WITH firsts AS (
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
ORDER BY f.cohort_month;
```

Easier to read, but it runs one correlated subquery per customer per column. The first version scans the data once, which matters on big tables.

Divide m1, m2 and m3 by cohort_size to get retention rates. Cohorts are small here because most customers made their first purchase in 2023, so later cohorts mostly contain late sign-ups.

</details>

#### 12.4 RFM champions  ·  Boss (60 XP)

Score every customer who has at least one **delivered** order (use only delivered orders for everything):

- **recency_days** = `julianday('2025-12-31') - julianday(MAX(date(order_date)))`, cast to INTEGER
- **frequency** = number of delivered orders
- **monetary** = their line revenue `SUM(quantity * unit_price * (1 - discount))`

Then score each with `NTILE(4)` where 4 is best:
`r_score` ordered by recency_days **descending** (recent customers get 4), `f_score` by frequency ascending, `m_score` by monetary ascending.
Break ties with `customer_id` ascending inside every NTILE.

Return only the **champions** (all three scores = 4): **customer_id, recency_days, frequency, monetary** (ROUND 2).

<details><summary>💡 Hint 1</summary>

CTE 1: one row per customer with recency_days, frequency and monetary. Watch the fan-out: count DISTINCT order_id when you join items.

</details>

<details><summary>💡 Hint 2</summary>

CTE 2: add three NTILE(4) OVER (ORDER BY …, customer_id) columns.

</details>

<details><summary>💡 Hint 3</summary>

Filter `WHERE r = 4 AND f = 4 AND m = 4` in the outer query. You can't filter on window results in the same SELECT.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1: CTE chain**

```sql
WITH base AS (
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
WHERE r = 4 AND f = 4 AND m = 4;
```

**Way 2: aggregate orders first, then items**

```sql
WITH order_rev AS (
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
WHERE r = 4 AND f = 4 AND m = 4;
```

Going to the order grain first makes `COUNT(*)` safe, because there is no fan-out to guard against with DISTINCT.

Champions bought recently, buy often and spend a lot. Typical actions: VIP perks and early access. Other classic segments: 'at risk' (low R, high F/M) and 'new' (high R, low F).

</details>

#### 12.5 Funnel by device  ·  Hard (35 XP)

Using `web_events`, count for each **device**: **sessions** (distinct session_id), **cart_sessions** (sessions with an `add_to_cart`),
**checkout_sessions**, **purchase_sessions**, and **conversion_pct** = purchase_sessions × 100 / sessions (ROUND 2). Sort by device.

*Row order matters.*

<details><summary>💡 Hint 1</summary>

`COUNT(DISTINCT CASE WHEN event_type = 'add_to_cart' THEN session_id END)` counts sessions that reached a step.

</details>

<details><summary>💡 Hint 2</summary>

Remember `* 100.0` to avoid integer division.

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1: COUNT DISTINCT + CASE**

```sql
SELECT device,
       COUNT(DISTINCT session_id) AS sessions,
       COUNT(DISTINCT CASE WHEN event_type = 'add_to_cart' THEN session_id END) AS cart_sessions,
       COUNT(DISTINCT CASE WHEN event_type = 'checkout'    THEN session_id END) AS checkout_sessions,
       COUNT(DISTINCT CASE WHEN event_type = 'purchase'    THEN session_id END) AS purchase_sessions,
       ROUND(COUNT(DISTINCT CASE WHEN event_type = 'purchase' THEN session_id END) * 100.0
             / COUNT(DISTINCT session_id), 2) AS conversion_pct
FROM web_events
GROUP BY device
ORDER BY device;
```

**Way 2: one row per session first**

```sql
WITH s AS (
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
ORDER BY device;
```

Session flags are reusable: from here it's easy to compute step-to-step rates, or ask 'which sessions checked out but didn't buy?'.

**Way 3: FILTER**

```sql
SELECT device,
       COUNT(DISTINCT session_id),
       COUNT(DISTINCT session_id) FILTER (WHERE event_type = 'add_to_cart'),
       COUNT(DISTINCT session_id) FILTER (WHERE event_type = 'checkout'),
       COUNT(DISTINCT session_id) FILTER (WHERE event_type = 'purchase'),
       ROUND(COUNT(DISTINCT session_id) FILTER (WHERE event_type = 'purchase') * 100.0 / COUNT(DISTINCT session_id), 2)
FROM web_events
GROUP BY device
ORDER BY device;
```

Desktop converts noticeably better than mobile. A classic insight: the mobile checkout probably has friction worth investigating.

</details>

#### 12.6 Longest order streaks  ·  Boss (60 XP)

Operations wants to know how many days in a row ShopVerse received orders. Consider every calendar day (`date(order_date)`) with at least one order of **any** status.
A streak is a run of consecutive such days.

Return the **5 longest streaks**: **streak_start**, **streak_end**, **days**. Sort by days descending, then streak_start ascending.

*Row order matters.*

<details><summary>💡 Hint 1</summary>

Start from `SELECT DISTINCT date(order_date) AS day`.

</details>

<details><summary>💡 Hint 2</summary>

`julianday(day) - ROW_NUMBER() OVER (ORDER BY day)` is constant within a streak. That's your group key.

</details>

<details><summary>💡 Hint 3</summary>

GROUP BY that key, take MIN(day), MAX(day) and COUNT(*), then ORDER BY and LIMIT 5.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1: ROW_NUMBER island key**

```sql
WITH days AS (
  SELECT DISTINCT date(order_date) AS day FROM orders
), keyed AS (
  SELECT day, julianday(day) - ROW_NUMBER() OVER (ORDER BY day) AS grp
  FROM days
)
SELECT MIN(day) AS streak_start, MAX(day) AS streak_end, COUNT(*) AS days
FROM keyed
GROUP BY grp
ORDER BY days DESC, streak_start
LIMIT 5;
```

**Way 2: LAG flags + running SUM**

```sql
WITH days AS (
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
LIMIT 5;
```

Flag each row that starts a new streak, then a running SUM of the flags numbers the streaks. This version generalises to rules like 'a gap of more than 30 minutes starts a new session' (sessionization).

</details>

#### 12.7 Longest gap between orders  ·  Hard (35 XP)

For customers with at least **8** non-cancelled orders, find the longest gap in days between two consecutive non-cancelled orders
(use `julianday(date(order_date))` differences, so whole days).

Return the top 10: **customer_id**, **orders**, **longest_gap_days** (as INTEGER). Sort by longest_gap_days descending, then customer_id ascending.

*Row order matters.*

<details><summary>💡 Hint 1</summary>

`LAG(order_date) OVER (PARTITION BY customer_id ORDER BY order_date, order_id)` gives the previous order.

</details>

<details><summary>💡 Hint 2</summary>

Then GROUP BY customer: `COUNT(*)`, `MAX(gap)`, `HAVING COUNT(*) >= 8`.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1: LAG**

```sql
WITH o AS (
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
LIMIT 10;
```

MAX ignores the NULL gap on each customer's first order.

**Way 2: correlated 'next order' subquery**

```sql
WITH o AS (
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
LIMIT 10;
```

Pre-window-function style. It's O(n²) per customer, so fine here but slow on millions of rows.

</details>

#### 12.8 The median order  ·  Boss (60 XP)

Average order value is skewed by a few laptop orders. Finance wants the **median**.
Order value = `SUM(quantity * unit_price * (1 - discount))` of the order's items, for orders with status `'delivered'` (ignore shipping and coupons).

Return a single row: **median_order_value** (ROUND 2). For an even number of orders the median is the average of the two middle values.

<details><summary>💡 Hint 1</summary>

CTE 1: one row per delivered order with its value.

</details>

<details><summary>💡 Hint 2</summary>

CTE 2: `ROW_NUMBER() OVER (ORDER BY value)` and `COUNT(*) OVER ()`.

</details>

<details><summary>💡 Hint 3</summary>

Average the rows where `rn IN ((n + 1) / 2, (n + 2) / 2)`. Integer division makes this pick 1 row for odd n and 2 for even n.

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1: ROW_NUMBER + COUNT OVER**

```sql
WITH v AS (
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
WHERE rn IN ((n + 1) / 2, (n + 2) / 2);
```

**Way 2: LIMIT / OFFSET**

```sql
WITH v AS (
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
) AS middle;
```

SQLite allows expressions in LIMIT and OFFSET: take 1 row (odd count) or 2 rows (even count) from the middle.

**Way 3: comparison counting (no window functions)**

```sql
WITH v AS (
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
) AS mid;
```

A value is a median if at most half of the rows are below it and at most half are above it. Grouping by value collapses duplicate middle values. It's a fun puzzle, but quadratic, so use it only on small data.

PostgreSQL has `PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY value)` and SQL Server and Oracle have similar functions. Interviewers still love asking for the window-function version.

</details>

#### 12.9 Category × year pivot  ·  Boss (60 XP)

Categories form a tree (up to 3 levels deep, e.g. Chargers & Cables → Accessories → Electronics). Roll every product up to its **top-level** category (the one with `parent_category_id IS NULL`).

For each top-level category that has sales, return **top_category, rev_2023, rev_2024, rev_2025**, where revenue = line revenue of `'delivered'` and `'shipped'` orders by order year (ROUND 2). Sort by top_category.

*Row order matters.*

<details><summary>💡 Hint 1</summary>

A recursive CTE: start with the roots (parent IS NULL) carrying their own name as root_name, then join children: `c.parent_category_id = tree.category_id`.

</details>

<details><summary>💡 Hint 2</summary>

Join products → tree to get each product's root_name, then pivot with `SUM(CASE WHEN year = '2023' THEN rev END)`.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1: recursive CTE**

```sql
WITH RECURSIVE tree AS (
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
ORDER BY top_category;
```

Works for any depth.

**Way 2: fixed-depth LEFT JOINs + COALESCE**

```sql
WITH roots AS (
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
ORDER BY r.root_name;
```

Simpler, but it silently breaks when someone adds a 4th level. COALESCE picks the highest ancestor that exists.

</details>

#### 12.10 Frequently bought together  ·  Hard (35 XP)

Find product pairs that appear in the **same order** (orders with any status except `'cancelled'`).

Return the top 10 pairs: **product_a, product_b** (product *names*, where product_a has the smaller product_id) and **orders_together** (number of orders containing both).
Sort by orders_together descending, then product_a's id, then product_b's id.

*Row order matters.*

<details><summary>💡 Hint 1</summary>

Self-join order_items: `a.order_id = b.order_id AND a.product_id < b.product_id`.

</details>

<details><summary>💡 Hint 2</summary>

Group by both product ids, count orders, then join products twice to get the names.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1: self-join**

```sql
SELECT pa.name AS product_a, pb.name AS product_b, COUNT(*) AS orders_together
FROM order_items a
JOIN order_items b ON b.order_id = a.order_id AND a.product_id < b.product_id
JOIN orders o      ON o.order_id = a.order_id
JOIN products pa   ON pa.product_id = a.product_id
JOIN products pb   ON pb.product_id = b.product_id
WHERE o.status <> 'cancelled'
GROUP BY a.product_id, b.product_id
ORDER BY orders_together DESC, a.product_id, b.product_id
LIMIT 10;
```

COUNT(*) is safe because a product appears at most once per order. If it could appear twice, use `COUNT(DISTINCT a.order_id)`.

**Way 2: pairs first, names last**

```sql
WITH basket AS (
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
LIMIT 10;
```

Cleaning the basket first (DISTINCT) makes the count correct even with duplicate lines, and joining names after aggregating means less work.

To find out whether a pair is *surprisingly* common, analysts compute **lift** = P(A and B) / (P(A) × P(B)). Popular items like the Nova X1 and USB-C cable show up together often just because both sell a lot.

</details>

#### 12.11 Duplicate accounts  ·  Hard (35 XP)

Some people signed up twice with the same email in different capitalisation or with stray spaces.
Normalise emails with `LOWER(TRIM(email))` and find every normalised email used by more than one customer.

Columns: **clean_email, accounts** (how many customers), **first_id** (lowest customer_id), **last_id** (highest).

<details><summary>💡 Hint 1</summary>

GROUP BY the expression `LOWER(TRIM(email))`.

</details>

<details><summary>💡 Hint 2</summary>

HAVING COUNT(*) > 1.

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1: GROUP BY + HAVING**

```sql
SELECT LOWER(TRIM(email)) AS clean_email,
       COUNT(*)          AS accounts,
       MIN(customer_id)  AS first_id,
       MAX(customer_id)  AS last_id
FROM customers
GROUP BY LOWER(TRIM(email))
HAVING COUNT(*) > 1;
```

**Way 2: window COUNT**

```sql
SELECT DISTINCT clean_email, cnt, first_id, last_id
FROM (
  SELECT LOWER(TRIM(email)) AS clean_email,
         COUNT(*)         OVER w AS cnt,
         MIN(customer_id) OVER w AS first_id,
         MAX(customer_id) OVER w AS last_id
  FROM customers
  WINDOW w AS (PARTITION BY LOWER(TRIM(email)))
) AS t
WHERE cnt > 1;
```

The window version keeps every row, which is handy when you then want to show or delete the duplicates (for example keep `customer_id = first_id`).

**Way 3: self-join**

```sql
SELECT LOWER(TRIM(a.email)), COUNT(*) + 1, a.customer_id, MAX(b.customer_id)
FROM customers a
JOIN customers b
  ON LOWER(TRIM(a.email)) = LOWER(TRIM(b.email)) AND b.customer_id > a.customer_id
WHERE NOT EXISTS (SELECT 1 FROM customers c
                  WHERE LOWER(TRIM(c.email)) = LOWER(TRIM(a.email)) AND c.customer_id < a.customer_id)
GROUP BY a.customer_id;
```

It works, but it's clumsy: 'a' is restricted to the first account in each group, and every later account is joined to it. Prefer GROUP BY.

</details>

#### 12.12 Second-highest salary per department  ·  Hard (35 XP)

The interview classic. For every department, list the employee(s) with the **second-highest distinct salary**.
If two people share that salary, show both. If a department has only one distinct salary, it doesn't appear.

Columns: **department, first_name, last_name, salary**.

<details><summary>💡 Hint 1</summary>

`DENSE_RANK() OVER (PARTITION BY department ORDER BY salary DESC)`: ties share a rank and there are no gaps.

</details>

<details><summary>💡 Hint 2</summary>

Keep rank = 2 in an outer query.

</details>

<details><summary>✅ Solutions (3 ways)</summary>

**Way 1: DENSE_RANK**

```sql
SELECT department, first_name, last_name, salary
FROM (
  SELECT department, first_name, last_name, salary,
         DENSE_RANK() OVER (PARTITION BY department ORDER BY salary DESC) AS rnk
  FROM employees
) AS ranked
WHERE rnk = 2;
```

**Way 2: correlated COUNT DISTINCT**

```sql
SELECT e.department, e.first_name, e.last_name, e.salary
FROM employees e
WHERE (SELECT COUNT(DISTINCT e2.salary)
       FROM employees e2
       WHERE e2.department = e.department AND e2.salary > e.salary) = 1;
```

'Exactly one distinct salary above me' means 'I'm second'. Change 1 to N−1 for the Nth highest.

**Way 3: max below the max**

```sql
SELECT e.department, e.first_name, e.last_name, e.salary
FROM employees e
WHERE e.salary = (SELECT MAX(salary) FROM employees x
                  WHERE x.department = e.department
                    AND x.salary < (SELECT MAX(salary) FROM employees y WHERE y.department = e.department));
```

The classic 'second highest' trick. It only works for N = 2.

ROW_NUMBER would be wrong here: in Engineering two managers both earn 140,000, which is the second-highest salary, so both must be shown.

</details>

#### 12.13 The 80/20 rule  ·  Boss (60 XP)

Is the Pareto principle true at ShopVerse? Take every customer with delivered revenue (line revenue of `'delivered'` orders).
Sort them by revenue descending (ties: customer_id ascending) and find the **smallest number of top customers whose combined revenue reaches at least 80%** of the total.

Return one row: **total_customers**, **customers_for_80pct**, **pct_of_customers** = customers_for_80pct × 100 / total_customers (ROUND 2).

<details><summary>💡 Hint 1</summary>

CTE 1: revenue per customer. CTE 2: a running total `SUM(rev) OVER (ORDER BY rev DESC, customer_id)` and the grand total `SUM(rev) OVER ()`.

</details>

<details><summary>💡 Hint 2</summary>

A customer is needed if the running total *before* them is still under 80%: `running - rev < 0.8 * total`.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1: running SUM window**

```sql
WITH rev AS (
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
FROM running;
```

The default frame with ORDER BY is RANGE, which lumps rows with equal values together. Here the customer_id tie-breaker makes every ordering value unique, so it behaves like ROWS.

**Way 2: self-join running total**

```sql
WITH rev AS (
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
FROM cum;
```

Each customer is joined with everyone ranked at or above them. Quadratic, but it works in databases without window functions.

If pct_of_customers is well above 20%, revenue is spread fairly evenly. If it's far below, the business depends on a few whales.

</details>

#### 12.14 Coupon fraud check  ·  Boss (60 XP)

Audit every order that has a `coupon_code`. Flag it with a **problem**, checking the rules in this priority order:

- `'unknown code'`: the code doesn't exist in `coupons`
- `'outside validity'`: `date(order_date)` is not between valid_from and valid_to
- `'below minimum'`: the order's item subtotal (line revenue, before the coupon) is less than `min_order_value`

Return only flagged orders: **order_id, coupon_code, problem**.

<details><summary>💡 Hint 1</summary>

LEFT JOIN coupons, so unknown codes give NULL coupon columns.

</details>

<details><summary>💡 Hint 2</summary>

Compute the subtotal per order in a CTE (aggregate before joining!).

</details>

<details><summary>💡 Hint 3</summary>

A CASE takes the first true branch, which gives you the priority for free. Then keep rows where problem IS NOT NULL.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1: LEFT JOIN + CASE**

```sql
WITH subtotal AS (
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
WHERE problem IS NOT NULL;
```

**Way 2: UNION ALL of three checks**

```sql
WITH subtotal AS (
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
  AND s.items_total < c.min_order_value;
```

Each check is easy to read on its own, but you must enforce the priority yourself (the 3rd branch repeats 'is within validity'), or an order could be reported twice.

In this data, no order used a known code outside its window (the checkout validated dates). The real leaks are the expired `OLDCODE50`, which isn't in the coupon table at all, and a few orders below the minimum. Note the `date()` call: without it, `'2025-12-01 18:00:00'` compares as greater than `'2025-12-01'`.

</details>

#### 12.15 Delivery SLA by country  ·  Hard (35 XP)

For orders with status `'delivered'`, delivery time in days = `julianday(delivered_date) - julianday(order_date)` (fractional days).

Per **shipping_country** return: **shipping_country, delivered_orders, avg_days** (ROUND 2), **within_5_days_pct** = % of orders delivered in ≤ 5 days (ROUND 2).
Sort by avg_days ascending, then shipping_country.

*Row order matters.*

<details><summary>💡 Hint 1</summary>

`AVG(julianday(delivered_date) - julianday(order_date))`

</details>

<details><summary>💡 Hint 2</summary>

A percentage of rows meeting a condition: `AVG(CASE WHEN cond THEN 100.0 ELSE 0 END)`.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1: AVG over a CASE**

```sql
SELECT shipping_country,
       COUNT(*) AS delivered_orders,
       ROUND(AVG(julianday(delivered_date) - julianday(order_date)), 2) AS avg_days,
       ROUND(AVG(CASE WHEN julianday(delivered_date) - julianday(order_date) <= 5 THEN 100.0 ELSE 0 END), 2) AS within_5_days_pct
FROM orders
WHERE status = 'delivered'
GROUP BY shipping_country
ORDER BY avg_days, shipping_country;
```

**Way 2: CTE + FILTER**

```sql
WITH d AS (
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
ORDER BY avg_days, shipping_country;
```

Computing `days` once in a CTE avoids repeating the formula.

</details>

#### 12.16 Products that come back  ·  Hard (35 XP)

Quality team: which products get returned most? Consider orders with status `'delivered'` or `'returned'`.
For each product appearing in at least **30** such orders, compute **orders** (orders containing it), **returned_orders** (those with status 'returned') and
**return_rate_pct** = returned_orders × 100 / orders (ROUND 2).

Return the top 5: **product_id, name, orders, returned_orders, return_rate_pct**. Sort by return_rate_pct descending, then product_id.

*Row order matters.*

<details><summary>💡 Hint 1</summary>

Join order_items → orders → products, filter the two statuses, GROUP BY product.

</details>

<details><summary>💡 Hint 2</summary>

`SUM(o.status = 'returned')` or `COUNT(*) FILTER (WHERE …)`; then `HAVING COUNT(*) >= 30`.

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1: SUM(CASE)**

```sql
SELECT p.product_id, p.name,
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
LIMIT 5;
```

DISTINCT order_id is defensive: it stays correct even if a product appeared on two lines of the same order.

**Way 2: FILTER in a CTE**

```sql
WITH per_product AS (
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
LIMIT 5;
```

</details>

#### 12.17 New vs returning buyers  ·  Boss (60 XP)

For each month of **2025**, split buyers into new and returning. Use only orders whose status is not `'cancelled'`.
A buyer in a month is **new** if that month is the month of their first-ever such order, otherwise **returning**. Count each customer once per month.

Columns: **month** (`'YYYY-MM'`), **new_buyers**, **returning_buyers**. Sort by month.

*Row order matters.*

<details><summary>💡 Hint 1</summary>

CTE: DISTINCT (customer_id, month) for non-cancelled orders.

</details>

<details><summary>💡 Hint 2</summary>

Each customer's first month: `MIN(month) OVER (PARTITION BY customer_id)`, or a GROUP BY CTE that you join back.

</details>

<details><summary>💡 Hint 3</summary>

Filter to 2025 **after** computing the first month. Otherwise everyone looks new in January!

</details>

<details><summary>✅ Solutions (2 ways)</summary>

**Way 1: window MIN**

```sql
WITH cm AS (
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
ORDER BY month;
```

**Way 2: first-order CTE + join**

```sql
WITH firsts AS (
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
ORDER BY cm.month;
```

Here the 2025 filter is safe inside `cm` because each customer's first month is computed separately over *all* years. The filter is also sargable: `order_date >= '2025-01-01'` can use an index.

</details>
