"""
ShopVerse e-commerce dataset generator.

Run:  python data/build_dataset.py
Makes:
  data/shopverse.sql   - schema + data (plain SQL, open in any SQLite tool)
  data/shopverse.db    - ready-made SQLite database file
  app/data.js          - the same SQL embedded for the browser playground

The random seed is fixed, so every run produces exactly the same data.
"""
import random
import sqlite3
from datetime import date, datetime, timedelta
from pathlib import Path

random.seed(42)
ROOT = Path(__file__).resolve().parent.parent

SCHEMA = """
-- =====================================================================
--  ShopVerse : an online store database for learning SQL
-- =====================================================================

CREATE TABLE categories (
    category_id        INTEGER PRIMARY KEY,
    name               TEXT    NOT NULL,
    parent_category_id INTEGER REFERENCES categories(category_id)   -- NULL = top level
);

CREATE TABLE suppliers (
    supplier_id INTEGER PRIMARY KEY,
    name        TEXT NOT NULL,
    country     TEXT NOT NULL,
    rating      REAL                                                  -- 1.0 - 5.0, may be NULL
);

CREATE TABLE products (
    product_id  INTEGER PRIMARY KEY,
    name        TEXT    NOT NULL,
    category_id INTEGER NOT NULL REFERENCES categories(category_id),
    supplier_id INTEGER REFERENCES suppliers(supplier_id),
    brand       TEXT,
    price       REAL    NOT NULL,       -- current selling price
    cost        REAL    NOT NULL,       -- what ShopVerse pays the supplier
    stock_qty   INTEGER NOT NULL,
    launch_date TEXT    NOT NULL,       -- 'YYYY-MM-DD'
    is_active   INTEGER NOT NULL DEFAULT 1,   -- 1 = on sale, 0 = discontinued
    weight_kg   REAL                    -- NULL for digital products
);

CREATE TABLE customers (
    customer_id  INTEGER PRIMARY KEY,
    first_name   TEXT NOT NULL,
    last_name    TEXT NOT NULL,
    email        TEXT NOT NULL,
    phone        TEXT,                  -- may be NULL
    gender       TEXT,                  -- 'M', 'F' or NULL
    birth_date   TEXT,
    city         TEXT NOT NULL,
    country      TEXT NOT NULL,
    signup_date  TEXT NOT NULL,
    loyalty_tier TEXT,                  -- 'Bronze','Silver','Gold','Platinum' or NULL
    referred_by  INTEGER REFERENCES customers(customer_id)   -- who invited them
);

CREATE TABLE coupons (
    coupon_code     TEXT PRIMARY KEY,
    discount_pct    INTEGER NOT NULL,
    valid_from      TEXT NOT NULL,
    valid_to        TEXT NOT NULL,
    min_order_value REAL NOT NULL DEFAULT 0
);

CREATE TABLE orders (
    order_id         INTEGER PRIMARY KEY,
    customer_id      INTEGER NOT NULL REFERENCES customers(customer_id),
    order_date       TEXT    NOT NULL,   -- 'YYYY-MM-DD HH:MM:SS'
    status           TEXT    NOT NULL,   -- processing | shipped | delivered | cancelled | returned
    coupon_code      TEXT,               -- may not exist in coupons (old codes!)
    shipping_fee     REAL    NOT NULL,
    shipping_city    TEXT    NOT NULL,
    shipping_country TEXT    NOT NULL,
    delivered_date   TEXT                -- NULL until delivered
);

CREATE TABLE order_items (
    order_item_id INTEGER PRIMARY KEY,
    order_id      INTEGER NOT NULL REFERENCES orders(order_id),
    product_id    INTEGER NOT NULL REFERENCES products(product_id),
    quantity      INTEGER NOT NULL,
    unit_price    REAL    NOT NULL,      -- price at the moment of purchase
    discount      REAL    NOT NULL DEFAULT 0   -- 0.10 = 10% off this line
);

CREATE TABLE payments (
    payment_id   INTEGER PRIMARY KEY,
    order_id     INTEGER NOT NULL REFERENCES orders(order_id),
    payment_date TEXT    NOT NULL,
    method       TEXT    NOT NULL,       -- card | upi | paypal | wallet | cod
    amount       REAL    NOT NULL,
    status       TEXT    NOT NULL        -- success | failed | refunded | pending
);

CREATE TABLE reviews (
    review_id   INTEGER PRIMARY KEY,
    product_id  INTEGER NOT NULL REFERENCES products(product_id),
    customer_id INTEGER NOT NULL REFERENCES customers(customer_id),
    rating      INTEGER NOT NULL,        -- 1 to 5
    review_text TEXT,                    -- may be NULL (star-only review)
    review_date TEXT    NOT NULL
);

CREATE TABLE employees (
    employee_id INTEGER PRIMARY KEY,
    first_name  TEXT NOT NULL,
    last_name   TEXT NOT NULL,
    email       TEXT NOT NULL,
    job_title   TEXT NOT NULL,
    department  TEXT NOT NULL,
    manager_id  INTEGER REFERENCES employees(employee_id),   -- NULL = the CEO
    hire_date   TEXT NOT NULL,
    salary      INTEGER NOT NULL,
    city        TEXT NOT NULL
);

CREATE TABLE web_events (
    event_id       INTEGER PRIMARY KEY,
    session_id     TEXT NOT NULL,
    customer_id    INTEGER REFERENCES customers(customer_id),  -- NULL = visitor not logged in
    product_id     INTEGER REFERENCES products(product_id),
    event_type     TEXT NOT NULL,        -- page_view | add_to_cart | checkout | purchase
    event_time     TEXT NOT NULL,
    device         TEXT NOT NULL,        -- mobile | desktop | tablet
    traffic_source TEXT NOT NULL         -- organic | ads | email | social | direct
);
"""

# --------------------------------------------------------------------- helpers
def rdate(start: date, end: date) -> date:
    return start + timedelta(days=random.randint(0, (end - start).days))


def sql_value(v):
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return "1" if v else "0"
    if isinstance(v, (int,)):
        return str(v)
    if isinstance(v, float):
        return repr(round(v, 2))
    return "'" + str(v).replace("'", "''") + "'"


def inserts(table, cols, rows, chunk=400):
    out = []
    for i in range(0, len(rows), chunk):
        part = rows[i:i + chunk]
        values = ",\n".join("(" + ", ".join(sql_value(v) for v in r) + ")" for r in part)
        out.append(f"INSERT INTO {table} ({', '.join(cols)}) VALUES\n{values};")
    return "\n".join(out)


# ------------------------------------------------------------------ categories
categories = [
    (1, "Electronics", None), (2, "Phones", 1), (3, "Laptops", 1), (4, "Audio", 1),
    (5, "Accessories", 1), (6, "Chargers & Cables", 5), (7, "Home & Kitchen", None),
    (8, "Kitchen Appliances", 7), (9, "Furniture", 7), (10, "Fashion", None),
    (11, "Men", 10), (12, "Women", 10), (13, "Footwear", 10), (14, "Books & Media", None),
    (15, "E-books", 14), (16, "Printed Books", 14), (17, "Sports & Fitness", None),
    (18, "Gaming", 1),  # a category with no products at all
]

# ------------------------------------------------------------------- suppliers
suppliers = [
    (1, "TechNova Ltd", "China", 4.5), (2, "SoundWave Inc", "USA", 4.2),
    (3, "Nordic Home AB", "Sweden", 4.7), (4, "Bharat Textiles", "India", 3.9),
    (5, "StepUp Footwear", "Vietnam", 4.1), (6, "PageTurner Press", "UK", 4.4),
    (7, "FitGear GmbH", "Germany", 4.0), (8, "KitchenPro Co", "USA", 3.6),
    (9, "ChargeIt Ltd", "China", None), (10, "Digital Shelf", "India", 4.8),
    (11, "Old Supply Partners", "Canada", 2.1),  # supplies nothing anymore
]

# -------------------------------------------------------------------- products
# (name, category, supplier, brand, price, weight)
product_specs = [
    ("Nova X1 Smartphone", 2, 1, "Nova", 699.0, 0.19), ("Nova X1 Pro Smartphone", 2, 1, "Nova", 999.0, 0.21),
    ("Pixelite 8 Phone", 2, 1, "Pixelite", 549.0, 0.18), ("BudgetOne Phone", 2, 1, "OnePlusMinus", 199.0, 0.17),
    ("AeroBook 14 Laptop", 3, 1, "Aero", 1199.0, 1.4), ("AeroBook 16 Pro Laptop", 3, 1, "Aero", 1899.0, 2.1),
    ("StudentBook 13", 3, 1, "Learnly", 449.0, 1.3), ("GameForce 17 Laptop", 3, 1, "GameForce", 2299.0, 2.8),
    ("BassPro Headphones", 4, 2, "SoundWave", 149.0, 0.3), ("AirBuds Wireless Earbuds", 4, 2, "SoundWave", 99.0, 0.05),
    ("StudioMax Speakers", 4, 2, "SoundWave", 329.0, 4.5), ("Pocket Bluetooth Speaker", 4, 2, "Boomie", 39.0, 0.4),
    ("Laptop Sleeve 14in", 5, 4, "Carrio", 25.0, 0.2), ("Phone Case Clear", 5, 1, "Nova", 15.0, 0.05),
    ("Wireless Mouse", 5, 1, "Clicky", 29.0, 0.1), ("Mechanical Keyboard", 5, 1, "Clicky", 89.0, 0.9),
    ("USB-C Cable 2m", 6, 9, "ChargeIt", 12.0, 0.08), ("65W Fast Charger", 6, 9, "ChargeIt", 39.0, 0.15),
    ("Power Bank 20000mAh", 6, 9, "ChargeIt", 49.0, 0.45), ("Lightning Cable 1m", 6, 9, "ChargeIt", 9.0, 0.05),
    ("Espresso Machine", 8, 8, "BrewMaster", 399.0, 7.5), ("Air Fryer 5L", 8, 8, "KitchenPro", 129.0, 5.0),
    ("Blender Turbo", 8, 8, "KitchenPro", 79.0, 3.2), ("Electric Kettle", 8, 3, "Nordic", 45.0, 1.1),
    ("Toaster 2-Slice", 8, 8, "KitchenPro", 35.0, 1.8), ("Oak Coffee Table", 9, 3, "Nordic", 249.0, 18.0),
    ("Ergo Office Chair", 9, 3, "Nordic", 319.0, 15.0), ("Bookshelf 5-Tier", 9, 3, "Nordic", 139.0, 22.0),
    ("Standing Desk", 9, 3, "Nordic", 499.0, 30.0), ("Men's Cotton T-Shirt", 11, 4, "UrbanThread", 19.0, 0.2),
    ("Men's Denim Jeans", 11, 4, "UrbanThread", 59.0, 0.7), ("Men's Winter Jacket", 11, 4, "NorthPeak", 149.0, 1.2),
    ("Women's Summer Dress", 12, 4, "Bloom", 49.0, 0.3), ("Women's Yoga Pants", 12, 4, "Bloom", 39.0, 0.25),
    ("Women's Wool Coat", 12, 4, "NorthPeak", 189.0, 1.4), ("Running Shoes", 13, 5, "Sprintz", 119.0, 0.8),
    ("Leather Boots", 13, 5, "StepUp", 159.0, 1.5), ("Casual Sneakers", 13, 5, "StepUp", 69.0, 0.9),
    ("Flip Flops", 13, 5, "StepUp", 12.0, 0.2), ("SQL for Beginners (e-book)", 15, 10, "Digital Shelf", 9.99, None),
    ("Data Science Handbook (e-book)", 15, 10, "Digital Shelf", 14.99, None), ("Mystery of the Lost Key (e-book)", 15, 10, "Digital Shelf", 4.99, None),
    ("The Art of Cooking", 16, 6, "PageTurner", 29.0, 0.9), ("World Atlas 2024", 16, 6, "PageTurner", 39.0, 1.6),
    ("Kids Story Collection", 16, 6, "PageTurner", 19.0, 0.6), ("Yoga Mat", 17, 7, "FitGear", 29.0, 1.0),
    ("Adjustable Dumbbells", 17, 7, "FitGear", 199.0, 20.0), ("Fitness Tracker Band", 17, 7, "FitGear", 59.0, 0.03),
    ("Resistance Bands Set", 17, 7, "FitGear", 19.0, 0.4), ("Cycling Helmet", 17, 7, "FitGear", 79.0, 0.35),
    ("Gift Card $50", 14, 10, None, 50.0, None), ("Gift Card $100", 14, 10, None, 100.0, None),
    # products that never sell (launched late, discontinued, or just unpopular)
    ("Retro Flip Phone", 2, 11, "OldTimer", 59.0, 0.15), ("VR Headset Prototype", 4, 2, "SoundWave", 799.0, 0.6),
    ("Smart Fridge 500L", 8, 8, "KitchenPro", 2499.0, 95.0), ("Silk Scarf", 12, 4, "Bloom", 29.0, 0.1),
    ("Hiking Backpack 40L", 17, 7, "FitGear", 89.0, 1.3), ("Mystery Box", 14, None, None, 25.0, 1.0),
]
NEVER_SOLD_FROM = 53  # product ids >= this never appear in an order

products = []
for i, (name, cat, sup, brand, price, weight) in enumerate(product_specs, start=1):
    margin = random.uniform(0.25, 0.6)
    cost = round(price * (1 - margin), 2)
    stock = random.choice([0, 0, 3, 8]) if i % 11 == 0 else random.randint(10, 400)
    launch = rdate(date(2021, 1, 1), date(2023, 6, 30))
    if i >= NEVER_SOLD_FROM and i % 2 == 0:
        launch = rdate(date(2025, 11, 1), date(2025, 12, 20))
    active = 0 if name in ("Retro Flip Phone", "Lightning Cable 1m", "World Atlas 2024", "Mystery Box") else 1
    products.append((i, name, cat, sup, brand, price, cost, stock, launch.isoformat(), active, weight))
product_by_id = {p[0]: p for p in products}

# ------------------------------------------------------------------- customers
FIRST_M = ["Aarav", "Liam", "Noah", "Oliver", "Elias", "Lucas", "Arjun", "Rohan", "Vivaan", "Ethan",
           "Mason", "Hugo", "William", "Felix", "Kabir", "Ishaan", "James", "Leo", "Oscar", "Samuel"]
FIRST_F = ["Ananya", "Emma", "Olivia", "Ava", "Saga", "Maja", "Priya", "Diya", "Sophia", "Isla",
           "Freya", "Ella", "Charlotte", "Meera", "Alice", "Ebba", "Mia", "Zara", "Nora", "Aisha"]
LAST = ["Sharma", "Patel", "Smith", "Johnson", "Andersson", "Johansson", "Müller", "Schmidt", "Brown",
        "Williams", "Gupta", "Reddy", "Nilsson", "Taylor", "Wilson", "Iyer", "Garcia", "Martin", "Lee",
        "Khan", "Fischer", "Larsson", "Singh", "Clarke", "Walker", "Nair", "Lindqvist", "Evans", "Chen", "Kumar"]
GEO = {
    "India": ["Mumbai", "Bengaluru", "Delhi", "Pune", "Hyderabad", "Chennai"],
    "USA": ["New York", "San Francisco", "Austin", "Chicago", "Seattle"],
    "UK": ["London", "Manchester", "Edinburgh"],
    "Sweden": ["Stockholm", "Gothenburg", "Malmö", "Uppsala"],
    "Germany": ["Berlin", "Munich", "Hamburg"],
    "Canada": ["Toronto", "Vancouver"],
    "Australia": ["Sydney", "Melbourne"],
}
COUNTRY_WEIGHTS = {"India": 30, "USA": 22, "UK": 12, "Sweden": 14, "Germany": 10, "Canada": 7, "Australia": 5}
PHONE_PREFIX = {"India": "+91", "USA": "+1", "UK": "+44", "Sweden": "+46", "Germany": "+49", "Canada": "+1", "Australia": "+61"}
DOMAINS = ["gmail.com", "yahoo.com", "outlook.com", "proton.me", "shopmail.io"]

N_CUSTOMERS = 250
customers = []
for cid in range(1, N_CUSTOMERS + 1):
    gender = random.choices(["M", "F", None], weights=[48, 48, 4])[0]
    first = random.choice(FIRST_M if gender == "M" else FIRST_F if gender == "F" else FIRST_M + FIRST_F)
    last = random.choice(LAST)
    country = random.choices(list(COUNTRY_WEIGHTS), weights=list(COUNTRY_WEIGHTS.values()))[0]
    city = random.choice(GEO[country])
    email = f"{first.lower()}.{last.lower()}{random.randint(1, 99)}@{random.choice(DOMAINS)}"
    email = email.replace("ü", "u").replace("ö", "o")
    phone = None if random.random() < 0.18 else f"{PHONE_PREFIX[country]} {random.randint(100, 999)} {random.randint(1000000, 9999999)}"
    birth = rdate(date(1960, 1, 1), date(2006, 12, 31)).isoformat() if random.random() > 0.06 else None
    signup = rdate(date(2022, 6, 1), date(2025, 11, 30))
    tier = random.choices(["Bronze", "Silver", "Gold", "Platinum", None], weights=[35, 25, 15, 5, 20])[0]
    referred = random.randint(1, cid - 1) if cid > 10 and random.random() < 0.22 else None
    customers.append([cid, first, last, email, phone, gender, birth, city, country, signup.isoformat(), tier, referred])

# special customers to make some lessons interesting
customers[6][1], customers[6][2] = "Conor", "O'Brien"           # apostrophe in a name
customers[6][3] = "conor.obrien7@gmail.com"
for idx in (14, 33, 71, 120, 199):                               # messy emails: CAPITALS / spaces
    customers[idx][3] = random.choice(["  ", ""]) + customers[idx][3].upper() + random.choice(["  ", " "])
# duplicate accounts (same person signed up twice, email differs only in case)
dup_pairs = [(21, 241), (57, 246), (90, 249)]
for orig, dup in dup_pairs:
    o = customers[orig - 1]
    d = customers[dup - 1]
    d[1], d[2], d[5], d[6], d[7], d[8] = o[1], o[2], o[5], o[6], o[7], o[8]
    d[3] = o[3].strip().upper()
    d[4] = None
cust_by_id = {c[0]: c for c in customers}

# customers who never order (about 15%)
no_order_ids = set(random.sample(range(1, N_CUSTOMERS + 1), 38))
for orig, dup in dup_pairs:
    no_order_ids.discard(orig)

# --------------------------------------------------------------------- coupons
coupons = [
    ("WELCOME10", 10, "2022-01-01", "2026-12-31", 0.0), ("SUMMER15", 15, "2024-06-01", "2024-08-31", 50.0),
    ("FESTIVE20", 20, "2024-10-15", "2024-11-15", 100.0), ("BLACKFRIDAY30", 30, "2025-11-24", "2025-12-01", 150.0),
    ("NEWYEAR12", 12, "2025-01-01", "2025-01-15", 0.0), ("LOYAL5", 5, "2023-01-01", "2026-12-31", 0.0),
    ("FLASH25", 25, "2025-03-10", "2025-03-12", 75.0), ("SPRING10", 10, "2026-03-01", "2026-03-31", 0.0),  # never used
]
coupon_pct = {c[0]: c[1] for c in coupons}

# ---------------------------------------------- orders, items, payments, reviews
STATUS_W = {"delivered": 74, "shipped": 5, "cancelled": 9, "returned": 6, "processing": 6}
SEASON = {1: 0.8, 2: 0.7, 3: 0.85, 4: 0.85, 5: 0.9, 6: 0.95, 7: 0.9, 8: 0.95, 9: 1.0, 10: 1.15, 11: 1.6, 12: 1.7}
START, END = date(2023, 1, 1), date(2025, 12, 31)
sellable = [p for p in products if p[0] < NEVER_SOLD_FROM]
popularity = [random.uniform(0.3, 3.0) for _ in sellable]
popularity[0] *= 2.5  # Nova X1 is a hit
popularity[9] *= 2.5  # AirBuds
popularity[16] *= 2  # USB-C cable

orders, items, payments = [], [], []
oid = iid = pid = 0
d = START
active_customers = [c for c in customers if c[0] not in no_order_ids]
heavy = set(random.sample([c[0] for c in active_customers], 25))   # loyal heavy buyers
while d <= END:
    years_in = (d - START).days / 365
    expected = 1.0 * SEASON[d.month] * (1 + 0.35 * years_in)
    n_today = sum(1 for _ in range(4) if random.random() < expected / 4)
    if date(2025, 11, 24) <= d <= date(2025, 12, 1):
        n_today += random.randint(2, 4)  # Black Friday rush
    for _ in range(n_today):
        cands = [c for c in active_customers if date.fromisoformat(c[9]) <= d]
        if not cands:
            continue
        weights = [6 if c[0] in heavy else 1 for c in cands]
        cust = random.choices(cands, weights=weights)[0]
        oid += 1
        ts = datetime(d.year, d.month, d.day, random.randint(0, 23), random.randint(0, 59), random.randint(0, 59))
        days_ago = (END - d).days
        if days_ago < 5:
            status = random.choice(["processing", "processing", "shipped", "cancelled"])
        elif days_ago < 12:
            status = random.choice(["shipped", "shipped", "delivered", "cancelled"])
        else:
            status = random.choices(["delivered", "cancelled", "returned"], weights=[86, 8, 6])[0]
        # coupon
        coupon = None
        r = random.random()
        if r < 0.22:
            valid = [c for c in coupons if c[2] <= d.isoformat() <= c[3]]
            if valid:
                coupon = random.choice(valid)[0]
        elif r < 0.235:
            coupon = "OLDCODE50"  # a code that is not in the coupons table
        ship_city = cust[7] if random.random() > 0.08 else random.choice(GEO[cust[8]])
        ship_fee = 0.0 if random.random() < 0.35 else random.choice([4.99, 4.99, 9.99, 14.99])
        delivered = None
        if status in ("delivered", "returned"):
            delivered = (ts + timedelta(days=random.randint(1, 9), hours=random.randint(0, 10))).strftime("%Y-%m-%d %H:%M:%S")
        orders.append([oid, cust[0], ts.strftime("%Y-%m-%d %H:%M:%S"), status, coupon, ship_fee, ship_city, cust[8], delivered])

        # items
        n_items = random.choices([1, 2, 3, 4, 5], weights=[45, 28, 15, 8, 4])[0]
        chosen = set()
        subtotal = 0.0
        for _ in range(n_items):
            prod = random.choices(sellable, weights=popularity)[0]
            if prod[0] in chosen or date.fromisoformat(prod[8]) > d:
                continue
            chosen.add(prod[0])
            qty = random.choices([1, 2, 3, 4], weights=[75, 17, 6, 2])[0]
            price = prod[5]
            if d.year == 2023 and random.random() < 0.5:
                price = round(price * 0.92, 2)  # prices went up in 2024
            disc = random.choices([0, 0.05, 0.1, 0.15, 0.2, 0.3], weights=[70, 8, 10, 6, 4, 2])[0]
            iid += 1
            items.append([iid, oid, prod[0], qty, price, disc])
            subtotal += qty * price * (1 - disc)
        if not chosen:  # make sure every order has at least one line
            prod = sellable[16]
            iid += 1
            items.append([iid, oid, prod[0], 1, prod[5], 0])
            subtotal += prod[5]
        pct = coupon_pct.get(coupon, 0)
        total = round(subtotal * (1 - pct / 100) + ship_fee, 2)

        # payments
        method = random.choices(["card", "upi", "paypal", "wallet", "cod"], weights=[45, 20, 15, 10, 10])[0]
        if cust[8] != "India" and method == "upi":
            method = "card"
        pay_ts = ts + timedelta(minutes=random.randint(0, 30))
        fmt = lambda t: t.strftime("%Y-%m-%d %H:%M:%S")
        if status == "cancelled":
            if random.random() < 0.5:
                pid += 1
                payments.append([pid, oid, fmt(pay_ts), method, total, "failed"])
            continue  # half of cancelled orders have no payment row at all
        if random.random() < 0.05:  # a failed attempt first, then success
            pid += 1
            payments.append([pid, oid, fmt(pay_ts), method, total, "failed"])
            pay_ts += timedelta(minutes=random.randint(2, 20))
        if method == "cod" and status in ("processing", "shipped"):
            pid += 1
            payments.append([pid, oid, fmt(pay_ts), "cod", total, "pending"])
        elif random.random() < 0.06 and total > 60:  # split payment: wallet + card
            part = round(total * random.choice([0.2, 0.3, 0.5]), 2)
            pid += 1
            payments.append([pid, oid, fmt(pay_ts), "wallet", part, "success"])
            pid += 1
            payments.append([pid, oid, fmt(pay_ts + timedelta(seconds=40)), "card", round(total - part, 2), "success"])
        else:
            pid += 1
            payments.append([pid, oid, fmt(pay_ts), method, total, "success"])
        if status == "returned":
            pid += 1
            ret_ts = datetime.strptime(delivered, "%Y-%m-%d %H:%M:%S") + timedelta(days=random.randint(2, 20))
            payments.append([pid, oid, fmt(ret_ts), method if method != "cod" else "wallet", total, "refunded"])
    d += timedelta(days=1)

# reviews: mostly by customers who bought (and received) the product
TEXT_BY_RATING = {
    5: ["Absolutely love it!", "Best purchase this year.", "Exceeded my expectations", "Perfect, would buy again", "Great quality and fast delivery"],
    4: ["Very good, small issues", "Good value for money", "Works well", "Nice product, packaging could be better"],
    3: ["It is okay", "Average quality", "Does the job, nothing special", "Mixed feelings"],
    2: ["Not great", "Stopped working after a month", "Quality is poor for the price"],
    1: ["Terrible, returned it", "Do not buy", "Broken on arrival", "Worst purchase ever"],
}
order_by_id = {o[0]: o for o in orders}
bought = {}
for it in items:
    o = order_by_id[it[1]]
    if o[3] == "delivered":
        bought.setdefault((o[1], it[2]), o[8])
reviews = []
rid = 0
for (cust_id, prod_id), deliv in bought.items():
    if random.random() < 0.28:
        rid += 1
        bias = 0.8 if prod_id in (4, 12, 25, 22) else 0  # some products are disappointing
        rating = max(1, min(5, round(random.gauss(4.1 - 2 * bias, 1.0))))
        text = None if random.random() < 0.25 else random.choice(TEXT_BY_RATING[rating])
        rdt = (datetime.strptime(deliv, "%Y-%m-%d %H:%M:%S") + timedelta(days=random.randint(1, 30))).date()
        if rdt > END:
            rdt = END
        reviews.append([rid, prod_id, cust_id, rating, text, rdt.isoformat()])
for _ in range(6):  # a few reviews from people who never bought the product (suspicious!)
    rid += 1
    reviews.append([rid, random.randint(1, 52), random.choice(sorted(no_order_ids)), random.choice([1, 5, 5]),
                    random.choice(["Amazing!!!", "Fake product", None]), rdate(date(2024, 1, 1), date(2025, 12, 31)).isoformat()])
reviews.sort(key=lambda r: (r[5], r[0]))
reviews = [[i + 1] + r[1:] for i, r in enumerate(reviews)]

# ------------------------------------------------------------------- employees
emp_specs = [
    # id, first, last, title, dept, manager, hire, salary, city
    (1, "Sofia", "Lindberg", "CEO", "Executive", None, "2019-01-15", 250000, "Stockholm"),
    (2, "Rahul", "Mehta", "VP Engineering", "Engineering", 1, "2019-03-01", 185000, "Bengaluru"),
    (3, "Hannah", "Weber", "VP Sales", "Sales", 1, "2019-06-10", 175000, "Berlin"),
    (4, "Daniel", "Carter", "VP Operations", "Operations", 1, "2019-09-01", 165000, "London"),
    (5, "Linnea", "Holm", "CFO", "Finance", 1, "2020-01-07", 190000, "Stockholm"),
    (6, "Kiran", "Rao", "Engineering Manager", "Engineering", 2, "2020-02-17", 140000, "Bengaluru"),
    (7, "Erik", "Svensson", "Engineering Manager", "Engineering", 2, "2020-05-04", 140000, "Stockholm"),
    (8, "Neha", "Joshi", "Senior Engineer", "Engineering", 6, "2020-08-24", 118000, "Bengaluru"),
    (9, "Tom", "Becker", "Senior Engineer", "Engineering", 7, "2021-01-11", 121000, "Berlin"),
    (10, "Ayesha", "Siddiqui", "Software Engineer", "Engineering", 6, "2022-03-14", 92000, "Pune"),
    (11, "Lukas", "Wagner", "Software Engineer", "Engineering", 7, "2022-07-01", 95000, "Munich"),
    (12, "Pooja", "Verma", "Software Engineer", "Engineering", 6, "2023-02-20", 88000, "Bengaluru"),
    (13, "Jonas", "Ek", "Junior Engineer", "Engineering", 9, "2024-09-02", 65000, "Stockholm"),
    (14, "Grace", "Miller", "Sales Manager", "Sales", 3, "2020-04-13", 120000, "New York"),
    (15, "Felix", "Braun", "Sales Manager", "Sales", 3, "2021-03-08", 115000, "Hamburg"),
    (16, "Riya", "Kapoor", "Account Executive", "Sales", 14, "2021-10-18", 78000, "Mumbai"),
    (17, "Jack", "Thompson", "Account Executive", "Sales", 14, "2022-01-24", 78000, "Chicago"),
    (18, "Mila", "Novak", "Account Executive", "Sales", 15, "2023-05-15", 72000, "Berlin"),
    (19, "Anil", "Desai", "Sales Intern", "Sales", 16, "2025-06-02", 32000, "Mumbai"),
    (20, "Olivia", "Hughes", "Marketing Manager", "Marketing", 3, "2020-11-02", 110000, "London"),
    (21, "Sara", "Ali", "Content Specialist", "Marketing", 20, "2022-09-12", 68000, "Manchester"),
    (22, "Viktor", "Berg", "SEO Specialist", "Marketing", 20, "2023-08-21", 70000, "Gothenburg"),
    (23, "Meera", "Pillai", "Support Manager", "Customer Support", 4, "2020-06-15", 98000, "Chennai"),
    (24, "Lucas", "Moreau", "Support Agent", "Customer Support", 23, "2021-07-19", 48000, "Chennai"),
    (25, "Zoe", "King", "Support Agent", "Customer Support", 23, "2022-02-28", 48000, "Austin"),
    (26, "Arjun", "Menon", "Support Agent", "Customer Support", 23, "2024-01-08", 45000, "Hyderabad"),
    (27, "Ella", "Nyström", "Warehouse Lead", "Operations", 4, "2020-10-05", 72000, "Malmö"),
    (28, "Omar", "Haddad", "Warehouse Associate", "Operations", 27, "2023-03-27", 41000, "Malmö"),
    (29, "Chen", "Wei", "Financial Analyst", "Finance", 5, "2021-12-01", 85000, "Stockholm"),
    (30, "Isabel", "Ruiz", "Accountant", "Finance", 5, "2023-11-13", 76000, "London"),
]
employees = [(e[0], e[1], e[2], f"{e[1].lower()}.{e[2].lower()}@shopverse.com".replace("ö", "o").replace("ä", "a"),
              e[3], e[4], e[5], e[6], e[7], e[8]) for e in emp_specs]

# ------------------------------------------------------------------ web events
web = []
eid = 0
for s in range(1, 1601):
    day = rdate(date(2025, 7, 1), date(2025, 12, 31))
    t = datetime(day.year, day.month, day.day, random.randint(6, 23), random.randint(0, 59), random.randint(0, 59))
    logged_in = random.random() < 0.55
    cust_id = random.choice(active_customers)[0] if logged_in else None
    device = random.choices(["mobile", "desktop", "tablet"], weights=[55, 37, 8])[0]
    source = random.choices(["organic", "ads", "email", "social", "direct"], weights=[30, 25, 12, 18, 15])[0]
    sess = f"S{s:05d}"
    prod = random.choices(sellable, weights=popularity)[0][0]
    steps = ["page_view"] * random.randint(1, 4)
    if random.random() < 0.38:
        steps.append("add_to_cart")
        if random.random() < 0.6:
            steps.append("checkout")
            if random.random() < (0.75 if device == "desktop" else 0.55):
                steps.append("purchase")
    for step in steps:
        eid += 1
        p = prod if step != "page_view" or random.random() < 0.7 else random.choice(sellable)[0]
        web.append((eid, sess, cust_id, p, step, t.strftime("%Y-%m-%d %H:%M:%S"), device, source))
        t += timedelta(seconds=random.randint(15, 400))
web.sort(key=lambda w: (w[5], w[0]))
web = [(i + 1,) + w[1:] for i, w in enumerate(web)]

# ---------------------------------------------------------------------- output
COLS = {
    "categories": ["category_id", "name", "parent_category_id"],
    "suppliers": ["supplier_id", "name", "country", "rating"],
    "products": ["product_id", "name", "category_id", "supplier_id", "brand", "price", "cost", "stock_qty", "launch_date", "is_active", "weight_kg"],
    "customers": ["customer_id", "first_name", "last_name", "email", "phone", "gender", "birth_date", "city", "country", "signup_date", "loyalty_tier", "referred_by"],
    "coupons": ["coupon_code", "discount_pct", "valid_from", "valid_to", "min_order_value"],
    "orders": ["order_id", "customer_id", "order_date", "status", "coupon_code", "shipping_fee", "shipping_city", "shipping_country", "delivered_date"],
    "order_items": ["order_item_id", "order_id", "product_id", "quantity", "unit_price", "discount"],
    "payments": ["payment_id", "order_id", "payment_date", "method", "amount", "status"],
    "reviews": ["review_id", "product_id", "customer_id", "rating", "review_text", "review_date"],
    "employees": ["employee_id", "first_name", "last_name", "email", "job_title", "department", "manager_id", "hire_date", "salary", "city"],
    "web_events": ["event_id", "session_id", "customer_id", "product_id", "event_type", "event_time", "device", "traffic_source"],
}
DATA = {
    "categories": categories, "suppliers": suppliers, "products": products, "customers": customers,
    "coupons": coupons, "orders": orders, "order_items": items, "payments": payments, "reviews": reviews,
    "employees": employees, "web_events": web,
}

sql = [SCHEMA.strip(), ""]
for table, rows in DATA.items():
    sql.append(f"-- {table}: {len(rows)} rows")
    sql.append(inserts(table, COLS[table], rows))
    sql.append("")
full_sql = "\n".join(sql)

(ROOT / "data").mkdir(exist_ok=True)
(ROOT / "app").mkdir(exist_ok=True)
(ROOT / "data" / "shopverse.sql").write_text(full_sql, encoding="utf-8")

db_path = ROOT / "data" / "shopverse.db"
if db_path.exists():
    db_path.unlink()
con = sqlite3.connect(db_path)
con.executescript(full_sql)
con.commit()
con.close()

js = "// Auto-generated by data/build_dataset.py - do not edit by hand.\nwindow.SEED_SQL = " + \
     __import__("json").dumps(full_sql, ensure_ascii=False) + ";\n"
(ROOT / "app" / "data.js").write_text(js, encoding="utf-8")

for table, rows in DATA.items():
    print(f"{table:12s} {len(rows):6d} rows")
