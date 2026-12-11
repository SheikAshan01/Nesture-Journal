import sys
sys.path.insert(0, r"d:\demo2\services\ai_engine")
from sqlalchemy import text
from app.db.session import SessionLocal

db = SessionLocal()
query = text("""
    SELECT id, title, slug, "editorialReadiness", "relevanceStatus", "sourceContentStatus", 
           "imageStatus", "featuredImage" IS NOT NULL as has_img, "countryCode", "stateName", "districtName",
           LENGTH(content) as content_len, "updatedDate"
    FROM "Article" 
    WHERE status = 'DRAFT' AND "isDeleted" = false
    ORDER BY "updatedDate" DESC
""")
drafts = db.execute(query).fetchall()
print('Total drafts:', len(drafts))
readiness_counts = {}
img_counts = {}
country_counts = {}
relevance_counts = {}
for d in drafts:
    readiness_counts[d[3]] = readiness_counts.get(d[3], 0) + 1
    relevance_counts[d[4]] = relevance_counts.get(d[4], 0) + 1
    img_counts[d[6]] = img_counts.get(d[6], 0) + 1
    country_counts[d[8]] = country_counts.get(d[8], 0) + 1

print('Readiness:', readiness_counts)
print('Relevance:', relevance_counts)
print('Image status:', img_counts)
print('Countries:', country_counts)

print('\nBreakdown of readiness & length:')
ready_to_publish = []
for d in drafts:
    # Check criteria: editorialReadiness == 'READY_FOR_PUBLICATION', length > 300, valid relevance
    if d[3] == 'READY_FOR_PUBLICATION':
        ready_to_publish.append(d)

print(f"READY_FOR_PUBLICATION drafts: {len(ready_to_publish)}")
for d in ready_to_publish[:10]:
    print(f"  [{d[0]}] {d[1][:60]} (len={d[11]}, img={d[6]}, country={d[8]})")

db.close()
