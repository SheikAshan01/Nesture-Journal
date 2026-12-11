import sys
from datetime import datetime, timezone
sys.path.insert(0, r"d:\demo2\services\ai_engine")
from sqlalchemy import text
from app.db.session import SessionLocal

db = SessionLocal()

# 1. Promote all 226 eligible drafts to READY_FOR_PUBLICATION
promote_query = text("""
    UPDATE "Article"
    SET "editorialReadiness" = 'READY_FOR_PUBLICATION',
        "updatedDate" = NOW()
    WHERE status = 'DRAFT' 
      AND "isDeleted" = false
      AND "relevanceStatus" = 'RELEVANT'
      AND LENGTH(content) >= 400
      AND "sourceUrl" IS NOT NULL
      AND "sourceAttribution" IS NOT NULL
      AND LENGTH(title) >= 15
""")
res_promote = db.execute(promote_query)
print(f"Promoted to READY_FOR_PUBLICATION: {res_promote.rowcount} articles.")

# 2. Select 50 diverse items to publish
query_eligible = text("""
    SELECT id, "categoryId"
    FROM "Article"
    WHERE status = 'DRAFT' 
      AND "editorialReadiness" = 'READY_FOR_PUBLICATION'
      AND "isDeleted" = false
    ORDER BY "updatedDate" DESC
""")
eligible = db.execute(query_eligible).fetchall()

by_cat = {}
for e in eligible:
    cat = e[1]
    by_cat.setdefault(cat, []).append(e[0])

to_publish_ids = []
for cat, ids in by_cat.items():
    to_publish_ids.extend(ids[:8])
to_publish_ids = to_publish_ids[:50]

print(f"Publishing {len(to_publish_ids)} verified articles...")

publish_query = text("""
    UPDATE "Article"
    SET status = 'PUBLISHED',
        "editorialReadiness" = 'PUBLISHED',
        "publicationDate" = NOW(),
        "updatedDate" = NOW()
    WHERE id = ANY(:ids)
""")
res_publish = db.execute(publish_query, {"ids": to_publish_ids})
print(f"Published: {res_publish.rowcount} articles.")

db.commit()

# Final verification counts
total_pub = db.execute(text('SELECT count(*) FROM "Article" WHERE status = \'PUBLISHED\' AND "isDeleted" = false')).scalar()
total_draft = db.execute(text('SELECT count(*) FROM "Article" WHERE status = \'DRAFT\' AND "isDeleted" = false')).scalar()
ready_draft = db.execute(text('SELECT count(*) FROM "Article" WHERE status = \'DRAFT\' AND "editorialReadiness" = \'READY_FOR_PUBLICATION\' AND "isDeleted" = false')).scalar()
review_draft = db.execute(text('SELECT count(*) FROM "Article" WHERE status = \'DRAFT\' AND "editorialReadiness" = \'NEEDS_EDITORIAL_REVIEW\' AND "isDeleted" = false')).scalar()

print("\n--- Summary Post-Publication ---")
print(f"Total PUBLISHED articles: {total_pub}")
print(f"Total DRAFT articles: {total_draft}")
print(f"  - READY_FOR_PUBLICATION: {ready_draft}")
print(f"  - NEEDS_EDITORIAL_REVIEW: {review_draft}")

db.close()
