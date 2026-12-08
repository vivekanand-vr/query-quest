"""
Writes the data-driven Mermaid diagram sources in docs/diagrams/ from data/shopverse.db:
  er-diagram.mmd     every table, column, key and relationship
  category-tree.mmd  the categories hierarchy with product counts
  org-chart.mmd      the employees hierarchy
  web-funnel.mmd     the click-stream funnel with real session counts
  order-lifecycle.mmd  order statuses and payment outcomes with real counts

Run:  python tools/diagram_sources.py
Then render the .mmd files to PNG (see docs/HOW-IT-WORKS.md, "Regenerating the diagrams").
"""
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "diagrams"
OUT.mkdir(parents=True, exist_ok=True)
con = sqlite3.connect(ROOT / "data" / "shopverse.db")
q = lambda sql, *a: con.execute(sql, a).fetchall()

# --------------------------------------------------------------- ER diagram
ORDER = ["customers", "orders", "order_items", "products", "categories", "suppliers",
         "payments", "reviews", "coupons", "employees", "web_events"]
lines = ["erDiagram"]
for t in ORDER:
    cols = q(f'PRAGMA table_info("{t}")')
    fks = {r[3] for r in q(f'PRAGMA foreign_key_list("{t}")')}
    count = q(f'SELECT COUNT(*) FROM "{t}"')[0][0]
    lines.append(f'  {t}["{t} ({count:,} rows)"] {{')
    for _, name, typ, _notnull, _dflt, pk in cols:
        keys = ", ".join(k for k, on in (("PK", pk), ("FK", name in fks)) if on)
        lines.append(f"    {typ or 'TEXT'} {name}{' ' + keys if keys else ''}")
    lines.append("  }")
lines += [
    '  customers ||--o{ orders : "places"',
    '  orders ||--|{ order_items : "contains"',
    '  products ||--o{ order_items : "sold as"',
    '  orders ||--o{ payments : "paid with"',
    '  categories ||--o{ products : "groups"',
    '  suppliers |o--o{ products : "supplies"',
    '  customers ||--o{ reviews : "writes"',
    '  products ||--o{ reviews : "receives"',
    '  coupons |o..o{ orders : "applied to"',
    '  customers |o--o{ customers : "referred"',
    '  categories |o--o{ categories : "parent of"',
    '  employees |o--o{ employees : "manages"',
    '  customers |o--o{ web_events : "generates"',
    '  products |o--o{ web_events : "shown in"',
]
(OUT / "er-diagram.mmd").write_text("\n".join(lines) + "\n", encoding="utf-8")

# ------------------------------------------------------------ category tree
counts = dict(q("SELECT category_id, COUNT(*) FROM products GROUP BY category_id"))
lines = ["flowchart LR"]
for cid, name, parent in q("SELECT category_id, name, parent_category_id FROM categories ORDER BY category_id"):
    n = counts.get(cid, 0)
    label = f"{name}<br/><small>{n} product{'s' if n != 1 else ''}</small>" if n else f"{name}<br/><small>no products</small>"
    cls = ":::root" if parent is None else (":::empty" if n == 0 and cid not in {p for (p,) in q('SELECT DISTINCT parent_category_id FROM categories WHERE parent_category_id IS NOT NULL')} else "")
    lines.append(f'  c{cid}["{label}"]{cls}')
    if parent:
        lines.append(f"  c{parent} --> c{cid}")
lines += ["  classDef root fill:#fff1e6,stroke:#ea580c,stroke-width:2px,color:#7c2d12",
          "  classDef empty fill:#f5f5f4,stroke:#a8a29e,stroke-dasharray:4 3,color:#78716c"]
(OUT / "category-tree.mmd").write_text("\n".join(lines) + "\n", encoding="utf-8")

# --------------------------------------------------------------- org chart
lines = ["flowchart TD"]
for eid, first, last, title, dept, mgr in q("SELECT employee_id, first_name, last_name, job_title, department, manager_id FROM employees ORDER BY employee_id"):
    cls = ":::ceo" if mgr is None else ""
    lines.append(f'  e{eid}["<b>{first} {last}</b><br/><small>{title}</small>"]{cls}')
    if mgr:
        lines.append(f"  e{mgr} --> e{eid}")
lines.append("  classDef ceo fill:#fff1e6,stroke:#ea580c,stroke-width:2px,color:#7c2d12")
(OUT / "org-chart.mmd").write_text("\n".join(lines) + "\n", encoding="utf-8")

# -------------------------------------------------------------- web funnel
steps = ["page_view", "add_to_cart", "checkout", "purchase"]
n = {s: q("SELECT COUNT(DISTINCT session_id) FROM web_events WHERE event_type = ?", s)[0][0] for s in steps}
lines = ["flowchart LR"]
for i, s in enumerate(steps):
    pct = f"{n[s] / n['page_view'] * 100:.0f}% of sessions"
    lines.append(f'  s{i}["<b>{s}</b><br/>{n[s]:,} sessions<br/><small>{pct}</small>"]')
for i in range(len(steps) - 1):
    conv = n[steps[i + 1]] / n[steps[i]] * 100
    lines.append(f'  s{i} -- "{conv:.0f}% continue" --> s{i + 1}')
lines.append("  classDef default fill:#fff7ed,stroke:#ea580c,color:#1c1917")
(OUT / "web-funnel.mmd").write_text("\n".join(lines) + "\n", encoding="utf-8")

# --------------------------------------------------------- order lifecycle
st = dict(q("SELECT status, COUNT(*) FROM orders GROUP BY 1"))
pay = dict(q("SELECT status, COUNT(*) FROM payments GROUP BY 1"))
nopay = q("SELECT COUNT(*) FROM orders o WHERE NOT EXISTS (SELECT 1 FROM payments p WHERE p.order_id = o.order_id)")[0][0]
(OUT / "order-lifecycle.mmd").write_text(f'''flowchart LR
  placed(["Order placed"]) --> processing["processing<br/><small>{st['processing']} orders</small>"]
  processing --> shipped["shipped<br/><small>{st['shipped']} orders</small>"]
  shipped --> delivered["delivered<br/><small>{st['delivered']:,} orders · delivered_date set</small>"]
  delivered --> returned["returned<br/><small>{st['returned']} orders · refund payment</small>"]
  processing --> cancelled["cancelled<br/><small>{st['cancelled']} orders</small>"]
  subgraph pays["payments rows ({sum(pay.values()):,})"]
    direction TB
    ps["success: {pay['success']:,}"]
    pf["failed: {pay['failed']}"]
    pr["refunded: {pay['refunded']}"]
    pp["pending (cash on delivery): {pay['pending']}"]
  end
  delivered -.-> ps
  returned -.-> pr
  cancelled -.-> pf
  note["{nopay} orders have no payment row at all<br/><small>half of the cancelled orders</small>"]
  cancelled -.-> note
  classDef default fill:#ffffff,stroke:#d6d3d1,color:#1c1917
  classDef good fill:#ecfdf5,stroke:#15935a,color:#064e3b
  classDef badc fill:#fef2f2,stroke:#dc2626,color:#7f1d1d
  classDef warn fill:#fffbeb,stroke:#b45309,color:#78350f
  class delivered,ps good
  class cancelled,pf badc
  class returned,pr,note warn
  style pays fill:#fafaf9,stroke:#e7e5e4
''', encoding="utf-8")

print("wrote", ", ".join(sorted(p.name for p in OUT.glob("*.mmd"))))
