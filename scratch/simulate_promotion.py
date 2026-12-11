import sys
sys.path.insert(0, r"d:\demo2\services\ai_engine")
from sqlalchemy import text
from app.db.session import SessionLocal

db = SessionLocal()

# Find eligible drafts for READY_FOR_PUBLICATION
query_eligible = text("""
    SELECT id, title, "stateName", "countryCode", "categoryId", LENGTH(content) as clen
    FROM "Article"
    WHERE status = 'DRAFT' 
      AND "isDeleted" = false
      AND "relevanceStatus" = 'RELEVANT'
      AND LENGTH(content) >= 400
      AND "sourceUrl" IS NOT NULL
      AND "sourceAttribution" IS NOT NULL
      AND LENGTH(title) >= 15
    ORDER BY "updatedDate" DESC
""")
eligible = db.execute(query_eligible).fetchall()
print(f"Total eligible for promotion to READY_FOR_PUBLICATION: {len(eligible)} / 233")

# Select 50 diverse items to publish
# Ensure diverse category and state representation
by_cat = {}
for e in eligible:
    cat = e[4]
    by_cat.setdefault(cat, []).append(e)

to_publish_ids = []
# Take up to 8 from each category
for cat, items in by_cat.items():
    to_publish_ids.extend([it[0] for it in items[:8]])

# Trim or fill to 50
to_publish_ids = to_publish_ids[:50]
print(f"Selected {len(to_publish_ids)} diverse articles for immediate publication.")

db.close()
