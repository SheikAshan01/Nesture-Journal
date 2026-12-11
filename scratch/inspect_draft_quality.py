import sys
sys.path.insert(0, r"d:\demo2\services\ai_engine")
from sqlalchemy import text
from app.db.session import SessionLocal

db = SessionLocal()
query = text("""
    SELECT id, title, slug, "editorialReadiness", "sourceContentStatus", 
           "imageStatus", "countryCode", "stateName", "districtName",
           LENGTH(content) as content_len, "sourceName", "sourceUrl", "sourceAttribution"
    FROM "Article" 
    WHERE status = 'DRAFT' AND "isDeleted" = false
    ORDER BY "updatedDate" DESC
""")
drafts = db.execute(query).fetchall()
print(f"Total drafts: {len(drafts)}")

# Length distribution
short = [d for d in drafts if d[9] < 400]
medium = [d for d in drafts if 400 <= d[9] < 1000]
long_items = [d for d in drafts if d[9] >= 1000]
print(f"Length distribution: <400 chars: {len(short)}, 400-1000 chars: {len(medium)}, >=1000 chars: {len(long_items)}")

# Source attribution & URL check
missing_attrib = [d for d in drafts if not d[12]]
missing_url = [d for d in drafts if not d[11]]
print(f"Missing attribution: {len(missing_attrib)}, Missing source URL: {len(missing_url)}")

# High quality candidates: content_len >= 500, has sourceUrl, has attribution
high_quality = [d for d in drafts if d[9] >= 500 and d[11] and d[12] and d[4] != 'SNIPPET_ONLY']
print(f"High quality candidates (len>=500, valid attribution & source URL): {len(high_quality)}")

# Sample high quality
for d in high_quality[:5]:
    print(f"  [{d[0]}] {d[1][:60]} (len={d[9]}, src={d[10]}, state={d[7]}, district={d[8]}, country={d[6]})")

db.close()
