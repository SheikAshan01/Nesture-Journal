import sys
sys.path.insert(0, r"d:\demo2\services\ai_engine")
from sqlalchemy import text
from app.db.session import SessionLocal

db = SessionLocal()

# Inspect drafts by state and category
query = text("""
    SELECT "stateName", "countryCode", count(*) 
    FROM "Article" 
    WHERE status = 'DRAFT' AND "isDeleted" = false
    GROUP BY "stateName", "countryCode"
    ORDER BY count(*) DESC
""")
res = db.execute(query).fetchall()
print("Draft distribution by state & country:")
for r in res[:20]:
    print(f"  {r[0] or 'No State'} ({r[1]}): {r[2]}")

# Check category distribution
query_cat = text("""
    SELECT c.name, count(a.id)
    FROM "Article" a
    JOIN "Category" c ON a."categoryId" = c.id
    WHERE a.status = 'DRAFT' AND a."isDeleted" = false
    GROUP BY c.name
    ORDER BY count(a.id) DESC
""")
print("\nDraft distribution by category:")
for r in db.execute(query_cat).fetchall():
    print(f"  {r[0]}: {r[1]}")

db.close()
